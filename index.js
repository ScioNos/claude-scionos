#!/usr/bin/env node

import { styleText } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
const chalk = {
    hex: (color) => {
        if (color === '#3b82f6') return (t) => styleText('blueBright', t);
        if (color === '#a855f7') return (t) => styleText('magentaBright', t);
        if (color === '#D97757') return (t) => styleText('redBright', t);
        return (t) => t;
    },
    white: (t) => styleText('white', t),
    gray: (t) => styleText('gray', t),
    yellow: (t) => styleText('yellow', t),
    red: (t) => styleText('red', t),
    cyan: (t) => styleText('cyan', t),
    redBright: (t) => styleText('redBright', t),
    blueBright: (t) => styleText('blueBright', t),
    green: (t) => styleText('green', t),
    magenta: (t) => styleText('magenta', t),
    bold: (t) => styleText('bold', t)
};
import { password, confirm, select, Separator } from '@inquirer/prompts';
import { spawn, spawnSync } from 'node:child_process';
import process from 'node:process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { isClaudeCodeInstalled, detectOS, checkGitBashOnWindows, getInstallationInstructions } from './src/detectors/claude-only.js';
import {
    DEFAULT_SERVICE,
    LEGACY_TOKEN_ENV_KEY,
    SERVICES,
    assessStrategy,
    assessStrategyLaunch,
    canProceedWithValidation,
    deleteStoredToken,
    getAuthorizedClaudeCodeModels,
    getClaudeCodeStrategyEnvironment,
    getClaudeCodeSubagentModels,
    getFallbackStrategy,
    getSecureStorageBackend,
    getServiceStrategies,
    getStoredToken,
    getStoredTokenStatus,
    getStrategyChoices,
    getStrategyDisplayName,
    getSubagentModelOverride,
    hasVerifiedModelIds,
    listStrategies,
    normalizeServiceValue,
    normalizeStrategyValue,
    requireServiceConfig,
    resolveServiceBaseUrl,
    resolveServiceEnvToken,
    storeToken,
    validateToken,
    validateTokenFormat
} from './src/routerlab.js';
import { startLongRunningLlmProxy, stopLongRunningLlmProxy } from './src/llm-proxy.js';

const require = createRequire(import.meta.url);
const pkg = require('./package.json');
const SIGNAL_EXIT_CODES = {
    SIGHUP: 129,
    SIGINT: 130,
    SIGQUIT: 131,
    SIGILL: 132,
    SIGTRAP: 133,
    SIGABRT: 134,
    SIGBUS: 135,
    SIGFPE: 136,
    SIGKILL: 137,
    SIGUSR1: 138,
    SIGSEGV: 139,
    SIGUSR2: 140,
    SIGPIPE: 141,
    SIGALRM: 142,
    SIGTERM: 143
};

export const CLAUDE_CODE_TEMPORARY_ENVIRONMENT = {
    CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS: '1',
    CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST: '1',
};

function isClaudeCodeRoutingEnvironmentKey(key) {
    const normalized = String(key).toUpperCase();
    const routerLabTokenKeys = new Set([
        LEGACY_TOKEN_ENV_KEY,
        ...Object.values(SERVICES).flatMap((service) => service.tokenEnvKeys ?? []),
    ]);
    if (routerLabTokenKeys.has(normalized)) return true;
    if (normalized === 'NO_PROXY') return true;
    if ([
        'ANTHROPIC_API_KEY',
        'ANTHROPIC_AUTH_TOKEN',
        'ANTHROPIC_BASE_URL',
        'ANTHROPIC_BETAS',
        'ANTHROPIC_CUSTOM_HEADERS',
        'ANTHROPIC_MODEL',
        'ANTHROPIC_SMALL_FAST_MODEL',
        'ANTHROPIC_SMALL_FAST_MODEL_AWS_REGION',
        'ANTHROPIC_WORKSPACE_ID',
        'AWS_BEARER_TOKEN_BEDROCK',
        'CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST',
        'CLAUDE_CODE_SUBAGENT_MODEL',
        'CLAUDE_CODE_USE_ANTHROPIC_AWS',
        'CLAUDE_CODE_USE_BEDROCK',
        'CLAUDE_CODE_USE_FOUNDRY',
        'CLAUDE_CODE_USE_MANTLE',
        'CLAUDE_CODE_USE_VERTEX',
    ].includes(normalized)) return true;
    return /^ANTHROPIC_(?:AWS|BEDROCK|FOUNDRY|VERTEX)_/.test(normalized)
        || /^ANTHROPIC_CUSTOM_MODEL_OPTION(?:_|$)/.test(normalized)
        || /^ANTHROPIC_DEFAULT_(?:FABLE|HAIKU|OPUS|SONNET)_MODEL(?:_|$)/.test(normalized);
}

function mergeNoProxyValues(environment, loopbackHost) {
    const values = Object.entries(environment)
        .filter(([key]) => key.toUpperCase() === 'NO_PROXY')
        .flatMap(([, value]) => String(value ?? '').split(','))
        .map((value) => value.trim())
        .filter(Boolean);
    values.push('127.0.0.1', 'localhost', '::1', loopbackHost);
    return [...new Set(values.map((value) => value.toLowerCase()))].join(',');
}

function normalizeEntrypointPath(candidate) {
    if (!candidate) {
        return null;
    }

    const resolved = path.resolve(candidate);

    try {
        const realPath = fs.realpathSync.native?.(resolved) ?? fs.realpathSync(resolved);
        return process.platform === 'win32' ? realPath.toLowerCase() : realPath;
    } catch {
        return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
    }
}

function shouldSpawnWithShell(commandPath) {
    if (process.platform !== 'win32') {
        return false;
    }

    const extension = path.extname(commandPath || '').toLowerCase();
    return extension === '.cmd' || extension === '.bat';
}

function resolveProcessExitCode(code, signal) {
    if (typeof code === 'number') {
        return code;
    }

    if (signal) {
        return SIGNAL_EXIT_CODES[signal] ?? 1;
    }

    return 1;
}

// --- UTILS ---

function showBanner() {
    if (!process.env.CI && !process.argv.includes('--no-clear')) console.clear();
    const primary = chalk.hex('#3b82f6');
    const accent = chalk.hex('#a855f7');
    const warm = chalk.hex('#D97757');
    const border = chalk.gray;

    console.log("");
    console.log(border("   ┌──────────────────────────────────────────────────────────┐"));
    console.log(border("   │                                                          │"));
    console.log(border("   │                 ") + chalk.bold(primary("Scio")) + chalk.bold(accent("Nos")) + chalk.bold(chalk.white("  ✕  ")) + chalk.bold(warm("Claude Code")) + border("                  │"));
    console.log(border("   │                                                          │"));
    console.log(border("   └──────────────────────────────────────────────────────────┘"));
    console.log(chalk.gray(`                                                   v${pkg.version}`));
    console.log("");
}

function showQuickDocs() {
    const commands = [
        ['claude-scionos', 'Guided launch'],
        ['claude-scionos doctor', 'Diagnose setup and RouterLab access'],
        ['claude-scionos auth login', 'Save your token securely'],
        ['claude-scionos auth login --service llm', 'Save your RouterLab LLM token'],
        ['claude-scionos --list-strategies', 'Show routing options and availability']
    ];
    const commandWidth = Math.max(...commands.map(([command]) => command.length)) + 2;

    console.log(chalk.gray("Quick commands"));
    for (const [command, description] of commands) {
        console.log(`  ${chalk.cyan(command.padEnd(commandWidth, ' '))}${description}`);
    }
    console.log("");
}

function showHelp() {
    const supportedServices = Object.keys(SERVICES).join('|');
    showBanner();
    showQuickDocs();
    console.log(chalk.gray("Flags"));
    console.log(`  ${chalk.cyan("--strategy <value>")}    Preselect a strategy without opening the menu`);
    console.log(`  ${chalk.cyan(`--service <${supportedServices}>`)}  Select the RouterLab access target (${chalk.white("llm")} is invitation-only)`);
    console.log(`  ${chalk.cyan("--subagent-model <model>")}  Override the Claude Code subagent model`);
    console.log(`  ${chalk.cyan("--no-prompt")}           Do not ask any interactive question`);
    console.log(`  ${chalk.cyan("--list-strategies")}     List strategies and availability`);
    console.log(`  ${chalk.cyan("--scionos-debug")}       Show launch diagnostics`);
    console.log("");
    console.log(chalk.gray("Examples"));
    console.log(`  ${chalk.cyan("claude-scionos --strategy aws")}`);
    console.log(`  ${chalk.cyan("claude-scionos auth login --service llm")}`);
    console.log(`  ${chalk.cyan("claude-scionos --service llm --strategy claude-gpt")}`);
    console.log(`  ${chalk.cyan('claude-scionos --strategy aws --no-prompt -p "Summarize this repo"')}`);
    console.log(`  ${chalk.cyan("claude-scionos auth test")}`);
    console.log("");
    console.log(chalk.gray("Token sources"));
    console.log(`  1. Service environment variables (ROUTERLAB_API_KEY, ROUTERLAB_LLM_API_KEY, ANTHROPIC_AUTH_TOKEN)`);
    console.log(`  2. Secure local storage via ${chalk.white("claude-scionos auth login")} or ${chalk.white("claude-scionos auth login --service llm")}`);
    console.log(`  3. Manual prompt in guided mode`);
    console.log("");
}

function showSection(title, lines) {
    console.log(chalk.gray(title));
    for (const line of lines) {
        console.log(`  ${line}`);
    }
    console.log("");
}

function statusBadge(level) {
    if (level === 'ok') return chalk.green('OK');
    if (level === 'warn') return chalk.yellow('WARN');
    if (level === 'error') return chalk.red('FAIL');
    return chalk.gray('INFO');
}

function showStatus(label, level, detail) {
    const padded = label.padEnd(20, ' ');
    console.log(`  ${statusBadge(level)}  ${chalk.white(padded)} ${chalk.gray(detail)}`);
}

function getStrategyIndicator(strategyValue, modelIds, serviceValue) {
    if (!hasVerifiedModelIds(modelIds)) {
        return chalk.gray('●');
    }

    const launchReadiness = assessStrategyLaunch(strategyValue, modelIds, serviceValue);
    return launchReadiness.ready ? chalk.green('●') : chalk.red('●');
}

function getStrategyMenuLabel(strategyValue, serviceValue = DEFAULT_SERVICE) {
    return getStrategyDisplayName(strategyValue, serviceValue);
}

function normalizeSubagentModelValue(subagentModel) {
    return subagentModel?.trim()?.toLowerCase() || 'default';
}

function resolveSelectedService(serviceValue) {
    return requireServiceConfig(serviceValue);
}

function getRequiredOptionValue(argv, index, optionName) {
    const value = argv[index + 1];
    if (!value || value.startsWith('--')) {
        throw new Error(`${optionName} requires a value.`);
    }

    return value;
}

function getRequiredInlineOptionValue(value, optionName) {
    if (!value) {
        throw new Error(`${optionName} requires a value.`);
    }

    return value;
}

function parseWrapperArgs(argv) {
    const parsed = {
        authAction: 'status',
        claudeArgs: [],
        command: null,
        debug: false,
        help: false,
        listStrategies: false,
        noPrompt: false,
        service: normalizeServiceValue(process.env.SCIONOS_SERVICE),
        strategy: null,
        subagentModel: normalizeSubagentModelValue(process.env.SCIONOS_SUBAGENT_MODEL),
        version: false
    };

    for (let index = 0; index < argv.length; index += 1) {
        const arg = argv[index];

        if (arg === '--') {
            parsed.claudeArgs.push(...argv.slice(index + 1));
            break;
        }

        if ((arg === 'doctor' || arg === 'auth') && parsed.command === null && parsed.claudeArgs.length === 0) {
            parsed.command = arg;
            if (arg === 'auth') {
                const maybeAction = argv[index + 1];
                if (maybeAction && !maybeAction.startsWith('-')) {
                    parsed.authAction = maybeAction;
                    index += 1;
                }
            }
            continue;
        }

        if (arg === '--help' || arg === '-h' || arg === 'help') {
            parsed.help = true;
            continue;
        }

        if (arg === '--version' || arg === '-v') {
            parsed.version = true;
            continue;
        }

        if (arg === '--strategy') {
            parsed.strategy = normalizeStrategyValue(getRequiredOptionValue(argv, index, '--strategy'));
            index += 1;
            continue;
        }

        if (arg === '--service') {
            parsed.service = normalizeServiceValue(getRequiredOptionValue(argv, index, '--service'));
            index += 1;
            continue;
        }

        if (arg === '--subagent-model') {
            parsed.subagentModel = normalizeSubagentModelValue(getRequiredOptionValue(argv, index, '--subagent-model'));
            index += 1;
            continue;
        }

        if (arg.startsWith('--strategy=')) {
            parsed.strategy = normalizeStrategyValue(getRequiredInlineOptionValue(arg.slice('--strategy='.length), '--strategy'));
            continue;
        }

        if (arg.startsWith('--service=')) {
            parsed.service = normalizeServiceValue(getRequiredInlineOptionValue(arg.slice('--service='.length), '--service'));
            continue;
        }

        if (arg.startsWith('--subagent-model=')) {
            parsed.subagentModel = normalizeSubagentModelValue(getRequiredInlineOptionValue(arg.slice('--subagent-model='.length), '--subagent-model'));
            continue;
        }

        if (arg === '--no-prompt') {
            parsed.noPrompt = true;
            continue;
        }

        if (arg === '--list-strategies') {
            parsed.listStrategies = true;
            continue;
        }

        if (arg === '--scionos-debug' || arg === '--scionos') {
            parsed.debug = true;
            continue;
        }

        parsed.claudeArgs.push(arg);
    }

    return parsed;
}

function getEnvironmentToken(serviceValue = DEFAULT_SERVICE) {
    return resolveServiceEnvToken(serviceValue, process.env).token;
}

function getAvailableTokenCandidate(serviceValue) {
    const envTokenRes = resolveServiceEnvToken(serviceValue, process.env);
    if (envTokenRes.token) {
        return { token: envTokenRes.token, source: 'environment', envKey: envTokenRes.envKey };
    }

    try {
        const storedToken = getStoredToken(serviceValue);
        if (storedToken) {
            return { token: storedToken, source: 'secure-store', envKey: null };
        }
    } catch {
        return { token: null, source: 'secure-store-error', envKey: null };
    }

    return { token: null, source: 'none', envKey: null };
}

function formatTokenSource(source) {
    if (source === 'environment') return 'environment';
    if (source === 'secure-store') return 'secure storage';
    if (source === 'manual') return 'manual input';
    return 'not available';
}

function installClaudeCode() {
    return spawnSync('npm', ['install', '-g', '@anthropic-ai/claude-code'], {
        stdio: 'inherit',
        shell: process.platform === 'win32'
    });
}

async function promptAndValidateToken(promptMessage, serviceConfig) {
    const serviceBaseUrl = resolveServiceBaseUrl(serviceConfig.value);

    while (true) {
        const token = await password({
            message: promptMessage,
            mask: '*'
        });

        const formatValidation = validateTokenFormat(token);
        if (!formatValidation.valid) {
            console.log(chalk.red(`✗ ${formatValidation.message}\n`));
            continue;
        }

        const validation = await validateToken(token, { baseUrl: serviceBaseUrl, serviceValue: serviceConfig.value });
        if (canProceedWithValidation(validation)) {
            console.log(chalk.green(`✓ ${serviceConfig.tokenPromptLabel} token validated.`));
            return { token, validation };
        }

        console.log(chalk.red(`✗ Token invalid: ${validation.message || validation.status || validation.reason}\n`));
    }
}

async function maybeStoreToken(token, serviceConfig, replaceExisting = false) {
    const storage = getSecureStorageBackend();
    if (!storage.supported) {
        return;
    }

    const shouldStore = await confirm({
        message: replaceExisting
            ? `Replace the token stored in ${storage.backend}?`
            : `Save this token securely in ${storage.backend} for future launches?`,
        default: true
    });

    if (!shouldStore) {
        return;
    }

    storeToken(token, serviceConfig.value);
    console.log(chalk.green(`✓ Token saved securely in ${storage.backend}.`));
}

async function resolveLaunchToken(noPrompt, serviceConfig) {
    const candidate = getAvailableTokenCandidate(serviceConfig.value);
    const serviceBaseUrl = resolveServiceBaseUrl(serviceConfig.value);

    if (candidate.token) {
        const formatValidation = validateTokenFormat(candidate.token);
        if (!formatValidation.valid) {
            const sourceLabel = formatTokenSource(candidate.source);
            if (noPrompt) {
                throw new Error(`${sourceLabel} token is invalid: ${formatValidation.message}`);
            }

            console.log(chalk.yellow(`⚠ The ${sourceLabel} token is invalid: ${formatValidation.message} Please enter a new token.`));
            const prompted = await promptAndValidateToken(`Please enter your ${serviceConfig.tokenPromptLabel} token:`, serviceConfig);
            await maybeStoreToken(prompted.token, serviceConfig, candidate.source === 'secure-store');
            return {
                token: prompted.token,
                source: 'manual',
                validation: prompted.validation
            };
        }

        const validation = await validateToken(candidate.token, { baseUrl: serviceBaseUrl, serviceValue: serviceConfig.value });
        if (canProceedWithValidation(validation)) {
            return {
                token: candidate.token,
                source: candidate.source,
                validation
            };
        }

        const sourceLabel = formatTokenSource(candidate.source);
        if (noPrompt) {
            throw new Error(`${sourceLabel} token is invalid: ${validation.message || validation.status || validation.reason}`);
        }

        console.log(chalk.yellow(`⚠ The ${sourceLabel} token is invalid. Please enter a new token.`));
        const prompted = await promptAndValidateToken(`Please enter your ${serviceConfig.tokenPromptLabel} token:`, serviceConfig);
        await maybeStoreToken(prompted.token, serviceConfig, candidate.source === 'secure-store');
        return {
            token: prompted.token,
            source: 'manual',
            validation: prompted.validation
        };
    }

    if (noPrompt) {
        const tokenKey = serviceConfig.tokenEnvKeys?.[0] || LEGACY_TOKEN_ENV_KEY;
        throw new Error(`${tokenKey} or a securely stored token is required when using --no-prompt for ${serviceConfig.tokenPromptLabel}`);
    }

    const prompted = await promptAndValidateToken(`Please enter your ${serviceConfig.tokenPromptLabel} token:`, serviceConfig);
    await maybeStoreToken(prompted.token, serviceConfig);
    return {
        token: prompted.token,
        source: 'manual',
        validation: prompted.validation
    };
}

function buildClaudeLaunchEnvironment(token, serviceConfig, strategyValue, options = {}) {
    const { env: sourceEnv = process.env, subagentModel = null } = options;
    const environment = {};
    for (const [key, value] of Object.entries(sourceEnv)) {
        if (!isClaudeCodeRoutingEnvironmentKey(key)) {
            environment[key] = value;
        }
    }
    const targetBaseUrl = options.targetBaseUrl || resolveServiceBaseUrl(serviceConfig.value);
    const noProxy = mergeNoProxyValues(sourceEnv, new URL(targetBaseUrl).hostname);

    return {
        ...environment,
        ...CLAUDE_CODE_TEMPORARY_ENVIRONMENT,
        NO_PROXY: noProxy,
        no_proxy: noProxy,
        ANTHROPIC_BASE_URL: targetBaseUrl,
        ANTHROPIC_AUTH_TOKEN: token,
        ANTHROPIC_API_KEY: '',
        ...getClaudeCodeStrategyEnvironment(strategyValue, serviceConfig.value, {
            subagentModel
        }),
    };
}

async function resolveStrategyChoice(parsed, modelIds, serviceConfig) {
    const finalizeChoice = (selected) => {
        const selectedLaunchReadiness = assessStrategyLaunch(selected, modelIds, serviceConfig.value);
        const resolvedStrategy = getFallbackStrategy(selected, modelIds, serviceConfig.value);

        if (!resolvedStrategy) {
            throw new Error(`Strategy "${selected}" cannot support the default Claude Code launch on ${serviceConfig.availabilityLabel}. ${selectedLaunchReadiness.note}`);
        }

        if (hasVerifiedModelIds(modelIds)) {
            const availability = assessStrategy(selected, modelIds, serviceConfig.value);
            if (availability.level === 'partial') {
                console.log(chalk.yellow(`WARN Strategy "${selected}" is only partially available on ${serviceConfig.availabilityLabel}.`));
            }
        }

        return resolvedStrategy;
    };

    if (parsed.strategy) {
        const strategy = getServiceStrategies(serviceConfig.value).find((entry) => (
            entry.value === parsed.strategy || entry.aliases?.includes(parsed.strategy)
        ));
        if (!strategy) {
            throw new Error(`Unknown strategy "${parsed.strategy}". Use --list-strategies to inspect the supported values.`);
        }

        return finalizeChoice(strategy.value);
    }

    if (parsed.noPrompt) {
        const strategies = getServiceStrategies(serviceConfig.value);
        const defaultStrategy = strategies.find((strategy) => (
            assessStrategyLaunch(strategy.value, modelIds, serviceConfig.value).ready
        )) || strategies[0];
        return finalizeChoice(defaultStrategy.value);
    }

    const strategyChoices = getStrategyChoices(modelIds, serviceConfig.value).map((choice) => {
        const launchReadiness = assessStrategyLaunch(choice.value, modelIds, serviceConfig.value);
        const disabled = hasVerifiedModelIds(modelIds) && !launchReadiness.ready ? launchReadiness.note : false;
        const menuLabel = getStrategyMenuLabel(choice.value, serviceConfig.value);
        return {
            ...choice,
            disabled,
            name: `${getStrategyIndicator(choice.value, modelIds, serviceConfig.value)} ${menuLabel}`,
            short: menuLabel,
            description: choice.description
        };
    });

    if (hasVerifiedModelIds(modelIds) && strategyChoices.every((choice) => choice.disabled)) {
        throw new Error(`No launchable strategy is available on ${serviceConfig.availabilityLabel}.`);
    }

    const spacedStrategyChoices = [
        new Separator(' '),
        ...strategyChoices.flatMap((choice, index) => (
            index === strategyChoices.length - 1 ? [choice] : [choice, new Separator(' ')]
        ))
    ];

    const selected = await select({
        message: 'Select Model Strategy:',
        choices: spacedStrategyChoices,
        pageSize: spacedStrategyChoices.length
    });

    return finalizeChoice(selected);
}

async function resolveSubagentModelChoice(parsed, serviceConfig) {
    if (parsed.subagentModel !== 'default') {
        getSubagentModelOverride(parsed.subagentModel, serviceConfig?.value);
        return parsed.subagentModel;
    }

    if (parsed.noPrompt) {
        return 'default';
    }

    const availableSubagents = getClaudeCodeSubagentModels(serviceConfig.value);
    const choices = [
        {
            name: `Strategy default`,
            value: 'default',
            description: 'Use the subagent model defined by the selected strategy.',
        },
        ...availableSubagents.map((model) => ({
            name: model,
            value: model,
            description: `Force Claude Code subagents to ${model}.`,
        })),
    ];

    return select({
        message: 'Select Subagent Model:',
        choices,
    });
}

function showStrategies(modelIds = null, serviceConfig) {
    const strategies = listStrategies(modelIds, serviceConfig.value);
    showSection('Strategies', strategies.map((strategy) => {
        const indicator = getStrategyIndicator(strategy.value, modelIds, serviceConfig.value);
        return `${indicator} ${chalk.white(getStrategyMenuLabel(strategy.value, serviceConfig.value))} ${chalk.gray(`(${strategy.value})`)}\n    ${[strategy.description, strategy.availability.note].filter(Boolean).join(' ')}`;
    }));
}

async function runAuthCommand(action, serviceConfig) {
    showBanner();
    const storage = getSecureStorageBackend();
    const envToken = getEnvironmentToken(serviceConfig.value);
    const storedStatus = getStoredTokenStatus(serviceConfig.value);

    if (action === 'status') {
        showSection('Authentication', [
            `${chalk.white('Service:')} ${serviceConfig.label}`,
            `${chalk.white('Secure backend:')} ${storage.supported ? storage.backend : `${storage.backend} (${storage.reason})`}`,
            `${chalk.white('Stored token:')} ${storedStatus.stored ? 'available' : 'not stored'}`,
            `${chalk.white('Environment token:')} ${envToken ? 'available' : 'not set'}`
        ]);
        return;
    }

    if (action === 'logout') {
        const removed = deleteStoredToken(serviceConfig.value);
        console.log(removed ? chalk.green('OK Stored token removed.') : chalk.yellow('WARN No stored token was found.'));
        return;
    }

    if (action === 'login' || action === 'change') {
        if (!storage.supported) {
            throw new Error(`Secure storage is unavailable: ${storage.reason || storage.backend}`);
        }

        const prompted = await promptAndValidateToken(`Enter the ${serviceConfig.tokenPromptLabel} token to save securely:`, serviceConfig);
        storeToken(prompted.token, serviceConfig.value);
        console.log(chalk.green(`OK Token saved securely in ${storage.backend}.`));
        return;
    }

    if (action === 'test') {
        const candidate = getAvailableTokenCandidate(serviceConfig.value);
        if (!candidate.token) {
            console.log(chalk.yellow('WARN No environment token or stored token is available.'));
            return;
        }

        const validation = await validateToken(candidate.token, {
            baseUrl: resolveServiceBaseUrl(serviceConfig.value),
            serviceValue: serviceConfig.value
        });
        console.log(canProceedWithValidation(validation)
            ? chalk.green(`OK ${formatTokenSource(candidate.source)} token is valid for ${serviceConfig.label}.`)
            : chalk.red(`FAIL ${formatTokenSource(candidate.source)} token is invalid for ${serviceConfig.label}: ${validation.message || validation.status || validation.reason}`));

        if (canProceedWithValidation(validation)) {
            showStrategies(validation.models, serviceConfig);
        }
        return;
    }

    throw new Error(`Unknown auth action "${action}". Use: login, status, change, logout, test.`);
}

async function runDoctor(serviceConfig) {
    showBanner();
    const osInfo = detectOS();
    const claudeStatus = isClaudeCodeInstalled();
    const storage = getSecureStorageBackend();
    const storedStatus = getStoredTokenStatus(serviceConfig.value);
    const gitBashStatus = process.platform === 'win32'
        ? checkGitBashOnWindows()
        : { available: true, message: 'Not required on non-Windows systems' };

    console.log(chalk.gray('System Diagnostics'));
    showStatus('Service target', 'ok', serviceConfig.label);
    showStatus('Platform', 'ok', `${osInfo.type} / ${osInfo.shell} / ${osInfo.arch}`);
    showStatus('Node', 'ok', process.version);
    showStatus('Claude Code', claudeStatus.installed ? 'ok' : 'error', claudeStatus.installed ? claudeStatus.cliPath : 'CLI not found');
    if (process.platform === 'win32') {
        showStatus('Git Bash', gitBashStatus.available ? 'ok' : 'error', gitBashStatus.message);
    }
    showStatus('Secure storage', storage.supported ? 'ok' : 'warn', storage.supported ? storage.backend : storage.reason);
    showStatus('Stored token', storedStatus.stored ? 'ok' : 'warn', storedStatus.stored ? 'available' : 'not stored');
    showStatus('Env token', getEnvironmentToken(serviceConfig.value) ? 'ok' : 'warn', getEnvironmentToken(serviceConfig.value) ? 'available' : 'not set');
    console.log('');

    const candidate = getAvailableTokenCandidate(serviceConfig.value);
    let validation = null;

    if (!candidate.token) {
        showStatus(`${serviceConfig.tokenPromptLabel} auth`, 'warn', candidate.source === 'secure-store-error'
            ? 'Skipped: stored token is present but could not be read'
            : 'Skipped: no environment or stored token available');
    } else {
        validation = await validateToken(candidate.token, {
            baseUrl: resolveServiceBaseUrl(serviceConfig.value),
            serviceValue: serviceConfig.value
        });
        showStatus(`${serviceConfig.tokenPromptLabel} auth`, canProceedWithValidation(validation) ? 'ok' : 'error', canProceedWithValidation(validation)
            ? `validated via ${formatTokenSource(candidate.source)} token`
            : validation.message || validation.status || validation.reason);
    }
    console.log('');

    if (canProceedWithValidation(validation)) {
        showStrategies(validation.models, serviceConfig);
    }
}

async function runListStrategies(serviceConfig) {
    showBanner();
    const candidate = getAvailableTokenCandidate(serviceConfig.value);
    if (!candidate.token) {
        showStrategies(null, serviceConfig);
        return;
    }

    const validation = await validateToken(candidate.token, {
        baseUrl: resolveServiceBaseUrl(serviceConfig.value),
        serviceValue: serviceConfig.value
    });
    showStrategies(canProceedWithValidation(validation) ? validation.models : null, serviceConfig);
}

async function ensureClaudeInstallation(osInfo, interactive) {
    let claudeStatus = isClaudeCodeInstalled();

    if (claudeStatus.installed) {
        return claudeStatus;
    }

    if (!interactive) {
        throw new Error('Claude Code CLI not found. Run in guided mode or install it globally first.');
    }

    console.error(chalk.redBright('\n❌ Claude Code CLI not found'));
    const shouldInstall = await confirm({
        message: 'Claude Code CLI is not installed. Install globally via npm?',
        default: true
    });

    if (!shouldInstall) {
        throw new Error(getInstallationInstructions(osInfo));
    }

    console.log(chalk.cyan('\n📦 Installing @anthropic-ai/claude-code...'));
    const installResult = installClaudeCode();
    if (installResult.error) {
        throw installResult.error;
    }
    if (installResult.status !== 0) {
        throw new Error(`npm install exited with status ${installResult.status}`);
    }

    claudeStatus = isClaudeCodeInstalled();
    if (!claudeStatus.installed) {
        throw new Error('Installation finished, but executable not found immediately. Restart terminal recommended.');
    }

    return claudeStatus;
}

async function main() {
    const parsed = parseWrapperArgs(process.argv.slice(2));

    if (parsed.version) {
        console.log(pkg.version);
        return;
    }

    if (parsed.help) {
        showHelp();
        return;
    }

    const serviceConfig = resolveSelectedService(parsed.service);

    if (parsed.command === 'auth') {
        await runAuthCommand(parsed.authAction, serviceConfig);
        return;
    }

    if (parsed.command === 'doctor') {
        await runDoctor(serviceConfig);
        return;
    }

    if (parsed.listStrategies) {
        await runListStrategies(serviceConfig);
        return;
    }

    const interactive = !parsed.noPrompt;
    const isDebug = parsed.debug;

    if (interactive) {
        showBanner();
        showQuickDocs();
    }

    if (isDebug && interactive) console.log(chalk.cyan('🔍 Checking system configuration...'));
    const osInfo = detectOS();
    const claudeStatus = await ensureClaudeInstallation(osInfo, interactive);

    if (process.platform === 'win32') {
        const gitBashStatus = checkGitBashOnWindows();
        if (!gitBashStatus.available) {
            throw new Error('Git Bash is required on Windows. Please install Git for Windows first.');
        }
    }

    const { token, source, validation } = await resolveLaunchToken(parsed.noPrompt, serviceConfig);
    if (interactive) {
        console.log(chalk.green(`✓ Using ${formatTokenSource(source)} token.`));
    }

    const modelChoice = await resolveStrategyChoice(parsed, validation?.models, serviceConfig);
    const subagentModelChoice = await resolveSubagentModelChoice(parsed, serviceConfig);
    const targetBaseUrl = resolveServiceBaseUrl(serviceConfig.value);

    const authorizedModels = new Set(getAuthorizedClaudeCodeModels(serviceConfig.value));
    const allowedModelIds = validation?.models
        ? validation.models.filter((model) => authorizedModels.has(model))
        : [...authorizedModels];

    let proxy = null;
    let child = null;

    try {
        proxy = await startLongRunningLlmProxy({
            targetBaseUrl,
            routerlabToken: token,
            upstreamAuth: 'anthropic',
            allowedModels: allowedModelIds.length > 0 ? allowedModelIds : null,
        });

        const env = buildClaudeLaunchEnvironment(proxy.gatewayToken, serviceConfig, modelChoice, {
            subagentModel: subagentModelChoice,
            targetBaseUrl: proxy.baseUrl,
        });

        const selectedStrategyName = getStrategyDisplayName(modelChoice, serviceConfig.value);

        if (interactive) {
            showSection('Launch Summary', [
                `${chalk.white('Service:')}        ${serviceConfig.label}`,
                `${chalk.white('Token source:')}   ${formatTokenSource(source)}`,
                `${chalk.white('Strategy:')}       ${selectedStrategyName}`,
                `${chalk.white('Subagent model:')} ${subagentModelChoice}`,
                `${chalk.white('Endpoint:')}       ${proxy.baseUrl} -> ${targetBaseUrl}`,
                `${chalk.white('Mode:')}           ${parsed.noPrompt ? 'non-interactive' : 'guided'}`
            ]);
            console.log(chalk.green(`🚀 Launching Claude Code [${selectedStrategyName}]...\n`));
        }

        child = spawn(claudeStatus.cliPath, parsed.claudeArgs, {
            stdio: 'inherit',
            env: env,
            shell: shouldSpawnWithShell(claudeStatus.cliPath)
        });

        const cleanupAndExit = async (code, signal) => {
            if (proxy) {
                await stopLongRunningLlmProxy(proxy, { graceMs: 1000 }).catch(() => {});
                proxy = null;
            }
            process.exit(resolveProcessExitCode(code, signal));
        };

        child.on('exit', (code, signal) => {
            cleanupAndExit(code, signal);
        });

        child.on('error', async (err) => {
            if (proxy) {
                await stopLongRunningLlmProxy(proxy, { graceMs: 500 }).catch(() => {});
                proxy = null;
            }
            console.error(chalk.red(`\n❌ Error launching Claude CLI:`));
            if (err.code === 'ENOENT') {
                console.error(chalk.yellow(`   Executable not found. Try 'npm install -g @anthropic-ai/claude-code'`));
            } else if (err.code === 'EACCES') {
                console.error(chalk.yellow(`   Permission denied.`));
            } else {
                console.error(chalk.yellow(`   ${err.message}`));
            }
            process.exit(1);
        });

        process.on('SIGINT', () => {
            // Child CLI receives and handles SIGINT directly
        });

        process.on('SIGTERM', async () => {
            if (child) child.kill('SIGTERM');
            if (proxy) {
                await stopLongRunningLlmProxy(proxy, { graceMs: 500 }).catch(() => {});
                proxy = null;
            }
            process.exit(resolveProcessExitCode(null, 'SIGTERM'));
        });
    } catch (error) {
        if (proxy) {
            await stopLongRunningLlmProxy(proxy, { graceMs: 500 }).catch(() => {});
        }
        throw error;
    }
}

const isEntrypoint = normalizeEntrypointPath(process.argv[1]) === normalizeEntrypointPath(fileURLToPath(import.meta.url));

if (isEntrypoint) {
    main().catch((err) => {
        console.error(chalk.red(`\n❌ ${err.message}`));
        process.exit(1);
    });
}

export {
    buildClaudeLaunchEnvironment,
    canProceedWithValidation,
    installClaudeCode,
    main,
    normalizeEntrypointPath,
    parseWrapperArgs,
    resolveProcessExitCode,
    resolveLaunchToken,
    shouldSpawnWithShell,
    validateToken
};
