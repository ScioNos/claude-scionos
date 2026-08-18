import { describe, it, expect, afterEach } from 'vitest';
import http from 'node:http';
import {
  startLongRunningLlmProxy,
  stopLongRunningLlmProxy,
  validateAllowedModelRequest,
  generateLlmProxyGatewayToken,
  isAuthorized,
  buildUpstreamUrl,
  forwardHeaders,
} from '../src/llm-proxy.js';

describe('llm-proxy module', () => {
  let activeProxy = null;

  afterEach(async () => {
    if (activeProxy) {
      await stopLongRunningLlmProxy(activeProxy, { graceMs: 100 });
      activeProxy = null;
    }
  });

  it('generates non-empty gateway tokens', () => {
    const token1 = generateLlmProxyGatewayToken();
    const token2 = generateLlmProxyGatewayToken();
    expect(token1).toBeTruthy();
    expect(token2).toBeTruthy();
    expect(token1).not.toBe(token2);
  });

  it('validates authorization headers with gateway token', () => {
    const gateway = 'test-gateway-token';
    expect(isAuthorized({ headers: { authorization: 'Bearer test-gateway-token' } }, gateway)).toBe(true);
    expect(isAuthorized({ headers: { 'x-api-key': 'test-gateway-token' } }, gateway)).toBe(true);
    expect(isAuthorized({ headers: { authorization: 'Bearer invalid' } }, gateway)).toBe(false);
    expect(isAuthorized({ headers: {} }, gateway)).toBe(false);
  });

  it('builds upstream url and deduplicates /v1 if needed', () => {
    const base = 'https://api.routerlab.ch/v1';
    const req = { url: '/v1/messages' };
    const upstream = buildUpstreamUrl(req, base);
    expect(upstream.toString()).toBe('https://api.routerlab.ch/v1/messages');

    const base2 = 'https://llm-api.routerlab.ch';
    const req2 = { url: '/v1/models' };
    const upstream2 = buildUpstreamUrl(req2, base2);
    expect(upstream2.toString()).toBe('https://llm-api.routerlab.ch/v1/models');
  });

  it('forwards anthropic headers properly', () => {
    const sourceHeaders = {
      'content-type': 'application/json',
      'user-agent': 'claude-cli/1.0',
      'x-custom': 'val',
    };
    const headers = forwardHeaders(sourceHeaders, {
      routerlabToken: 'secret-token',
      upstreamAuth: 'anthropic',
    });

    expect(headers['x-api-key']).toBe('secret-token');
    expect(headers['anthropic-version']).toBe('2023-06-01');
    expect(headers['user-agent']).toBe('claude-cli/1.0');
    expect(headers.authorization).toBeUndefined();
  });

  it('validates allowed models in requests', () => {
    const allowed = new Set(['claude-fable-5', 'claude-opus-5']);
    const validReq = { url: '/v1/messages', method: 'POST' };
    const validBody = JSON.stringify({ model: 'claude-fable-5', messages: [] });

    expect(() => validateAllowedModelRequest(validReq, validBody, allowed)).not.toThrow();

    const invalidBody = JSON.stringify({ model: 'unauthorized-model', messages: [] });
    expect(() => validateAllowedModelRequest(validReq, invalidBody, allowed)).toThrow('Model "unauthorized-model" is not allowed');
  });

  it('starts and stops long running proxy server', async () => {
    // Start dummy upstream
    const upstreamServer = http.createServer((req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok' }));
    });

    await new Promise((resolve) => upstreamServer.listen(0, '127.0.0.1', resolve));
    const upstreamPort = upstreamServer.address().port;
    const upstreamUrl = `http://127.0.0.1:${upstreamPort}`;

    try {
      activeProxy = await startLongRunningLlmProxy({
        targetBaseUrl: upstreamUrl,
        routerlabToken: 'my-routerlab-token',
        upstreamAuth: 'anthropic',
      });

      expect(activeProxy.baseUrl).toContain('http://127.0.0.1:');
      expect(activeProxy.gatewayToken).toBeTruthy();

      // Make a GET request through the proxy
      const proxyUrl = new URL('/v1/models', activeProxy.baseUrl);
      const res = await fetch(proxyUrl, {
        headers: {
          'x-api-key': activeProxy.gatewayToken,
        },
      });

      expect(res.ok).toBe(true);
      const data = await res.json();
      expect(data).toEqual({ status: 'ok' });
    } finally {
      await new Promise((resolve) => upstreamServer.close(resolve));
    }
  });
});
