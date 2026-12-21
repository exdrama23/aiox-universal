# AIOX Universal

[![npm version](https://img.shields.io/npm/v/aiox-universal.svg)](https://www.npmjs.com/package/aiox-universal)
[![npm downloads](https://img.shields.io/npm/dm/aiox-universal.svg)](https://www.npmjs.com/package/aiox-universal)
[![license](https://img.shields.io/npm/l/aiox-universal.svg)](LICENSE)
[![node](https://img.shields.io/node/v/aiox-universal.svg)](https://nodejs.org)

**13 specialized AI agents inside [OpenCode](https://opencode.ai) and [Claude Code](https://claude.com/claude-code).** Orchestrator, developer, architect, QA, pentest, UX, data — each with its own context and rules. Installed globally, works in any project, no per-repository setup.

```bash
npm install -g aiox-universal && aiox-global init
```

```text
> opencode
  Build a REST API to manage tasks

  @aiox-master  orchestrates
    ├─ @analyst    requirements
    ├─ @architect  architecture
    ├─ @dev        implementation
    ├─ @qa         tests
    └─ @devops     deploy
```

**Why it exists**

- **One agent per role**, not one giant prompt trying to do everything. Each has its own permissions, scope and tone.
- **Real orchestration**: `@aiox-master` delegates across specialists and consolidates the result — you talk to a single agent.
- **Verifiable**: `aiox-global status` compares what is installed with the package, and `aiox-global doctor --deep` asks OpenCode itself which agents it loaded.

**English** | [Portugues](README.md)

> Based on the [AIOX Framework](https://github.com/SynkraAI/aiox-core) by [SynkraAI](https://github.com/SynkraAI) (MIT License).

---

## What's Included

13 specialized AI agents:

| Agent | Name | Role | Mode |
|-------|------|------|------|
| `@aiox-master` | Orion | Master Orchestrator | primary |
| `@dev` | Dex | Full Stack Developer | subagent |
| `@architect` | Aria | System Architect | subagent |
| `@sm` | River | Scrum Master | subagent |
| `@pm` | Morgan | Product Manager | subagent |
| `@po` | Pax | Product Owner | subagent |
| `@qa` | Quinn | Quality Assurance | subagent |
| `@analyst` | Atlas | Business Analyst | subagent |
| `@devops` | Gage | DevOps Engineer | subagent |
| `@data-engineer` | Dara | Data Engineer | subagent |
| `@ux-design-expert` | Uma | UX/UI Designer | subagent |
| `@squad-creator` | Craft | Squad Creator | subagent |
| `@cybersec` | Kira | Security Analyst | subagent |

## Prerequisites

| Component | Minimum Version | Required |
|-----------|-----------------|----------|
| Node.js | 18.0.0 | Yes |
| npm | 9.0.0 | Yes |
| Git | Any | Yes |
| Docker | Any | Only for Pentest MCP |
| Python | 3.8+ | Only for HexStrike |

## Quick Start

```bash
# 1. Install the package globally
npm install -g aiox-universal

# 2. Install agents to OpenCode
aiox-global init

# 3. Generate configuration
aiox-global config

# 4. Restart OpenCode
```

## Claude Code

Since 1.7.0 the same 13 agents run in Claude Code. `init` installs to both when it finds `~/.claude`; to choose:

```bash
aiox-global init --target claude      # Claude Code only (~/.claude/agents/)
aiox-global init --target all         # OpenCode + Claude Code
aiox-global init --target opencode    # OpenCode only
aiox-global init --target claude --claude-model sonnet   # One model for every agent
```

Or, without npm, as a Claude Code plugin:

```text
/plugin marketplace add exdrama23/aiox-universal
/plugin install aiox@aiox-universal
```

Each agent gets the model that fits its role, to save tokens:

| Model | Agents |
|-------|--------|
| `opus` | architect |
| `sonnet` | dev, qa, devops, data-engineer, cybersec, ux-design-expert, pm |
| `haiku` | analyst, po, sm, squad-creator |
| `inherit` | aiox-master (uses the session model) |

Permissions become `disallowedTools` (read-only agents get no `Edit`/`Write`, `bash: deny` removes `Bash`, and only `cybersec` can reach the pentest MCPs). In Claude Code a subagent cannot call another one, so the orchestrator runs as the main agent:

```bash
claude --agent aiox-master
```

## Available Commands

```bash
aiox-global init              # Install agents to ~/.config/opencode/agents/ (and ~/.claude/agents/ if present)
aiox-global init --target X   # opencode, claude or all
aiox-global init --dry-run    # Show what would change, write nothing
aiox-global status            # Compare installed vs package (equal/outdated/modified/missing)
aiox-global doctor            # Check installation health
aiox-global doctor --deep     # Ask OpenCode which agents it actually loaded
aiox-global logs              # Tail the OpenCode log
aiox-global logs --errors     # Scan the log for broken plugins/agents/config
aiox-global restore --list    # List backups created by init
aiox-global restore           # Restore the most recent backup
aiox-global config            # Generate opencode.json with auto-detected MCPs (disabled by default)
aiox-global mcp               # List MCP servers and whether they are enabled
aiox-global mcp enable X      # Enable an MCP (loads its tools; costs context)
aiox-global mcp disable X     # Disable an MCP (drops its tools from context)
aiox-global setup-hexstrike   # Install HexStrike AI MCP server
aiox-global setup-pentest     # Install Pentest MCP server (Docker)
aiox-global list              # List installed agents
aiox-global uninstall         # Remove AIOX agents
aiox-global help              # Show help
aiox-global --version         # Show installed version
```

`status`, `doctor`, `logs` and `restore` accept `--json` for CI use.

## MCP Configuration (Optional)

> The pentest MCPs are registered **disabled by default** by `aiox-global config`. Every MCP tool schema is injected into the model context on every turn (HexStrike has 100+ tools), so enable them only when you are going to use them:
>
> ```bash
> aiox-global mcp enable hexstrike pentest-mcp    # pentest session
> aiox-global mcp disable hexstrike pentest-mcp   # back to coding
> ```
>
> Only `@cybersec` is allowed to call `hexstrike_*` and `pentest-mcp_*` tools; every other agent explicitly denies those prefixes.

For the security agent to work with all tools, install the security MCPs:

```bash
# HexStrike AI (100+ pentesting tools)
aiox-global setup-hexstrike

# Pentest MCP (Docker-based)
aiox-global setup-pentest
```

See full documentation:
- [Detailed Installation](docs/en/INSTALLATION.md)
- [Docker Setup](docs/en/DOCKER-SETUP.md)
- [HexStrike Setup](docs/en/HEXSTRIKE-SETUP.md)
- [MCP Guide](docs/en/MCP-GUIDE.md)
- [Agent Descriptions](docs/en/AGENTS.md)
- [Cybersec Guide (Kira)](docs/en/CYBERSEC.md)
- [Troubleshooting](docs/en/TROUBLESHOOTING.md)

## Usage

After installation, restart OpenCode. You will have:

- **Tab** to switch between `build`, `plan`, and `aiox-master`
- **@agent-name** to invoke any subagent (e.g., `@dev`, `@cybersec`)
- **aiox-master** orchestrates all agents automatically

## Example Workflow

```
User: "Create a REST API for task management"

aiox-master (Orion) orchestrates:
  1. @analyst (Atlas) - Analyzes requirements
  2. @architect (Aria) - Defines architecture
  3. @pm (Morgan) - Creates user stories
  4. @sm (River) - Plans sprints
  5. @dev (Dex) - Implements code
  6. @qa (Quinn) - Tests and reviews
  7. @devops (Gage) - Deploys
```

## Attribution

This package is based on the [AIOX Framework](https://github.com/SynkraAI/aiox-core) by [SynkraAI](https://github.com/SynkraAI), licensed under the [MIT License](LICENSE).

> Previously published as `aiox-opencode-adapter`. Coming from there? `npm i -g aiox-universal`.

## License

MIT - See [LICENSE](LICENSE) for details.
