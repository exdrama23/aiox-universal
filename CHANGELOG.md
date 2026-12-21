# Changelog

Todas as mudancas notaveis neste projeto serao documentadas neste arquivo.

O formato e baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.0.0/),
e este projeto adere ao [Semantic Versioning](https://semver.org/lang/pt-BR/).

## [1.7.0] - 2026-12-21

### Adicionado
- **Suporte ao Claude Code.** Os 13 agentes passam a ser instalados tambem em `~/.claude/agents/`, convertidos para o formato de subagente do Claude Code (`name`, `description`, `disallowedTools`, `model`, `color`). A fonte continua sendo `agents/*.md`; o conversor fica em `lib/claudeCode.js`
- `--target opencode|claude|all` em `init`, `preset` e `uninstall`. Sem a flag, o `init` instala no OpenCode e, se `~/.claude` (ou `CLAUDE_CONFIG_DIR`) existir, tambem no Claude Code
- Modelo por papel no Claude Code: `opus` para o architect; `sonnet` para dev, qa, devops, data-engineer, cybersec, ux-design-expert e pm; `haiku` para analyst, po, sm e squad-creator; `inherit` para o aiox-master. `--claude-model <modelo>` forca um modelo unico
- Plugin do Claude Code: marketplace em `.claude-plugin/marketplace.json` e plugin `aiox` em `claude-plugin/` (`/plugin marketplace add exdrama23/aiox-universal`). Os arquivos sao gerados por `npm run build:claude` e verificados por `npm run check:claude`, que agora roda no `prepublishOnly`
- `status`, `list` e `doctor` mostram o estado da instalacao do Claude Code (`status --json` ganha o campo `claude`)
- Backup antes de sobrescrever em `~/.aiox/backups-claude/` e manifesto em `~/.aiox/claude-manifest.json`
- Testes novos para conversao, plugin e CLI com `--target claude`

### Conversao de permissoes
- `edit: deny` vira `disallowedTools: Edit, Write, NotebookEdit`; `bash: deny` vira `Bash`; `hexstrike_*`/`pentest-mcp_*: deny` viram `mcp__hexstrike`/`mcp__pentest-mcp` (somente o `cybersec` mantem acesso)
- Listas de bash com `"*": deny` (architect, qa) viram uma secao `Shell policy` no prompt, porque o Claude Code nao tem permissao de bash por subagente
- O `aiox-master` passa a delegar com a ferramenta `Task` e deve rodar como agente principal (`claude --agent aiox-master`), ja que subagentes nao chamam outros subagentes no Claude Code

### Alterado
- `uninstall` sem `--target` remove dos dois destinos. No Claude Code so apaga arquivos escritos pelo `aiox-global` (manifesto ou conteudo identico ao gerado); um `dev.md` proprio do usuario e mantido
- O sandbox dos testes isola `CLAUDE_CONFIG_DIR`, para nunca tocar o `~/.claude` real

### Atualizando de versoes anteriores
- Nada muda no OpenCode. Rode `aiox-global init` para instalar tambem no Claude Code (ou `--target opencode` para nao instalar)

## [1.6.0] - 2026-12-21

### Alterado
- Os MCPs de pentest (`hexstrike`, `pentest-mcp`) passam a ser registrados **desativados por padrao** pelo `aiox-global config` (`"disabled": true` no V2, `"enabled": false` no V1). O catalogo de cada MCP entra no contexto do modelo em todo turno; o HexStrike sozinho tem 100+ ferramentas. Um estado ja definido no `opencode.json` e **preservado** ao regenerar a config, entao nenhuma instalacao existente muda sozinha
- Somente `@cybersec` mantem permissao para as ferramentas MCP (`hexstrike_*`, `pentest-mcp_*`). Os outros 12 agentes declaram `deny` para esses prefixos (o template tambem), de modo que ativar um MCP nao entrega as ferramentas ao `aiox-master`, `dev`, `architect` etc.
- `doctor`: MCPs desativados nao geram mais o aviso "will fail to connect". O check passa a mostrar `HexStrike MCP disabled in config` / `Pentest MCP disabled in config` e o estado na linha `MCPs configured: hexstrike (disabled), ...`
- `status`: a linha de config mostra o estado (`MCPs: hexstrike (disabled), pentest-mcp (disabled)`)

### Adicionado
- `aiox-global mcp` lista os MCPs do `opencode.json` e se estao ativos
- `aiox-global mcp enable <nome>...` / `aiox-global mcp disable <nome>...` liga e desliga um ou mais MCPs respeitando o formato do arquivo (V1 `enabled` ou V2 `disabled`)
- 15 testes novos para o comando, para o default do `config`, para a preservacao de estado e para as permissoes dos agentes (210 no total)

### Atualizando de versoes anteriores
- `aiox-global init` atualiza os arquivos `.md` com as novas permissoes
- Se voce ja tinha os MCPs ativos no `opencode.json`, nada muda sozinho: rode `aiox-global mcp disable hexstrike pentest-mcp` para sair do modo pentest e reinicie o OpenCode. A config atual nao e reescrita pelo `init`
- Para ativar apenas durante um pentest: `aiox-global mcp enable hexstrike pentest-mcp` (e `disable` ao voltar a codar)

## [1.5.3] - 2026-11-26

### Alterado
- `description` do pacote agora fala de beneficio e e bilingue (EN + PT), em vez de repetir o nome do framework. E o texto que aparece na busca do npm
- `keywords` passaram de 11 para 17 termos, priorizando o que as pessoas realmente buscam (`opencode-agents`, `opencode-config`, `ai-agents`, `ai-coding`, `developer-tools`, `mcp`, `claude-code`, `cursor`, `llm`) no lugar de termos de marca (`synkra`, `universal`, `framework`)

### Documentacao
- Topo dos READMEs (PT e EN) reescrito: proposta de valor em uma linha, instalacao em um comando, bloco de demo da orquestracao e tres motivos objetivos para usar. O restante do documento nao mudou
- Nota sobre o rename (`aiox-opencode-adapter`) movida para a secao de atribuicao

### Nota
- Sem mudanca de comportamento: apenas metadados e documentacao. 195 testes e `validate-agents` seguem verdes

## [1.5.2] - 2026-11-26

### Corrigido
- `doctor --deep` acusava `OpenCode did NOT load: aiox-master, dev, ...` de forma **intermitente**, mesmo com a instalacao saudavel. `opencode debug agents` pode devolver uma lista truncada (sem os agentes embutidos `build`/`plan`) ou apenas os embutidos quando o servidor esta ocupado. Agora, quando a consulta pede os agentes que instalamos, uma resposta que nao contenha **nenhum** deles e tratada como falha de consulta: `loadedAgents` tenta novamente e o doctor avisa "Could not query the OpenCode runtime" em vez de reprovar os 13 agentes. O sintoma era pior que o bug: um pipeline vermelho aleatorio ensina a ignorar o check (medido em ~1 falha a cada 8 execucoes antes, 10/10 verdes depois)
- **Supply chain score (Socket: 69)**: o pacote registrava duas categorias de alerta que nao tem nada a ver com a funcionalidade e que assustam quem le a pagina antes de instalar
- removido o `postinstall` (`echo` de uma dica que ja aparece no `--help` e no README). `Install scripts` e a categoria mais vigiada do Socket porque e por ali que pacotes maliciosos executam payloads na instalacao
- `tcpProbe` deixou de montar JavaScript em string e passar para `node -e`; agora executa `scripts/tcp-probe.js` com argv. Comportamento identico (`true`/`false`/`null`), sem execucao de codigo gerado em runtime

### Adicionado
- `scripts/tcp-probe.js` (helper standalone, incluido no tarball e no guard de release)

### Nota
- Os alertas restantes (`Shell access`, `Network access`, `Environment variable access`, `Filesystem access`, `URL strings`) sao o proprio produto de um instalador de CLI e nao podem ser removidos sem descaracterizar a biblioteca. Para comparar: `pm2`, que tambem spawna shell, fica na mesma faixa

## [1.5.1] - 2026-11-25

### Corrigido
- `doctor`: `Pentest MCP container found` era falso positivo. `docker ps -a` prova apenas que o container existe; o config usa `docker exec -i pentest-mcp`, que falha com o container parado. Agora o check distingue `running` / `exited` / ausente e, quando parado, mostra o comando para iniciar (`docker start pentest-mcp`)
- `doctor`: `HexStrike AI installed` era apenas a existencia do arquivo `hexstrike_mcp.py`; agora tambem testa se o servidor responde em `host:porta` extraidos do proprio config (`--server http://localhost:8888`), com TCP probe de 1s e mensagem acionavel quando nao responde

### Alterado
- Pacote renomeado de `aiox-opencode-adapter` para `aiox-universal` (mesma versao 1.5.1)
- O binario `aiox-global` continua igual e agora tambem esta disponivel como `aiox-universal`
- `npm i -g aiox-opencode-adapter` nao recebe mais atualizacoes (o pacote antigo sera deprecated)

### Adicionado
- `lib/opencodeRuntime.js`: `dockerContainerState`, `tcpProbe` e `mcpServerTarget`
- `AIOX_CACHE_DIR` para redirecionar o cache de atualizacao (testes nao escrevem mais em `~/.aiox/cache` real)
- Testes de identidade do pacote: nome publicado, os dois bins no mesmo entrypoint, URL do registry derivada do `package.json` e cache invalido apos troca de nome
- 16 testes novos (`dockerContainerState`, `mcpServerTarget`, `tcpProbe`, identidade do pacote), 188 no total

## [1.5.0] - 2026-11-25

### Adicionado
- `aiox-global status` (alias `diff`): compara cada agente instalado com o do pacote e classifica como `equal`, `outdated`, `modified` (editado localmente), `differs` ou `missing`; mostra o shape da config (V1/V2), `default_agent`, MCPs e plugin. Exit code 1 quando ha agente faltando/desatualizado ou config invalida
- `aiox-global doctor --deep`: pergunta ao runtime (`opencode debug agents`) quais agentes ele **realmente carregou** e compara com os 13 esperados, alem de varrer o log por `agent file skipped`, `failed to load plugin` e `SchemaError`. Erros anteriores ao ultimo `init` sao ignorados como historico
- `aiox-global logs [-n N] [--errors]`: tail do log do OpenCode lendo apenas os ultimos 256 KB (o log chega a dezenas de MB); `--errors` filtra falhas de plugin/agente/config
- `aiox-global init --dry-run`: mostra exatamente quais agentes mudariam, sem escrever nada
- `aiox-global restore [--list] [--id <id>]`: `init` agora faz backup dos agentes em `~/.aiox/backups/<timestamp>/` antes de sobrescrever, e `restore` volta para o mais recente (ou um id especifico)
- `--json` em `status`, `doctor`, `logs` e `restore`, com exit codes utilizaveis em CI
- `~/.aiox/installed-manifest.json`: hashes gravados pelo `init`, o que permite separar "o pacote avancou" de "voce editou o arquivo"
- `lib/installedState.js` e `lib/opencodeRuntime.js`
- 19 testes novos (`tests/commands.test.js`) usando um `opencode` falso via `AIOX_OPENCODE_BIN`

### Alterado
- `init` faz backup automatico antes de sobrescrever agentes; use `--no-backup` para desativar
- `doctor` agora termina com um veredito (`all checks passed`, `N failure(s)`) e sai com codigo 1 quando ha falha

### Corrigido
- **Windows**: `resolveOpencodeDir` preferia `%APPDATA%\opencode` e, numa maquina sem config previa, instalava os agentes num diretorio que o OpenCode 2.4.1 nunca le (ele usa `$HOME/.config/opencode`). A ordem agora e `OPENCODE_CONFIG_DIR` -> `XDG_CONFIG_HOME` -> `~/.config/opencode` -> `%APPDATA%` -> `%LOCALAPPDATA%`
- `resolveOpencodeDir` aceita `{ env, homedir, platform }` para ser testavel (o Jest substitui `os.homedir()` por um valor fixo)

## [1.4.3] - 2026-11-25

### Corrigido
- `aiox-global update`: consulta o registry por HTTPS direto em vez de spawnar `npm view`; o comando caiu de ~9 s para ~0,6 s e o `prepublishOnly` deixou de depender de um subprocesso npm
- `update` comparava versoes por igualdade de string; agora usa comparacao semver numerica (`1.10.0` > `1.9.9`)
- `bin/update-checker.js`: uma consulta que falhava gravava `latestVersion: undefined` no cache de 24 h e escondia o aviso de atualizacao; agora falhas nao sao cacheadas
- `bin/update-checker.js`: timeout de 3 s na consulta (antes podia segurar o boot do CLI indefinidamente)
- `package.json`: `repository.url` normalizado para `git+https://...git` (eliminava o warning `npm auto-corrected some errors` em todo publish)

### Adicionado
- `tests/release.test.js`: guard do campo `files` e verificacao do conteudo real do tarball (`npm pack --dry-run --json`), garantindo que `plugins/`, `scripts/`, `lib/`, `templates/` e os 13 agentes sempre sejam publicados
- Teste de `update` offline: registry inalcancavel deve falhar rapido e com mensagem clara
- `AIOX_REGISTRY_URL` para apontar a consulta de versao a um mirror ou a um registry de teste

## [1.4.2] - 2026-11-25

### Adicionado
- Suporte nativo ao OpenCode 2.4.1: `mcp` convertido para o formato V2 `mcp.servers` (`disabled` + `timeout.catalog/execution`)
- `lib/opencodeCompat.js`: `convertMcpV1ToV2`, `convertMcpV2ToV1`, `normalizeMcp`, `convertPluginV1ToV2`, `convertPluginV2ToV1`, `normalizePlugins`, `normalizeAgentV1/V2` e `dropRedundantAgentPermissions`
- Plugin `aiox-update` portado para a API de plugins V2 (`{ id, setup }`) mantendo o entrypoint legado `server()` para OpenCode 1.18.29+
- Parte TUI do plugin (`plugins/aiox-update/tui.js`) para exibir o toast de nova versao no OpenCode 2
- `scripts/validate-agents.js`: deteccao de chaves YAML duplicadas (agentes com frontmatter invalido eram ignorados silenciosamente)
- Testes de conversao V1/V2 para permissoes, MCP, plugins e agentes (`tests/opencodeCompat.test.js`)

### Corrigido
- **Pacote npm incompleto (bloqueador de release)**: `files` nao incluia `plugins/` nem `scripts/`, entao o tarball publicado vinha sem `plugins/aiox-update` e `aiox-global init` instalava os agentes mas pulava o notificador silenciosamente
- **Testes destruiam a instalacao real**: `tests/cli.test.js` e `tests/integration.test.js` rodavam `init`, `uninstall`, `preset` e `config` contra o `~/.config/opencode` do usuario; como `prepublishOnly` executa `npm test`, publicar reescrevia a config do mantenedor. Agora cada arquivo de teste usa um HOME temporario (`tests/helpers/sandbox.js`)
- `agents/cybersec.md`: chave YAML duplicada `"tcpdump *"` fazia o OpenCode 2 pular o agente com `agent file skipped`
- Plugin `aiox-update` falhava no OpenCode 2 com `Plugin must export a default definition with an id and an effect or setup function`
- Plugin passa a ser instalado como diretorio (`plugins/aiox-update/index.js` + `tui.js` + `package.json` + `version.json`), com migracao automatica do arquivo unico legado
- `aiox-global config`: MCPs eram gravados no formato V1 dentro de `mcp.servers`; agora sao normalizados antes de escrever a config
- `aiox-global doctor` e `uninstall` reconhecem o plugin novo e o formato `mcp.servers`
- `agents/aiox-master.md` referenciava a ferramenta `task` (52 ocorrencias), inexistente no OpenCode 2 — o orquestrador podia tentar uma chamada invalida. Agora usa `subagent(agent, description, prompt)`
- `agents/aiox-master.md`: prompt reduzido de ~13.3k para ~3.8k caracteres (~3.3k → ~830 tokens por requisicao), removendo 9 blocos de exemplo repetidos e mantendo roteamento, dependencias e paralelismo; adicionada secao de disciplina de tokens
- Permissoes de agente duplicadas: o `.md` e a config declaravam as mesmas regras (43 entradas para `aiox-master`, 13 redundantes). As permissoes da config sao removidas para todo agente com `.md` instalado; OpenCode continua mesclando as do arquivo
- Removido o campo invalido `version` do frontmatter dos 13 agentes
- `.gitignore` passa a ignorar `*.tgz` (artefatos de `npm pack`)

### Limites conhecidos
- O notificador `aiox-update` é carregado como diretório (`plugins/aiox-update/`), formato do OpenCode 2. No OpenCode 1.x, que descobre apenas arquivos em `plugins/*.js`, ele não é carregado — os agentes e a config V1 continuam funcionando.
- O toast do notificador depende da API TUI do OpenCode 2 e só pode ser verificado com a interface aberta; falhas são capturadas e não derrubam a TUI.
- `OPENCODE_CONFIG_DIR` é usado apenas pelo `aiox-global`; o OpenCode 2.4.1 resolve a config por `$HOME/.config/opencode` e ignora a variável. O `doctor` avisa quando ela está definida.

## [1.4.1] - 2026-08-29

### Adicionado
- `plugins/aiox-update/` passa a ser distribuido no tarball: `index.js` (notificador de nova versao) e `package.json` com `"type": "module"`
- `lib/opencodeCompat.js`: +96 linhas de helpers para lidar com os dois formatos de permissao (`action`/`resource`/`effect` e o objeto aninhado do V1)

### Melhorado
- `bin/aiox-global.js`: instalacao, config, doctor e uninstall passam a usar os helpers de `lib/opencodeCompat.js` em vez de conversao inline (404 linhas reescritas)
- `templates/opencode.json`: reduzido de ~1855 para poucas linhas. As permissoes vivem nos proprios `agents/*.md` e o OpenCode as mescla no carregamento; manter copia no config criava duas fontes de verdade que divergiam

### Corrigido
- Permissoes no config deixavam de casar com os `.md` depois de uma edicao manual no agente

## [1.4.0] - 2026-08-27

### Adicionado
- Compatibilidade DUAL OpenCode V1 (1.18.23) + V2 beta sem breaking change — `templates/opencode.json` agora gera `agent` + `agents` e `permission` + `permissions` simultaneamente
- Novo modulo `lib/opencodeCompat.js` com `convertV1ToV2`, `convertV2ToV1`, `resolveOpencodeDir` e parsers bidirecionais (`bash`↔`shell`, `task`↔`subagent`, `write`/`patch`→`edit`)
- `bin/aiox-global.js`: `parseAgentFrontmatter` agora lê tanto `permission:` quanto `permissions:` e normaliza automaticamente; `cmdConfig` com dual-write idempotente (deduplicação por `action:resource`)
- `bin/aiox-global.js`: `resolveOpencodeDir()` com suporte Windows Desktop (`%APPDATA%\opencode` > `~/.config/opencode` > `%LOCALAPPDATA%\opencode`) e `OPENCODE_CONFIG_DIR` / `XDG_CONFIG_HOME`
- `cmdDoctor` agora mostra `Config directory` resolvido dinamicamente e alerta de duplicação no Windows

### Melhorado
- `templates/opencode.json`: `aiox-master` com 13 `permissions` V2 + `cybersec` com 149 `permissions` V2 espelhadas (170+ regras bash convertidas para shell)
- `scripts/validate-agents.js`: validação dual V1/V2, aceita ambos os formatos, warn se divergem (sem error)
- Retrocompatibilidade total: `agents/*.md` legados continuam válidos sem edição; geração funciona em OpenCode 1.17, 1.18.23 e 2.0 beta sem warnings

### Corrigido
- Template não mais gera entradas fantasmas (ferramentas `*2` removidas)
- Parser de frontmatter agora suporta `\r\n` (Windows) e aliases `shell`/`subagent`/`system`/`disabled`

## [1.3.0] - 2026-08-15

### Adicionado
- Branch `atualizacao` para compatibilidade OpenCode 1.18.23 + Desktop Windows

## [1.2.0] - 2026-07-23

### Adicionado
- Shebang `#!/usr/bin/env node` no `bin/aiox-global.js` (compatibilidade Linux/macOS)
- Comando `aiox-global --version` / `-v` para exibir versao
- Agente `@aiox-master` (Orion) adicionado ao array AGENTS
- Agente `@cybersec` (Kira) alterado para `mode: primary` (aparece no Tab)
- 3 novos exemplos de workflow no aiox-master: Scrum/Agile, Product Owner, Squad Creation
- Secao TASK ROUTING com mapeamento de keywords para agentes
- Secao DECOMPOSITION RULES para quebrar tarefas complexas
- Secao COMPLETION VERIFICATION para validar resultados
- Secao ERROR HANDLING detalhado para tratamento de falhas

### Corrigido
- Nomes dos agentes na documentacao agora correspondem aos arquivos .md reais
- Cores dos agentes na documentacao agora correspondem aos arquivos .md reais
- `package.json`: homepage e bugs apontam para o repositorio correto
- `package.json`: engines atualizado para `>=18.0.0`
- Numero de agentes padronizado para 13 em toda documentacao

### Documentacao
- Guia dos Agentes (PT/EN) atualizado com nomes e cores corretos
- README.md e README.en.md atualizados

## [1.1.0] - 2026-07-22

### Adicionado
- Comando `aiox-global auto-setup` para configuracao completa automatica
- Comando `aiox-global customize` para personalizar agentes
- Comando `aiox-global preset` com presets: dev, pentest, fullstack, agile, minimal
- Sistema de overrides em `~/.config/opencode/custom/`
- Comando `aiox-global update` para atualizar automaticamente
- Campo `version` no frontmatter de cada agente
- Testes de integracao (109 testes total)
- Quick Start Guide (PT/EN)
- Documentacao atualizada com presets e customizacao

### Melhorado
- Cybersec agent funciona sem MCPs (fallback para CLI)
- Config: Docker tratado como opcional (try/catch)
- Compatibilidade com AIOX-core verificada
- Fluxo completo: install → config → use
- Documentacao do usuario completa
- Documentacao do desenvolvedor

## [1.0.2] - 2026-07-22

### Corrigido
- URLs de repositorio na documentacao (AIOX-Squads → exdrama23)

## [1.0.1] - 2026-07-22

### Corrigido
- Compatibilidade do Jest com Node.js 16.x (downgrade para Jest 29.x)

## [1.0.0] - 2026-07-21

### Adicionado
- 12 agentes de IA especializados
- CLI `aiox-global` com comandos: init, config, setup-hexstrike, setup-pentest, list, doctor, uninstall
- Auto-deteccao de HexStrike e Pentest MCP
- Template `opencode.json` portavel
- Documentacao completa em Portugues e Ingles
- Testes automatizados com Jest (86 testes)
- Script de validacao de agentes
- CI/CD com GitHub Actions
- Permissoes MCP para agente cybersec (hexstrike_*, pentest-mcp_*)

### Agentes
- @aiox-master (Orion) - Orquestrador Mestre
- @dev (Dex) - Desenvolvedor Full Stack
- @architect (Aria) - Arquiteta de Sistemas
- @sm (River) - Scrum Master
- @pm (Morgan) - Product Manager
- @po (Pax) - Product Owner
- @qa (Quinn) - Garantia de Qualidade
- @analyst (Atlas) - Analista de Negocios
- @devops (Gage) - Engenheiro DevOps
- @data-engineer (Dara) - Engenheira de Dados
- @ux-design-expert (Uma) - Design UX/UI
- @squad-creator (Craft) - Criador de Squads
- @cybersec (Kira) - Analista de Seguranca
