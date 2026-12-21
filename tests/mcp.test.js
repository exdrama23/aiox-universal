/**
 * Tests for the 1.6.0 MCP changes: security MCPs are registered disabled by
 * default (tool schemas cost context every turn), `aiox-global mcp` toggles
 * them, and only `@cybersec` keeps permission for their tools.
 */
const fs = require('fs');
const path = require('path');
const { createSandbox } = require('./helpers/sandbox');
const { mcpEnabledMap, setMcpEnabled, mcpEnabledState } = require('../lib/opencodeCompat');

const AGENTS_DIR = path.join(__dirname, '..', 'agents');
const DENY_AGENTS = fs
  .readdirSync(AGENTS_DIR)
  .filter((f) => f.endsWith('.md') && f !== 'cybersec.md');

function readJsonFromStart(output) {
  const start = output.indexOf('{');
  const end = output.lastIndexOf('}');
  return JSON.parse(output.slice(start, end + 1));
}

function withFakeHexstrike(sandbox) {
  // The CLI resolves the home from USERPROFILE (Windows) / HOME (Unix); both
  // point at the sandbox home when the command runs.
  const dir = path.join(sandbox.home, 'hexstrike-ai');
  fs.mkdirSync(path.join(dir, 'hexstrike-env', 'Scripts'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'hexstrike-env', 'bin'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'hexstrike_mcp.py'), '');
  fs.writeFileSync(path.join(dir, 'hexstrike-env', 'Scripts', 'python.exe'), '');
  fs.writeFileSync(path.join(dir, 'hexstrike-env', 'bin', 'python3'), '');
}

function writeConfig(sandbox, config) {
  fs.mkdirSync(sandbox.configDir, { recursive: true });
  fs.writeFileSync(sandbox.configPath, JSON.stringify(config, null, 2));
}

function readConfig(sandbox) {
  return JSON.parse(fs.readFileSync(sandbox.configPath, 'utf8'));
}

function v2Config(servers) {
  return { default_agent: 'aiox-master', mcp: { servers } };
}

function v1Config(servers) {
  return { default_agent: 'aiox-master', mcp: servers };
}

describe('mcp state helpers', () => {
  test('reads both the V2 disabled flag and the V1 enabled flag', () => {
    expect(mcpEnabledState({ disabled: true })).toBe(false);
    expect(mcpEnabledState({ disabled: false })).toBe(true);
    expect(mcpEnabledState({ enabled: false })).toBe(false);
    expect(mcpEnabledState({ enabled: true })).toBe(true);
    expect(mcpEnabledState({})).toBe(true);
  });

  test('maps servers from either config shape', () => {
    const v2 = mcpEnabledMap(v2Config({ hexstrike: { disabled: true }, docs: { disabled: false } }));
    expect(v2).toEqual({ hexstrike: false, docs: true });

    const v1 = mcpEnabledMap(v1Config({ hexstrike: { enabled: false }, docs: { enabled: true } }));
    expect(v1).toEqual({ hexstrike: false, docs: true });
  });

  test('toggles keep the shape of the config file', () => {
    const v2 = v2Config({ hexstrike: { disabled: true } });
    expect(setMcpEnabled(v2, 'hexstrike', true)).toBe(true);
    expect(v2.mcp.servers.hexstrike).toEqual({ disabled: false });
    expect('enabled' in v2.mcp.servers.hexstrike).toBe(false);

    const v1 = v1Config({ hexstrike: { enabled: true } });
    expect(setMcpEnabled(v1, 'hexstrike', false)).toBe(true);
    expect(v1.mcp.hexstrike).toEqual({ enabled: false });
    expect('disabled' in v1.mcp.hexstrike).toBe(false);
  });

  test('returns false for an unknown server', () => {
    expect(setMcpEnabled(v2Config({ hexstrike: { disabled: true } }), 'nope', true)).toBe(false);
  });
});

describe('aiox-global mcp', () => {
  test('lists servers with their state and how to enable', () => {
    const sandbox = createSandbox('mcp-list');
    writeConfig(
      sandbox,
      v2Config({
        hexstrike: { type: 'local', command: ['x'], disabled: true },
        'pentest-mcp': { type: 'local', command: ['y'], disabled: false },
      })
    );

    const output = sandbox.run('mcp');

    expect(output).toContain('MCP servers in');
    expect(output).toMatch(/disabled\s+hexstrike/);
    expect(output).toMatch(/enabled\s+pentest-mcp/);
    expect(output).toContain('aiox-global mcp enable hexstrike');
  });

  test('enable/disable edit the V2 `disabled` flag and keep the shape', () => {
    const sandbox = createSandbox('mcp-v2');
    writeConfig(
      sandbox,
      v2Config({ hexstrike: { type: 'local', command: ['x'], disabled: true } })
    );

    const enabled = sandbox.runResult('mcp enable hexstrike');
    expect(enabled.code).toBe(0);
    expect(enabled.output).toContain('hexstrike: enabled');
    let config = readConfig(sandbox);
    expect(config.mcp.servers.hexstrike.disabled).toBe(false);
    expect(config.mcp.hexstrike).toBeUndefined();
    expect('enabled' in config.mcp.servers.hexstrike).toBe(false);

    const disabled = sandbox.runResult('mcp disable hexstrike');
    expect(disabled.code).toBe(0);
    config = readConfig(sandbox);
    expect(config.mcp.servers.hexstrike.disabled).toBe(true);
  });

  test('enable edits the V1 `enabled` flag', () => {
    const sandbox = createSandbox('mcp-v1');
    writeConfig(
      sandbox,
      v1Config({ hexstrike: { type: 'local', command: ['x'], enabled: false } })
    );

    const result = sandbox.runResult('mcp enable hexstrike');
    expect(result.code).toBe(0);
    const config = readConfig(sandbox);
    expect(config.mcp.hexstrike.enabled).toBe(true);
    expect('disabled' in config.mcp.hexstrike).toBe(false);
  });

  test('accepts several names at once', () => {
    const sandbox = createSandbox('mcp-multi');
    writeConfig(
      sandbox,
      v2Config({
        hexstrike: { disabled: false },
        'pentest-mcp': { disabled: false },
      })
    );

    const result = sandbox.runResult('mcp disable hexstrike pentest-mcp');
    expect(result.code).toBe(0);
    const config = readConfig(sandbox);
    expect(config.mcp.servers.hexstrike.disabled).toBe(true);
    expect(config.mcp.servers['pentest-mcp'].disabled).toBe(true);
  });

  test('unknown MCP fails with exit 1 and leaves the file untouched', () => {
    const sandbox = createSandbox('mcp-unknown');
    const before = JSON.stringify(v2Config({ hexstrike: { disabled: true } }), null, 2);
    writeConfig(sandbox, JSON.parse(before));

    const result = sandbox.runResult('mcp enable nope');

    expect(result.code).toBe(1);
    expect(result.output).toContain('Unknown MCP: nope');
    expect(fs.readFileSync(sandbox.configPath, 'utf8')).toBe(before);
  });

  test('fails clearly when there is no opencode.json', () => {
    const sandbox = createSandbox('mcp-missing');
    const result = sandbox.runResult('mcp');

    expect(result.code).toBe(1);
    expect(result.output).toContain('No opencode.json at');
    expect(result.output).toContain('aiox-global config');
  });

  test('doctor and status report the MCP state', () => {
    const sandbox = createSandbox('mcp-report');
    fs.mkdirSync(sandbox.agentsDir, { recursive: true });
    writeConfig(
      sandbox,
      v2Config({
        hexstrike: { type: 'local', command: ['x'], disabled: true },
        'pentest-mcp': { type: 'local', command: ['y'], disabled: true },
      })
    );

    const doctor = readJsonFromStart(sandbox.run('doctor --json'));
    const labels = doctor.checks.map((check) => check.label).join('\n');
    expect(labels).toContain('MCPs configured: hexstrike (disabled), pentest-mcp (disabled)');

    const status = sandbox.run('status');
    expect(status).toContain('MCPs: hexstrike (disabled), pentest-mcp (disabled)');
  });
});

describe('config defaults', () => {
  test('registers hexstrike disabled by default (V2)', () => {
    const sandbox = createSandbox('cfg-default');
    withFakeHexstrike(sandbox);

    const output = sandbox.run('config --v2');
    const config = readConfig(sandbox);

    expect(output).toContain('HexStrike MCP configured');
    expect(output).toContain('disabled by default');
    expect(config.mcp.servers.hexstrike.disabled).toBe(true);
    expect('enabled' in config.mcp.servers.hexstrike).toBe(false);
  });

  test('registers hexstrike disabled by default (V1)', () => {
    const sandbox = createSandbox('cfg-default-v1');
    withFakeHexstrike(sandbox);

    sandbox.run('config --v1');
    const config = readConfig(sandbox);

    expect(config.mcp.hexstrike.enabled).toBe(false);
    expect('disabled' in config.mcp.hexstrike).toBe(false);
  });

  test('preserves an MCP the user already enabled', () => {
    const sandbox = createSandbox('cfg-keep');
    withFakeHexstrike(sandbox);
    writeConfig(
      sandbox,
      v2Config({
        hexstrike: { type: 'local', command: ['x'], disabled: false },
      })
    );

    const output = sandbox.run('config --v2');
    const config = readConfig(sandbox);

    expect(output).toContain('enabled)');
    expect(config.mcp.servers.hexstrike.disabled).toBe(false);
  });
});

describe('agent permissions', () => {
  test('only cybersec is allowed to call the pentest MCP tools', () => {
    const files = fs.readdirSync(AGENTS_DIR).filter((f) => f.endsWith('.md'));
    expect(DENY_AGENTS.length).toBe(files.length - 1);

    for (const file of DENY_AGENTS) {
      const frontmatter = fs.readFileSync(path.join(AGENTS_DIR, file), 'utf8').split('---')[1];
      expect(frontmatter).toMatch(/^\s*hexstrike_\*: deny$/m);
      expect(frontmatter).toMatch(/^\s*pentest-mcp_\*: deny$/m);
    }

    const cybersec = fs.readFileSync(path.join(AGENTS_DIR, 'cybersec.md'), 'utf8').split('---')[1];
    expect(cybersec).toMatch(/^\s*hexstrike_\*: allow$/m);
    expect(cybersec).toMatch(/^\s*pentest-mcp_\*: allow$/m);
  });
});
