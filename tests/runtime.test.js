import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { assessStrategy, assessStrategyLaunch, DEFAULT_CLAUDE_MODELS, AWS_CLAUDE_MODELS, fetchModels, getFallbackStrategy, getServiceConfig, getStrategyChoices, hasExploitableModelIds, resolveServiceBaseUrl, validateTokenFormat } from '../src/routerlab.js';
import { buildProxyRequestOptions, isAllowedProxyRoute, isAuthorizedProxyRequest, normalizeProxyHeaders, PROXY_AUTH_HEADER, resolveMappedModel, sanitizeAnthropicCompatiblePayload, sanitizeAnthropicStreamEvent, startProxyServer } from '../src/proxy.js';
import { createCleanupOnce, normalizeEntrypointPath, parseWrapperArgs, resolveLaunchToken, resolveProcessExitCode, shouldSpawnWithShell } from '../index.js';

describe('proxy request handling', () => {
  it('keeps useful upstream headers while stripping hop-by-hop ones', () => {
    const headers = normalizeProxyHeaders({
      accept: 'application/json',
      'anthropic-beta': 'tools-2025-01-01',
      connection: 'keep-alive',
      host: '127.0.0.1:1234',
      'user-agent': 'claude-code/test',
    });

    expect(headers).toEqual({
      accept: 'application/json',
      'anthropic-beta': 'tools-2025-01-01',
      'user-agent': 'claude-code/test',
    });
  });

  it('overrides auth headers, strips the local proxy secret, and recomputes content length', () => {
    const options = buildProxyRequestOptions(
      new URL('https://routerlab.ch/v1/messages'),
      'POST',
      {
        authorization: 'Bearer stale-token',
        'anthropic-beta': 'tools-2025-01-01',
        'anthropic-version': '2024-10-22',
        'content-type': 'application/json',
        'x-api-key': 'stale-token',
        [PROXY_AUTH_HEADER]: 'session-secret',
      },
      'fresh-token',
      42,
      120000,
    );

    expect(options.headers).toEqual({
      'anthropic-beta': 'tools-2025-01-01',
      'anthropic-version': '2024-10-22',
      'content-type': 'application/json',
      'x-api-key': 'fresh-token',
      'Content-Length': '42',
    });
  });

  it('authorizes proxy requests only when the expected local secret is present', () => {
    expect(isAuthorizedProxyRequest({headers: {}}, null)).toBe(true);
    expect(isAuthorizedProxyRequest({headers: {}}, 'session-secret')).toBe(false);
    expect(isAuthorizedProxyRequest({
      headers: {
        [PROXY_AUTH_HEADER]: 'session-secret',
      },
    }, 'session-secret')).toBe(true);
  });

  it('allows the Anthropic-compatible routes Claude Code may call through the proxy', () => {
    expect(isAllowedProxyRoute({method: 'POST', url: '/v1/messages'})).toBe(true);
    expect(isAllowedProxyRoute({method: 'POST', url: '/v1/messages/count_tokens'})).toBe(true);
    expect(isAllowedProxyRoute({method: 'GET', url: '/v1/models'})).toBe(true);
    expect(isAllowedProxyRoute({method: 'GET', url: '/v1/messages'})).toBe(false);
    expect(isAllowedProxyRoute({method: 'POST', url: '/v1/other'})).toBe(false);
  });

  it('rejects HTTP proxy requests when a local secret is required but missing', async () => {
    const proxyInfo = await startProxyServer('aws', 'valid-token', {
      proxySecret: 'session-secret',
    });

    try {
      expect(proxyInfo.authenticated).toBe(true);
      const response = await fetch(`${proxyInfo.url}/v1/messages`, {
        method: 'POST',
        body: JSON.stringify({model: 'claude-3-7-sonnet'}),
      });

      expect(response.status).toBe(403);
      expect(response.headers.get('content-type')).toBe('application/json; charset=utf-8');
      expect(response.headers.get('content-length')).toBe(String(Buffer.byteLength(JSON.stringify({error: {message: 'Forbidden'}}))));
      await expect(response.json()).resolves.toEqual({error: {message: 'Forbidden'}});
    } finally {
      proxyInfo.server.close();
    }
  });

  it('removes MiniMax reasoning blocks from JSON responses', () => {
    const response = {
      id: 'msg_123',
      type: 'message',
      role: 'assistant',
      content: [
        {
          type: 'thinking',
          thinking: 'private chain of thought',
          signature: 'signature',
        },
        {
          type: 'tool_use',
          id: 'call_1',
          name: 'get_time',
          input: {city: 'Paris'},
        },
      ],
      stop_reason: 'tool_use',
    };

    expect(sanitizeAnthropicCompatiblePayload(response)).toEqual({
      payload: {
        ...response,
        content: [
          {
            type: 'tool_use',
            id: 'call_1',
            name: 'get_time',
            input: {city: 'Paris'},
          },
        ],
      },
      changed: true,
    });
  });

  it('removes prior reasoning blocks from request history', () => {
    const request = {
      model: 'claude-minimax-m2.7',
      messages: [
        {
          role: 'assistant',
          content: [
            {type: 'thinking', thinking: 'private chain of thought', signature: 'signature'},
            {type: 'text', text: 'ok'},
          ],
        },
      ],
    };

    expect(sanitizeAnthropicCompatiblePayload(request).payload.messages[0].content).toEqual([
      {type: 'text', text: 'ok'},
    ]);
  });

  it('drops reasoning stream events and renumbers following content blocks', () => {
    const state = {
      droppedIndexes: new Set(),
      indexMap: new Map(),
      nextIndex: 0,
    };

    expect(sanitizeAnthropicStreamEvent({
      type: 'content_block_start',
      index: 0,
      content_block: {type: 'thinking', thinking: ''},
    }, state)).toBeNull();
    expect(sanitizeAnthropicStreamEvent({
      type: 'content_block_delta',
      index: 0,
      delta: {type: 'thinking_delta', thinking: 'private chain of thought'},
    }, state)).toBeNull();
    expect(sanitizeAnthropicStreamEvent({
      type: 'content_block_start',
      index: 1,
      content_block: {type: 'tool_use', id: 'call_1', name: 'get_time', input: {}},
    }, state)).toEqual({
      type: 'content_block_start',
      index: 0,
      content_block: {type: 'tool_use', id: 'call_1', name: 'get_time', input: {}},
    });
    expect(sanitizeAnthropicStreamEvent({
      type: 'content_block_delta',
      index: 1,
      delta: {type: 'input_json_delta', partial_json: '{"city":"Paris"}'},
    }, state)).toEqual({
      type: 'content_block_delta',
      index: 0,
      delta: {type: 'input_json_delta', partial_json: '{"city":"Paris"}'},
    });
  });

  it('keeps stream indexes consistent when message_start already contains content', () => {
    const state = {
      droppedIndexes: new Set(),
      indexMap: new Map(),
      nextIndex: 0,
    };

    expect(sanitizeAnthropicStreamEvent({
      type: 'message_start',
      message: {
        id: 'msg_123',
        type: 'message',
        role: 'assistant',
        content: [
          {type: 'thinking', thinking: 'private chain of thought', signature: 'signature'},
          {type: 'tool_use', id: 'call_1', name: 'Bash', input: {}},
        ],
      },
    }, state)).toEqual({
      type: 'message_start',
      message: {
        id: 'msg_123',
        type: 'message',
        role: 'assistant',
        content: [
          {type: 'tool_use', id: 'call_1', name: 'Bash', input: {}},
        ],
      },
    });
    expect(sanitizeAnthropicStreamEvent({
      type: 'content_block_delta',
      index: 1,
      delta: {type: 'input_json_delta', partial_json: '{"command":"git status"}'},
    }, state)).toEqual({
      type: 'content_block_delta',
      index: 0,
      delta: {type: 'input_json_delta', partial_json: '{"command":"git status"}'},
    });
    expect(sanitizeAnthropicStreamEvent({
      type: 'content_block_stop',
      index: 1,
    }, state)).toEqual({
      type: 'content_block_stop',
      index: 0,
    });
  });

  it('maps AWS models dynamically from the requested Claude model', () => {
    expect(resolveMappedModel('aws', 'claude-3-5-haiku')).toBe('aws-claude-haiku-4-5-20251001');
    expect(resolveMappedModel('aws', 'claude-3-opus')).toBe('aws-claude-opus-4-7');
    expect(resolveMappedModel('aws', 'claude-3-7-sonnet')).toBe('aws-claude-sonnet-4-6');
    expect(resolveMappedModel('claude-kimi-k2.6', 'claude-3-7-sonnet')).toBe('claude-kimi-k2.6');
    expect(resolveMappedModel('claude-glm-5.1', 'claude-3-7-sonnet')).toBe('claude-glm-5.1');
  });

  it('maps claude-gpt dynamically from the requested Claude model', () => {
    expect(resolveMappedModel('claude-gpt', 'claude-3-5-haiku')).toBe('claude-gpt-5.4-mini');
    expect(resolveMappedModel('claude-gpt', 'claude-3-opus')).toBe('claude-gpt-5.5');
    expect(resolveMappedModel('claude-gpt', 'claude-3-7-sonnet')).toBe('claude-gpt-5.4');
  });

  it('maps the special llm GPT strategy to claude-gpt-5.4-sp', () => {
    expect(resolveMappedModel('claude-gpt-special', 'claude-3-5-haiku')).toBe('claude-gpt-5.4-sp');
    expect(resolveMappedModel('claude-gpt-special', 'claude-3-opus')).toBe('claude-gpt-5.4-sp');
    expect(resolveMappedModel('claude-gpt-special', 'claude-3-7-sonnet')).toBe('claude-gpt-5.4-sp');
  });

  it('maps deepseek-v4 beta from the requested Claude model', () => {
    expect(resolveMappedModel('deepseek-v4-beta', 'claude-3-5-haiku')).toBe('claude-deepseek-v4-flash');
    expect(resolveMappedModel('deepseek-v4-beta', 'claude-3-opus')).toBe('claude-deepseek-v4-pro');
    expect(resolveMappedModel('deepseek-v4-beta', 'claude-3-7-sonnet')).toBe('claude-deepseek-v4-pro');
  });

  it('falls back to deepseek-v4-flash when pro is unavailable', () => {
    const availableModels = ['claude-deepseek-v4-flash'];

    expect(resolveMappedModel('deepseek-v4-beta', 'claude-3-opus', availableModels)).toBe('claude-deepseek-v4-flash');
  });

  it('maps llm Claude models dynamically from the requested Claude model', () => {
    expect(resolveMappedModel('claude', 'claude-3-5-haiku')).toBe('claude-haiku-4-5-20251001');
    expect(resolveMappedModel('claude', 'claude-3-opus')).toBe('claude-opus-4-7');
    expect(resolveMappedModel('claude', 'claude-3-7-sonnet')).toBe('claude-sonnet-4-6');
    expect(resolveMappedModel('claude', 'unknown-model')).toBe('claude-sonnet-4-6');
  });

  it('falls back to an available Claude model when opus or haiku variants are unavailable', () => {
    const availableModels = ['claude-sonnet-4-6'];

    expect(resolveMappedModel('claude', 'claude-3-opus', availableModels)).toBe('claude-sonnet-4-6');
    expect(resolveMappedModel('claude', 'claude-3-5-haiku', availableModels)).toBe('claude-sonnet-4-6');
  });

  it('falls back to an available claude-gpt model when opus or haiku variants are unavailable', () => {
    const availableModels = ['claude-gpt-5.4'];

    expect(resolveMappedModel('claude-gpt', 'claude-3-opus', availableModels)).toBe('claude-gpt-5.4');
    expect(resolveMappedModel('claude-gpt', 'claude-3-5-haiku', availableModels)).toBe('claude-gpt-5.4');
  });
});

describe('strategy metadata', () => {
  it('resolves known service targets', () => {
    expect(getServiceConfig().baseUrl).toBe('https://routerlab.ch');
    expect(getServiceConfig('llm').baseUrl).toBe('https://llm.routerlab.ch');
  });

  it('marks default and mapped strategies as ready only when all required models are available', () => {
    expect(assessStrategy('default', DEFAULT_CLAUDE_MODELS).level).toBe('ready');
    expect(assessStrategy('claude', DEFAULT_CLAUDE_MODELS, 'llm').level).toBe('ready');
    expect(assessStrategy('claude-kimi-k2.6', ['claude-kimi-k2.6']).level).toBe('ready');
    expect(assessStrategy('claude-glm-5.1', ['claude-glm-5.1']).level).toBe('ready');
    expect(assessStrategy('claude-glm-5.1', ['claude-glm-5.1'], 'llm').level).toBe('ready');
    expect(assessStrategy('aws', AWS_CLAUDE_MODELS).level).toBe('ready');
    expect(assessStrategy('claude-gpt-special', ['claude-gpt-5.4-sp'], 'llm').level).toBe('ready');
    expect(assessStrategy('deepseek-v4-beta', ['claude-deepseek-v4-pro', 'claude-deepseek-v4-flash'], 'llm').level).toBe('ready');
  });

  it('marks grouped strategies as partial when one of the required models is missing', () => {
    expect(assessStrategy('default', DEFAULT_CLAUDE_MODELS.slice(0, 2)).level).toBe('partial');
    expect(assessStrategy('claude', DEFAULT_CLAUDE_MODELS.slice(0, 2), 'llm').level).toBe('partial');
    expect(assessStrategy('aws', AWS_CLAUDE_MODELS.slice(0, 2)).level).toBe('partial');
    expect(assessStrategy('deepseek-v4-beta', ['claude-deepseek-v4-flash'], 'llm').level).toBe('partial');
  });

  it('renders service-specific availability notes', () => {
    expect(assessStrategy('claude-gpt', ['claude-gpt-5.4'], 'llm').note).toContain('RouterLab LLM');
  });

  it('treats an empty verified model list as unknown instead of blocked', () => {
    expect(assessStrategy('claude-gpt', []).level).toBe('unknown');
    expect(assessStrategyLaunch('claude-gpt', []).ready).toBe(true);
    expect(getFallbackStrategy('claude-gpt', [])).toBe('claude-gpt');
  });

  it('treats llm strategies as verified when Claude-family models are reported', () => {
    const reportedModels = ['claude-haiku-4-5-20251001', 'claude-sonnet-4-6', 'claude-opus-4-7'];

    expect(hasExploitableModelIds(reportedModels, 'llm')).toBe(true);
    expect(assessStrategy('claude-gpt', reportedModels, 'llm').level).toBe('unavailable');
    expect(assessStrategyLaunch('claude-gpt', reportedModels, 'llm').ready).toBe(false);
    expect(getFallbackStrategy('claude-gpt', reportedModels, 'llm')).toBe(null);
  });

  it('supports legacy aliases but returns canonical strategy ids', () => {
    expect(assessStrategyLaunch('claude-gpt-5.4', ['claude-gpt-5.4'], 'llm').ready).toBe(true);
    expect(getFallbackStrategy('claude-gpt-5.4', ['claude-gpt-5.4'], 'llm')).toBe('claude-gpt');
    expect(assessStrategyLaunch('claude-gpt-5.4-sp', ['claude-gpt-5.4-sp'], 'llm').ready).toBe(true);
    expect(getFallbackStrategy('claude-gpt-5.4-sp', ['claude-gpt-5.4-sp'], 'llm')).toBe('claude-gpt-special');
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

    expect(choices.find((choice) => choice.value === 'claude-glm-5.1')).toEqual({
      name: 'GLM-5.1',
      value: 'claude-glm-5.1',
      description: 'Forces all requests to claude-glm-5.1.',
    });
    expect(choices.find((choice) => choice.value === 'claude-kimi-k2.6')).toEqual({
      name: 'Kimi K2.6',
      value: 'claude-kimi-k2.6',
      description: 'Forces all requests to claude-kimi-k2.6.',
    });
    expect(choices.every((choice) => !choice.name.includes('[Ready]'))).toBe(true);
  });

  it('shows a service-specific menu for llm', () => {
    const llmChoices = getStrategyChoices([
      'claude-haiku-4-5-20251001',
      'claude-sonnet-4-6',
      'claude-opus-4-7',
      'claude-gpt-5.4',
      'claude-gpt-5.4-sp',
      'claude-deepseek-v4-pro',
      'claude-deepseek-v4-flash',
      'claude-glm-5.1',
    ], 'llm');

    expect(llmChoices.map((choice) => choice.value)).toEqual([
      'claude',
      'claude-gpt',
      'claude-gpt-special',
      'deepseek-v4-beta',
      'claude-glm-5.1',
    ]);
    expect(llmChoices.find((choice) => choice.value === 'claude')).toEqual({
      name: 'Claude',
      value: 'claude',
      description: 'Map models to claude-haiku, claude-sonnet, claude-opus.',
    });
    expect(llmChoices.find((choice) => choice.value === 'claude-gpt-special')).toEqual({
      name: 'OpenAI GPT special (only gpt-5.4)',
      value: 'claude-gpt-special',
      description: 'Forces all requests to claude-gpt-5.4-sp.',
    });
    expect(llmChoices.find((choice) => choice.value === 'deepseek-v4-beta')).toEqual({
      name: 'deepseek-v4 beta',
      value: 'deepseek-v4-beta',
      description: 'Opus 4.7 => claude-deepseek-v4-pro, Sonnet 4.6 => claude-deepseek-v4-pro, Haiku => claude-deepseek-v4-flash.',
    });
    expect(llmChoices.find((choice) => choice.value === 'claude-glm-5.1')).toEqual({
      name: 'GLM-5.1',
      value: 'claude-glm-5.1',
      description: 'Forces all requests to claude-glm-5.1.',
    });
  });

  it('keeps claude-gpt as the third routerlab option', () => {
    const routerlabChoices = getStrategyChoices(['claude-gpt-5.4'], 'routerlab');

    expect(routerlabChoices.map((choice) => choice.value)).toEqual([
      'default',
      'aws',
      'claude-gpt',
      'deepseek-v4-beta',
      'claude-kimi-k2.6',
      'claude-glm-5.1',
    ]);
  });

  it('keeps llm-only strategies out of routerlab', () => {
    const routerlabChoices = getStrategyChoices(['claude-gpt-5.4'], 'routerlab');

    expect(routerlabChoices.map((choice) => choice.value)).toContain('claude-gpt');
    expect(routerlabChoices.map((choice) => choice.value)).not.toContain('claude-gpt-special');
    expect(routerlabChoices.map((choice) => choice.value)).toContain('deepseek-v4-beta');
  });

  it('falls back to default only when a strategy is unavailable', () => {
    expect(getFallbackStrategy('claude-kimi-k2.6', ['claude-kimi-k2.6'])).toBe('claude-kimi-k2.6');
    expect(getFallbackStrategy('claude-kimi-k2.6', ['claude-glm-5.1'])).toBe(null);
    expect(getFallbackStrategy('claude-glm-5.1', ['claude-glm-5.1'])).toBe('claude-glm-5.1');
    expect(getFallbackStrategy('claude-glm-5.1', ['claude-gpt-5.4'])).toBe(null);
    expect(getFallbackStrategy('default', DEFAULT_CLAUDE_MODELS.slice(0, 1))).toBe(null);
    expect(getFallbackStrategy('claude', DEFAULT_CLAUDE_MODELS.slice(0, 2), 'llm')).toBe(null);
    expect(getFallbackStrategy('claude', DEFAULT_CLAUDE_MODELS, 'llm')).toBe('claude');
    expect(getFallbackStrategy('claude', ['claude-sonnet-4-6'], 'llm')).toBe(null);
    expect(getFallbackStrategy('claude', null, 'llm')).toBe('claude');
    expect(getFallbackStrategy('aws', AWS_CLAUDE_MODELS.slice(0, 2))).toBe(null);
    expect(getFallbackStrategy('aws', ['aws-claude-sonnet-4-6'])).toBe(null);
    expect(getFallbackStrategy('aws', DEFAULT_CLAUDE_MODELS)).toBe(null);
    expect(getFallbackStrategy('aws', AWS_CLAUDE_MODELS)).toBe('aws');
    expect(getFallbackStrategy('aws', null)).toBe('aws');
    expect(getFallbackStrategy('claude-gpt', ['claude-gpt-5.4'], 'routerlab')).toBe('claude-gpt');
    expect(getFallbackStrategy('claude-gpt', ['claude-gpt-5.4'], 'llm')).toBe('claude-gpt');
    expect(getFallbackStrategy('claude-gpt-special', ['claude-gpt-5.4-sp'], 'llm')).toBe('claude-gpt-special');
    expect(getFallbackStrategy('deepseek-v4-beta', ['claude-deepseek-v4-pro', 'claude-deepseek-v4-flash'], 'llm')).toBe('deepseek-v4-beta');
    expect(getFallbackStrategy('claude-glm-5.1', ['claude-glm-5.1'], 'llm')).toBe('claude-glm-5.1');
    expect(getFallbackStrategy('claude-glm-5.1', ['claude-gpt-5.4'], 'llm')).toBe(null);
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
    expect(resolveServiceBaseUrl('routerlab', {})).toBe('https://routerlab.ch');
    expect(resolveServiceBaseUrl('llm', {})).toBe('https://llm.routerlab.ch');
    expect(resolveServiceBaseUrl('routerlab', {ANTHROPIC_BASE_URL: 'https://override.example'})).toBe('https://override.example');
  });

  it('does not let an ambient ANTHROPIC_BASE_URL override the selected service by default', () => {
    vi.stubEnv('ANTHROPIC_BASE_URL', 'https://override.example');

    expect(resolveServiceBaseUrl('llm')).toBe('https://llm.routerlab.ch');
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
  });

  it('rejects wrapper options that require missing values', () => {
    expect(() => parseWrapperArgs(['--service'])).toThrow('--service requires a value.');
    expect(() => parseWrapperArgs(['--strategy'])).toThrow('--strategy requires a value.');
    expect(() => parseWrapperArgs(['--service', '--strategy', 'aws'])).toThrow('--service requires a value.');
    expect(() => parseWrapperArgs(['--strategy', '--no-prompt'])).toThrow('--strategy requires a value.');
    expect(() => parseWrapperArgs(['--service='])).toThrow('--service requires a value.');
    expect(() => parseWrapperArgs(['--strategy='])).toThrow('--strategy requires a value.');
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

  it('runs process cleanup only once', () => {
    const cleanupTask = vi.fn();
    const cleanup = createCleanupOnce(cleanupTask);

    cleanup();
    cleanup();

    expect(cleanupTask).toHaveBeenCalledTimes(1);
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

    expect(readme).not.toContain('claude-qwen3.6-plus');
    expect(readmeFr).not.toContain('claude-qwen3.6-plus');
    expect(readme).toContain('`claude-kimi-k2.6`: force all requests to `claude-kimi-k2.6`');
    expect(readmeFr).toContain('`claude-kimi-k2.6` : force toutes les requêtes vers `claude-kimi-k2.6`');
    expect(readme).toContain('`llm` currently exposes `claude`, `claude-gpt`, `claude-gpt-special`, and `deepseek-v4-beta`');
    expect(readmeFr).toContain('`llm` expose pour l\'instant `claude`, `claude-gpt`, `claude-gpt-special` et `deepseek-v4-beta`');
    expect(readme).toContain('`routerlab` also exposes `claude-gpt`, `claude-kimi-k2.6`, and `claude-glm-5.1`');
    expect(readmeFr).toContain('`routerlab` expose aussi `claude-gpt`, `claude-kimi-k2.6` et `claude-glm-5.1`');
    expect(readme).toContain('Opus requests map to `claude-gpt-5.5`');
    expect(readme).toContain('Sonnet requests map to `claude-gpt-5.4`');
    expect(readme).toContain('Haiku requests map to `claude-gpt-5.4-mini`');
    expect(readmeFr).toContain('les requêtes Opus sont mappées vers `claude-gpt-5.5`');
    expect(readmeFr).toContain('les requêtes Sonnet vers `claude-gpt-5.4`');
    expect(readmeFr).toContain('les requêtes Haiku vers `claude-gpt-5.4-mini`');
  });
});
