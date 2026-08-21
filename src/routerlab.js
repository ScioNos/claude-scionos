import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export const DEFAULT_SERVICE = 'routerlab';
export const DEFAULT_ANTHROPIC_VERSION = '2023-06-01';
export const LEGACY_TOKEN_ENV_KEY = 'ANTHROPIC_AUTH_TOKEN';
export const LEGACY_BASE_URL_ENV_KEY = 'ANTHROPIC_BASE_URL';

export const ROUTERLAB_CLAUDE_CODE_SUBAGENT_MODEL = 'aws-claude-haiku-4-5';
export const LLM_CLAUDE_CODE_SUBAGENT_MODEL = 'claude-haiku-4-5';

export const ROUTERLAB_CLAUDE_CODE_SUBAGENT_MODELS = [
  'claude-haiku-4-5',
  'aws-claude-haiku-4-5',
  'deepseek-v4-flash-0731',
  'gpt-5.6-luna',
];

export const LLM_CLAUDE_CODE_SUBAGENT_MODELS = [
  'claude-haiku-4-5',
  'deepseek-v4-flash-0731',
  'gpt-5.6-luna',
];

export const DEFAULT_CLAUDE_MODELS = [
  'claude-fable-5',
  'claude-opus-5',
  'claude-sonnet-5',
  'claude-haiku-4-5',
];

export const LLM_CLAUDE_MODELS = [
  'claude-fable-5',
  'claude-opus-5',
  'claude-sonnet-5',
];

export const AWS_CLAUDE_MODELS = [
  'aws-claude-haiku-4-5',
  'aws-claude-sonnet-5',
  'aws-claude-opus-5',
];

export const OPENAI_GPT_MODELS = [
  'gpt-5.6-sol',
  'gpt-5.6-terra',
  'gpt-5.6-luna',
  ROUTERLAB_CLAUDE_CODE_SUBAGENT_MODEL,
];

export const DEEPSEEK_V4_MODELS = [
  'deepseek-v4-pro-0813',
  'deepseek-v4-flash-0731',
];

export const LLM_DEEPSEEK_V4_MODELS = DEEPSEEK_V4_MODELS;

export const SUBAGENT_MODEL_CHOICES = {
  default: null,
  haiku: 'claude-haiku-4-5',
  'claude-haiku-4-5': 'claude-haiku-4-5',
  'aws-claude-haiku-4-5': 'aws-claude-haiku-4-5',
  'deepseek-v4-flash-0731': 'deepseek-v4-flash-0731',
  'gpt-5.6-luna': 'gpt-5.6-luna',
  // legacy backward compatible mappings
  'gpt-5.4-mini': 'gpt-5.6-luna',
  'claude-deepseek-v4-flash': 'deepseek-v4-flash-0731',
};

export const LLM_SUBAGENT_MODEL_CHOICES = {
  default: null,
  haiku: 'claude-haiku-4-5',
  'claude-haiku-4-5': 'claude-haiku-4-5',
  'deepseek-v4-flash-0731': 'deepseek-v4-flash-0731',
  'gpt-5.6-luna': 'gpt-5.6-luna',
  // legacy backward compatible mappings
  'gpt-5.4-mini': 'gpt-5.6-luna',
  'claude-deepseek-v4-flash': 'deepseek-v4-flash-0731',
};

export const SERVICES = {
  routerlab: {
    value: 'routerlab',
    label: 'RouterLab',
    availabilityLabel: 'RouterLab',
    tokenPromptLabel: 'RouterLab',
    baseUrl: 'https://api.routerlab.ch',
    secureStorageAccount: 'routerlab-token',
    secureStorageLabel: 'RouterLab Token',
    secureStorageFileName: 'routerlab-token.secure.txt',
    legacySecureStorageFileName: 'routerlab-token.secure.txt',
    tokenEnvKeys: ['ROUTERLAB_API_KEY', 'CLAUDE_SCIONOS_ROUTERLAB_TOKEN', 'WRAPPER_SCIONOS_ROUTERLAB_TOKEN'],
    baseUrlEnvKeys: ['ROUTERLAB_BASE_URL', 'CLAUDE_SCIONOS_ROUTERLAB_BASE_URL', 'WRAPPER_SCIONOS_ROUTERLAB_BASE_URL'],
    strategyValues: [
      'default',
      'aws',
      'claude-gpt',
      'deepseek',
      'kimi-k3',
      'glm-5.2',
      'minimax-m3',
    ],
  },
  llm: {
    value: 'llm',
    label: 'RouterLab LLM',
    availabilityLabel: 'RouterLab LLM',
    tokenPromptLabel: 'RouterLab LLM',
    baseUrl: 'https://llm-api.routerlab.ch',
    secureStorageAccount: 'routerlab-llm-token',
    secureStorageLabel: 'RouterLab LLM Token',
    secureStorageFileName: 'routerlab-llm-token.secure.txt',
    legacySecureStorageFileName: 'routerlab-llm-token.secure.txt',
    tokenEnvKeys: ['ROUTERLAB_LLM_API_KEY', 'CLAUDE_SCIONOS_LLM_TOKEN', 'WRAPPER_SCIONOS_LLM_TOKEN'],
    baseUrlEnvKeys: ['ROUTERLAB_LLM_BASE_URL', 'CLAUDE_SCIONOS_LLM_BASE_URL', 'WRAPPER_SCIONOS_LLM_BASE_URL'],
    strategyValues: [
      'claude',
      'claude-gpt',
      'qwen3.8-max',
      'minimax-m3',
      'grok-4.6',
      'glm-5.2',
      'kimi-k3',
      'deepseek',
    ],
  },
};

export const SECURE_STORAGE_SERVICE = 'claude-scionos';
export const BASE_URL = SERVICES[DEFAULT_SERVICE].baseUrl;

const WINDOWS_POWERSHELL_MODULE_PATHS = [
  'C:\\Program Files\\WindowsPowerShell\\Modules',
  'C:\\WINDOWS\\System32\\WindowsPowerShell\\v1.0\\Modules',
];

function createModelEnvironment({ opus, sonnet, haiku, subagent = null }) {
  const env = {
    ANTHROPIC_DEFAULT_OPUS_MODEL: opus,
    ANTHROPIC_DEFAULT_SONNET_MODEL: sonnet,
    ANTHROPIC_DEFAULT_HAIKU_MODEL: haiku,
  };

  if (subagent) {
    env.CLAUDE_CODE_SUBAGENT_MODEL = subagent;
  }

  return env;
}

function createSingleModelEnvironment(model) {
  return createModelEnvironment({
    opus: model,
    sonnet: model,
    haiku: model,
    subagent: model,
  });
}

export const STRATEGIES = [
  {
    value: 'default',
    name: 'Claude Native',
    description: 'Adds Claude Fable 5 and pins the Opus, Sonnet, and Haiku aliases to their native RouterLab models.',
    selectionName: 'Claude Native',
    selectionDescription: 'Custom => Claude Fable 5, Opus => Claude Opus 5, Sonnet => Claude Sonnet 5, Haiku and subagents => Claude Haiku 4.5.',
    requiredModels: DEFAULT_CLAUDE_MODELS,
    environment: createModelEnvironment({
      opus: 'claude-opus-5',
      sonnet: 'claude-sonnet-5',
      haiku: 'claude-haiku-4-5',
      subagent: 'claude-fable-5',
    }),
    claudeCodeEnvironment: {
      ANTHROPIC_CUSTOM_MODEL_OPTION: 'claude-fable-5',
      ANTHROPIC_CUSTOM_MODEL_OPTION_NAME: 'Claude Fable 5',
      ...createModelEnvironment({
        opus: 'claude-opus-5',
        sonnet: 'claude-sonnet-5',
        haiku: 'claude-haiku-4-5',
        subagent: 'claude-haiku-4-5',
      }),
    },
  },
  {
    value: 'aws',
    name: 'Claude via AWS',
    description: 'Sets Claude Code model environment variables to AWS-backed Claude variants.',
    selectionName: '💸 Claude via AWS (-50%)',
    selectionDescription: 'Use aws-claude-haiku, aws-claude-sonnet, aws-claude-opus.',
    requiredModels: AWS_CLAUDE_MODELS,
    environment: createModelEnvironment({
      opus: 'aws-claude-opus-5',
      sonnet: 'aws-claude-sonnet-5',
      haiku: 'aws-claude-haiku-4-5',
      subagent: 'aws-claude-haiku-4-5',
    }),
  },
  {
    value: 'claude',
    name: 'Claude',
    description: 'Custom => Claude Fable 5, Opus => Claude Opus 5, Sonnet => Claude Sonnet 5.',
    selectionName: 'Claude',
    selectionDescription: 'Custom => Claude Fable 5, Opus => Claude Opus 5, Sonnet => Claude Sonnet 5.',
    requiredModels: LLM_CLAUDE_MODELS,
    environment: createModelEnvironment({
      opus: 'claude-opus-5',
      sonnet: 'claude-sonnet-5',
      haiku: 'claude-fable-5',
    }),
  },
  {
    value: 'claude-gpt',
    name: 'OpenAI GPT',
    description: 'Opus => GPT 5.6 Sol, Sonnet => GPT 5.6 Terra, Haiku => GPT 5.6 Luna.',
    selectionDescription: 'Opus => GPT 5.6 Sol, Sonnet => GPT 5.6 Terra, Haiku => GPT 5.6 Luna.',
    aliases: ['claude-gpt-5.4'],
    requiredModels: OPENAI_GPT_MODELS,
    environment: createModelEnvironment({
      opus: 'gpt-5.6-sol',
      sonnet: 'gpt-5.6-terra',
      haiku: 'gpt-5.6-luna',
    }),
  },
  {
    value: 'glm-5.1',
    name: 'glm-5.1',
    description: 'Sets all Claude Code model environment variables to claude-glm-5.1.',
    selectionDescription: 'Uses claude-glm-5.1 for all model aliases.',
    requiredModels: ['claude-glm-5.1'],
    environment: createSingleModelEnvironment('claude-glm-5.1'),
  },
  {
    value: 'glm-5.2',
    name: 'glm-5.2',
    description: 'Uses glm-5.2 for all main model aliases.',
    selectionDescription: 'Uses glm-5.2 for Opus, Sonnet, and Haiku.',
    requiredModels: ['glm-5.2', ROUTERLAB_CLAUDE_CODE_SUBAGENT_MODEL],
    environment: createModelEnvironment({
      opus: 'glm-5.2',
      sonnet: 'glm-5.2',
      haiku: 'glm-5.2',
    }),
  },
  {
    value: 'minimax-m3',
    name: 'minimax-m3',
    selectionName: 'minimax-m3',
    description: 'Uses minimax-m3 for all main model aliases.',
    selectionDescription: 'Uses minimax-m3 for Opus, Sonnet, and Haiku.',
    requiredModels: ['minimax-m3', ROUTERLAB_CLAUDE_CODE_SUBAGENT_MODEL],
    environment: createModelEnvironment({
      opus: 'minimax-m3',
      sonnet: 'minimax-m3',
      haiku: 'minimax-m3',
    }),
  },
  {
    value: 'qwen3.8-max',
    name: 'qwen3.8-max',
    selectionName: 'qwen3.8-max',
    description: 'Uses qwen3.8-max for all main model aliases.',
    selectionDescription: 'Uses qwen3.8-max for Opus, Sonnet, and Haiku.',
    requiredModels: ['qwen3.8-max'],
    environment: createModelEnvironment({
      opus: 'qwen3.8-max',
      sonnet: 'qwen3.8-max',
      haiku: 'qwen3.8-max',
    }),
  },
  {
    value: 'grok-4.6',
    name: 'grok-4.6',
    selectionName: 'grok-4.6',
    description: 'Uses grok-4.6 for all main model aliases.',
    selectionDescription: 'Uses grok-4.6 for Opus, Sonnet, and Haiku.',
    requiredModels: ['grok-4.6'],
    environment: createModelEnvironment({
      opus: 'grok-4.6',
      sonnet: 'grok-4.6',
      haiku: 'grok-4.6',
    }),
  },
  {
    value: 'deepseek',
    name: 'DeepSeek V4',
    selectionName: 'DeepSeek V4',
    description: 'Opus and Sonnet => deepseek-v4-pro-0813, Haiku => deepseek-v4-flash-0731.',
    selectionDescription: 'Opus and Sonnet => deepseek-v4-pro-0813, Haiku => deepseek-v4-flash-0731.',
    aliases: ['deepseek-v4', 'claude-deepseek'],
    requiredModels: ['deepseek-v4-pro-0813', 'deepseek-v4-flash-0731'],
    environment: createModelEnvironment({
      opus: 'deepseek-v4-pro-0813',
      sonnet: 'deepseek-v4-pro-0813',
      haiku: 'deepseek-v4-flash-0731',
      subagent: 'deepseek-v4-flash-0731',
    }),
  },
  {
    value: 'kimi-k3',
    name: 'kimi-k3',
    selectionName: 'kimi-k3',
    description: 'Uses kimi-k3 for all main model aliases.',
    selectionDescription: 'Uses kimi-k3 for Opus, Sonnet, and Haiku.',
    requiredModels: ['kimi-k3', ROUTERLAB_CLAUDE_CODE_SUBAGENT_MODEL],
    environment: createModelEnvironment({
      opus: 'kimi-k3',
      sonnet: 'kimi-k3',
      haiku: 'kimi-k3',
    }),
  },
  {
    value: 'deepseek-v4-flash-0731',
    name: 'deepseek-v4-flash-0731',
    selectionName: 'deepseek-v4-flash-0731',
    description: 'Uses deepseek-v4-flash-0731 for all main model aliases.',
    selectionDescription: 'Uses deepseek-v4-flash-0731 for Opus, Sonnet, and Haiku.',
    requiredModels: ['deepseek-v4-flash-0731', ROUTERLAB_CLAUDE_CODE_SUBAGENT_MODEL],
    environment: createModelEnvironment({
      opus: 'deepseek-v4-flash-0731',
      sonnet: 'deepseek-v4-flash-0731',
      haiku: 'deepseek-v4-flash-0731',
    }),
  },
];

function llmSingleModelStrategy(model) {
  return {
    description: `Uses ${model} for all main model aliases. Select a subagent model at launch.`,
    selectionDescription: `Uses ${model} for all main model aliases. Select a subagent model at launch.`,
    requiredModels: [model],
    allowSubagentOverride: false,
    environment: createModelEnvironment({ opus: model, sonnet: model, haiku: model }),
  };
}

export const LLM_STRATEGY_OVERRIDES = {
  claude: {
    description: 'Custom and Haiku => Claude Fable 5, Opus => Claude Opus 5, Sonnet => Claude Sonnet 5. Select a subagent model at launch.',
    selectionDescription: 'Custom and Haiku => Claude Fable 5, Opus => Claude Opus 5, Sonnet => Claude Sonnet 5. Select a subagent model at launch.',
    requiredModels: LLM_CLAUDE_MODELS,
    allowSubagentOverride: false,
    claudeCodeEnvironment: {
      ANTHROPIC_CUSTOM_MODEL_OPTION: 'claude-fable-5',
      ANTHROPIC_CUSTOM_MODEL_OPTION_NAME: 'Claude Fable 5',
      ...createModelEnvironment({
        opus: 'claude-opus-5',
        sonnet: 'claude-sonnet-5',
        haiku: 'claude-fable-5',
      }),
    },
    environment: createModelEnvironment({
      opus: 'claude-opus-5',
      sonnet: 'claude-sonnet-5',
      haiku: 'claude-fable-5',
    }),
  },
  'claude-gpt': {
    description: 'Opus => GPT 5.6 Sol, Sonnet => GPT 5.6 Terra, Haiku => GPT 5.6 Luna. Select a subagent model at launch.',
    selectionDescription: 'Opus => GPT 5.6 Sol, Sonnet => GPT 5.6 Terra, Haiku => GPT 5.6 Luna. Select a subagent model at launch.',
    requiredModels: ['gpt-5.6-sol', 'gpt-5.6-terra', 'gpt-5.6-luna'],
    allowSubagentOverride: false,
    environment: createModelEnvironment({
      opus: 'gpt-5.6-sol',
      sonnet: 'gpt-5.6-terra',
      haiku: 'gpt-5.6-luna',
    }),
  },
  'glm-5.2': {
    description: 'Uses glm-5.2 for all main model aliases. Select a subagent model at launch.',
    selectionDescription: 'Uses glm-5.2 for all main model aliases. Select a subagent model at launch.',
    requiredModels: ['glm-5.2'],
    allowSubagentOverride: false,
    environment: createModelEnvironment({
      opus: 'glm-5.2',
      sonnet: 'glm-5.2',
      haiku: 'glm-5.2',
    }),
  },
  'qwen3.8-max': llmSingleModelStrategy('qwen3.8-max'),
  'minimax-m3': llmSingleModelStrategy('minimax-m3'),
  'grok-4.6': llmSingleModelStrategy('grok-4.6'),
  'kimi-k3': llmSingleModelStrategy('kimi-k3'),
  deepseek: {
    description: 'Opus and Sonnet => deepseek-v4-pro-0813, Haiku => deepseek-v4-flash-0731. Select a subagent model at launch.',
    selectionDescription: 'Opus and Sonnet => deepseek-v4-pro-0813, Haiku => deepseek-v4-flash-0731. Select a subagent model at launch.',
    requiredModels: ['deepseek-v4-pro-0813', 'deepseek-v4-flash-0731'],
    allowSubagentOverride: false,
    environment: createModelEnvironment({
      opus: 'deepseek-v4-pro-0813',
      sonnet: 'deepseek-v4-pro-0813',
      haiku: 'deepseek-v4-flash-0731',
    }),
  },
  'deepseek-v4-flash-0731': llmSingleModelStrategy('deepseek-v4-flash-0731'),
};

export function normalizeServiceValue(serviceValue = DEFAULT_SERVICE) {
  return serviceValue?.trim()?.toLowerCase() || DEFAULT_SERVICE;
}

export function getServiceConfig(serviceValue = DEFAULT_SERVICE) {
  return SERVICES[normalizeServiceValue(serviceValue)] ?? null;
}

export function requireServiceConfig(serviceValue = DEFAULT_SERVICE) {
  const service = getServiceConfig(serviceValue);
  if (!service) {
    throw new Error(`Unknown service "${serviceValue}". Supported values: ${Object.keys(SERVICES).join(', ')}.`);
  }
  return service;
}

export function resolveServiceBaseUrl(serviceValue = DEFAULT_SERVICE, env = {}) {
  const service = requireServiceConfig(serviceValue);
  return env.ANTHROPIC_BASE_URL?.trim() || service.baseUrl;
}

export function resolveServiceEnvToken(serviceValue = DEFAULT_SERVICE, env = {}) {
  const service = requireServiceConfig(serviceValue);
  for (const key of service.tokenEnvKeys ?? []) {
    const value = env[key]?.trim();
    if (value) {
      return { token: value, source: 'env', envKey: key };
    }
  }

  const legacyToken = env[LEGACY_TOKEN_ENV_KEY]?.trim();
  if (legacyToken) {
    return { token: legacyToken, source: 'legacy-env', envKey: LEGACY_TOKEN_ENV_KEY };
  }

  return { token: null, source: null, envKey: null };
}

export function normalizeStrategyValue(strategyValue) {
  if (strategyValue === 'claude-gpt-5.4') {
    return 'claude-gpt';
  }
  if (strategyValue === 'deepseek-v4' || strategyValue === 'claude-deepseek') {
    return 'deepseek';
  }
  return strategyValue;
}

export function getServiceStrategies(serviceValue = DEFAULT_SERVICE) {
  const service = requireServiceConfig(serviceValue);
  return service.strategyValues
    .map((value) => {
      const strategy = STRATEGIES.find((entry) => entry.value === value);
      if (service.value === 'llm' && strategy) {
        return {
          ...strategy,
          ...(LLM_STRATEGY_OVERRIDES[strategy.value] ?? {}),
          allowSubagentOverride: false,
        };
      }
      return strategy ? { ...strategy, allowSubagentOverride: false } : strategy;
    })
    .filter(Boolean);
}

export function findStrategy(strategyValue, serviceValue = DEFAULT_SERVICE) {
  const normalized = normalizeStrategyValue(strategyValue);
  return getServiceStrategies(serviceValue).find((strategy) => (
    strategy.value === normalized || strategy.aliases?.includes(strategyValue)
  )) ?? null;
}

export function getStrategyDisplayName(strategyValue, serviceValue = DEFAULT_SERVICE) {
  const strategy = findStrategy(strategyValue, serviceValue);
  return strategy?.selectionName ?? strategy?.name ?? strategy?.value ?? strategyValue;
}

export function getClaudeCodeSubagentModels(serviceValue = DEFAULT_SERVICE) {
  return normalizeServiceValue(serviceValue) === 'llm'
    ? LLM_CLAUDE_CODE_SUBAGENT_MODELS
    : ROUTERLAB_CLAUDE_CODE_SUBAGENT_MODELS;
}

export function isSupportedClaudeCodeSubagentModel(model, serviceValue = DEFAULT_SERVICE) {
  const normalized = String(model ?? '').trim();
  return getClaudeCodeSubagentModels(serviceValue).includes(normalized);
}

function normalizeSubagentModelChoice(subagentModelChoice = 'default') {
  return subagentModelChoice?.trim()?.toLowerCase() || 'default';
}

function getSubagentModelChoices(serviceValue = DEFAULT_SERVICE) {
  return normalizeServiceValue(serviceValue) === 'llm'
    ? LLM_SUBAGENT_MODEL_CHOICES
    : SUBAGENT_MODEL_CHOICES;
}

export function getSubagentModelOverride(subagentModelChoice = 'default', serviceValue = DEFAULT_SERVICE) {
  const normalizedChoice = normalizeSubagentModelChoice(subagentModelChoice);
  const choices = getSubagentModelChoices(serviceValue);
  if (!Object.hasOwn(choices, normalizedChoice)) {
    const supportedValues = Object.keys(choices).join(', ');
    throw new Error(`Unknown subagent model "${subagentModelChoice}". Supported values: ${supportedValues}.`);
  }

  return choices[normalizedChoice];
}

export function getStrategyEnvironment(strategyValue, serviceValue = DEFAULT_SERVICE, options = {}) {
  const strategy = findStrategy(strategyValue, serviceValue);
  if (!strategy) {
    throw new Error(`Unknown strategy "${strategyValue}" for service "${serviceValue}".`);
  }

  const env = { ...(strategy.environment ?? {}) };
  const subagentModelOverride = getSubagentModelOverride(options.subagentModel, serviceValue);
  if (subagentModelOverride) {
    env.CLAUDE_CODE_SUBAGENT_MODEL = subagentModelOverride;
  }
  return env;
}

export function getClaudeCodeStrategyEnvironment(strategyValue, serviceValue = DEFAULT_SERVICE, options = {}) {
  const strategy = findStrategy(strategyValue, serviceValue);
  if (!strategy) {
    throw new Error(`Unknown strategy "${strategyValue}" for service "${serviceValue}".`);
  }

  const env = strategy.claudeCodeNative
    ? {}
    : { ...(strategy.claudeCodeEnvironment ?? strategy.environment ?? {}) };
  if (!env.CLAUDE_CODE_SUBAGENT_MODEL) {
    if (normalizeServiceValue(serviceValue) === 'llm') {
      env.CLAUDE_CODE_SUBAGENT_MODEL = LLM_CLAUDE_CODE_SUBAGENT_MODEL;
    } else {
      env.CLAUDE_CODE_SUBAGENT_MODEL = ROUTERLAB_CLAUDE_CODE_SUBAGENT_MODEL;
    }
  }

  const subagentModelOverride = getSubagentModelOverride(options.subagentModel, serviceValue);
  if (subagentModelOverride) {
    env.CLAUDE_CODE_SUBAGENT_MODEL = subagentModelOverride;
  }
  return env;
}

export function getAuthorizedClaudeCodeModels(serviceValue = DEFAULT_SERVICE) {
  const modelKeys = [
    'ANTHROPIC_CUSTOM_MODEL_OPTION',
    'ANTHROPIC_DEFAULT_HAIKU_MODEL',
    'ANTHROPIC_DEFAULT_SONNET_MODEL',
    'ANTHROPIC_DEFAULT_OPUS_MODEL',
    'CLAUDE_CODE_SUBAGENT_MODEL',
  ];
  const models = new Set();
  for (const strategy of getServiceStrategies(serviceValue)) {
    const environment = getClaudeCodeStrategyEnvironment(strategy.value, serviceValue);
    for (const key of modelKeys) {
      const model = environment[key]?.trim();
      if (model) models.add(model);
    }
  }
  for (const model of getClaudeCodeSubagentModels(serviceValue)) {
    models.add(model);
  }
  return [...models];
}

function getRequiredModels(strategy) {
  return strategy?.requiredModels ?? strategy?.verificationModels ?? strategy?.mappedModels ?? [];
}

export function hasVerifiedModelIds(modelIds) {
  return Array.isArray(modelIds) && modelIds.length > 0;
}

export function hasExploitableModelIds(modelIds, serviceValue = DEFAULT_SERVICE) {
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

export function assessStrategy(strategyValue, modelIds = [], serviceValue = DEFAULT_SERVICE) {
  const service = requireServiceConfig(serviceValue);
  const strategy = findStrategy(strategyValue, service.value);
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

  if (!hasExploitableModelIds(modelIds, service.value)) {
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
      note: `Verified on ${service.availabilityLabel}.`,
      strategy,
    };
  }

  if (presentCount > 0) {
    return {
      available: true,
      level: 'partial',
      note: `Partially available on ${service.availabilityLabel}.`,
      strategy,
    };
  }

  return {
    available: false,
    level: 'unavailable',
    note: `Not reported by ${service.availabilityLabel}.`,
    strategy,
  };
}

export function listStrategies(modelIds = [], serviceValue = DEFAULT_SERVICE) {
  return getServiceStrategies(serviceValue).map((strategy) => ({
    ...strategy,
    availability: assessStrategy(strategy.value, modelIds, serviceValue),
  }));
}

export function assessStrategyLaunch(strategyValue, modelIds = [], serviceValue = DEFAULT_SERVICE) {
  const availability = assessStrategy(strategyValue, modelIds, serviceValue);
  const service = requireServiceConfig(serviceValue);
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

  if (!requiredModels.length || !hasExploitableModelIds(modelIds, service.value)) {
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
      note: `Default Claude Code launch verified on ${service.availabilityLabel}.`,
      missingModels,
      requiredModels,
      availability,
    };
  }

  const note = requiredModels.length === 1
    ? `Default Claude Code launch requires ${requiredModels[0]}, which is not reported by ${service.availabilityLabel}.`
    : `Default Claude Code launch requires all of: ${requiredModels.join(', ')}. Missing on ${service.availabilityLabel}: ${missingModels.join(', ')}.`;

  return {
    ready: false,
    note,
    missingModels,
    requiredModels,
    availability,
  };
}

export function getFallbackStrategy(strategyValue, modelIds = [], serviceValue = DEFAULT_SERVICE) {
  const normalizedValue = normalizeStrategyValue(strategyValue);
  if (hasExploitableModelIds(modelIds, serviceValue)) {
    return assessStrategyLaunch(normalizedValue, modelIds, serviceValue).ready ? normalizedValue : null;
  }

  const availability = assessStrategy(normalizedValue, modelIds, serviceValue);
  return availability.level === 'unavailable' ? null : normalizedValue;
}

export function getStrategyChoices(modelIds = [], serviceValue = DEFAULT_SERVICE) {
  return listStrategies(modelIds, serviceValue).map((strategy) => ({
    name: strategy.selectionName ?? strategy.name ?? strategy.value,
    value: strategy.value,
    description: strategy.selectionDescription ?? strategy.description,
  }));
}

export async function fetchModels(apiKey, options = {}) {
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
      return { valid: false, reason: 'auth_failed', status: response.status };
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
      return { valid: false, reason: 'timeout', message: `Request timed out after ${Math.round(timeoutMs / 1000)}s` };
    }

    return { valid: false, reason: 'network_error', message: error.message };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function validateToken(apiKey, options = {}) {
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

export function canProceedWithValidation(validation) {
  return validation?.valid === true;
}

export function validateTokenFormat(apiKey) {
  const token = apiKey?.trim() ?? '';

  if (!token) {
    return { valid: false, reason: 'missing', message: 'Token is required.' };
  }

  if (token.length < 20) {
    return { valid: false, reason: 'too_short', message: 'Token seems invalid (too short).' };
  }

  return { valid: true };
}

function getWindowsTokenFile(serviceValue = DEFAULT_SERVICE) {
  const service = requireServiceConfig(serviceValue);
  return path.join(os.homedir(), '.claude-scionos', service.secureStorageFileName);
}

function hasNonEmptyWindowsTokenFile(tokenFile) {
  try {
    return fs.statSync(tokenFile).size > 0;
  } catch {
    return false;
  }
}

export function getSecureStorageBackend() {
  if (process.platform === 'win32') {
    return { supported: true, backend: 'Windows DPAPI' };
  }

  if (process.platform === 'darwin') {
    return { supported: true, backend: 'macOS Keychain' };
  }

  if (process.platform === 'linux') {
    return commandExists('secret-tool')
      ? { supported: true, backend: 'Linux Secret Service' }
      : { supported: false, backend: 'Linux Secret Service', reason: '`secret-tool` not found' };
  }

  return { supported: false, backend: 'Unknown', reason: 'Unsupported operating system' };
}

function commandExists(command) {
  const result = spawnSync(command, ['--help'], { encoding: 'utf8' });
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
    ...(process.platform === 'win32' ? { PSModulePath: WINDOWS_POWERSHELL_MODULE_PATHS.join(';') } : {}),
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

export function storeToken(token, serviceValue = DEFAULT_SERVICE) {
  const service = requireServiceConfig(serviceValue);
  const storage = getSecureStorageBackend();
  if (!storage.supported) {
    throw new Error(storage.reason || 'Secure storage is not available on this machine');
  }

  if (process.platform === 'win32') {
    const tokenFile = getWindowsTokenFile(service.value);
    fs.mkdirSync(path.dirname(tokenFile), { recursive: true });
    const encrypted = runPowerShell(
      '$token = [Console]::In.ReadToEnd(); if ([string]::IsNullOrEmpty($token)) { throw "Token input is empty" }; $secure = ConvertTo-SecureString $token -AsPlainText -Force; ConvertFrom-SecureString $secure',
      { input: token },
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

export function getStoredToken(serviceValue = DEFAULT_SERVICE) {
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
      { input: encrypted },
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

export function deleteStoredToken(serviceValue = DEFAULT_SERVICE) {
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

export function getStoredTokenStatus(serviceValue = DEFAULT_SERVICE) {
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
