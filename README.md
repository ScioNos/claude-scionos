> [!WARNING]
> **This project is deprecated and no longer maintained.**
> `claude-scionos` (last release: v5.5.1, Claude Code only) has been replaced by **[wrapper-scionos](https://github.com/ScioNos/wrapper-scionos)** — the current ScioNos wrapper (v8.1.0) for Claude Code, Claude Desktop, Claude Cowork, Codex CLI, Codex App and OpenCode, backed by [RouterLab](https://routerlab.ch/en/scionos-wrapper).
>
> New users: please install `wrapper-scionos` instead. Existing `claude-scionos` installs keep working, but will receive no further updates.
>
> _[🇫🇷 Ce projet est déprécié et remplacé par wrapper-scionos](https://github.com/ScioNos/wrapper-scionos)_

---

# Claude Code for RouterLab

`claude-scionos` is a RouterLab launcher for the official Claude Code CLI. It keeps the normal Claude Code workflow, while adding guided onboarding, model strategy configuration, secure token storage, and a `doctor` command for client support.

_[🇫🇷 Lire en français](./README.fr.md)_

## Highlights

- Guided launch for first-time users
- `--strategy` to preselect a routing strategy
- `--subagent-model` to keep the strategy default or select a specific subagent model
- `--service llm` for invitation-only RouterLab LLM access
- `--no-prompt` for automation and CI
- `--list-strategies` to inspect available routes
- `doctor` to diagnose local setup quickly
- `auth login|status|change|logout|test` for secure token management
- Secure local proxy forwarding Claude Code requests directly to RouterLab with model validation and isolated temporary credentials

## Requirements

- Node.js 22 or later
- A RouterLab token from [routerlab.ch/keys](https://routerlab.ch/keys)
- Or an invitation token for `--service llm`
- On Windows, Git Bash must be installed for Claude Code

## Installation

Run directly with `npx`:

```bash
npx claude-scionos
```

Or install globally:

```bash
npm install -g claude-scionos
claude-scionos
```

## Quick Start

Guided mode:

```bash
npx claude-scionos
```

Useful commands:

```bash
npx claude-scionos --list-strategies
npx claude-scionos doctor
npx claude-scionos auth login
npx claude-scionos auth login --service llm
npx claude-scionos auth test
npx claude-scionos --strategy aws
npx claude-scionos --service llm --strategy claude
npx claude-scionos --service llm --strategy claude-gpt
npx claude-scionos --service llm --strategy qwen3.8-max
npx claude-scionos --service llm --strategy deepseek
npx claude-scionos --strategy deepseek --subagent-model haiku
npx claude-scionos --strategy aws --no-prompt -p "Summarize this repo"
```

## Services

- Default behavior uses `https://api.routerlab.ch`
- `--service llm` switches the launcher to `https://llm-api.routerlab.ch`
- `llm` is intended for invitation-only access
- Tokens stored with `auth login --service llm` are kept separate from the default RouterLab token
- `llm` currently exposes `claude`, `claude-gpt`, `qwen3.8-max`, `minimax-m3`, `grok-4.6`, `glm-5.2`, `kimi-k3`, and `deepseek`
- `routerlab` exposes `default`, `aws`, `claude-gpt`, `deepseek`, `kimi-k3`, `glm-5.2`, and `minimax-m3`

## Strategies

### RouterLab (Default)
- `default`: Claude Native (Custom: `claude-fable-5`, Opus: `claude-opus-5`, Sonnet: `claude-sonnet-5`, Haiku: `claude-haiku-4-5`)
- `aws`: Claude via AWS (-50%) (`aws-claude-opus-5`, `aws-claude-sonnet-5`, `aws-claude-haiku-4-5`)
- `claude-gpt`: OpenAI GPT (`gpt-5.6-sol`, `gpt-5.6-terra`, `gpt-5.6-luna`)
- `deepseek`: DeepSeek V4 (`deepseek-v4-pro-0813`, `deepseek-v4-flash-0731`)
- `kimi-k3`: Kimi K3 (`kimi-k3`)
- `glm-5.2`: GLM 5.2 (`glm-5.2`)
- `minimax-m3`: MiniMax M3 (`minimax-m3`)

### RouterLab LLM (`--service llm`)
- `claude`: Claude LLM (`claude-fable-5`, `claude-opus-5`, `claude-sonnet-5`)
- `claude-gpt`: OpenAI GPT (`gpt-5.6-sol`, `gpt-5.6-terra`, `gpt-5.6-luna`)
- `qwen3.8-max`: Qwen 3.8 Max (`qwen3.8-max`)
- `minimax-m3`: MiniMax M3 (`minimax-m3`)
- `grok-4.6`: Grok 4.6 (`grok-4.6`)
- `glm-5.2`: GLM 5.2 (`glm-5.2`)
- `kimi-k3`: Kimi K3 (`kimi-k3`)
- `deepseek`: DeepSeek V4 (`deepseek-v4-pro-0813`, `deepseek-v4-flash-0731`)

Use `--list-strategies` to see the strategies available for the selected service and their live availability when a token is available.

## Subagent model

By default, each strategy configures its own default subagent model. You can override only Claude Code subagents without changing the main model variables:

- `--subagent-model default`: keep strategy default
- `--subagent-model claude-haiku-4-5` (or alias `haiku`): force subagents to `claude-haiku-4-5`
- `--subagent-model aws-claude-haiku-4-5` (RouterLab only): force subagents to `aws-claude-haiku-4-5`
- `--subagent-model deepseek-v4-flash-0731` (or alias `flash`): force subagents to `deepseek-v4-flash-0731`
- `--subagent-model gpt-5.6-luna` (or alias `luna`): force subagents to `gpt-5.6-luna`

## Token Handling

Token resolution order:

1. Service environment variables (`ROUTERLAB_API_KEY`, `ROUTERLAB_LLM_API_KEY`, `ANTHROPIC_AUTH_TOKEN`)
2. Secure local storage from `claude-scionos auth login`
3. Service-specific secure local storage from `claude-scionos auth login --service llm`
4. Manual prompt in guided mode

Secure storage backends:

- Windows: DPAPI-encrypted local file bound to the current user
- macOS: Keychain
- Linux: Secret Service via `secret-tool`

Manage the token with:

```bash
claude-scionos auth login
claude-scionos auth status
claude-scionos auth change
claude-scionos auth logout
claude-scionos auth test
```

## Flags and Options

- `--strategy <value>`: skips the interactive strategy menu and selects the route directly
- `--service <routerlab|llm>`: switches between RouterLab targets (`routerlab` is default, `llm` is invitation-only)
- `--subagent-model <model>`: overrides the Claude Code subagent model
- `--no-prompt`: disables interactive prompts (requires a valid token in environment or secure storage)
- `--list-strategies`: prints available strategies and model status
- `--scionos-debug`: displays diagnostic logs

## Doctor

`claude-scionos doctor` checks the local setup and prints a support-friendly summary:

- platform and Node.js
- Claude Code installation
- Git Bash on Windows
- secure storage backend
- stored or environment token presence
- token authentication against the target RouterLab service
