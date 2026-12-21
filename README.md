# AIOX Universal

[![npm version](https://img.shields.io/npm/v/aiox-universal.svg)](https://www.npmjs.com/package/aiox-universal)
[![npm downloads](https://img.shields.io/npm/dm/aiox-universal.svg)](https://www.npmjs.com/package/aiox-universal)
[![license](https://img.shields.io/npm/l/aiox-universal.svg)](LICENSE)
[![node](https://img.shields.io/node/v/aiox-universal.svg)](https://nodejs.org)

**13 agentes de IA especializados dentro do [OpenCode](https://opencode.ai) e do [Claude Code](https://claude.com/claude-code).** Orquestrador, dev, arquiteto, QA, pentest, UX, dados — cada um com seu contexto e suas regras. Instalacao global, funciona em qualquer projeto, sem configurar nada por repositorio.

```bash
npm install -g aiox-universal && aiox-global init
```

```text
> opencode
  Crie uma API REST para gerenciar tarefas

  @aiox-master  orquestra
    ├─ @analyst    requisitos
    ├─ @architect  arquitetura
    ├─ @dev        implementacao
    ├─ @qa         testes
    └─ @devops     deploy
```

**Por que isso existe**

- **Um agente por papel**, nao um prompt gigante que tenta fazer tudo. Cada um tem permissao, escopo e tom proprios.
- **Orquestracao de verdade**: `@aiox-master` delega entre os especialistas e consolida o resultado — voce conversa com um agente so.
- **Verificavel**: `aiox-global status` compara o instalado com o pacote e `aiox-global doctor --deep` pergunta ao proprio OpenCode quais agentes ele carregou.

[English](README.en.md) | **Portugues**

> Baseado no [AIOX Framework](https://github.com/SynkraAI/aiox-core) por [SynkraAI](https://github.com/SynkraAI) (Licenca MIT).

---

## O que esta incluso

13 agentes de IA especializados:

| Agente | Nome | Papel | Modo |
|--------|------|-------|------|
| `@aiox-master` | Orion | Orquestrador Mestre | primary |
| `@dev` | Dex | Desenvolvedor Full Stack | subagent |
| `@architect` | Aria | Arquiteta de Sistemas | subagent |
| `@sm` | River | Scrum Master | subagent |
| `@pm` | Morgan | Product Manager | subagent |
| `@po` | Pax | Product Owner | subagent |
| `@qa` | Quinn | Garantia de Qualidade | subagent |
| `@analyst` | Atlas | Analista de Negocios | subagent |
| `@devops` | Gage | Engenheiro DevOps | subagent |
| `@data-engineer` | Dara | Engenheira de Dados | subagent |
| `@ux-design-expert` | Uma | Design UX/UI | subagent |
| `@squad-creator` | Craft | Criador de Squads | subagent |
| `@cybersec` | Kira | Analista de Seguranca | subagent |

## Pre-requisitos

| Componente | Versao Minima | Obrigatorio |
|------------|---------------|-------------|
| Node.js | 18.0.0 | Sim |
| npm | 9.0.0 | Sim |
| Git | Qualquer | Sim |
| Docker | Qualquer | Apenas para Pentest MCP |
| Python | 3.8+ | Apenas para HexStrike |

## Instalacao Rapida

```bash
# 1. Instalar o pacote globalmente
npm install -g aiox-universal

# 2. Instalar os agentes no OpenCode
aiox-global init

# 3. Gerar a configuracao
aiox-global config

# 4. Reiniciar o OpenCode
```

## Claude Code

A partir da 1.7.0 os mesmos 13 agentes funcionam no Claude Code. O `init` instala nos dois quando encontra `~/.claude`; para escolher:

```bash
aiox-global init --target claude      # So Claude Code (~/.claude/agents/)
aiox-global init --target all         # OpenCode + Claude Code
aiox-global init --target opencode    # So OpenCode
aiox-global init --target claude --claude-model sonnet   # Mesmo modelo para todos
```

Ou, sem npm, como plugin do Claude Code:

```text
/plugin marketplace add exdrama23/aiox-universal
/plugin install aiox@aiox-universal
```

Cada agente recebe o modelo do seu papel, para gastar menos tokens:

| Modelo | Agentes |
|--------|---------|
| `opus` | architect |
| `sonnet` | dev, qa, devops, data-engineer, cybersec, ux-design-expert, pm |
| `haiku` | analyst, po, sm, squad-creator |
| `inherit` | aiox-master (usa o modelo da sessao) |

As permissoes viram `disallowedTools` (agentes somente leitura nao recebem `Edit`/`Write`, `bash: deny` remove `Bash`, e so o `cybersec` acessa os MCPs de pentest). No Claude Code um subagente nao chama outro, entao o orquestrador roda como agente principal:

```bash
claude --agent aiox-master
```

## Comandos Disponiveis

```bash
aiox-global init              # Instala agentes em ~/.config/opencode/agents/ (e ~/.claude/agents/ se existir)
aiox-global init --target X   # opencode, claude ou all
aiox-global init --dry-run    # Mostra o que mudaria, sem escrever
aiox-global status            # Compara instalado x pacote (equal/outdated/modified/missing)
aiox-global doctor            # Verifica saude da instalacao
aiox-global doctor --deep     # Pergunta ao OpenCode quais agentes ele carregou
aiox-global logs              # Ultimas linhas do log do OpenCode
aiox-global logs --errors     # Procura plugin/agente/config quebrados no log
aiox-global restore --list    # Lista backups criados pelo init
aiox-global restore           # Restaura o backup mais recente
aiox-global config            # Gera opencode.json com MCPs auto-detectados (desativados por padrao)
aiox-global mcp               # Lista os MCPs e se estao ativos no opencode.json
aiox-global mcp enable X      # Ativa um MCP (carrega as ferramentas; consome contexto)
aiox-global mcp disable X     # Desativa um MCP (tira as ferramentas do contexto)
aiox-global setup-hexstrike   # Instala o servidor MCP do HexStrike AI
aiox-global setup-pentest     # Instala o servidor MCP do Pentest (Docker)
aiox-global list              # Lista agentes instalados
aiox-global uninstall         # Remove agentes AIOX
aiox-global help              # Exibe ajuda
aiox-global --version         # Exibe a versao instalada
```

`status`, `doctor`, `logs` e `restore` aceitam `--json` para uso em CI.

## Configuracao dos MCPs (Opcional)

> Os MCPs de pentest sao registrados **desativados por padrao** pelo `aiox-global config`. O schema de cada ferramenta MCP entra no contexto do modelo a cada turno (o HexStrike tem 100+ ferramentas), entao ative-os apenas quando for usar:
>
> ```bash
> aiox-global mcp enable hexstrike pentest-mcp    # sessao de pentest
> aiox-global mcp disable hexstrike pentest-mcp   # de volta ao codigo
> ```
>
> Somente `@cybersec` tem permissao para as ferramentas `hexstrike_*` e `pentest-mcp_*`; os demais agentes negam esses prefixos explicitamente.

Para o agente de seguranca funcionar com todas as ferramentas, instale os MCPs de seguranca:

```bash
# HexStrike AI (100+ ferramentas de pentest)
aiox-global setup-hexstrike

# Pentest MCP (baseado em Docker)
aiox-global setup-pentest
```

Veja a documentacao completa:
- [Instalacao detalhada](docs/pt/INSTALLATION.md)
- [Configuracao do Docker](docs/pt/DOCKER-SETUP.md)
- [Configuracao do HexStrike](docs/pt/HEXSTRIKE-SETUP.md)
- [Guia dos MCPs](docs/pt/MCP-GUIDE.md)
- [Descricao dos Agentes](docs/pt/AGENTS.md)
- [Guia do Cybersec (Kira)](docs/pt/CYBERSEC.md)
- [Solucao de Problemas](docs/pt/TROUBLESHOOTING.md)

## Uso

Apos a instalacao, reinicie o OpenCode. Voce tera:

- **Tab** para alternar entre `build`, `plan` e `aiox-master`
- **@nome-do-agente** para invocar qualquer subagente (ex: `@dev`, `@cybersec`)
- **aiox-master** orquestra todos os agentes automaticamente

## Exemplo de Fluxo

```
Usuario: "Crie uma API REST para gerenciamento de tarefas"

aiox-master (Orion) orquestra:
  1. @analyst (Atlas) - Analisa requisitos
  2. @architect (Aria) - Define arquitetura
  3. @pm (Morgan) - Cria historias
  4. @sm (River) - Planeja sprints
  5. @dev (Dex) - Implementa codigo
  6. @qa (Quinn) - Testa e revisa
  7. @devops (Gage) - Faz deploy
```

## Atribuicao

Este pacote e baseado no [AIOX Framework](https://github.com/SynkraAI/aiox-core) por [SynkraAI](https://github.com/SynkraAI), licenciado sob a [Licenca MIT](LICENSE).

> Publicado anteriormente como `aiox-opencode-adapter`. Se voce veio de lá: `npm i -g aiox-universal`.

## Licenca

MIT - Veja [LICENSE](LICENSE) para detalhes.
