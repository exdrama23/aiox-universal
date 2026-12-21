const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const CLAUDE_MODELS = {
  'aiox-master': 'inherit',
  architect: 'opus',
  dev: 'sonnet',
  qa: 'sonnet',
  devops: 'sonnet',
  'data-engineer': 'sonnet',
  cybersec: 'sonnet',
  'ux-design-expert': 'sonnet',
  pm: 'sonnet',
  analyst: 'haiku',
  po: 'haiku',
  sm: 'haiku',
  'squad-creator': 'haiku',
};

const CLAUDE_COLORS = {
  red: [244, 67, 54],
  blue: [33, 150, 243],
  green: [76, 175, 80],
  yellow: [255, 235, 59],
  purple: [156, 39, 176],
  orange: [255, 152, 0],
  pink: [233, 30, 99],
  cyan: [0, 188, 212],
};

const MODEL_PATTERN = /^[A-Za-z0-9.\-[\]]+$/;

function resolveClaudeDir(env = process.env) {
  if (env.CLAUDE_CONFIG_DIR) return path.resolve(env.CLAUDE_CONFIG_DIR);
  const home = env.USERPROFILE || env.HOME || os.homedir();
  return path.join(home, '.claude');
}

function isValidModel(model) {
  return typeof model === 'string' && model.length > 0 && MODEL_PATTERN.test(model);
}

function nearestColor(hex) {
  const match = typeof hex === 'string' ? hex.trim().match(/^#?([0-9a-f]{6})$/i) : null;
  if (!match) return null;
  const value = parseInt(match[1], 16);
  const rgb = [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  let best = null;
  let bestDistance = Infinity;
  for (const [name, ref] of Object.entries(CLAUDE_COLORS)) {
    const distance = ref.reduce((sum, channel, i) => sum + (channel - rgb[i]) ** 2, 0);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = name;
    }
  }
  return best;
}

function unquote(value) {
  const trimmed = value.trim();
  if (/^".*"$/.test(trimmed) || /^'.*'$/.test(trimmed)) return trimmed.slice(1, -1);
  return trimmed;
}

function splitAgent(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) return null;
  return { yaml: match[1], body: content.slice(match[0].length) };
}

function parseFrontmatter(yaml) {
  const result = { permission: {} };
  let inPermission = false;
  let currentKey = null;

  for (const raw of yaml.split(/\r?\n/)) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    const indent = raw.match(/^(\s*)/)[1].length;
    const line = raw.trim();

    if (indent === 0) {
      currentKey = null;
      inPermission = false;
      const top = line.match(/^([\w-]+):\s*(.*)$/);
      if (!top) continue;
      const [, key, value] = top;
      if (key === 'permission' && value === '') {
        inPermission = true;
      } else if (value !== '') {
        result[key] = unquote(value);
      }
      continue;
    }

    if (!inPermission) continue;

    const entry = line.match(/^("[^"]+"|'[^']+'|[^:]+):\s*(.*)$/);
    if (!entry) continue;
    const key = unquote(entry[1]);
    const value = unquote(entry[2]);

    if (indent <= 2) {
      if (value === '') {
        currentKey = key;
        result.permission[key] = {};
      } else {
        currentKey = null;
        result.permission[key] = value;
      }
    } else if (currentKey && typeof result.permission[currentKey] === 'object') {
      result.permission[currentKey][key] = value;
    }
  }

  return result;
}

function allowsAnything(rule) {
  if (rule === undefined) return true;
  if (typeof rule === 'string') return rule !== 'deny';
  return Object.values(rule).some((value) => value !== 'deny');
}

function shellAllowlist(rule) {
  if (!rule || typeof rule !== 'object' || rule['*'] !== 'deny') return null;
  return Object.entries(rule)
    .filter(([pattern, value]) => pattern !== '*' && value === 'allow')
    .map(([pattern]) => pattern);
}

function mcpServers(permission) {
  return Object.entries(permission)
    .filter(([key]) => key.endsWith('_*'))
    .map(([key, value]) => ({ server: key.slice(0, -2), value }));
}

function disallowedTools(permission) {
  const denied = [];
  if (permission.edit === 'deny') denied.push('Edit', 'Write', 'NotebookEdit');
  if (!allowsAnything(permission.bash)) denied.push('Bash');
  if (permission.webfetch === 'deny') denied.push('WebFetch');
  if (permission.websearch === 'deny') denied.push('WebSearch');
  if (permission.skill === 'deny') denied.push('Skill');
  for (const { server, value } of mcpServers(permission)) {
    if (value === 'deny') denied.push(`mcp__${server}`);
  }
  return denied;
}

function adaptBody(body, name, permission) {
  let text = body
    .replace(/Use the `subagent` tool \(OpenCode V2; in V1 it is `task`\):/g, 'Use the `Task` tool:')
    .replace(/subagent\(agent="/g, 'Task(subagent_type="')
    .replace(/- `agent` must be one of the names below\./g, '- `subagent_type` must be one of the names below.');

  for (const { server } of mcpServers(permission)) {
    text = text.split(`\`${server}_*\``).join(`\`mcp__${server}__*\``);
  }

  const extra = [];
  const allowlist = shellAllowlist(permission.bash);
  if (allowlist) {
    extra.push(
      '## Shell policy',
      '',
      allowlist.length
        ? `Only run these shell commands: ${allowlist.map((pattern) => `\`${pattern}\``).join(', ')}. Do not run any other shell command.`
        : 'Do not run shell commands.'
    );
  }
  if (permission.subagent || permission.task) {
    if (extra.length) extra.push('');
    extra.push(
      '## Claude Code',
      '',
      `Subagents cannot start other subagents in Claude Code, so ${name} must be the main agent: \`claude --agent ${name}\`.`
    );
  }

  text = text.replace(/\s+$/, '\n');
  if (extra.length) text += `\n${extra.join('\n')}\n`;
  return text;
}

function yamlString(value) {
  return JSON.stringify(String(value));
}

function toClaudeAgent(fileName, content, options = {}) {
  const parts = splitAgent(content);
  if (!parts) throw new Error(`${fileName}: missing frontmatter`);
  const name = fileName.replace(/\.md$/, '');
  const meta = parseFrontmatter(parts.yaml);
  if (!meta.description) throw new Error(`${fileName}: missing description`);

  const model = options.model || CLAUDE_MODELS[name] || 'inherit';
  if (!isValidModel(model)) throw new Error(`${fileName}: invalid model "${model}"`);

  const description = meta.description.replace(/\bthe subagent tool\b/g, 'the Task tool');
  const lines = ['---', `name: ${name}`, `description: ${yamlString(description)}`];
  const denied = disallowedTools(meta.permission);
  if (denied.length) lines.push(`disallowedTools: ${denied.join(', ')}`);
  lines.push(`model: ${model}`);
  const color = nearestColor(meta.color);
  if (color) lines.push(`color: ${color}`);
  lines.push('---', '');

  return `${lines.join('\n')}${adaptBody(parts.body.replace(/\r\n/g, '\n'), name, meta.permission)}`;
}

function buildClaudeAgents(agentsDir, agentFiles, options = {}) {
  return agentFiles.map((file) => {
    const content = fs.readFileSync(path.join(agentsDir, file), 'utf8');
    const output = toClaudeAgent(file, content, options);
    return { file, name: file.replace(/\.md$/, ''), content: output, hash: hashText(output) };
  });
}

function hashText(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

function readClaudeFrontmatter(content) {
  const parts = splitAgent(content);
  if (!parts) return null;
  const meta = {};
  for (const raw of parts.yaml.split(/\r?\n/)) {
    const match = raw.match(/^([\w-]+):\s*(.*)$/);
    if (match) meta[match[1]] = unquote(match[2]);
  }
  return meta;
}

function validateClaudeAgent(content) {
  const errors = [];
  const meta = readClaudeFrontmatter(content);
  if (!meta) return ['missing frontmatter'];
  if (!meta.name || !/^[a-z0-9-]+$/.test(meta.name)) errors.push('name must be lowercase letters, digits and hyphens');
  if (!meta.description) errors.push('description is required');
  if (meta.model && !isValidModel(meta.model)) errors.push(`invalid model "${meta.model}"`);
  if (meta.color && !CLAUDE_COLORS[meta.color]) errors.push(`invalid color "${meta.color}"`);
  ['mode', 'permission'].forEach((key) => {
    if (key in meta) errors.push(`OpenCode-only key "${key}" must not be emitted`);
  });
  return errors;
}

module.exports = {
  CLAUDE_MODELS,
  CLAUDE_COLORS,
  resolveClaudeDir,
  isValidModel,
  nearestColor,
  parseFrontmatter,
  disallowedTools,
  toClaudeAgent,
  buildClaudeAgents,
  hashText,
  readClaudeFrontmatter,
  validateClaudeAgent,
};
