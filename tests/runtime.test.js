import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_CLAUDE_MODELS,
  LLM_CLAUDE_MODELS,
  AWS_CLAUDE_MODELS,
  OPENAI_GPT_MODELS,
  DEEPSEEK_V4_MODELS,
  ROUTERLAB_CLAUDE_CODE_SUBAGENT_MODELS,
  LLM_CLAUDE_CODE_SUBAGENT_MODELS,
  assessStrategy,
  assessStrategyLaunch,
  canProceedWithValidation,
  getAuthorizedClaudeCodeModels,
  getClaudeCodeStrategyEnvironment,
  getClaudeCodeSubagentModels,
  getFallbackStrategy,
  getServiceConfig,
  getStrategyChoices,
  getStrategyEnvironment,
  hasExploitableModelIds,
  isSupportedClaudeCodeSubagentModel,
  resolveServiceBaseUrl,
  validateTokenFormat
} from '../src/routerlab.js';
import {
  buildClaudeLaunchEnvironment,
  normalizeEntrypointPath,
  parseWrapperArgs,
  resolveLaunchToken,
  resolveProcessExitCode,
  shouldSpawnWithShell
} from '../index.js';

describe('strategy environment mapping', () => {
  it('sets Claude Native model variables with Claude Fable 5', () => {
    expect(getStrategyEnvironment('default')).toEqual({
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'claude-opus-5',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'claude-sonnet-5',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'claude-haiku-4-5',
      CLAUDE_CODE_SUBAGENT_MODEL: 'claude-fable-5',
    });

    expect(getClaudeCodeStrategyEnvironment('default', 'routerlab')).toEqual({
      ANTHROPIC_CUSTOM_MODEL_OPTION: 'claude-fable-5',
      ANTHROPIC_CUSTOM_MODEL_OPTION_NAME: 'Claude Fable 5',
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'claude-opus-5',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'claude-sonnet-5',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'claude-haiku-4-5',
      CLAUDE_CODE_SUBAGENT_MODEL: 'claude-haiku-4-5',
    });
  });

  it('sets AWS Claude Code model variables', () => {
    expect(getStrategyEnvironment('aws')).toEqual({
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'aws-claude-opus-5',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'aws-claude-sonnet-5',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'aws-claude-haiku-4-5',
      CLAUDE_CODE_SUBAGENT_MODEL: 'aws-claude-haiku-4-5',
    });
  });

  it('sets LLM Claude strategy model variables with Claude Fable 5', () => {
    expect(getStrategyEnvironment('claude', 'llm')).toEqual({
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'claude-opus-5',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'claude-sonnet-5',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'claude-fable-5',
    });

    expect(getClaudeCodeStrategyEnvironment('claude', 'llm')).toEqual({
      ANTHROPIC_CUSTOM_MODEL_OPTION: 'claude-fable-5',
      ANTHROPIC_CUSTOM_MODEL_OPTION_NAME: 'Claude Fable 5',
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'claude-opus-5',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'claude-sonnet-5',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'claude-fable-5',
      CLAUDE_CODE_SUBAGENT_MODEL: 'claude-haiku-4-5',
    });
  });

  it('sets OpenAI GPT model variables with GPT 5.6 and keeps legacy aliases canonical', () => {
    const expected = {
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'gpt-5.6-sol',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'gpt-5.6-terra',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'gpt-5.6-luna',
    };

    expect(getStrategyEnvironment('claude-gpt')).toEqual(expected);
    expect(getStrategyEnvironment('claude-gpt-5.4')).toEqual(expected);
  });

  it('sets deepseek model variables with flash for subagents', () => {
    expect(getStrategyEnvironment('deepseek')).toEqual({
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'deepseek-v4-pro-0813',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'deepseek-v4-pro-0813',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'deepseek-v4-flash-0731',
      CLAUDE_CODE_SUBAGENT_MODEL: 'deepseek-v4-flash-0731',
    });
    expect(getStrategyEnvironment('deepseek-v4')).toEqual({
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'deepseek-v4-pro-0813',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'deepseek-v4-pro-0813',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'deepseek-v4-flash-0731',
      CLAUDE_CODE_SUBAGENT_MODEL: 'deepseek-v4-flash-0731',
    });
  });

  it('sets LLM single-model strategies for Qwen, MiniMax, Grok, GLM, and Kimi', () => {
    expect(getStrategyEnvironment('qwen3.8-max', 'llm')).toEqual({
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'qwen3.8-max',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'qwen3.8-max',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'qwen3.8-max',
    });
    expect(getStrategyEnvironment('minimax-m3', 'llm')).toEqual({
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'minimax-m3',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'minimax-m3',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'minimax-m3',
    });
    expect(getStrategyEnvironment('grok-4.6', 'llm')).toEqual({
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'grok-4.6',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'grok-4.6',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'grok-4.6',
    });
    expect(getStrategyEnvironment('glm-5.2', 'llm')).toEqual({
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'glm-5.2',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'glm-5.2',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'glm-5.2',
    });
    expect(getStrategyEnvironment('kimi-k3', 'llm')).toEqual({
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'kimi-k3',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'kimi-k3',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'kimi-k3',
    });
  });

  it('sets RouterLab single-model strategies for Kimi K3, GLM 5.2, and MiniMax M3', () => {
    expect(getStrategyEnvironment('kimi-k3', 'routerlab')).toEqual({
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'kimi-k3',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'kimi-k3',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'kimi-k3',
    });
    expect(getStrategyEnvironment('glm-5.2', 'routerlab')).toEqual({
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'glm-5.2',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'glm-5.2',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'glm-5.2',
    });
    expect(getStrategyEnvironment('minimax-m3', 'routerlab')).toEqual({
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'minimax-m3',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'minimax-m3',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'minimax-m3',
    });
  });

  it('overrides strategy subagent model when requested', () => {
    expect(getStrategyEnvironment('deepseek', 'routerlab', {
      subagentModel: 'haiku',
    })).toMatchObject({
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'deepseek-v4-pro-0813',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'deepseek-v4-pro-0813',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'deepseek-v4-flash-0731',
      CLAUDE_CODE_SUBAGENT_MODEL: 'claude-haiku-4-5',
    });

    expect(getStrategyEnvironment('claude', 'llm', {
      subagentModel: 'gpt-5.6-luna',
    })).toMatchObject({
      CLAUDE_CODE_SUBAGENT_MODEL: 'gpt-5.6-luna',
    });
  });

  it('rejects unknown subagent model overrides', () => {
    expect(() => getStrategyEnvironment('deepseek', 'routerlab', {
      subagentModel: 'opus',
    })).toThrow('Unknown subagent model "opus"');
  });

  it('supports subagent models for routerlab and llm', () => {
    expect(getClaudeCodeSubagentModels('routerlab')).toEqual(ROUTERLAB_CLAUDE_CODE_SUBAGENT_MODELS);
    expect(getClaudeCodeSubagentModels('llm')).toEqual(LLM_CLAUDE_CODE_SUBAGENT_MODELS);
    expect(isSupportedClaudeCodeSubagentModel('claude-haiku-4-5', 'routerlab')).toBe(true);
    expect(isSupportedClaudeCodeSubagentModel('aws-claude-haiku-4-5', 'routerlab')).toBe(true);
    expect(isSupportedClaudeCodeSubagentModel('deepseek-v4-flash-0731', 'llm')).toBe(true);
    expect(isSupportedClaudeCodeSubagentModel('gpt-5.6-luna', 'llm')).toBe(true);
  });
});

describe('strategy metadata', () => {
  it('resolves known service targets', () => {
    expect(getServiceConfig().baseUrl).toBe('https://api.routerlab.ch');
    expect(getServiceConfig('llm').baseUrl).toBe('https://llm-api.routerlab.ch');
  });

  it('marks default and mapped strategies as ready only when all required models are available', () => {
    expect(assessStrategy('default', DEFAULT_CLAUDE_MODELS).level).toBe('ready');
    expect(assessStrategy('claude', LLM_CLAUDE_MODELS, 'llm').level).toBe('ready');
    expect(assessStrategy('aws', AWS_CLAUDE_MODELS).level).toBe('ready');
    expect(assessStrategy('claude-gpt', OPENAI_GPT_MODELS).level).toBe('ready');
    expect(assessStrategy('deepseek', DEEPSEEK_V4_MODELS).level).toBe('ready');
    expect(assessStrategy('kimi-k3', ['kimi-k3', 'aws-claude-haiku-4-5']).level).toBe('ready');
    expect(assessStrategy('glm-5.2', ['glm-5.2', 'aws-claude-haiku-4-5']).level).toBe('ready');
    expect(assessStrategy('minimax-m3', ['minimax-m3', 'aws-claude-haiku-4-5']).level).toBe('ready');
    expect(assessStrategy('qwen3.8-max', ['qwen3.8-max'], 'llm').level).toBe('ready');
    expect(assessStrategy('grok-4.6', ['grok-4.6'], 'llm').level).toBe('ready');
    expect(assessStrategy('kimi-k3', ['kimi-k3'], 'llm').level).toBe('ready');
  });

  it('marks grouped strategies as partial when one of the required models is missing', () => {
    expect(assessStrategy('default', DEFAULT_CLAUDE_MODELS.slice(0, 2)).level).toBe('partial');
    expect(assessStrategy('claude', LLM_CLAUDE_MODELS.slice(0, 2), 'llm').level).toBe('partial');
    expect(assessStrategy('aws', AWS_CLAUDE_MODELS.slice(0, 2)).level).toBe('partial');
    expect(assessStrategy('deepseek', ['deepseek-v4-flash-0731'], 'llm').level).toBe('partial');
  });

  it('renders service-specific availability notes', () => {
    expect(assessStrategy('claude-gpt', ['gpt-5.6-sol', 'gpt-5.6-terra', 'gpt-5.6-luna'], 'llm').note).toContain('RouterLab LLM');
  });

  it('treats an empty verified model list as unknown instead of blocked', () => {
    expect(assessStrategy('claude-gpt', []).level).toBe('unknown');
    expect(assessStrategyLaunch('claude-gpt', []).ready).toBe(true);
    expect(getFallbackStrategy('claude-gpt', [])).toBe('claude-gpt');
  });

  it('treats llm strategies as verified when Claude-family models are reported', () => {
    const reportedModels = LLM_CLAUDE_MODELS;

    expect(hasExploitableModelIds(reportedModels, 'llm')).toBe(true);
    expect(assessStrategy('claude-gpt', reportedModels, 'llm').level).toBe('unavailable');
    expect(assessStrategyLaunch('claude-gpt', reportedModels, 'llm').ready).toBe(false);
    expect(getFallbackStrategy('claude-gpt', reportedModels, 'llm')).toBe(null);
  });

  it('supports legacy aliases but returns canonical strategy ids', () => {
    expect(assessStrategyLaunch('claude-gpt-5.4', OPENAI_GPT_MODELS, 'routerlab').ready).toBe(true);
    expect(getFallbackStrategy('claude-gpt-5.4', OPENAI_GPT_MODELS, 'routerlab')).toBe('claude-gpt');
    expect(assessStrategyLaunch('deepseek-v4', DEEPSEEK_V4_MODELS, 'llm').ready).toBe(true);
    expect(getFallbackStrategy('deepseek-v4', DEEPSEEK_V4_MODELS, 'llm')).toBe('deepseek');
  });

  it('shows a service-specific menu for llm', () => {
    const llmChoices = getStrategyChoices([
      ...LLM_CLAUDE_MODELS,
      'gpt-5.6-sol',
      'gpt-5.6-terra',
      'gpt-5.6-luna',
      'qwen3.8-max',
      'minimax-m3',
      'grok-4.6',
      'glm-5.2',
      'kimi-k3',
      ...DEEPSEEK_V4_MODELS,
    ], 'llm');

    expect(llmChoices.map((choice) => choice.value)).toEqual([
      'claude',
      'claude-gpt',
      'qwen3.8-max',
      'minimax-m3',
      'grok-4.6',
      'glm-5.2',
      'kimi-k3',
      'deepseek',
    ]);
  });

  it('shows a service-specific menu for routerlab', () => {
    const routerlabChoices = getStrategyChoices([
      ...DEFAULT_CLAUDE_MODELS,
      ...AWS_CLAUDE_MODELS,
      ...OPENAI_GPT_MODELS,
      ...DEEPSEEK_V4_MODELS,
      'kimi-k3',
      'glm-5.2',
      'minimax-m3',
    ], 'routerlab');

    expect(routerlabChoices.map((choice) => choice.value)).toEqual([
      'default',
      'aws',
      'claude-gpt',
      'deepseek',
      'kimi-k3',
      'glm-5.2',
      'minimax-m3',
    ]);
  });

  it('collects authorized Claude Code models for a service', () => {
    const rlModels = getAuthorizedClaudeCodeModels('routerlab');
    expect(rlModels).toContain('claude-fable-5');
    expect(rlModels).toContain('claude-opus-5');
    expect(rlModels).toContain('aws-claude-opus-5');
    expect(rlModels).toContain('gpt-5.6-sol');
    expect(rlModels).toContain('deepseek-v4-pro-0813');

    const llmModels = getAuthorizedClaudeCodeModels('llm');
    expect(llmModels).toContain('claude-fable-5');
    expect(llmModels).toContain('qwen3.8-max');
    expect(llmModels).toContain('grok-4.6');
    expect(llmModels).toContain('minimax-m3');
    expect(llmModels).toContain('kimi-k3');
  });
});

describe('wrapper validation helpers', () => {
  const routerlabConfig = getServiceConfig('routerlab');

  beforeEach(() => {
    vi.unstubAllEnvs();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('rejects obviously invalid token formats locally', () => {
    expect(validateTokenFormat('')).toEqual({
      valid: false,
      reason: 'missing',
      message: 'Token is required.',
    });
    expect(validateTokenFormat('short-token')).toEqual({
      valid: false,
      reason: 'too_short',
      message: 'Token seems invalid (too short).',
    });
    expect(validateTokenFormat('valid-token-with-enough-length')).toEqual({ valid: true });
  });

  it('safely evaluates validation state including null and false cases', () => {
    expect(canProceedWithValidation(null)).toBe(false);
    expect(canProceedWithValidation(undefined)).toBe(false);
    expect(canProceedWithValidation({ valid: false })).toBe(false);
    expect(canProceedWithValidation({ valid: true })).toBe(true);
  });

  it('resolves service base URLs with and without environment override', () => {
    expect(resolveServiceBaseUrl('routerlab', {})).toBe('https://api.routerlab.ch');
    expect(resolveServiceBaseUrl('llm', {})).toBe('https://llm-api.routerlab.ch');
  });

  it('builds Claude Code launch environment with sanitized variables and temporary flags', () => {
    vi.stubEnv('ANTHROPIC_MODEL', 'stale-model');
    vi.stubEnv('ANTHROPIC_DEFAULT_OPUS_MODEL', 'old-opus');

    const env = buildClaudeLaunchEnvironment('gateway-local-token', routerlabConfig, 'claude-gpt', {
      subagentModel: 'haiku',
      targetBaseUrl: 'http://127.0.0.1:54321',
    });

    expect(env).toMatchObject({
      ANTHROPIC_BASE_URL: 'http://127.0.0.1:54321',
      ANTHROPIC_AUTH_TOKEN: 'gateway-local-token',
      ANTHROPIC_API_KEY: '',
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'gpt-5.6-sol',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'gpt-5.6-terra',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'gpt-5.6-luna',
      CLAUDE_CODE_SUBAGENT_MODEL: 'claude-haiku-4-5',
      CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS: '1',
      CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST: '1',
    });

    expect(env.ANTHROPIC_MODEL).toBeUndefined();
    expect(env.NO_PROXY).toContain('127.0.0.1');
  });

  it('builds Claude Code launch environment for RouterLab LLM', () => {
    const llmConfig = getServiceConfig('llm');

    const env = buildClaudeLaunchEnvironment('llm-token', llmConfig, 'claude', {
      subagentModel: 'gpt-5.6-luna',
      targetBaseUrl: 'http://127.0.0.1:54322',
    });

    expect(env).toMatchObject({
      ANTHROPIC_BASE_URL: 'http://127.0.0.1:54322',
      ANTHROPIC_AUTH_TOKEN: 'llm-token',
      ANTHROPIC_API_KEY: '',
      ANTHROPIC_CUSTOM_MODEL_OPTION: 'claude-fable-5',
      ANTHROPIC_CUSTOM_MODEL_OPTION_NAME: 'Claude Fable 5',
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'claude-opus-5',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'claude-sonnet-5',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'claude-fable-5',
      CLAUDE_CODE_SUBAGENT_MODEL: 'gpt-5.6-luna',
      CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS: '1',
      CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST: '1',
    });
  });

  it('fails fast in no-prompt mode when the token format is obviously invalid', async () => {
    vi.stubEnv('ROUTERLAB_API_KEY', 'short-token');

    await expect(resolveLaunchToken(true, routerlabConfig)).rejects.toThrow(
      'environment token is invalid: Token seems invalid (too short).',
    );
  });

  it('stops wrapper parsing after -- and forwards the rest to Claude Code', () => {
    expect(parseWrapperArgs(['--', '--help'])).toMatchObject({
      claudeArgs: ['--help'],
      help: false,
    });
    expect(parseWrapperArgs(['--strategy', 'aws', '--', '-p', 'hello'])).toMatchObject({
      strategy: 'aws',
      claudeArgs: ['-p', 'hello'],
    });
    expect(parseWrapperArgs(['--subagent-model', 'haiku', '--', '-p', 'hello'])).toMatchObject({
      subagentModel: 'haiku',
      claudeArgs: ['-p', 'hello'],
    });
  });

  it('rejects wrapper options that require missing values', () => {
    expect(() => parseWrapperArgs(['--service'])).toThrow('--service requires a value.');
    expect(() => parseWrapperArgs(['--strategy'])).toThrow('--strategy requires a value.');
    expect(() => parseWrapperArgs(['--subagent-model'])).toThrow('--subagent-model requires a value.');
  });
});

describe('process lifecycle helpers', () => {
  it('preserves child exit codes and converts signals to non-zero conventional codes', () => {
    expect(resolveProcessExitCode(0, null)).toBe(0);
    expect(resolveProcessExitCode(2, null)).toBe(2);
    expect(resolveProcessExitCode(null, 'SIGTERM')).toBe(143);
    expect(resolveProcessExitCode(null, 'SIGINT')).toBe(130);
    expect(resolveProcessExitCode(null, 'SIGUNKNOWN')).toBe(1);
    expect(resolveProcessExitCode(null, null)).toBe(1);
  });

  it('uses shell only for Windows command scripts', () => {
    const originalPlatform = process.platform;

    try {
      Object.defineProperty(process, 'platform', { value: 'win32' });
      expect(shouldSpawnWithShell('C:\\Users\\tester\\.local\\bin\\claude.exe')).toBe(false);
      expect(shouldSpawnWithShell('C:\\Users\\tester\\AppData\\Roaming\\npm\\claude.cmd')).toBe(true);
      expect(shouldSpawnWithShell('C:\\tools\\claude.bat')).toBe(true);

      Object.defineProperty(process, 'platform', { value: 'linux' });
      expect(shouldSpawnWithShell('/usr/local/bin/claude')).toBe(false);
    } finally {
      Object.defineProperty(process, 'platform', { value: originalPlatform });
    }
  });
});

describe('entrypoint detection', () => {
  it('normalizes relative Windows-style script paths to the same file', () => {
    const absolute = path.resolve('index.js');
    const relative = path.join('.', 'index.js');

    expect(normalizeEntrypointPath(relative)).toBe(normalizeEntrypointPath(absolute));
  });
});

describe('documentation consistency', () => {
  it('documents only exposed strategies in README files', () => {
    const readme = fs.readFileSync('README.md', 'utf8');
    const readmeFr = fs.readFileSync('README.fr.md', 'utf8');

    expect(readme).toContain('`llm` currently exposes `claude`, `claude-gpt`, `qwen3.8-max`, `minimax-m3`, `grok-4.6`, `glm-5.2`, `kimi-k3`, and `deepseek`');
    expect(readmeFr).toContain('`llm` expose pour l\'instant `claude`, `claude-gpt`, `qwen3.8-max`, `minimax-m3`, `grok-4.6`, `glm-5.2`, `kimi-k3` et `deepseek`');
    expect(readme).toContain('`routerlab` exposes `default`, `aws`, `claude-gpt`, `deepseek`, `kimi-k3`, `glm-5.2`, and `minimax-m3`');
    expect(readmeFr).toContain('`routerlab` expose `default`, `aws`, `claude-gpt`, `deepseek`, `kimi-k3`, `glm-5.2` et `minimax-m3`');
  });
});
