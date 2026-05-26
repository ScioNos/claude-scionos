import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { assessStrategy, assessStrategyLaunch, DEFAULT_CLAUDE_MODELS, LLM_CLAUDE_MODELS, AWS_CLAUDE_MODELS, OPENAI_GPT_MODELS, LLM_DEEPSEEK_V4_MODELS, fetchModels, getFallbackStrategy, getServiceConfig, getStrategyChoices, getStrategyEnvironment, getSubagentModelOverride, hasExploitableModelIds, resolveServiceBaseUrl, validateTokenFormat } from '../src/routerlab.js';
import { buildClaudeLaunchEnvironment, normalizeEntrypointPath, parseWrapperArgs, resolveLaunchToken, resolveProcessExitCode, shouldSpawnWithShell } from '../index.js';

describe('strategy environment mapping', () => {
  it('does not force model variables for Claude Native', () => {
    expect(getStrategyEnvironment('default')).toEqual({});
  });

  it('sets AWS Claude Code model variables', () => {
    expect(getStrategyEnvironment('aws')).toEqual({
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'aws-claude-opus-4-7',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'aws-claude-sonnet-4-6',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'aws-claude-haiku-4-5-20251001',
      CLAUDE_CODE_SUBAGENT_MODEL: 'aws-claude-haiku-4-5-20251001',
    });
  });

  it('sets llm Claude model variables and forces Sonnet subagents', () => {
    expect(getStrategyEnvironment('claude', 'llm')).toEqual({
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'claude-opus-4-7',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'claude-sonnet-4-6',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'claude-opus-4-6',
      CLAUDE_CODE_SUBAGENT_MODEL: 'claude-sonnet-4-6',
    });
  });

  it('sets OpenAI GPT model variables and keeps legacy aliases canonical', () => {
    const expected = {
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'claude-gpt-5.5',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'claude-gpt-5.4',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'claude-gpt-5.4-mini',
      CLAUDE_CODE_SUBAGENT_MODEL: 'claude-gpt-5.4-mini',
    };

    expect(getStrategyEnvironment('claude-gpt')).toEqual(expected);
    expect(getStrategyEnvironment('claude-gpt-5.4')).toEqual(expected);
  });

  it('sets OpenAI GPT special model variables and keeps the model alias canonical', () => {
    const expected = {
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'claude-gpt-5.4-sp',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'claude-gpt-5.4-sp',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'claude-gpt-5.4-sp',
      CLAUDE_CODE_SUBAGENT_MODEL: 'claude-gpt-5.4-sp',
    };

    expect(getStrategyEnvironment('claude-gpt-special', 'llm')).toEqual(expected);
    expect(getStrategyEnvironment('gpt-5.4-sp', 'llm')).toEqual(expected);
  });

  it('sets deepseek-v4 model variables with flash for subagents', () => {
    expect(getStrategyEnvironment('deepseek-v4')).toEqual({
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'claude-deepseek-v4-pro',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'claude-deepseek-v4-pro',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'claude-deepseek-v4-flash',
      CLAUDE_CODE_SUBAGENT_MODEL: 'claude-deepseek-v4-flash',
    });
  });

  it('overrides strategy subagent model when requested', () => {
    expect(getStrategyEnvironment('deepseek-v4', 'routerlab', {
      subagentModel: 'haiku',
    })).toMatchObject({
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'claude-deepseek-v4-pro',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'claude-deepseek-v4-pro',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'claude-deepseek-v4-flash',
      CLAUDE_CODE_SUBAGENT_MODEL: 'claude-haiku-4-5-20251001',
    });
    expect(getStrategyEnvironment('claude', 'llm', {
      subagentModel: 'gpt-5.4-mini',
    })).toMatchObject({
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'claude-opus-4-7',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'claude-sonnet-4-6',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'claude-opus-4-6',
      CLAUDE_CODE_SUBAGENT_MODEL: 'claude-sonnet-4-6',
    });
  });

  it('rejects unknown subagent model overrides', () => {
    expect(() => getStrategyEnvironment('deepseek-v4', 'routerlab', {
      subagentModel: 'opus',
    })).toThrow('Unknown subagent model "opus"');
  });

  it('restricts llm subagent overrides to GPT mini and Claude DeepSeek flash', () => {
    expect(getSubagentModelOverride('gpt-5.4-mini', 'llm')).toBe('claude-gpt-5.4-mini');
    expect(getSubagentModelOverride('claude-deepseek-v4-flash', 'llm')).toBe('claude-deepseek-v4-flash');
    expect(getSubagentModelOverride('default', 'llm')).toBe(null);
    expect(getSubagentModelOverride('haiku', 'llm')).toBe('claude-haiku-4-5-20251001');
    expect(() => getSubagentModelOverride('opus', 'llm')).toThrow('Supported values: default, haiku, gpt-5.4-mini, claude-deepseek-v4-flash.');
  });

  it('sets single-model strategies for all aliases and subagents', () => {
    expect(getStrategyEnvironment('claude-kimi-k2.6')).toEqual({
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'claude-kimi-k2.6',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'claude-kimi-k2.6',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'claude-kimi-k2.6',
      CLAUDE_CODE_SUBAGENT_MODEL: 'claude-kimi-k2.6',
    });
    expect(getStrategyEnvironment('glm-5.1')).toEqual({
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'claude-glm-5.1',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'claude-glm-5.1',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'claude-glm-5.1',
      CLAUDE_CODE_SUBAGENT_MODEL: 'claude-glm-5.1',
    });
    expect(getStrategyEnvironment('minimax-m2.7', 'llm')).toEqual({
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'claude-minimax-m2.7',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'claude-minimax-m2.7',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'claude-minimax-m2.7',
      CLAUDE_CODE_SUBAGENT_MODEL: 'claude-minimax-m2.7',
    });
    expect(() => getStrategyEnvironment('qwen3.6-plus', 'llm')).toThrow('Unknown strategy');
  });
});

describe('strategy metadata', () => {
  it('resolves known service targets', () => {
    expect(getServiceConfig().baseUrl).toBe('https://api.routerlab.ch');
    expect(getServiceConfig('llm').baseUrl).toBe('https://llm.routerlab.ch');
  });

  it('marks default and mapped strategies as ready only when all required models are available', () => {
    expect(assessStrategy('default', DEFAULT_CLAUDE_MODELS).level).toBe('ready');
    expect(assessStrategy('claude', LLM_CLAUDE_MODELS, 'llm').level).toBe('ready');
    expect(assessStrategy('claude-kimi-k2.6', ['claude-kimi-k2.6']).level).toBe('ready');
    expect(assessStrategy('glm-5.1', ['claude-glm-5.1']).level).toBe('ready');
    expect(assessStrategy('glm-5.1', ['claude-glm-5.1'], 'llm').level).toBe('ready');
    expect(assessStrategy('aws', AWS_CLAUDE_MODELS).level).toBe('ready');
    expect(assessStrategy('claude-gpt-special', ['claude-gpt-5.4-sp'], 'llm').level).toBe('ready');
    expect(assessStrategy('deepseek-v4', LLM_DEEPSEEK_V4_MODELS, 'llm').level).toBe('ready');
    expect(assessStrategy('minimax-m2.7', ['claude-minimax-m2.7'], 'llm').level).toBe('ready');
  });

  it('marks grouped strategies as partial when one of the required models is missing', () => {
    expect(assessStrategy('default', DEFAULT_CLAUDE_MODELS.slice(0, 2)).level).toBe('partial');
    expect(assessStrategy('claude', LLM_CLAUDE_MODELS.slice(0, 2), 'llm').level).toBe('partial');
    expect(assessStrategy('aws', AWS_CLAUDE_MODELS.slice(0, 2)).level).toBe('partial');
    expect(assessStrategy('deepseek-v4', ['claude-deepseek-v4-flash'], 'llm').level).toBe('partial');
  });

  it('renders service-specific availability notes', () => {
    expect(assessStrategy('claude-gpt', OPENAI_GPT_MODELS, 'llm').note).toContain('RouterLab LLM');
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
    expect(assessStrategyLaunch('claude-gpt-5.4', OPENAI_GPT_MODELS, 'llm').ready).toBe(true);
    expect(getFallbackStrategy('claude-gpt-5.4', OPENAI_GPT_MODELS, 'llm')).toBe('claude-gpt');
    expect(assessStrategyLaunch('gpt-5.4-sp', ['claude-gpt-5.4-sp'], 'llm').ready).toBe(true);
    expect(getFallbackStrategy('gpt-5.4-sp', ['claude-gpt-5.4-sp'], 'llm')).toBe('claude-gpt-special');
  });

  it('rejects the removed deepseek-v4-beta alias', () => {
    const readiness = assessStrategyLaunch('deepseek-v4-beta', LLM_DEEPSEEK_V4_MODELS, 'llm');

    expect(readiness.ready).toBe(false);
    expect(readiness.note).toBe('Unknown strategy.');
    expect(getFallbackStrategy('deepseek-v4-beta', LLM_DEEPSEEK_V4_MODELS, 'llm')).toBe(null);
  });

  it('blocks default and aws when one of the required launch models is missing', () => {
    const defaultReadiness = assessStrategyLaunch('default', DEFAULT_CLAUDE_MODELS.slice(0, 2));
    const awsReadiness = assessStrategyLaunch('aws', AWS_CLAUDE_MODELS.slice(0, 2));

    expect(defaultReadiness.ready).toBe(false);
    expect(defaultReadiness.missingModels).toEqual(['claude-opus-4-7']);
    expect(awsReadiness.ready).toBe(false);
    expect(awsReadiness.missingModels).toEqual(['aws-claude-opus-4-7']);
  });

  it('keeps single-model llm routes launchable when the service reports a matching model', () => {
    const gptSpecialReadiness = assessStrategyLaunch('claude-gpt-special', ['claude-gpt-5.4-sp'], 'llm');

    expect(gptSpecialReadiness.ready).toBe(true);
    expect(gptSpecialReadiness.note).toBe('Default Claude Code launch verified on RouterLab LLM.');
  });

  it('uses human-readable strategy labels in the interactive selector without availability badges', () => {
    const choices = getStrategyChoices(['claude-glm-5.1']);

    expect(choices.find((choice) => choice.value === 'glm-5.1')).toEqual({
      name: 'glm-5.1',
      value: 'glm-5.1',
      description: 'Uses claude-glm-5.1 for all model aliases.',
    });
    expect(choices.find((choice) => choice.value === 'claude-kimi-k2.6')).toEqual({
      name: 'Kimi K2.6',
      value: 'claude-kimi-k2.6',
      description: 'Uses claude-kimi-k2.6 for all model aliases.',
    });
    expect(choices.every((choice) => !choice.name.includes('[Ready]'))).toBe(true);
  });

  it('shows a service-specific menu for llm', () => {
    const llmChoices = getStrategyChoices([
      'claude-opus-4-7',
      'claude-opus-4-6',
      'claude-sonnet-4-6',
      ...OPENAI_GPT_MODELS,
      'claude-deepseek-v4-pro',
      'claude-deepseek-v4-flash',
      'claude-minimax-m2.7',
      'claude-glm-5.1',
    ], 'llm');

    expect(llmChoices.map((choice) => choice.value)).toEqual([
      'claude',
      'claude-gpt',
      'claude-gpt-special',
      'deepseek-v4',
      'minimax-m2.7',
      'glm-5.1',
    ]);
    expect(llmChoices.find((choice) => choice.value === 'claude')).toEqual({
      name: 'Claude',
      value: 'claude',
      description: 'Use claude-opus-4-7, claude-opus-4-6, claude-sonnet-4-6.',
    });
    expect(llmChoices.find((choice) => choice.value === 'claude-gpt-special')).toEqual({
      name: 'OpenAI GPT special price, not always available',
      value: 'claude-gpt-special',
      description: 'Uses claude-gpt-5.4-sp for all model aliases.',
    });
    expect(llmChoices.find((choice) => choice.value === 'deepseek-v4')).toEqual({
      name: 'deepseek-v4',
      value: 'deepseek-v4',
      description: 'Opus and Sonnet => claude-deepseek-v4-pro, Haiku => claude-deepseek-v4-flash.',
    });
    expect(llmChoices.find((choice) => choice.value === 'minimax-m2.7')).toEqual({
      name: 'minimax-m2.7',
      value: 'minimax-m2.7',
      description: 'Uses claude-minimax-m2.7 for all model aliases.',
    });
    expect(llmChoices.find((choice) => choice.value === 'qwen3.6-plus')).toBeUndefined();
    expect(llmChoices.find((choice) => choice.value === 'glm-5.1')).toEqual({
      name: 'glm-5.1',
      value: 'glm-5.1',
      description: 'Uses claude-glm-5.1 for all model aliases.',
    });
  });

  it('keeps claude-gpt as the third routerlab option', () => {
    const routerlabChoices = getStrategyChoices(OPENAI_GPT_MODELS, 'routerlab');

    expect(routerlabChoices.map((choice) => choice.value)).toEqual([
      'default',
      'aws',
      'claude-gpt',
      'deepseek-v4',
      'claude-kimi-k2.6',
      'glm-5.1',
    ]);
  });

  it('keeps llm-only strategies out of routerlab', () => {
    const routerlabChoices = getStrategyChoices(OPENAI_GPT_MODELS, 'routerlab');

    expect(routerlabChoices.map((choice) => choice.value)).toContain('claude-gpt');
    expect(routerlabChoices.map((choice) => choice.value)).not.toContain('claude-gpt-special');
    expect(routerlabChoices.map((choice) => choice.value)).not.toContain('minimax-m2.7');
    expect(routerlabChoices.map((choice) => choice.value)).not.toContain('qwen3.6-plus');
    expect(routerlabChoices.map((choice) => choice.value)).toContain('deepseek-v4');
  });

  it('falls back to default only when a strategy is unavailable', () => {
    expect(getFallbackStrategy('claude-kimi-k2.6', ['claude-kimi-k2.6'])).toBe('claude-kimi-k2.6');
    expect(getFallbackStrategy('claude-kimi-k2.6', ['claude-glm-5.1'])).toBe(null);
    expect(getFallbackStrategy('glm-5.1', ['claude-glm-5.1'])).toBe('glm-5.1');
    expect(getFallbackStrategy('glm-5.1', ['claude-gpt-5.4'])).toBe(null);
    expect(getFallbackStrategy('default', DEFAULT_CLAUDE_MODELS.slice(0, 1))).toBe(null);
    expect(getFallbackStrategy('claude', LLM_CLAUDE_MODELS.slice(0, 2), 'llm')).toBe(null);
    expect(getFallbackStrategy('claude', LLM_CLAUDE_MODELS, 'llm')).toBe('claude');
    expect(getFallbackStrategy('claude', ['claude-sonnet-4-6'], 'llm')).toBe(null);
    expect(getFallbackStrategy('claude', null, 'llm')).toBe('claude');
    expect(getFallbackStrategy('aws', AWS_CLAUDE_MODELS.slice(0, 2))).toBe(null);
    expect(getFallbackStrategy('aws', ['aws-claude-sonnet-4-6'])).toBe(null);
    expect(getFallbackStrategy('aws', DEFAULT_CLAUDE_MODELS)).toBe(null);
    expect(getFallbackStrategy('aws', AWS_CLAUDE_MODELS)).toBe('aws');
    expect(getFallbackStrategy('aws', null)).toBe('aws');
    expect(getFallbackStrategy('claude-gpt', OPENAI_GPT_MODELS, 'routerlab')).toBe('claude-gpt');
    expect(getFallbackStrategy('claude-gpt', OPENAI_GPT_MODELS, 'llm')).toBe('claude-gpt');
    expect(getFallbackStrategy('claude-gpt-special', ['claude-gpt-5.4-sp'], 'llm')).toBe('claude-gpt-special');
    expect(getFallbackStrategy('deepseek-v4', LLM_DEEPSEEK_V4_MODELS, 'llm')).toBe('deepseek-v4');
    expect(getFallbackStrategy('deepseek-v4-beta', LLM_DEEPSEEK_V4_MODELS, 'llm')).toBe(null);
    expect(getFallbackStrategy('minimax-m2.7', ['claude-minimax-m2.7'], 'llm')).toBe('minimax-m2.7');
    expect(getFallbackStrategy('qwen3.6-plus', ['claude-qwen3.6-plus'], 'llm')).toBe(null);
    expect(getFallbackStrategy('glm-5.1', ['claude-glm-5.1'], 'llm')).toBe('glm-5.1');
    expect(getFallbackStrategy('glm-5.1', ['claude-gpt-5.4'], 'llm')).toBe(null);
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
    expect(validateTokenFormat('valid-token-with-enough-length')).toEqual({valid: true});
  });

  it('resolves service base URLs with and without environment override', () => {
    expect(resolveServiceBaseUrl('routerlab', {})).toBe('https://api.routerlab.ch');
    expect(resolveServiceBaseUrl('llm', {})).toBe('https://llm.routerlab.ch');
    expect(resolveServiceBaseUrl('routerlab', {ANTHROPIC_BASE_URL: 'https://override.example'})).toBe('https://override.example');
  });

  it('does not let an ambient ANTHROPIC_BASE_URL override the selected service by default', () => {
    vi.stubEnv('ANTHROPIC_BASE_URL', 'https://override.example');

    expect(resolveServiceBaseUrl('llm')).toBe('https://llm.routerlab.ch');
  });

  it('builds Claude Code launch environment directly against RouterLab without proxy URLs', () => {
    vi.stubEnv('ANTHROPIC_BASE_URL', 'https://override.example');

    expect(buildClaudeLaunchEnvironment('valid-routerlab-token', routerlabConfig, 'claude-gpt', {
      subagentModel: 'haiku',
    })).toMatchObject({
      ANTHROPIC_BASE_URL: 'https://api.routerlab.ch',
      ANTHROPIC_AUTH_TOKEN: 'valid-routerlab-token',
      ANTHROPIC_API_KEY: '',
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'claude-gpt-5.5',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'claude-gpt-5.4',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'claude-gpt-5.4-mini',
      CLAUDE_CODE_SUBAGENT_MODEL: 'claude-haiku-4-5-20251001',
    });
  });

  it('builds Claude Code launch environment directly against RouterLab LLM with forced Sonnet subagents for Claude', () => {
    const llmConfig = getServiceConfig('llm');

    expect(buildClaudeLaunchEnvironment('valid-llm-token', llmConfig, 'claude', {
      subagentModel: 'gpt-5.4-mini',
    })).toMatchObject({
      ANTHROPIC_BASE_URL: 'https://llm.routerlab.ch',
      ANTHROPIC_AUTH_TOKEN: 'valid-llm-token',
      ANTHROPIC_API_KEY: '',
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'claude-opus-4-7',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'claude-sonnet-4-6',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'claude-opus-4-6',
      CLAUDE_CODE_SUBAGENT_MODEL: 'claude-sonnet-4-6',
    });

    expect(buildClaudeLaunchEnvironment('valid-llm-token', llmConfig, 'deepseek-v4', {
      subagentModel: 'claude-deepseek-v4-flash',
    })).toMatchObject({
      ANTHROPIC_BASE_URL: 'https://llm.routerlab.ch',
      ANTHROPIC_AUTH_TOKEN: 'valid-llm-token',
      ANTHROPIC_API_KEY: '',
      ANTHROPIC_DEFAULT_OPUS_MODEL: 'claude-deepseek-v4-pro',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'claude-deepseek-v4-pro',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'claude-deepseek-v4-flash',
      CLAUDE_CODE_SUBAGENT_MODEL: 'claude-deepseek-v4-flash',
    });

    expect(() => buildClaudeLaunchEnvironment('valid-llm-token', llmConfig, 'deepseek-v4', {
      subagentModel: 'opus',
    })).toThrow('Supported values: default, haiku, gpt-5.4-mini, claude-deepseek-v4-flash.');
  });

  it('fails fast in no-prompt mode when the token format is obviously invalid', async () => {
    vi.stubEnv('ANTHROPIC_AUTH_TOKEN', 'short-token');

    await expect(resolveLaunchToken(true, routerlabConfig)).rejects.toThrow(
      'environment token is invalid: Token seems invalid (too short).',
    );
  });

  it('keeps ScioNos debug flags out of Claude Code arguments', () => {
    expect(parseWrapperArgs(['--scionos', '-p', 'hello'])).toMatchObject({
      claudeArgs: ['-p', 'hello'],
      debug: true,
    });
    expect(parseWrapperArgs(['--scionos-debug', '-p', 'hello'])).toMatchObject({
      claudeArgs: ['-p', 'hello'],
      debug: true,
    });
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
    expect(parseWrapperArgs(['--subagent-model=gpt-5.4-mini'])).toMatchObject({
      subagentModel: 'gpt-5.4-mini',
    });
  });

  it('rejects wrapper options that require missing values', () => {
    expect(() => parseWrapperArgs(['--service'])).toThrow('--service requires a value.');
    expect(() => parseWrapperArgs(['--strategy'])).toThrow('--strategy requires a value.');
    expect(() => parseWrapperArgs(['--service', '--strategy', 'aws'])).toThrow('--service requires a value.');
    expect(() => parseWrapperArgs(['--strategy', '--no-prompt'])).toThrow('--strategy requires a value.');
    expect(() => parseWrapperArgs(['--subagent-model'])).toThrow('--subagent-model requires a value.');
    expect(() => parseWrapperArgs(['--service='])).toThrow('--service requires a value.');
    expect(() => parseWrapperArgs(['--strategy='])).toThrow('--strategy requires a value.');
    expect(() => parseWrapperArgs(['--subagent-model='])).toThrow('--subagent-model requires a value.');
  });

  it('rejects unusable model list responses instead of treating them as validated', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockRejectedValue(new Error('bad json')),
    }));

    await expect(fetchModels('token')).resolves.toMatchObject({
      valid: false,
      reason: 'invalid_response',
    });

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({data: []}),
    }));

    await expect(fetchModels('token')).resolves.toMatchObject({
      valid: false,
      reason: 'models_unavailable',
      models: [],
    });
  });

  it('clears validation timeout even when fetch fails immediately', async () => {
    const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));

    await expect(fetchModels('token')).resolves.toMatchObject({
      valid: false,
      reason: 'network_error',
    });
    expect(clearTimeoutSpy).toHaveBeenCalled();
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
      Object.defineProperty(process, 'platform', {value: 'win32'});
      expect(shouldSpawnWithShell('C:\\Users\\tester\\.local\\bin\\claude.exe')).toBe(false);
      expect(shouldSpawnWithShell('C:\\Users\\tester\\AppData\\Roaming\\npm\\claude.cmd')).toBe(true);
      expect(shouldSpawnWithShell('C:\\tools\\claude.bat')).toBe(true);

      Object.defineProperty(process, 'platform', {value: 'linux'});
      expect(shouldSpawnWithShell('/usr/local/bin/claude')).toBe(false);
    } finally {
      Object.defineProperty(process, 'platform', {value: originalPlatform});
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
  it('documents only exposed strategies and the correct claude-gpt mapping direction', () => {
    const readme = fs.readFileSync('README.md', 'utf8');
    const readmeFr = fs.readFileSync('README.fr.md', 'utf8');

    expect(readme).not.toContain('deepseek-v4-beta');
    expect(readmeFr).not.toContain('deepseek-v4-beta');
    expect(readme).not.toContain('local proxy');
    expect(readmeFr).not.toContain('proxy local');
    expect(readme).toContain('`claude-kimi-k2.6`: uses `claude-kimi-k2.6`');
    expect(readmeFr).toContain('`claude-kimi-k2.6` : utilise `claude-kimi-k2.6`');
    expect(readme).toContain('`llm` currently exposes `claude`, `claude-gpt`, `claude-gpt-special`, `deepseek-v4`, `minimax-m2.7`, and `glm-5.1`');
    expect(readmeFr).toContain('`llm` expose pour l\'instant `claude`, `claude-gpt`, `claude-gpt-special`, `deepseek-v4`, `minimax-m2.7` et `glm-5.1`');
    expect(readme).toContain('`routerlab` also exposes `aws`, `claude-gpt`, `deepseek-v4`, `claude-kimi-k2.6`, and `glm-5.1`');
    expect(readmeFr).toContain('`routerlab` expose aussi `aws`, `claude-gpt`, `deepseek-v4`, `claude-kimi-k2.6` et `glm-5.1`');
    expect(readme).toContain('Opus uses `claude-gpt-5.5`');
    expect(readme).toContain('Sonnet uses `claude-gpt-5.4`');
    expect(readme).toContain('Haiku and subagents use `claude-gpt-5.4-mini`');
    expect(readme).toContain('`claude-gpt-special`: on `--service llm`, uses `claude-gpt-5.4-sp`');
    expect(readme).toContain('`minimax-m2.7`: on `--service llm`, shown as `minimax-m2.7` and uses `claude-minimax-m2.7`');
    expect(readme).not.toContain('`qwen3.6-plus`: on `--service llm`');
    expect(readmeFr).toContain('Opus utilise `claude-gpt-5.5`');
    expect(readmeFr).toContain('Sonnet utilise `claude-gpt-5.4`');
    expect(readmeFr).toContain('Haiku et les sous-agents utilisent `claude-gpt-5.4-mini`');
    expect(readmeFr).toContain('`claude-gpt-special` : sur `--service llm`, utilise `claude-gpt-5.4-sp`');
    expect(readmeFr).toContain('`minimax-m2.7` : sur `--service llm`, affiche `minimax-m2.7` et utilise `claude-minimax-m2.7`');
    expect(readmeFr).not.toContain('`qwen3.6-plus` : sur `--service llm`');
    expect(readme).toContain('`claude`: on `--service llm`, sets Opus to `claude-opus-4-7`, Haiku to `claude-opus-4-6`, Sonnet to `claude-sonnet-4-6`, and subagents to `claude-sonnet-4-6`');
    expect(readmeFr).toContain('`claude` : sur `--service llm`, configure Opus vers `claude-opus-4-7`, Haiku vers `claude-opus-4-6`, Sonnet vers `claude-sonnet-4-6` et les sous-agents vers `claude-sonnet-4-6`');
    expect(readme).toContain('With `--service llm --strategy claude`, the Subagent Model question is skipped and subagents are forced to `claude-sonnet-4-6`.');
    expect(readmeFr).toContain('Avec `--service llm --strategy claude`, la question du modèle de sous-agent est ignorée et les sous-agents sont forcés vers `claude-sonnet-4-6`.');
    expect(readme).toContain('Other `llm` strategies support the same subagent models as the default service.');
    expect(readmeFr).toContain('Les autres stratégies `llm` supportent les mêmes modèles de sous-agents que le service par défaut.');
    expect(readme).toContain('overrides the Claude Code subagent model on both the default RouterLab service and `--service llm`');
    expect(readmeFr).toContain('surcharge le modèle de sous-agent Claude Code sur le service RouterLab par défaut ainsi que sur `--service llm`');
    expect(readme).toContain('`--subagent-model haiku`: force subagents to `claude-haiku-4-5-20251001`');
    expect(readmeFr).toContain('`--subagent-model haiku` : force les sous-agents vers `claude-haiku-4-5-20251001`');
  });
});
