const fs = require('fs');
const path = require('path');
const { createSandbox } = require('./helpers/sandbox');
const {
  CLAUDE_MODELS,
  toClaudeAgent,
  buildClaudeAgents,
  validateClaudeAgent,
  readClaudeFrontmatter,
  nearestColor,
  parseFrontmatter,
  disallowedTools,
  resolveClaudeDir,
} = require('../lib/claudeCode');
const plugin = require('../scripts/build-claude-plugin');
const pkg = require('../package.json');

const ROOT = path.join(__dirname, '..');
const AGENTS_DIR = path.join(ROOT, 'agents');
const AGENT_FILES = fs.readdirSync(AGENTS_DIR).filter((f) => f.endsWith('.md')).sort();
const built = buildClaudeAgents(AGENTS_DIR, AGENT_FILES);
const byName = Object.fromEntries(built.map((agent) => [agent.name, agent]));
const meta = (name) => readClaudeFrontmatter(byName[name].content);

describe('Claude Code conversion', () => {
  test.each(AGENT_FILES)('%s converts to a valid Claude Code subagent', (file) => {
    const agent = built.find((a) => a.file === file);
    expect(validateClaudeAgent(agent.content)).toEqual([]);
    expect(meta(agent.name).name).toBe(agent.name);
  });

  test('every packaged agent has a model tier', () => {
    AGENT_FILES.forEach((file) => {
      expect(CLAUDE_MODELS[file.replace(/\.md$/, '')]).toBeDefined();
    });
  });

  test('models follow the role tiers', () => {
    expect(meta('architect').model).toBe('opus');
    expect(meta('dev').model).toBe('sonnet');
    expect(meta('qa').model).toBe('sonnet');
    expect(meta('analyst').model).toBe('haiku');
    expect(meta('aiox-master').model).toBe('inherit');
  });

  test('OpenCode-only keys are not emitted', () => {
    built.forEach((agent) => {
      const head = agent.content.split('\n---\n')[0];
      expect(head).not.toMatch(/^mode:/m);
      expect(head).not.toMatch(/^permission:/m);
      expect(head).not.toMatch(/#[0-9a-f]{6}/i);
    });
  });

  test('read-only agents cannot edit', () => {
    ['qa', 'architect', 'analyst', 'cybersec'].forEach((name) => {
      expect(meta(name).disallowedTools).toContain('Edit');
      expect(meta(name).disallowedTools).toContain('Write');
    });
    expect(meta('dev').disallowedTools).not.toContain('Edit');
  });

  test('bash: deny becomes a disallowed Bash tool', () => {
    expect(meta('analyst').disallowedTools).toContain('Bash');
    expect(meta('pm').disallowedTools).toContain('Bash');
    expect(meta('dev').disallowedTools).not.toContain('Bash');
  });

  test('a deny-by-default shell allowlist is written into the prompt', () => {
    expect(byName.qa.content).toContain('## Shell policy');
    expect(byName.qa.content).toContain('`npm test`');
    expect(byName.dev.content).not.toContain('## Shell policy');
  });

  test('only cybersec keeps the pentest MCP servers', () => {
    built.forEach((agent) => {
      const denied = meta(agent.name).disallowedTools || '';
      if (agent.name === 'cybersec') {
        expect(denied).not.toContain('mcp__hexstrike');
      } else {
        expect(denied).toContain('mcp__hexstrike');
        expect(denied).toContain('mcp__pentest-mcp');
      }
    });
    expect(byName.cybersec.content).toContain('`mcp__hexstrike__*`');
  });

  test('aiox-master delegates with the Task tool and explains the main-agent mode', () => {
    const content = byName['aiox-master'].content;
    expect(content).toContain('Task(subagent_type="dev"');
    expect(content).not.toContain('subagent(agent=');
    expect(content).toContain('claude --agent aiox-master');
    expect(meta('aiox-master').description).toContain('Task tool');
  });

  test('a forced model applies to every agent', () => {
    const forced = buildClaudeAgents(AGENTS_DIR, AGENT_FILES, { model: 'haiku' });
    forced.forEach((agent) => expect(readClaudeFrontmatter(agent.content).model).toBe('haiku'));
  });

  test('invalid input is rejected', () => {
    expect(() => toClaudeAgent('x.md', 'no frontmatter')).toThrow(/frontmatter/);
    expect(() => toClaudeAgent('x.md', '---\nmode: subagent\n---\nbody')).toThrow(/description/);
    expect(() => toClaudeAgent('dev.md', fs.readFileSync(path.join(AGENTS_DIR, 'dev.md'), 'utf8'), { model: 'bad model' })).toThrow(/model/);
  });

  test('conversion is deterministic and uses LF line endings', () => {
    const again = buildClaudeAgents(AGENTS_DIR, AGENT_FILES);
    again.forEach((agent, i) => {
      expect(agent.hash).toBe(built[i].hash);
      expect(agent.content).not.toContain('\r');
    });
  });
});

describe('Claude Code helpers', () => {
  test('nearestColor maps hex colors to Claude Code color names', () => {
    expect(nearestColor('#ff0000')).toBe('red');
    expect(nearestColor('#4CAF50')).toBe('green');
    expect(nearestColor('#2196F3')).toBe('blue');
    expect(nearestColor('nope')).toBeNull();
  });

  test('parseFrontmatter reads scalar and nested permissions', () => {
    const parsed = parseFrontmatter('description: "x"\npermission:\n  edit: deny\n  bash:\n    "*": deny\n    "git log*": allow\n  hexstrike_*: deny');
    expect(parsed.description).toBe('x');
    expect(parsed.permission.edit).toBe('deny');
    expect(parsed.permission.bash).toEqual({ '*': 'deny', 'git log*': 'allow' });
    expect(disallowedTools(parsed.permission)).toEqual(['Edit', 'Write', 'NotebookEdit', 'mcp__hexstrike']);
  });

  test('resolveClaudeDir honours CLAUDE_CONFIG_DIR', () => {
    expect(resolveClaudeDir({ CLAUDE_CONFIG_DIR: path.join(ROOT, 'x') })).toBe(path.join(ROOT, 'x'));
    expect(resolveClaudeDir({ HOME: '/h', USERPROFILE: '' })).toBe(path.join('/h', '.claude'));
  });
});

describe('Claude Code plugin', () => {
  test('committed plugin files match the generator', () => {
    expect(plugin.check()).toEqual([]);
  });

  test('plugin and marketplace versions follow package.json', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'claude-plugin', '.claude-plugin', 'plugin.json'), 'utf8'));
    const marketplace = JSON.parse(fs.readFileSync(path.join(ROOT, '.claude-plugin', 'marketplace.json'), 'utf8'));
    expect(manifest.version).toBe(pkg.version);
    expect(manifest.name).toBe('aiox');
    expect(marketplace.plugins[0].version).toBe(pkg.version);
    expect(marketplace.plugins[0].source).toBe('./claude-plugin');
  });

  test('the plugin does not ship the OpenCode agents directory', () => {
    const pluginAgents = fs.readdirSync(path.join(ROOT, 'claude-plugin', 'agents'));
    pluginAgents.forEach((file) => {
      const content = fs.readFileSync(path.join(ROOT, 'claude-plugin', 'agents', file), 'utf8');
      expect(validateClaudeAgent(content)).toEqual([]);
    });
    expect(pluginAgents.sort()).toEqual(AGENT_FILES);
  });
});

describe('CLI --target claude', () => {
  const sandbox = createSandbox('claude');

  test('init --target claude writes only Claude Code agents', () => {
    const output = sandbox.run('init --target claude');
    expect(output).toContain('Installing AIOX agents for Claude Code');
    expect(output).not.toContain('Installing AIOX agents globally for OpenCode');
    AGENT_FILES.forEach((file) => {
      expect(fs.existsSync(path.join(sandbox.claudeAgentsDir, file))).toBe(true);
    });
    expect(fs.existsSync(path.join(sandbox.agentsDir, 'dev.md'))).toBe(false);
  });

  test('installed files are identical to the plugin agents', () => {
    AGENT_FILES.forEach((file) => {
      const installed = fs.readFileSync(path.join(sandbox.claudeAgentsDir, file), 'utf8');
      const shipped = fs.readFileSync(path.join(ROOT, 'claude-plugin', 'agents', file), 'utf8').replace(/\r\n/g, '\n');
      expect(installed).toBe(shipped);
    });
  });

  test('default target includes Claude Code once ~/.claude exists', () => {
    const output = sandbox.run('init --dry-run');
    expect(output).toContain(sandbox.agentsDir);
    expect(output).toContain(sandbox.claudeAgentsDir);
    expect(output).toContain('All 13 Claude Code agents already match the package');
  });

  test('a fresh home without ~/.claude stays OpenCode-only', () => {
    const fresh = createSandbox('claude-fresh');
    const output = fresh.run('init');
    expect(output).toContain('Installing AIOX agents globally for OpenCode');
    expect(output).not.toContain('Claude Code');
    expect(fs.existsSync(fresh.claudeAgentsDir)).toBe(false);
  });

  test('status, list and doctor report the Claude Code install', () => {
    const status = JSON.parse(sandbox.run('status --json'));
    expect(status.claude.summary.equal).toBe(13);
    expect(sandbox.run('list')).toContain('Claude Code agents');
    expect(sandbox.run('doctor')).toContain('Claude Code: all 13 AIOX agents installed');
  });

  test('--claude-model forces a model and rejects junk', () => {
    sandbox.run('init --target claude --claude-model=haiku --no-backup');
    const content = fs.readFileSync(path.join(sandbox.claudeAgentsDir, 'architect.md'), 'utf8');
    expect(content).toMatch(/^model: haiku$/m);
    const bad = sandbox.runResult('init --target claude --claude-model "bad model"');
    expect(bad.code).toBe(1);
    sandbox.run('init --target claude --no-backup');
  });

  test('unknown targets fail with exit code 1', () => {
    const result = sandbox.runResult('init --target vscode');
    expect(result.code).toBe(1);
    expect(result.output).toContain('Unknown target');
  });

  test('preset --target claude installs only the preset agents', () => {
    const other = createSandbox('claude-preset');
    other.run('preset minimal --target claude');
    expect(fs.readdirSync(other.claudeAgentsDir).sort()).toEqual(['dev.md', 'qa.md']);
  });

  test('uninstall removes generated agents and keeps user agents', () => {
    const mine = path.join(sandbox.claudeAgentsDir, 'explorer.md');
    fs.writeFileSync(mine, '---\nname: explorer\ndescription: "mine"\n---\n');
    const output = sandbox.run('uninstall --target claude');
    expect(output).toContain('Removed 13/13 Claude Code agents');
    expect(fs.existsSync(mine)).toBe(true);
    expect(fs.existsSync(path.join(sandbox.claudeAgentsDir, 'dev.md'))).toBe(false);
  });

  test('uninstall keeps a same-named agent it did not write', () => {
    const other = createSandbox('claude-keep');
    fs.mkdirSync(other.claudeAgentsDir, { recursive: true });
    const mine = path.join(other.claudeAgentsDir, 'dev.md');
    fs.writeFileSync(mine, '---\nname: dev\ndescription: "my own dev"\n---\n');
    const output = other.run('uninstall --target claude');
    expect(output).toContain('Kept dev.md');
    expect(fs.existsSync(mine)).toBe(true);
  });
});
