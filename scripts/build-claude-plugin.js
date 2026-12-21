#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const { buildClaudeAgents } = require('../lib/claudeCode');

const ROOT = path.join(__dirname, '..');
const pkg = require('../package.json');
const AGENTS_DIR = path.join(ROOT, 'agents');
const PLUGIN_DIR = path.join(ROOT, 'claude-plugin');
const PLUGIN_AGENTS_DIR = path.join(PLUGIN_DIR, 'agents');
const PLUGIN_MANIFEST = path.join(PLUGIN_DIR, '.claude-plugin', 'plugin.json');
const MARKETPLACE = path.join(ROOT, '.claude-plugin', 'marketplace.json');

const DESCRIPTION = '13 specialized AIOX agents (orchestrator, dev, QA, architecture, pentest and more) with per-role models: haiku, sonnet and opus.';

function expectedFiles() {
  const agentFiles = fs.readdirSync(AGENTS_DIR).filter((f) => f.endsWith('.md')).sort();
  const files = new Map();

  buildClaudeAgents(AGENTS_DIR, agentFiles).forEach((agent) => {
    files.set(path.join(PLUGIN_AGENTS_DIR, agent.file), agent.content);
  });

  const author = { name: pkg.author };
  files.set(PLUGIN_MANIFEST, `${JSON.stringify({
    name: 'aiox',
    version: pkg.version,
    description: DESCRIPTION,
    author,
    homepage: pkg.homepage,
    repository: pkg.homepage,
    license: pkg.license,
    keywords: ['aiox', 'agents', 'subagents', 'orchestration', 'pentest'],
  }, null, 2)}\n`);

  files.set(MARKETPLACE, `${JSON.stringify({
    name: pkg.name,
    owner: author,
    metadata: { description: DESCRIPTION, version: pkg.version },
    plugins: [
      {
        name: 'aiox',
        source: './claude-plugin',
        description: DESCRIPTION,
        version: pkg.version,
        author,
        homepage: pkg.homepage,
        license: pkg.license,
        category: 'development',
      },
    ],
  }, null, 2)}\n`);

  return files;
}

function staleAgents(files) {
  if (!fs.existsSync(PLUGIN_AGENTS_DIR)) return [];
  return fs.readdirSync(PLUGIN_AGENTS_DIR)
    .map((f) => path.join(PLUGIN_AGENTS_DIR, f))
    .filter((f) => !files.has(f));
}

function rel(file) {
  return path.relative(ROOT, file).replace(/\\/g, '/');
}

function check() {
  const files = expectedFiles();
  const problems = [];
  for (const [file, content] of files) {
    if (!fs.existsSync(file)) problems.push(`missing ${rel(file)}`);
    else if (fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') !== content) problems.push(`outdated ${rel(file)}`);
  }
  staleAgents(files).forEach((file) => problems.push(`stale ${rel(file)}`));
  return problems;
}

function build() {
  const files = expectedFiles();
  staleAgents(files).forEach((file) => fs.unlinkSync(file));
  for (const [file, content] of files) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  }
  return [...files.keys()].map(rel);
}

if (require.main === module) {
  if (process.argv.includes('--check')) {
    const problems = check();
    if (problems.length) {
      console.error('Claude Code plugin is out of date. Run "npm run build:claude".');
      problems.forEach((p) => console.error(`  ${p}`));
      process.exit(1);
    }
    console.log('Claude Code plugin is up to date.');
  } else {
    build().forEach((file) => console.log(`  wrote ${file}`));
  }
}

module.exports = { expectedFiles, check, build };
