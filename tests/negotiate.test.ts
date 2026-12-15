// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

import { describe, expect, it } from 'bun:test';
import worker, { type Env } from '../src/worker.ts';
import { acceptQuality, negotiateRoot, parseAccept, prefersMarkdown, resolveMarkdownTwin } from '../src/worker/negotiate.ts';

function mockEnv(body: string, status: number): Env {
  return {
    ASSETS: {
      fetch: async () => new Response(body, { status, headers: { 'Content-Type': status === 404 ? 'text/html' : 'text/html; charset=utf-8' } }),
      // biome-ignore lint/suspicious/noExplicitAny: minimal Fetcher stub for tests
    } as any,
  };
}

describe('Accept parsing and quality', () => {
  it('respects explicit q=0 and wildcard fallback quality', () => {
    const entries = parseAccept('text/html, application/xhtml+xml, */*;q=0.8, text/markdown;q=0');
    expect(acceptQuality(entries, 'text/markdown')).toBe(0);
    expect(acceptQuality(entries, 'text/html')).toBe(1);
    expect(acceptQuality(entries, 'application/json')).toBe(0.8);
  });
});

describe('Ranked root negotiation (RFC 9110)', () => {
  it('resolves client-order tie "text/markdown, text/html, */*" to markdown', () => {
    expect(negotiateRoot('text/markdown, text/html, */*')).toBe('markdown');
  });

  it('resolves reversed order "text/html, text/markdown, */*" to html', () => {
    expect(negotiateRoot('text/html, text/markdown, */*')).toBe('html');
  });

  it('resolves "text/html, */*;q=0.8" to html over the wildcard', () => {
    expect(negotiateRoot('text/html, */*;q=0.8')).toBe('html');
  });

  it('resolves q-values: "text/markdown;q=0.5, text/html;q=1.0" to html', () => {
    expect(negotiateRoot('text/markdown;q=0.5, text/html;q=1.0')).toBe('html');
  });

  it('resolves "application/json, text/html, */*" to json', () => {
    expect(negotiateRoot('application/json, text/html, */*')).toBe('json');
  });

  it('excludes q=0 candidates', () => {
    expect(negotiateRoot('text/markdown;q=0, text/html;q=1.0')).toBe('html');
    expect(negotiateRoot('text/markdown;q=0')).toBeNull();
  });

  it('breaks full-wildcard-only ties with server preference (plain)', () => {
    expect(negotiateRoot('*/*')).toBe('plain');
  });

  it('returns null for missing or unparseable headers', () => {
    expect(negotiateRoot(null)).toBeNull();
    expect(negotiateRoot('garbage')).toBeNull();
  });
});

describe('Markdown twin resolution', () => {
  it('resolves all supported HTML routes to static .md twins', () => {
    expect(resolveMarkdownTwin('/')).toBe('/index.md');
    expect(resolveMarkdownTwin('/rules')).toBe('/rules.md');
    expect(resolveMarkdownTwin('/rules/hygiene/oversize-file')).toBe('/rules/hygiene/oversize-file.md');
    expect(resolveMarkdownTwin('/unknown-route')).toBeNull();
  });

  it('keeps markdown preference for markdown/plain negotiation outcomes', () => {
    expect(prefersMarkdown('text/markdown, text/html, */*', '/')).toBe(true);
    expect(prefersMarkdown('text/html, */*;q=0.8', '/')).toBe(false);
    expect(prefersMarkdown('application/json, text/html, */*', '/')).toBe(false);
  });
});

describe('Worker root negotiation', () => {
  it('returns 200 application/json manifest with endpoints map and Vary: Accept', async () => {
    const request = new Request('https://furet.sh/', { headers: { Accept: 'application/json' } });
    const resp = await worker.fetch(request, mockEnv('<html>index</html>', 200));
    expect(resp.status).toBe(200);
    expect(resp.headers.get('Content-Type')).toContain('application/json');
    expect(resp.headers.get('Vary')).toBe('Accept');
    const body = (await resp.json()) as { name: string; url: string; description: string; endpoints: Record<string, string>; error?: string };
    expect(body.name).toBe('furet.sh');
    expect(body.url).toBe('https://furet.sh');
    expect(typeof body.description).toBe('string');
    expect(body.endpoints.llmsTxt).toBe('https://furet.sh/llms.txt');
    expect(body.endpoints.agentCard).toBe('https://furet.sh/.well-known/agent-card.json');
    expect(body.endpoints.openapi).toBe('https://furet.sh/openapi.json');
    expect(body.error).toBeUndefined();
  });

  it('serves the markdown twin to agents with no explicit type preference', async () => {
    const request = new Request('https://furet.sh/', {
      headers: { Accept: '*/*', 'User-Agent': 'ClaudeBot/1.0' },
    });
    const resp = await worker.fetch(request, mockEnv('# furet.sh', 200));
    expect(resp.status).toBe(200);
    const ct = resp.headers.get('Content-Type') ?? '';
    expect(ct.includes('text/html')).toBe(false);
    expect(ct.includes('text/markdown') || ct.includes('text/plain')).toBe(true);
    expect(resp.headers.get('Vary')).toBe('Accept');
  });

  it('serves HTML for browser Accept on root', async () => {
    const request = new Request('https://furet.sh/', {
      headers: { Accept: 'text/html, application/xhtml+xml, */*;q=0.8' },
    });
    const resp = await worker.fetch(request, mockEnv('<html>index</html>', 200));
    expect(resp.status).toBe(200);
    expect(resp.headers.get('Content-Type')).toContain('text/html');
  });
});

describe('Worker 404 negotiation', () => {
  it('returns 404 JSON body when Accept prefers application/json', async () => {
    const request = new Request('https://furet.sh/nonexistent', { headers: { Accept: 'application/json' } });
    const resp = await worker.fetch(request, mockEnv('<html>404</html>', 404));
    expect(resp.status).toBe(404);
    expect(resp.headers.get('Content-Type')).toContain('application/json');
    expect(resp.headers.get('Vary')).toBe('Accept');
    const body = (await resp.json()) as { error: string };
    expect(body.error).toBe('not_found');
  });

  it('keeps the HTML 404 page when JSON is not preferred', async () => {
    const request = new Request('https://furet.sh/nonexistent', {
      headers: { Accept: 'text/html, */*;q=0.8' },
    });
    const resp = await worker.fetch(request, mockEnv('<html>404</html>', 404));
    expect(resp.status).toBe(404);
    expect(resp.headers.get('Content-Type')).toContain('text/html');
    const text = await resp.text();
    expect(text).toContain('404');
  });
});
