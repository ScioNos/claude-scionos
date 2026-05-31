import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

const SERVICES = {
  routerlab: {
    value: 'routerlab',
    label: 'RouterLab',
    availabilityLabel: 'RouterLab',
    tokenPromptLabel: 'RouterLab',
    baseUrl: 'https://api.routerlab.ch',
    secureStorageAccount: 'routerlab-token',
    secureStorageLabel: 'RouterLab Token',
    secureStorageFileName: 'routerlab-token.secure.txt',
    strategyValues: ['default', 'aws', 'claude-gpt', 'deepseek-v4', 'deepseek-v4-beta', 'claude-kimi-k2.6', 'glm-5.1'],
  },
  llm: {
    value: 'llm',
    label: 'LLM (invitation only)',
    availabilityLabel: 'RouterLab LLM',
    tokenPromptLabel: 'RouterLab LLM',
    baseUrl: 'https://llm-api.routerlab.ch',
    secureStorageAccount: 'routerlab-llm-token',
    secureStorageLabel: 'RouterLab LLM Token',
    secureStorageFileName: 'routerlab-llm-token.secure.txt',
    strategyValues: ['claude', 'claude-gpt', 'claude-gpt-special', 'deepseek-v4', 'deepseek-v4-beta', 'minimax-m2.7', 'glm-5.1'],
  },
};
const DEFAULT_SERVICE = 'routerlab';
const BASE_URL = SERVICES[DEFAULT_SERVICE].baseUrl;
const DEFAULT_ANTHROPIC_VERSION = '2023-06-01';
const SECURE_STORAGE_SERVICE = 'claude-scionos';
const WINDOWS_POWERSHELL_MODULE_PATHS = [
  'C:\\Program Files\\WindowsPowerShell\\Modules',
  'C:\\WINDOWS\\System32\\WindowsPowerShell\\v1.0\\Modules',
];
const DEFAULT_CLAUDE_MODELS = [
  'claude-haiku-4-5-20251001',
  'claude-sonnet-4-6',
  'claude-opus-4-7',
];
const LLM_CLAUDE_MODELS = [
  'claude-opus-4-7',
  'claude-opus-4-6',
  'claude-sonnet-4-6',
];
const LLM_SUBAGENT_MODEL = 'claude-sonnet-4-6';
const AWS_CLAUDE_MODELS = [
  'aws-claude-haiku-4-5-20251001',
  'aws-claude-sonnet-4-6',
  'aws-claude-opus-4-8',
];
const OPENAI_GPT_MODELS = [
  'claude-gpt-5.5',
  'claude-gpt-5.4',
  'claude-gpt-5.4-mini',
];
const DEEPSEEK_V4_MODELS = [
  'claude-deepseek-v4-pro',
  'claude-deepseek-v4-flash',
];
const LLM_DEEPSEEK_V4_MODELS = DEEPSEEK_V4_MODELS;
const SUBAGENT_MODEL_CHOICES = {
  default: null,
  haiku: 'claude-haiku-4-5-20251001',
  'gpt-5.4-mini': 'claude-gpt-5.4-mini',
  'claude-deepseek-v4-flash': 'claude-deepseek-v4-flash',
};
const LLM_SUBAGENT_MODEL_CHOICES = {
  default: null,
  haiku: 'claude-haiku-4-5-20251001',
  'gpt-5.4-mini': 'claude-gpt-5.4-mini',
  'claude-deepseek-v4-flash': 'claude-deepseek-v4-flash',
};

function createModelEnvironment({opus, sonnet, haiku, subagent = null}) {
  const environment = {
    ANTHROPIC_DEFAULT_OPUS_MODEL: opus,
    ANTHROPIC_DEFAULT_SONNET_MODEL: sonnet,
    ANTHROPIC_DEFAULT_HAIKU_MODEL: haiku,
  };

  if (subagent) {
    environment.CLAUDE_CODE_SUBAGENT_MODEL = subagent;
  }

  return environment;
}

function createSingleModelEnvironment(model) {
  return createModelEnvironment({
    opus: model,
    sonnet: model,
    haiku: model,
    subagent: model,
  });
}

const STRATEGIES = [
  {
    value: 'default',
    name: 'Claude Native',
    description: 'Uses Claude Code natively without forcing model environment variables.',
    selectionName: 'Claude Native',
    selectionDescription: 'Standard behavior. Claude decides which model to use.',
    requiredModels: DEFAULT_CLAUDE_MODELS,
  },
  {
    value: 'aws',
    name: 'Claude via AWS',
    description: 'Sets Claude Code model environment variables to AWS-backed Claude variants.',
    selectionName: '💸 Claude via AWS (-50%)',
    selectionDescription: 'Use aws-claude-haiku, aws-claude-sonnet, aws-claude-opus.',
    requiredModels: AWS_CLAUDE_MODELS,
    environment: createModelEnvironment({
      opus: 'aws-claude-opus-4-8',
      sonnet: 'aws-claude-sonnet-4-6',
      haiku: 'aws-claude-haiku-4-5-20251001',
      subagent: 'aws-claude-haiku-4-5-20251001',
    }),
  },
  {
    value: 'claude',
    name: 'Claude',
    description: 'Sets Claude Code model environment variables to standard Claude variants.',
    selectionName: 'Claude',
    selectionDescription: 'Use claude-haiku, claude-sonnet, claude-opus.',
    requiredModels: DEFAULT_CLAUDE_MODELS,
    environment: createModelEnvironment({
      opus: 'claude-opus-4-7',
      sonnet: 'claude-sonnet-4-6',
      haiku: 'claude-haiku-4-5-20251001',
    }),
  },
  {
    value: 'claude-gpt',
    name: 'OpenAI GPT',
    selectionName: 'OpenAI GPT (5.5, 5.4, 5.4-mini)',
    description: 'Sets Claude Code model environment variables to the claude-gpt family. Opus => claude-gpt-5.5, Sonnet => claude-gpt-5.4, Haiku => claude-gpt-5.4-mini.',
    selectionDescription: 'Opus => claude-gpt-5.5, Sonnet => claude-gpt-5.4, Haiku => claude-gpt-5.4-mini.',
    aliases: ['claude-gpt-5.4'],
    requiredModels: OPENAI_GPT_MODELS,
    environment: createModelEnvironment({
      opus: 'claude-gpt-5.5',
      sonnet: 'claude-gpt-5.4',
      haiku: 'claude-gpt-5.4-mini',
      subagent: 'claude-gpt-5.4-mini',
    }),
  },
  {
    value: 'claude-gpt-special',
    name: 'OpenAI GPT special price, not always available',
    selectionName: 'OpenAI GPT special price, not always available',
    description: 'Sets Opus and Sonnet to claude-gpt-5.5-sp, Haiku and Subagent to claude-gpt-5.4-mini-sp.',
    selectionDescription: 'Opus and Sonnet => claude-gpt-5.5-sp, Haiku and Subagent => claude-gpt-5.4-mini-sp.',
    aliases: ['gpt-5.5-sp'],
    requiredModels: ['claude-gpt-5.5-sp', 'claude-gpt-5.4-mini-sp'],
    environment: createModelEnvironment({
      opus: 'claude-gpt-5.5-sp',
      sonnet: 'claude-gpt-5.5-sp',
      haiku: 'claude-gpt-5.4-mini-sp',
      subagent: 'claude-gpt-5.4-mini-sp',
    }),
  },
  {
    value: 'deepseek-v4',
    name: 'deepseek-v4',
    selectionName: 'deepseek-v4',
    description: 'Sets Claude Code model environment variables to the claude-deepseek-v4 family. Opus and Sonnet => claude-deepseek-v4-pro, Haiku => claude-deepseek-v4-flash.',
    selectionDescription: 'Opus and Sonnet => claude-deepseek-v4-pro, Haiku => claude-deepseek-v4-flash.',
    requiredModels: DEEPSEEK_V4_MODELS,
    environment: createModelEnvironment({
      opus: 'claude-deepseek-v4-pro',
      sonnet: 'claude-deepseek-v4-pro',
      haiku: 'claude-deepseek-v4-flash',
      subagent: 'claude-deepseek-v4-flash',
    }),
  },
  {
    value: 'deepseek-v4-beta',
    name: 'deepseek-v4 beta',
    selectionName: 'deepseek-v4 beta',
    description: 'Sets Claude Code model environment variables to the claude-deepseek-v4 family. Opus and Sonnet => claude-deepseek-v4-pro, Haiku => claude-deepseek-v4-flash.',
    selectionDescription: 'Opus and Sonnet => claude-deepseek-v4-pro, Haiku => claude-deepseek-v4-flash.',
    requiredModels: DEEPSEEK_V4_MODELS,
    environment: createModelEnvironment({
      opus: 'claude-deepseek-v4-pro',
      sonnet: 'claude-deepseek-v4-pro',
      haiku: 'claude-deepseek-v4-flash',
      subagent: 'claude-deepseek-v4-flash',
    }),
  },
  {
    value: 'minimax-m2.7',
    name: 'minimax-m2.7',
    selectionName: 'minimax-m2.7',
    description: 'Sets all Claude Code model environment variables to claude-minimax-m2.7.',
    selectionDescription: 'Uses claude-minimax-m2.7 for all model aliases.',
    requiredModels: ['claude-minimax-m2.7'],
    environment: createSingleModelEnvironment('claude-minimax-m2.7'),
  },
  {
    value: 'qwen3.6-plus',
    name: 'qwen3.6-plus',
    selectionName: 'qwen3.6-plus',
    description: 'Sets all Claude Code model environment variables to claude-qwen3.6-plus.',
    selectionDescription: 'Uses claude-qwen3.6-plus for all model aliases.',
    requiredModels: ['claude-qwen3.6-plus'],
    environment: createSingleModelEnvironment('claude-qwen3.6-plus'),
  },
  {
    value: 'claude-kimi-k2.6',
    name: 'Kimi K2.6',
    description: 'Sets all Claude Code model environment variables to claude-kimi-k2.6.',
    selectionDescription: 'Uses claude-kimi-k2.6 for all model aliases.',
    requiredModels: ['claude-kimi-k2.6'],
    environment: createSingleModelEnvironment('claude-kimi-k2.6'),
  },
  {
    value: 'glm-5.1',
    name: 'glm-5.1',
    description: 'Sets all Claude Code model environment variables to claude-glm-5.1.',
    selectionDescription: 'Uses claude-glm-5.1 for all model aliases.',
    requiredModels: ['claude-glm-5.1'],
    environment: createSingleModelEnvironment('claude-glm-5.1'),
  },
];

async function fetchModels(apiKey, options = {}) {
  const {
    serviceValue = DEFAULT_SERVICE,
    baseUrl = resolveServiceBaseUrl(serviceValue),
    anthropicVersion = DEFAULT_ANTHROPIC_VERSION,
    timeoutMs = 30000,
  } = options;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${baseUrl}/v1/models`, {
      method: 'GET',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': anthropicVersion,
      },
      signal: controller.signal,
    });

    if (response.ok) {
      let payload;
      try {
        payload = await response.json();
      } catch {
        return {
          valid: false,
          reason: 'invalid_response',
          message: 'Model list response is not valid JSON',
        };
      }

      const models = extractModelIds(payload);
      if (models.length === 0) {
        return {
          valid: false,
          reason: 'models_unavailable',
          message: 'Model list response did not include any model ids',
          models,
        };
      }

      return {
        valid: true,
        models,
        modelsVerified: true,
      };
    }

    if (response.status === 401 || response.status === 403) {
      return {valid: false, reason: 'auth_failed'};
    }

    return {
      valid: false,
      reason: 'server_error',
      status: response.status,
      statusText: response.statusText,
      message: `Server responded with ${response.status} ${response.statusText}`.trim(),
    };
  } catch (error) {
    if (error.name === 'AbortError') {
      return {valid: false, reason: 'timeout', message: `Request timed out after ${Math.round(timeoutMs / 1000)}s`};
    }

    return {valid: false, reason: 'network_error', message: error.message};
  } finally {
    clearTimeout(timeoutId);
  }
}

async function validateToken(apiKey, options = {}) {
  return fetchModels(apiKey, options);
}

function extractModelIds(payload) {
  if (!payload) {
    return [];
  }

  if (Array.isArray(payload)) {
    return payload.map((entry) => entry?.id ?? entry?.name ?? entry).filter(Boolean);
  }

  if (Array.isArray(payload.data)) {
    return payload.data.map((entry) => entry?.id ?? entry?.name ?? entry).filter(Boolean);
  }

  if (Array.isArray(payload.models)) {
    return payload.models.map((entry) => entry?.id ?? entry?.name ?? entry).filter(Boolean);
  }

  return [];
}

function canProceedWithValidation(validation) {
  return validation.valid === true;
}

function normalizeServiceValue(serviceValue) {
  return serviceValue?.trim()?.toLowerCase() || DEFAULT_SERVICE;
}

function getServiceConfig(serviceValue = DEFAULT_SERVICE) {
  return SERVICES[normalizeServiceValue(serviceValue)] ?? null;
}

function resolveServiceBaseUrl(serviceValue = DEFAULT_SERVICE, env = {}) {
  return env.ANTHROPIC_BASE_URL?.trim() || getServiceConfig(serviceValue)?.baseUrl || BASE_URL;
}

function validateTokenFormat(apiKey) {
  const token = apiKey?.trim() ?? '';

  if (!token) {
    return {valid: false, reason: 'missing', message: 'Token is required.'};
  }

  if (token.length < 20) {
    return {valid: false, reason: 'too_short', message: 'Token seems invalid (too short).'};
  }

  return {valid: true};
}

function getServiceLabel(serviceValue = DEFAULT_SERVICE) {
  return getServiceConfig(serviceValue)?.availabilityLabel ?? 'RouterLab';
}

function getWindowsTokenFile(serviceValue = DEFAULT_SERVICE) {
  const service = getServiceConfig(serviceValue);
  if (!service) {
    throw new Error(`Unknown service "${serviceValue}"`);
  }

  return path.join(os.homedir(), '.claude-scionos', service.secureStorageFileName);
}

function hasNonEmptyWindowsTokenFile(tokenFile) {
  try {
    return fs.statSync(tokenFile).size > 0;
  } catch {
    return false;
  }
}

function getServiceStrategies(serviceValue = DEFAULT_SERVICE) {
  const service = getServiceConfig(serviceValue);
  if (!service?.strategyValues?.length) {
    return [];
  }

  return service.strategyValues
    .map((strategyValue) => {
      const strategy = STRATEGIES.find((entry) => entry.value === strategyValue) ?? null;
      if (service.value === 'llm' && strategy?.value === 'claude') {
        return {
          ...strategy,
          selectionDescription: 'Standard behavior. Claude decides which model to use.',
          requiredModels: LLM_CLAUDE_MODELS,
        };
      }

      if (service.value === 'llm' && strategy?.value === 'deepseek-v4') {
        return {
          ...strategy,
          description: 'Sets Claude Code model environment variables to the claude-deepseek-v4 family. Opus and Sonnet => claude-deepseek-v4-pro, Haiku => claude-deepseek-v4-flash.',
          selectionDescription: 'Opus and Sonnet => claude-deepseek-v4-pro, Haiku => claude-deepseek-v4-flash.',
          requiredModels: LLM_DEEPSEEK_V4_MODELS,
          environment: createModelEnvironment({
            opus: 'claude-deepseek-v4-pro',
            sonnet: 'claude-deepseek-v4-pro',
            haiku: 'claude-deepseek-v4-flash',
            subagent: 'claude-deepseek-v4-flash',
          }),
        };
      }

      if (service.value === 'llm' && strategy?.value === 'minimax-m2.7') {
        return {
          ...strategy,
          description: 'Sets all Claude Code model environment variables to claude-minimax-m2.7.',
          selectionDescription: 'Uses claude-minimax-m2.7 for all model aliases.',
          requiredModels: ['claude-minimax-m2.7'],
          environment: createSingleModelEnvironment('claude-minimax-m2.7'),
        };
      }

      if (service.value === 'llm' && strategy?.value === 'glm-5.1') {
        return {
          ...strategy,
          description: 'Sets all Claude Code model environment variables to claude-glm-5.1.',
          selectionDescription: 'Uses claude-glm-5.1 for all model aliases.',
          requiredModels: ['claude-glm-5.1'],
          environment: createSingleModelEnvironment('claude-glm-5.1'),
        };
      }

      return strategy;
    })
    .filter(Boolean);
}

function normalizeStrategyValue(strategyValue) {
  if (strategyValue === 'claude-gpt-5.4') {
    return 'claude-gpt';
  }

  if (strategyValue === 'gpt-5.4-sp') {
    return 'claude-gpt-special';
  }

  return strategyValue;
}

function findStrategy(strategyValue, serviceValue = DEFAULT_SERVICE) {
  const normalizedValue = normalizeStrategyValue(strategyValue);
  return getServiceStrategies(serviceValue).find((strategy) => (
    strategy.value === normalizedValue || strategy.aliases?.includes(strategyValue)
  )) ?? null;
}

function getRequiredModels(strategy) {
  return strategy?.requiredModels ?? strategy?.verificationModels ?? strategy?.mappedModels ?? [];
}

function hasVerifiedModelIds(modelIds) {
  return Array.isArray(modelIds) && modelIds.length > 0;
}

function hasExploitableModelIds(modelIds, serviceValue = DEFAULT_SERVICE) {
  if (!hasVerifiedModelIds(modelIds)) {
    return false;
  }

  const serviceStrategies = getServiceStrategies(serviceValue);
  const knownModelIds = new Set(
    serviceStrategies.flatMap((strategy) => getRequiredModels(strategy)),
  );

  if (knownModelIds.size === 0) {
    return false;
  }

  return modelIds.some((modelId) => knownModelIds.has(modelId));
}

function assessStrategy(strategyValue, modelIds = [], serviceValue = DEFAULT_SERVICE) {
  const serviceLabel = getServiceLabel(serviceValue);
  const strategy = findStrategy(strategyValue, serviceValue);
  if (!strategy) {
    return {
      available: false,
      level: 'unavailable',
      note: 'Unknown strategy.',
      strategy: null,
    };
  }

  const requiredModels = getRequiredModels(strategy);
  if (!requiredModels.length) {
    return {
      available: true,
      level: 'ready',
      note: 'Always available.',
      strategy,
    };
  }

  if (!hasExploitableModelIds(modelIds, serviceValue)) {
    return {
      available: true,
      level: 'unknown',
      note: 'Availability not verified.',
      strategy,
    };
  }

  const availableModels = new Set(modelIds);
  const presentCount = requiredModels.filter((model) => availableModels.has(model)).length;

  if (presentCount === requiredModels.length) {
    return {
      available: true,
      level: 'ready',
      note: `Verified on ${serviceLabel}.`,
      strategy,
    };
  }

  if (presentCount > 0) {
    return {
      available: true,
      level: 'partial',
      note: `Partially available on ${serviceLabel}.`,
      strategy,
    };
  }

  return {
    available: false,
    level: 'unavailable',
    note: `Not reported by ${serviceLabel}.`,
    strategy,
  };
}

function listStrategies(modelIds = [], serviceValue = DEFAULT_SERVICE) {
  return getServiceStrategies(serviceValue).map((strategy) => ({
    ...strategy,
    availability: assessStrategy(strategy.value, modelIds, serviceValue),
  }));
}

function assessStrategyLaunch(strategyValue, modelIds = [], serviceValue = DEFAULT_SERVICE) {
  const availability = assessStrategy(strategyValue, modelIds, serviceValue);
  const serviceLabel = getServiceLabel(serviceValue);
  const requiredModels = getRequiredModels(availability.strategy);

  if (!availability.strategy) {
    return {
      ready: false,
      note: 'Unknown strategy.',
      missingModels: [],
      requiredModels: [],
      availability,
    };
  }

  if (!requiredModels.length || !hasExploitableModelIds(modelIds, serviceValue)) {
    return {
      ready: availability.level !== 'unavailable',
      note: availability.note,
      missingModels: [],
      requiredModels,
      availability,
    };
  }

  const missingModels = requiredModels.filter((model) => !modelIds.includes(model));
  if (missingModels.length === 0) {
    return {
      ready: true,
      note: `Default Claude Code launch verified on ${serviceLabel}.`,
      missingModels,
      requiredModels,
      availability,
    };
  }

  const note = requiredModels.length === 1
    ? `Default Claude Code launch requires ${requiredModels[0]}, which is not reported by ${serviceLabel}.`
    : `Default Claude Code launch requires all of: ${requiredModels.join(', ')}. Missing on ${serviceLabel}: ${missingModels.join(', ')}.`;

  return {
    ready: false,
    note,
    missingModels,
    requiredModels,
    availability,
  };
}

function getFallbackStrategy(strategyValue, modelIds = [], serviceValue = DEFAULT_SERVICE) {
  const normalizedValue = normalizeStrategyValue(strategyValue);
  if (hasExploitableModelIds(modelIds, serviceValue)) {
    return assessStrategyLaunch(normalizedValue, modelIds, serviceValue).ready ? normalizedValue : null;
  }

  const availability = assessStrategy(normalizedValue, modelIds, serviceValue);
  return availability.level === 'unavailable' ? null : normalizedValue;
}

function getStrategyChoices(modelIds = [], serviceValue = DEFAULT_SERVICE) {
  return listStrategies(modelIds, serviceValue).map((strategy) => ({
    name: strategy.selectionName ?? strategy.name ?? strategy.value,
    value: strategy.value,
    description: strategy.selectionDescription ?? strategy.description,
  }));
}

function normalizeSubagentModelChoice(subagentModelChoice = 'default') {
  return subagentModelChoice?.trim()?.toLowerCase() || 'default';
}

function getSubagentModelChoices(serviceValue = DEFAULT_SERVICE) {
  return normalizeServiceValue(serviceValue) === 'llm'
    ? LLM_SUBAGENT_MODEL_CHOICES
    : SUBAGENT_MODEL_CHOICES;
}

function getSubagentModelOverride(subagentModelChoice = 'default', serviceValue = DEFAULT_SERVICE) {
  const normalizedChoice = normalizeSubagentModelChoice(subagentModelChoice);
  const choices = getSubagentModelChoices(serviceValue);
  if (!Object.hasOwn(choices, normalizedChoice)) {
    const supportedValues = Object.keys(choices).join(', ');
    throw new Error(`Unknown subagent model "${subagentModelChoice}". Supported values: ${supportedValues}.`);
  }

  return choices[normalizedChoice];
}

function getStrategyEnvironment(strategyValue, serviceValue = DEFAULT_SERVICE, options = {}) {
  const strategy = findStrategy(strategyValue, serviceValue);
  if (!strategy) {
    throw new Error(`Unknown strategy "${strategyValue}" for service "${serviceValue}"`);
  }

  const environment = {...(strategy.environment ?? {})};
  const normalizedServiceValue = normalizeServiceValue(serviceValue);
  const normalizedStrategyValue = normalizeStrategyValue(strategyValue);
  const subagentModelOverride = getSubagentModelOverride(options.subagentModel, normalizedServiceValue);

  if (subagentModelOverride) {
    environment.CLAUDE_CODE_SUBAGENT_MODEL = subagentModelOverride;
  }

  return environment;
}

function getSecureStorageBackend() {
  if (process.platform === 'win32') {
    return {supported: true, backend: 'Windows DPAPI'};
  }

  if (process.platform === 'darwin') {
    return {supported: true, backend: 'macOS Keychain'};
  }

  if (process.platform === 'linux') {
    return commandExists('secret-tool')
      ? {supported: true, backend: 'Linux Secret Service'}
      : {supported: false, backend: 'Linux Secret Service', reason: '`secret-tool` not found'};
  }

  return {supported: false, backend: 'Unknown', reason: 'Unsupported operating system'};
}

function commandExists(command) {
  const result = spawnSync(command, ['--help'], {encoding: 'utf8'});
  return !result.error;
}

function runPowerShell(command, options = {}) {
  const {
    env = {},
    input,
  } = options;
  const powershell = process.env.SystemRoot
    ? path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
    : 'powershell.exe';
  const childEnv = {
    ...process.env,
    ...(process.platform === 'win32' ? {PSModulePath: WINDOWS_POWERSHELL_MODULE_PATHS.join(';')} : {}),
    ...env,
  };

  const result = spawnSync(powershell, ['-NoProfile', '-NonInteractive', '-Command', command], {
    encoding: 'utf8',
    input,
    env: childEnv,
  });

  if (result.error) {
    throw result.error;
  }

  if (result.status !== 0) {
    throw new Error((result.stderr || result.stdout || 'PowerShell command failed').trim());
  }

  return result.stdout.trim();
}

function runCommand(command, args, options = {}) {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    input: options.input,
    env: options.env,
  });

  if (result.error) {
    throw result.error;
  }

  return result;
}

function storeMacOSToken(service, token) {
  // `security add-generic-password` requires `-w` for non-interactive writes.
  // Keep this branch isolated so a safer native macOS path can replace it later.
  return runCommand('security', [
    'add-generic-password',
    '-U',
    '-a',
    service.secureStorageAccount,
    '-s',
    SECURE_STORAGE_SERVICE,
    '-w',
    token,
  ]);
}

function storeToken(token, serviceValue = DEFAULT_SERVICE) {
  const service = getServiceConfig(serviceValue);
  if (!service) {
    throw new Error(`Unknown service "${serviceValue}"`);
  }

  const storage = getSecureStorageBackend();
  if (!storage.supported) {
    throw new Error(storage.reason || 'Secure storage is not available on this machine');
  }

  if (process.platform === 'win32') {
    const tokenFile = getWindowsTokenFile(service.value);
    fs.mkdirSync(path.dirname(tokenFile), {recursive: true});
    const encrypted = runPowerShell(
      '$token = [Console]::In.ReadToEnd(); if ([string]::IsNullOrEmpty($token)) { throw "Token input is empty" }; $secure = ConvertTo-SecureString $token -AsPlainText -Force; ConvertFrom-SecureString $secure',
      {input: token},
    );
    fs.writeFileSync(tokenFile, encrypted, 'utf8');

    if (!hasNonEmptyWindowsTokenFile(tokenFile)) {
      throw new Error('Secure token file was created but no encrypted content was written');
    }

    return storage;
  }

  if (process.platform === 'darwin') {
    const result = storeMacOSToken(service, token);

    if (result.status !== 0) {
      throw new Error((result.stderr || result.stdout || 'Unable to store token in Keychain').trim());
    }

    return storage;
  }

  const result = runCommand('secret-tool', [
    'store',
    `--label=${service.secureStorageLabel}`,
    'service',
    SECURE_STORAGE_SERVICE,
    'account',
    service.secureStorageAccount,
  ], {
    input: token,
  });

  if (result.status !== 0) {
    throw new Error((result.stderr || result.stdout || 'Unable to store token in Secret Service').trim());
  }

  return storage;
}

function getStoredToken(serviceValue = DEFAULT_SERVICE) {
  const service = getServiceConfig(serviceValue);
  if (!service) {
    return null;
  }

  const storage = getSecureStorageBackend();
  if (!storage.supported) {
    return null;
  }

  if (process.platform === 'win32') {
    const tokenFile = getWindowsTokenFile(service.value);
    if (!fs.existsSync(tokenFile)) {
      return null;
    }

    if (!hasNonEmptyWindowsTokenFile(tokenFile)) {
      return null;
    }

    const encrypted = fs.readFileSync(tokenFile, 'utf8').trim();
    if (!encrypted) {
      return null;
    }

    const token = runPowerShell(
      '$encrypted = [Console]::In.ReadToEnd(); if ([string]::IsNullOrWhiteSpace($encrypted)) { throw "Encrypted token input is empty" }; $secure = $encrypted | ConvertTo-SecureString; $ptr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure); try { [System.Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) } finally { [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }',
      {input: encrypted},
    );
    return token || null;
  }

  if (process.platform === 'darwin') {
    const result = runCommand('security', [
      'find-generic-password',
      '-a',
      service.secureStorageAccount,
      '-s',
      SECURE_STORAGE_SERVICE,
      '-w',
    ]);
    return result.status === 0 ? result.stdout.trim() || null : null;
  }

  const result = runCommand('secret-tool', [
    'lookup',
    'service',
    SECURE_STORAGE_SERVICE,
    'account',
    service.secureStorageAccount,
  ]);
  return result.status === 0 ? result.stdout.trim() || null : null;
}

function deleteStoredToken(serviceValue = DEFAULT_SERVICE) {
  const service = getServiceConfig(serviceValue);
  if (!service) {
    return false;
  }

  const storage = getSecureStorageBackend();
  if (!storage.supported) {
    return false;
  }

  if (process.platform === 'win32') {
    const tokenFile = getWindowsTokenFile(service.value);
    if (!fs.existsSync(tokenFile)) {
      return false;
    }

    fs.unlinkSync(tokenFile);
    return true;
  }

  if (process.platform === 'darwin') {
    const result = runCommand('security', [
      'delete-generic-password',
      '-a',
      service.secureStorageAccount,
      '-s',
      SECURE_STORAGE_SERVICE,
    ]);
    return result.status === 0;
  }

  const result = runCommand('secret-tool', [
    'clear',
    'service',
    SECURE_STORAGE_SERVICE,
    'account',
    service.secureStorageAccount,
  ]);
  return result.status === 0;
}

function getStoredTokenStatus(serviceValue = DEFAULT_SERVICE) {
  const storage = getSecureStorageBackend();

  if (process.platform === 'win32') {
    const tokenFile = getWindowsTokenFile(serviceValue);
    return {
      ...storage,
      stored: fs.existsSync(tokenFile) && hasNonEmptyWindowsTokenFile(tokenFile),
    };
  }

  const storedToken = getStoredToken(serviceValue);
  return {
    ...storage,
    stored: Boolean(storedToken),
  };
}

export {
  BASE_URL,
  DEFAULT_CLAUDE_MODELS,
  LLM_CLAUDE_MODELS,
  DEFAULT_SERVICE,
  DEFAULT_ANTHROPIC_VERSION,
  AWS_CLAUDE_MODELS,
  OPENAI_GPT_MODELS,
  DEEPSEEK_V4_MODELS,
  LLM_DEEPSEEK_V4_MODELS,
  SUBAGENT_MODEL_CHOICES,
  LLM_SUBAGENT_MODEL_CHOICES,
  SECURE_STORAGE_SERVICE,
  SERVICES,
  STRATEGIES,
  assessStrategy,
  assessStrategyLaunch,
  canProceedWithValidation,
  deleteStoredToken,
  fetchModels,
  getFallbackStrategy,
  getSecureStorageBackend,
  getServiceConfig,
  getServiceStrategies,
  getStoredToken,
  getStoredTokenStatus,
  getSubagentModelOverride,
  getStrategyEnvironment,
  hasExploitableModelIds,
  getStrategyChoices,
  hasVerifiedModelIds,
  listStrategies,
  resolveServiceBaseUrl,
  storeToken,
  validateToken,
  validateTokenFormat,
};
