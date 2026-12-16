// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

import { describe, expect, it } from 'bun:test';
import { handleMcp } from '../src/worker/mcp.ts';

describe('Stateless POST /mcp handler', () => {
  it('lists all 3 read-only tools on tools/list', async () => {
    const req = new Request('https://furet.sh/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    });

    const res = await handleMcp(req);
    const body = (await res.json()) as { result: { tools: Array<{ name: string }> } };

    expect(res.status).toBe(200);
    expect(body.result.tools.map((t) => t.name)).toEqual(['list_rules', 'get_rule', 'get_doc']);
  });

  it('returns rule details on get_rule and isError for unknown rules', async () => {
    const okReq = new Request('https://furet.sh/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: { name: 'get_rule', arguments: { id: 'wf/pull-request-target' } },
      }),
    });
    const okRes = await handleMcp(okReq);
    const okBody = (await okRes.json()) as { result: { content: Array<{ text: string }>; isError?: boolean } };
    expect(okBody.result.isError).toBeUndefined();
    expect(okBody.result.content[0]?.text).toContain('pull_request_target');

    const badReq = new Request('https://furet.sh/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'get_rule', arguments: { id: 'nope/missing' } },
      }),
    });
    const badRes = await handleMcp(badReq);
    const badBody = (await badRes.json()) as { result: { isError?: boolean } };
    expect(badBody.result.isError).toBe(true);
  });

  it('redirects browser GET /mcp to / and handles OPTIONS preflight', async () => {
    const getRes = await handleMcp(new Request('https://furet.sh/mcp', { headers: { Accept: 'text/html' } }));
    expect(getRes.status).toBe(302);
    expect(getRes.headers.get('Location')).toBe('/');

    const optRes = await handleMcp(new Request('https://furet.sh/mcp', { method: 'OPTIONS' }));
    expect(optRes.status).toBe(204);
    expect(optRes.headers.get('Access-Control-Allow-Methods')).toContain('POST');
  });

  it('rejects null or array JSON-RPC bodies with -32600 Invalid Request', async () => {
    for (const payload of ['null', '[]']) {
      const req = new Request('https://furet.sh/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
      });
      const res = await handleMcp(req);
      const body = (await res.json()) as { error: { code: number } };
      expect(res.status).toBe(400);
      expect(body.error.code).toBe(-32600);
    }
  });
});
