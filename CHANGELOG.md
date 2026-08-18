#  Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- **LLM Proxy Support**: Integrated local long-running HTTP LLM proxy (`src/llm-proxy.js`) to sanitize credentials, validate model requests, and manage requests forwarding seamlessly for Claude Code.
- **Updated Model Catalog**: Aligned RouterLab and LLM services with Wrapper-ScioNos:
  - Claude Native: `claude-fable-5`, `claude-opus-5`, `claude-sonnet-5`, `claude-haiku-4-5`.
  - Claude via AWS: `aws-claude-opus-5`, `aws-claude-sonnet-5`, `aws-claude-haiku-4-5`.
  - OpenAI GPT: `gpt-5.6-sol`, `gpt-5.6-terra`, `gpt-5.6-luna`.
  - DeepSeek V4: `deepseek-v4-pro-0813`, `deepseek-v4-flash-0731`.
  - Single model routes: `qwen3.8-max`, `grok-4.6`, `minimax-m3`, `glm-5.2`, `kimi-k3`.
- **Enhanced Subagents**: Added support for `claude-haiku-4-5`, `aws-claude-haiku-4-5`, `deepseek-v4-flash-0731`, `gpt-5.6-luna`.
- **Environment Isolation**: Added `CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS` and `CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST` alongside sanitization of ambient Anthropic routing variables.

## [5.5.0] - 2026-08-17

### Added
- **Special Strategy (`⚡ Special`)**: Renamed the interactive label of `claude-gpt-special` to `⚡ Special` on `--service llm` and added `--strategy special` alias support.
- **Agnes Model Routing**: Updated `⚡ Special` to route Opus to `agnes-2.5-pro`, and Sonnet, Haiku, and subagents to `agnes-2.5-flash`.

### Fixed
- **Windows Exit Cleanup**: Resolved libuv asynchronous handle assertions on Windows when running direct commands (`--list-strategies`, `doctor`, `auth`).
- **Validation Null Safety**: Fixed potential null pointer exception in `canProceedWithValidation` when no credentials are present.

### Changed
- **Dependencies & Security**: Updated `@inquirer/prompts` to `8.5.2`, `eslint` to `10.8.1`, `globals` to `17.11.0`, and `vitest` to `4.1.10`. Resolved all security audit advisories.

## [5.3.0] - 2026-05-31

### Added
- **DeepSeek V4 Beta Strategy**: Added `deepseek-v4-beta` to both the `routerlab` and `llm` service menus with the same model mapping as `deepseek-v4` (`claude-deepseek-v4-pro` for Opus/Sonnet, `claude-deepseek-v4-flash` for Haiku/subagents).

### Changed
- **LLM Claude Strategy — Native Mode**: The `claude` strategy on `--service llm` no longer forces model environment variables. Claude Code now picks its models freely via the LLM endpoint, matching the `default` (Claude Native) behavior.
- **GPT Special Price Models**: Updated `claude-gpt-special` to use `claude-gpt-5.5-sp` for Opus and Sonnet, and `claude-gpt-5.4-mini-sp` for Haiku and subagents. Alias updated from `gpt-5.4-sp` to `gpt-5.5-sp`.
- **AWS Opus Model**: Bumped the AWS Opus target from `aws-claude-opus-4-7` to `aws-claude-opus-4-8`.
- **Dependencies**: Updated `@inquirer/prompts` to `8.5.1` and `eslint` to `10.4.1`.

## [5.2.1] - 2026-05-26

### Fixed
- **RouterLab LLM API Target**: Updated `--service llm` to target `https://llm-api.routerlab.ch`.

## [5.2.0] - 2026-05-26

### Added
- **Subagent Choices**: Added `claude-deepseek-v4-flash` as a new subagent model override option for all strategies.

### Changed
- **RouterLab API Target**: Updated the default RouterLab API endpoint from `routerlab.ch` to `api.routerlab.ch`.
- **Subagent Uniformity**: Unified the interactive subagent menu so that both the default `routerlab` service and `--service llm` provide the same 4 options: `default`, `haiku`, `gpt-5.4-mini`, and `claude-deepseek-v4-flash`.
- **LLM Claude Bypass Removal**: Removed the hardcoded bypass for `--service llm --strategy claude` that previously forced `claude-sonnet-4-6` and skipped the subagent prompt. This strategy now allows subagent overrides just like the native behavior.
- **Interactive Labels**: Removed the "Claude" prefix from the `DeepSeek V4 flash` label in the interactive subagent menu.
- **Dependencies**: Bumped `@inquirer/prompts` to `8.5.0`.

## [5.1.0] - 2026-05-23

### Added
- **RouterLab LLM Claude Strategy**: Added the `claude` strategy on `--service llm` with Opus `claude-opus-4-7`, Haiku `claude-opus-4-6`, Sonnet `claude-sonnet-4-6`, and forced subagents on `claude-sonnet-4-6`.
- **RouterLab LLM Strategy Coverage**: Exposed `deepseek-v4`, `minimax-m2.7`, and `glm-5.1` on `--service llm` with their current model mappings.
- **LLM Subagent Choices**: On `--service llm`, non-Claude strategies now ask for either `gpt-5.4-mini` or `claude-deepseek-v4-flash` as the subagent model.

### Changed
- **Readable Strategy Names**: Kept public strategy names concise (`deepseek-v4`, `minimax-m2.7`, `glm-5.1`) while documenting the underlying `claude-*` model IDs used when a route maps to Claude-style or OpenAI-style targets.
- **GPT Strategy Targets**: Updated GPT routes to use `claude-gpt-5.5`, `claude-gpt-5.4`, `claude-gpt-5.4-mini`, and `claude-gpt-5.4-sp` in Claude Code model environment variables.
- **OpenAI GPT Special Label**: Renamed the interactive label to `OpenAI GPT special price, not always available`.
- **Documentation**: Updated the English and French READMEs to show the final 5.1.0 strategy lineup, model mappings, and service-specific subagent choices.
- **Dependencies**: Updated development dependencies and refreshed the lockfile.

### Removed
- **RouterLab LLM Qwen Route**: Removed `qwen3.6-plus` from the `--service llm` strategy choices.

## [5.0.0] - 2026-05-17

### Added
- **Native Claude Code Model Environment**: Configure RouterLab strategies through `ANTHROPIC_DEFAULT_OPUS_MODEL`, `ANTHROPIC_DEFAULT_SONNET_MODEL`, `ANTHROPIC_DEFAULT_HAIKU_MODEL`, and `CLAUDE_CODE_SUBAGENT_MODEL` instead of routing through a local proxy.
- **Subagent Override**: Added `--subagent-model <default|haiku|gpt-5.4-mini>` and `SCIONOS_SUBAGENT_MODEL` so users can override only the Claude Code subagent model.
- **LLM Beta Strategies**: Added `claude-minimax-m2.7` and `claude-qwen3.6-plus` to `--service llm`, displayed as `minimax-m2.7 beta` and `qwen3.6-plus beta`.

### Changed
- **Breaking Runtime Architecture**: Removed the local proxy path entirely. Claude Code now calls RouterLab or RouterLab LLM directly.
- **Strategy Model IDs**: Updated `claude-gpt-special` to use the real `claude-gpt-5.4-sp` model for Opus, Sonnet, Haiku, and subagents.
- **DeepSeek Strategy Name**: Kept only `deepseek-v4` as the public strategy name and removed the old `deepseek-v4-beta` alias.
- **Documentation**: Updated the English and French READMEs to describe the native Claude Code environment-variable flow and current strategy lists.
- **Dependencies**: Updated development dependencies and refreshed the lockfile.

### Removed
- **Local Proxy Implementation**: Removed `src/proxy.js`, proxy-specific tests, proxy cleanup code, and obsolete proxy documentation.
- **Obsolete Project Files**: Removed the stale audit report and ignored local cache/worktree directories from the working tree.
- **Dead Strategy Entries**: Removed unused strategy definitions for `claude-glm-5` and `claude-minimax-m2.5`.

## [4.6.0] - 2026-05-09

### Changed
- **Claude Strategy Labels**: Simplified the interactive labels to `Claude Native` and `Claude` so the menu no longer hard-codes the Opus version in those entries.
- **Claude Model Targets**: Updated the standard Claude and AWS proxy mappings from Opus `4.6` to Opus `4.7` while keeping Sonnet on `4.6`.
- **AWS Menu Label**: Kept the AWS pricing hint in the selector with the label `💸 Claude via AWS (-50%)`.
- **Strategy Lineup**: Removed `claude-minimax-m2.7`, added `claude-glm-5.1` to the invitation-only `llm` service, and exposed `deepseek-v4-beta` on the default `routerlab` service.
- **Strategy Ordering**: Reordered the `llm` service selector to `claude`, `claude-gpt`, `claude-gpt-special`, `deepseek-v4-beta`, and `claude-glm-5.1`.
- **Documentation and Tests**: Updated the English and French READMEs plus runtime coverage to match the current strategy menus, labels, and model mappings.

### Fixed
- **Runtime Coverage**: Aligned strategy, fallback, documentation, and model-routing tests with the current RouterLab and RouterLab LLM behavior.

## [4.5.0] - 2026-05-06

### Added
- **RouterLab Kimi Strategy**: Added `claude-kimi-k2.6` to the default RouterLab strategy menu and documentation.
- **LLM MiniMax Strategy**: Exposed `claude-minimax-m2.7` for `--service llm` so invitation-only LLM launches can force MiniMax routing.
- **Audit Coverage**: Added targeted tests for proxy authorization, exit-code resolution, CLI argument parsing, secure Windows token storage, model-list validation, and documentation consistency.

### Changed
- **Documentation**: Updated the English and French READMEs to reflect the current RouterLab and LLM strategy menus.
- **Development Dependencies**: Updated `eslint` and `globals` to their latest compatible versions.
- **Versioning**: Bumped the published package metadata to `4.5.0`.

### Fixed
- **Windows Secure Storage**: Stopped passing stored tokens and encrypted DPAPI blobs through PowerShell command arguments; Windows encryption and decryption now read sensitive values from stdin.
- **Local Proxy Safety**: Added local proxy authorization helpers, restricted accepted proxy routes, normalized JSON error responses, and ensured the local proxy secret is stripped before forwarding upstream.
- **Process Exit Codes**: Preserved child process exit codes and converted child signals such as `SIGTERM` and `SIGINT` into non-zero conventional wrapper exit codes.
- **Claude Code Launch Arguments**: Kept ScioNos debug flags out of forwarded Claude Code arguments and avoided `shell: true` for direct `.exe` launches on Windows.
- **Model Verification**: Treat invalid or empty model-list responses as failed validation instead of considering them verified.

## [4.4.0] - 2026-04-28

### Fixed
- **MiniMax Anthropic Compatibility**: Strip upstream `thinking` and `redacted_thinking` content blocks from proxied message payloads so Claude Code does not receive unsupported reasoning blocks.
- **Streaming Tool Use**: Renumber streamed content block indexes after reasoning blocks are removed, including streams where `message_start` already contains content, fixing `Content block not found` errors during tool use.

### Changed
- **DeepSeek Sonnet Routing**: Route Sonnet requests through `claude-deepseek-v4-pro` for the invitation-only `llm` `deepseek-v4-beta` strategy. Haiku continues to use `claude-deepseek-v4-flash`.
- **Versioning**: Bumped the published package metadata to `4.4.0`.

## [4.3.5] - 2026-04-27

### Fixed
- **DeepSeek Model IDs**: Corrected the invitation-only `llm` DeepSeek route to use `claude-deepseek-v4-pro` and `claude-deepseek-v4-flash` in routing, availability checks, tests, and documentation.

### Changed
- **Versioning**: Bumped the published package metadata to `4.3.5`.

## [4.3.4] - 2026-04-27

### Added
- **LLM Strategy Coverage**: Added `claude-gpt-special` for the fixed `claude-gpt-5.4-sp` route and `deepseek-v4-beta` for dynamic `claude-deepseek-v4-pro` / `claude-deepseek-v4-flash` routing on the invitation-only `llm` service.

### Changed
- **LLM Strategy Menu**: Reduced the `llm` service selector to `claude`, `claude-gpt`, `claude-gpt-special`, and `deepseek-v4-beta` while keeping the default `routerlab` service lineup unchanged.
- **Versioning**: Bumped the published package metadata to `4.3.4`.

### Fixed
- **Windows Doctor**: Avoid secure-store token decryption during `doctor` on Windows so diagnostics no longer crash after reporting stored LLM token status.
- **LLM Menu Availability**: Keep the single-model `claude-gpt-special` launch path selectable when RouterLab LLM reports `claude-gpt-5.4-sp`.

## [4.3.3] - 2026-04-26

### Added
- **LLM Claude Strategy**: Added a `claude` strategy to the invitation-only `llm` service menu with the interactive label `Claude (Opus 4.6)`.

### Changed
- **LLM Strategy Menu**: Put the new `claude` strategy first in the `llm` service selector and updated the documentation to reflect the current `llm` lineup.
- **Versioning**: Bumped the published package metadata to `4.3.3`.

### Fixed
- **LLM Claude Proxy Mapping**: Remap Claude family requests on `--service llm --strategy claude` to `claude-haiku-4-5-20251001`, `claude-sonnet-4-6`, or `claude-opus-4-6`, with fallback to the best available standard Claude target for the current token.

## [4.3.2] - 2026-04-25

### Fixed
- **AWS Strategy Label**: Removed the hard-coded interactive `aws` menu alias so the selector now consistently shows `Claude via AWS (Opus 4.6, -50%)`.

## [4.3.1] - 2026-04-25

### Changed
- **RouterLab Strategy Menu**: Replaced the default `routerlab` service entries `claude-glm-5` and `claude-minimax-m2.5` with `claude-minimax-m2.7` and `claude-glm-5.1` to match the current RouterLab lineup.
- **Interactive Labels**: Harmonized the strategy selector labels to `Claude Native (Opus 4.7)`, `Claude via AWS (Opus 4.6, -50%)`, and `OpenAI GPT (5.5, 5.4, 5.4-mini)`.
- **Menu Layout**: Added a blank line before the first interactive strategy choice for better readability.
- **Documentation**: Updated the English and French READMEs to reflect the current RouterLab strategy menu.

## [4.3.0] - 2026-04-24

### Added
- **LLM Strategy Coverage**: Added `claude-minimax-m2.7` and `claude-glm-5.1` to the invitation-only `llm` service menu.

### Changed
- **Documentation**: Updated the English and French READMEs to reflect the current `llm` service strategy list.
- **Versioning**: Bumped the published package metadata to `4.3.0`.

### Fixed
- **Proxy Routing**: Prefer the best available `claude-gpt` target dynamically when the requested opus or haiku variant is not exposed for the current token.
- **Proxy Surface**: Restrict the local proxy to authorized `POST /v1/messages` requests and keep the local proxy secret out of upstream forwarding.
- **Service Base URL Safety**: Stop ambient `ANTHROPIC_BASE_URL` values from overriding the selected RouterLab service unless an explicit override is passed.

## [4.2.0] - 2026-04-14

### Added
- **RouterLab Coverage**: Added `claude-gpt-5.4` to the `routerlab` service menu while keeping the invitation-only `llm` service support for `claude-gpt-5.4` and `claude-qwen3.6-plus`.

### Changed
- **Strategy Launch Safety**: Keep strategy availability service-aware so unverified or unrelated model lists do not block launches on `routerlab` or `llm`.
- **CLI Surface**: Kept the lighter interactive CLI flow after removing the heavier in-progress UX rewrite before release.

### Fixed
- **Windows Secure Token Save**: Keep Windows DPAPI token storage on the native Windows PowerShell security module path so secure token writes and reads stay reliable.
- **Proxy Hardening**: Limit the local proxy to authorized `POST /v1/messages` requests and strip the local proxy secret before forwarding upstream.

### Documentation
- **Release Alignment**: Bumped the published package metadata to `4.2.0` and aligned the English and French READMEs with the current release.

## [4.1.10] - 2026-04-13

### Fixed
- **Windows Secure Token Save**: Restrict the child `powershell.exe` `PSModulePath` to the native Windows PowerShell module directories so `ConvertTo-SecureString` and `ConvertFrom-SecureString` no longer autoload the incompatible PowerShell 7 security module during DPAPI token storage.

## [4.1.9] - 2026-04-13

### Fixed
- **Windows Secure Token Save**: Stop relying on PowerShell file writes for DPAPI storage. The launcher now lets PowerShell only encrypt and decrypt the token while Node.js writes and reads the secure token file directly, fixing the `Secure token file was created but no encrypted content was written` failure on Windows.

## [4.1.8] - 2026-04-13

### Fixed
- **LLM Strategy Availability**: Treat non-exploitable RouterLab LLM model lists as unverified availability instead of blocking the entire launch with "No launchable strategy is available on RouterLab LLM."

## [4.1.7] - 2026-04-12

### Fixed
- **Windows Secure Token Save**: Encode the token in base64 inside the Windows PowerShell command so secure storage does not depend on stdin or environment-variable transport.

## [4.1.6] - 2026-04-12

### Fixed
- **Windows Secure Token Save**: Write the token to Windows PowerShell through stdin instead of an environment variable so secure storage works reliably with validated tokens.

## [4.1.5] - 2026-04-12

### Fixed
- **Windows Secure Token Handling**: Treat empty secure token files as missing/corrupted and fail fast when secure token writes produce no encrypted content.

## [4.1.4] - 2026-04-10

### Added
- **LLM Strategy Coverage**: Added `claude-qwen3.6-plus` to the `llm` service menu.

## [4.1.3] - 2026-04-07

### Fixed
- **LLM Strategy Availability**: Treat empty or non-exploitable model lists as unverified availability instead of blocking every strategy on `--service llm`.

## [4.1.2] - 2026-04-07

### Changed
- **Strategy Validation**: Added launch-readiness checks for every strategy, including full 3-model validation for `default` and `aws`.
- **Billing Safety**: Removed silent fallback between groups so an unavailable strategy now fails explicitly instead of switching billing paths.
- **Strategy Menu**: Added launch status indicators, blocked unavailable groups, reordered `routerlab` strategies, improved spacing, and expanded the menu to show all entries at once.

## [4.1.1] - 2026-04-03

### Added
- **RouterLab Strategy Coverage**: Added `claude-gpt-5.4` to the `routerlab` service menu in addition to the existing `llm` service support.

## [4.1.0] - 2026-04-02

### Added
- **Invitation-Only LLM Service**: Added `--service llm` to target `https://llm.routerlab.ch` without changing the default RouterLab experience.
- **Service-Aware Token Storage**: Added separate secure token storage and validation flows for the invitation-only LLM access.

### Changed
- **CLI UX**: Updated `auth`, `doctor`, `--list-strategies`, help output, and launch summaries to display the selected service target explicitly.
- **Documentation**: Documented the new `llm` service in both English and French READMEs.

## [4.0.1] - 2026-03-27

### Fixed
- **Global npm Invocation on Windows**: Fixed silent exits when `claude-scionos` was launched through the npm global shim or `npx` with a relative script path, for example `claude-scionos --version` or `claude-scionos doctor`.
- **Entrypoint Detection**: Normalized CLI entrypoint path resolution so the wrapper consistently executes `main()` when started through Windows `.cmd`/PowerShell shims.

## [4.0.0] - 2026-03-26

### ⚠️ BREAKING CHANGES
- **Reserved Wrapper Commands**: `doctor` and `auth` are now handled by `claude-scionos` itself instead of being forwarded as plain first-position arguments to Claude Code.
- **Reserved Wrapper Flags**: `--strategy`, `--no-prompt`, and `--list-strategies` are now first-class launcher flags owned by the wrapper.
- **Release Positioning**: The package is now documented and packaged as a RouterLab launcher with its own client-facing command surface, not only as a thin pass-through wrapper.

### Added
- **Secure Token Storage**: Added cross-platform secure token management with `auth login`, `auth status`, `auth change`, `auth logout`, and `auth test`.
- **Non-Interactive Launch**: Added `--strategy` and `--no-prompt` for scripted launches, CI usage, and customer support workflows.
- **Diagnostics**: Added `doctor` to validate local prerequisites, Git Bash on Windows, secure storage support, and RouterLab token availability.
- **Strategy Discovery**: Added `--list-strategies`, live availability checks, and fallback logic when a mapped strategy is unavailable.
- **Client UX**: Added embedded quick-start help, launch summaries, and clearer strategy metadata in the interactive flow.

### Changed
- **Architecture**: Refactored the single-file launcher into an orchestrator plus dedicated `src/proxy.js` and `src/routerlab.js` modules.
- **Branding**: Kept the original banner style while expanding the client-oriented CLI flow around RouterLab support and model routing.
- **Packaging**: Limited published npm contents with a `files` whitelist, aligned package metadata with RouterLab, and added explicit `.npmignore` guidance.
- **Testing**: Expanded runtime coverage around proxy headers, model mapping, strategy readiness, and fallback behavior.

### Fixed
- **Proxy Transparency**: Preserved upstream Claude Code headers more faithfully, removed fragile header rebuilding, and recalculated request metadata after model swapping.
- **Bootstrap Side Effects**: Removed automatic update-notifier behavior that introduced hidden persistence and import-time side effects.
- **Manifest Integrity**: Removed the invalid self-dependency and cleaned release metadata to avoid broken installs and inconsistent published state.
- **Windows Reliability**: Stabilized the CLI and test flow on Windows by using a thread-based Vitest pool and keeping the terminal UI layout closer to the original working design.

### Documentation
- **README**: Rewrote the English and French READMEs around RouterLab usage, secure token storage, `doctor`, automation-friendly flags, and support flows.
- **Changelog**: Rebased release notes to reflect the actual product surface delivered in this release.

## [3.1.0] - 2026-03-25

### Changed
- **Versioning**: Aligned the published package metadata on `3.1.0` to match the current working state.
- **Documentation**: Reviewed the README files and internal guidance to remove outdated release claims and keep the project description consistent with the current repository state.

### Cleaned
- **Repository**: Removed unused root assets and other non-essential release leftovers.

## [3.0.7] - 2026-03-23

### Changed
- **Documentation**: Updated the README files to reflect the RouterLab model identifiers `claude-glm-5` and `claude-minimax-m2.5`.
- **Tests**: Stabilized the Windows detector test suite against host environment leakage.

### Cleaned
- **Repository**: Reduced temporary/release noise around the package contents and project workspace.

## [3.0.6] - 2026-03-17

### Fixed
- **Proxy Connectivity**: Replaced `undici` with native `node:https` module to fix "Cannot find package 'undici'" and "fetch failed" errors.
- **Model Compatibility**: Updated GLM-5 and MiniMax to use the Anthropic-compatible proxy model IDs available at the time.
- **Error Handling**: Improved error logging with detailed error codes and causes for easier debugging.

### Improved
- **Timeouts**: Increased token validation timeout from 10s to 30s; added 60-120s timeouts for proxy requests.
- **Retry Logic**: Added exponential backoff retry for transient 502/503/504 errors.
- **Debug Mode**: Enhanced `--scionos-debug` output with request/response status logging.

## [3.0.5] - 2026-03-16

### Added
- **Dynamic AWS Models**: Integrated dynamic routing for AWS 50% discount models (`haiku`, `sonnet`, `opus`) in the local proxy.
- **Model Selection**: Cleaned up the initial prompt menu to offer 4 robust strategic choices including GLM-5 and MiniMax M2.5.

## [3.0.4] - 2026-03-16

### Changed
- **Dependencies**: Replaced `chalk`, `cross-spawn`, and `undici` with Node.js >= 22 native APIs (`util.styleText`, `child_process.spawn`, `fetch`).
- **Dependencies**: Updated development and production packages to the latest versions.

### Fixed
- **Code Quality**: Fixed `Token` ESLint assignment warnings and improved formatting compatibility.

## [3.0.3] - 2026-02-18

### Changed
- **Model**: Renamed `GLM-4.7` to `Kimi K2.5` (`kimi-k2.5`) in the model selection menu.

### Fixed
- **Token Validation**: Added a 10-second `AbortController` timeout on `validateToken()` to prevent the prompt from hanging on unresponsive network.
- **Proxy Memory**: Added a 100 MB cap on incoming request buffers; oversized requests now return HTTP 413 instead of causing a memory overflow.
- **CI/CD Compatibility**: `console.clear()` is now skipped when the `CI` environment variable is set or `--no-clear` is passed, preventing broken output in pipelines.

## [3.0.2] - 2026-01-11

### Added
- **Robust Proxy**: Integrated `undici` library for advanced HTTP agent control in the local proxy.
- **SSL Bypass**: Added support for internal/self-signed certificates (`rejectUnauthorized: false`) when using the proxy.

### Fixed
- **Proxy Connectivity**: Fixed `fetch failed` and protocol errors by cleaning conflicting headers (`Host`, `Content-Length`) before upstream forwarding.
- **Code Quality**: Removed unused variables and dead code for cleaner execution.

## [3.0.1] - 2026-01-11

### Added
- **Model Mapping & Proxy**: Integrated local proxy to transparently map Claude models to **GLM-4.7** or **MiniMax-M2.1**.
- **Active Token Validation**: Now validates the `ANTHROPIC_AUTH_TOKEN` against the `routerlab.ch` API in real-time before launching.
- **Interactive Menu**: Added a selection menu at startup to choose the model strategy (Default vs Mapped).
- **Pro Branding**: New professional "ScioNos ✕ Claude Code" banner with corporate colors.

### Improved
- **Error Handling**: Better distinction between missing executable (`ENOENT`) and permission errors (`EACCES`).
- **User Interface**: Clearer validation steps and visual feedback.

## [2.2.0] - 2026-01-06

### Added
- **Auto-Installation**: Prompts users to automatically install Claude Code CLI (`npm install -g`) if missing.
- **Native Path Detection**: Now detects Claude Code installations in native paths (`~/.local/bin`, Windows Apps, etc.) per official docs.
- **SIGTERM Support**: Added handling for `SIGTERM` signals (Docker, CI/CD) to cleanly stop the child process.

### Fixed
- **Crash on Config-Only**: Fixed a critical bug where the wrapper would crash if a configuration file existed but the CLI executable was missing.
- **Recursion Safety**: Now launches the detected absolute path of the executable instead of the generic command name, preventing potential loop issues.
- **Error Logging**: Errors are now correctly sent to `stderr` instead of `stdout`.

## [2.1.0] - 2026-01-06

### Added
- **Debug Mode**: New `--scionos-debug` flag for detailed diagnostic output
- **Test Infrastructure**: Added Vitest test suite covering core detection logic
- **Linting**: Fixed development environment and linting rules

### Fixed
- **Windows Path Handling**: Fixed an issue where `where claude` returned multiple paths on Windows
- **Signal Handling**: Improved `SIGINT` (Ctrl+C) handling to prevent wrapper from killing Claude prematurely

## [2.0.0] - 2025-12-12

### ⚠️ BREAKING CHANGES
- Enhanced detection system replaces basic checks
- Improved error handling with detailed diagnostics
- Better cross-platform support and user guidance

### Added
- **Advanced System Detection**: Comprehensive OS, shell, and environment detection
- **Enhanced Claude Code Detection**: Checks both directory and CLI availability with detailed status
- **Improved Git Bash Detection**: Better Windows support with automatic path discovery
- **Detailed Error Messages**: Actionable troubleshooting information for users
- **System Information Display**: Shows detected OS and shell during startup
- **Modular Architecture**: New `src/detectors/` directory for extensible detection logic

### Improved
- **User Experience**: Much clearer feedback when something goes wrong
- **Cross-Platform Compatibility**: Better handling of Windows, macOS, and Linux
- **Installation Guidance**: OS-specific instructions when dependencies are missing
- **Code Organization**: Cleaner separation of concerns with dedicated detection modules

### Technical Changes
- Replaced basic `which()` checks with comprehensive detection system
- Added support for detecting Claude Code configuration files
- Enhanced shell detection (PowerShell, CMD, bash, zsh, fish)
- Improved error recovery and user guidance

## [1.0.1] - 2025-11-29

### Added
- Git Bash detection for Windows users
- Clear error message when Git Bash is missing on Windows
- Troubleshooting section for Git Bash in README.md
- Section de dépannage pour Git Bash dans README.fr.md
- Support for `CLAUDE_CODE_GIT_BASH_PATH` environment variable

### Fixed
- Windows users no longer blocked after entering token due to missing Git Bash
- Better error handling for Windows environment requirements

### Improved
- User experience for Windows beta testers
- Documentation clarity for Windows-specific requirements
- Error messages now provide actionable solutions

## [1.0.0] - 2025-11-28

### Added
- Initial release
- Ephemeral and secure token handling (memory-only storage)
- Support for ScioNos environment (`https://routerlab.ch`)
- Bilingual documentation (English and French)
- Command-line interface with `--version` flag
- Secure token input with masking
- Automatic cleanup on process exit
- Zero persistence (no files written to disk)

### Security
- Tokens stored only in memory
- No configuration files created
- Automatic credential cleanup on exit
- Environment variable isolation

[5.5.0]: https://github.com/ScioNos/claude-scionos/compare/v5.3.0...v5.5.0
[5.3.0]: https://github.com/ScioNos/claude-scionos/compare/v5.2.1...v5.3.0
[5.2.1]: https://github.com/ScioNos/claude-scionos/compare/v5.2.0...v5.2.1
[5.2.0]: https://github.com/ScioNos/claude-scionos/compare/v5.1.0...v5.2.0
[5.1.0]: https://github.com/ScioNos/claude-scionos/compare/v5.0.0...v5.1.0
[5.0.0]: https://github.com/ScioNos/claude-scionos/compare/v4.6.0...v5.0.0
[4.6.0]: https://github.com/ScioNos/claude-scionos/compare/v4.5.0...v4.6.0
[4.5.0]: https://github.com/ScioNos/claude-scionos/compare/v4.4.0...v4.5.0
[4.4.0]: https://github.com/ScioNos/claude-scionos/compare/v4.3.5...v4.4.0
[4.3.5]: https://github.com/ScioNos/claude-scionos/compare/v4.3.4...v4.3.5
[4.3.4]: https://github.com/ScioNos/claude-scionos/compare/v4.3.3...v4.3.4
[4.3.3]: https://github.com/ScioNos/claude-scionos/compare/v4.3.2...v4.3.3
[4.3.2]: https://github.com/ScioNos/claude-scionos/compare/v4.3.1...v4.3.2
[4.3.1]: https://github.com/ScioNos/claude-scionos/compare/v4.3.0...v4.3.1
[4.3.0]: https://github.com/ScioNos/claude-scionos/compare/v4.2.0...v4.3.0
[4.2.0]: https://github.com/ScioNos/claude-scionos/compare/v4.1.3...v4.2.0
[4.1.3]: https://github.com/ScioNos/claude-scionos/compare/v4.1.2...v4.1.3
[4.1.2]: https://github.com/ScioNos/claude-scionos/compare/v4.1.1...v4.1.2
[4.1.1]: https://github.com/ScioNos/claude-scionos/compare/v4.1.0...v4.1.1
[4.1.0]: https://github.com/ScioNos/claude-scionos/compare/v4.0.1...v4.1.0
[4.0.1]: https://github.com/ScioNos/claude-scionos/compare/v4.0.0...v4.0.1
[4.0.0]: https://github.com/ScioNos/claude-scionos/compare/v3.1.0...v4.0.0
[3.1.0]: https://github.com/ScioNos/claude-scionos/compare/v3.0.7...v3.1.0
[3.0.7]: https://github.com/ScioNos/claude-scionos/compare/v3.0.6...v3.0.7
[3.0.6]: https://github.com/ScioNos/claude-scionos/compare/v3.0.5...v3.0.6
[3.0.5]: https://github.com/ScioNos/claude-scionos/compare/v3.0.4...v3.0.5
[3.0.4]: https://github.com/ScioNos/claude-scionos/compare/v3.0.3...v3.0.4
[3.0.3]: https://github.com/ScioNos/claude-scionos/compare/v3.0.2...v3.0.3
[3.0.2]: https://github.com/ScioNos/claude-scionos/compare/v3.0.1...v3.0.2
[3.0.1]: https://github.com/ScioNos/claude-scionos/compare/v2.2.0...v3.0.1
[2.2.0]: https://github.com/ScioNos/claude-scionos/compare/v2.1.0...v2.2.0
[2.1.0]: https://github.com/ScioNos/claude-scionos/compare/v2.0.0...v2.1.0
[2.0.0]: https://github.com/ScioNos/claude-scionos/compare/v1.0.1...v2.0.0
[1.0.1]: https://github.com/ScioNos/claude-scionos/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/ScioNos/claude-scionos/releases/tag/v1.0.0
