# Claude Code for RouterLab

`claude-scionos` is a RouterLab launcher for the official Claude Code CLI. It keeps the normal Claude Code workflow, while adding guided onboarding, strategy routing, secure token storage, and a `doctor` command for client support.

_[🇫🇷 Lire en français](./README.fr.md)_

## Highlights

- Guided launch for first-time users
- `--strategy` to preselect a routing strategy
- `--service llm` for invitation-only RouterLab LLM access
- `--no-prompt` for automation and CI
- `--list-strategies` to inspect available routes
- `doctor` to diagnose local setup quickly
- `auth login|status|change|logout|test` for secure token management
- Local proxy only when a mapped strategy is selected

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
npx claude-scionos --service llm --strategy claude-gpt-special
npx claude-scionos --service llm --strategy deepseek-v4-beta
npx claude-scionos --strategy aws --no-prompt -p "Summarize this repo"
```

## Services

- Default behavior uses `https://routerlab.ch`
- `--service llm` switches the launcher to `https://llm.routerlab.ch`
- `llm` is intended for invitation-only access
- Tokens stored with `auth login --service llm` are kept separate from the default RouterLab token
- `llm` currently exposes `claude`, `claude-gpt`, `claude-gpt-special`, `deepseek-v4-beta`, and `claude-minimax-m2.7`
- `routerlab` also exposes `claude-gpt`, `claude-kimi-k2.6`, `claude-minimax-m2.7`, and `claude-glm-5.1`

## Strategies

- `default`: use Claude Code normally without the local proxy
- `aws`: remap Claude model families to RouterLab AWS-backed Claude variants
- `claude`: remap Claude model families on `--service llm` to the standard Claude variants `claude-haiku-4-5-20251001`, `claude-sonnet-4-6`, and `claude-opus-4-6`
- `claude-gpt`: map Claude requests to the `claude-gpt` family
  Opus requests map to `claude-gpt-5.5`, Sonnet requests map to `claude-gpt-5.4`, and Haiku requests map to `claude-gpt-5.4-mini`
- `claude-gpt-special`: on `--service llm`, force all requests to `claude-gpt-5.4-sp`
- `deepseek-v4-beta`: on `--service llm`, map Claude requests to `claude-deepseek-v4-pro` for opus or sonnet and `claude-deepseek-v4-flash` for haiku
- `claude-kimi-k2.6`: force all requests to `claude-kimi-k2.6`
- `claude-minimax-m2.7`: force all requests to `claude-minimax-m2.7`
- `claude-glm-5.1`: force all requests to `claude-glm-5.1`

Use `--list-strategies` to see the strategies available for the selected service and their live availability when a token is available.

## Token Handling

Token resolution order:

1. `ANTHROPIC_AUTH_TOKEN`
2. Secure local storage from `claude-scionos auth login`
3. Service-specific secure local storage from `claude-scionos auth login --service llm`
4. Manual prompt in guided mode

Secure storage backends:

- Windows: DPAPI-encrypted local file bound to the current user
- macOS: Keychain
- Linux: Secret Service via `secret-tool`

On Windows, `claude-scionos` now lets PowerShell handle only DPAPI encryption and decryption, while Node.js writes and reads the secure token file directly. This fixes the case where the secure token file was created but left empty. If an older file is empty or corrupted, `claude-scionos` treats it as missing instead of trying to use it. Run `claude-scionos auth login` again to store a fresh token.

Manage the token with:

```bash
claude-scionos auth login
claude-scionos auth status
claude-scionos auth change
claude-scionos auth logout
claude-scionos auth test
```

## What `--strategy` and `--no-prompt` mean

- `--strategy <value>` skips the interactive strategy menu and selects the route directly
- `--service <value>` switches between RouterLab targets. `routerlab` is the default and `llm` is invitation-only
- `--no-prompt` disables every interactive question

When `--no-prompt` is used, the launcher must already have a token from `ANTHROPIC_AUTH_TOKEN` or secure storage.

## Doctor

`claude-scionos doctor` checks the local setup and prints a support-friendly summary:

- platform and Node.js
- Claude Code installation
- Git Bash on Windows
- secure storage backend
- stored or environment token presence
- RouterLab token validation when a token is available

## Compatibility

The wrapper forwards regular Claude Code flags and arguments. The local proxy is only started for mapped strategies. `default` launches Claude Code without the proxy layer.

## Troubleshooting

`claude-scionos doctor` should be the first command to run when a client reports an issue.

Common cases:

- `Claude Code CLI not found`: install `@anthropic-ai/claude-code`
- `Git Bash is required on Windows`: install Git for Windows
- `ANTHROPIC_AUTH_TOKEN ... is required when using --no-prompt`: set the environment variable or store the token first
- `Secure token file was created but no encrypted content was written`: update to `4.2.0` or later, then re-run `claude-scionos auth login`
- `Stored token` is missing on Windows even though you already logged in: re-run `claude-scionos auth login` because the local DPAPI token file may be empty or corrupted
- `secret-tool not found`: install a Secret Service client on Linux or rely on the environment variable

## Development

```bash
npm install
npm test
npm run lint
node index.js
```

## License

MIT. See [LICENSE](./LICENSE).
