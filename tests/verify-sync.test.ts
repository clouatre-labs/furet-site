// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

import { afterEach, describe, expect, it } from 'bun:test';
import { PROSE_ANCHORS, missingProseAnchors, readSource } from '../scripts/verify-sync.ts';
import { EXIT_CODES, renderOverviewMarkdown, renderPolicyMarkdown } from '../src/data/furet.ts';

const zeroSleep = () => Promise.resolve();

const realFetch = globalThis.fetch;

interface StubCall {
  url: string;
}

function stubFetch(
  handler: (call: StubCall, callIndex: number) => Response | Promise<Response>,
): { calls: StubCall[] } {
  const calls: StubCall[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const call: StubCall = { url };
    calls.push(call);
    return handler(call, calls.length);
  }) as typeof fetch;
  return { calls };
}

function rawUrl(relPath: string): string {
  return `https://raw.githubusercontent.com/clouatre-labs/furet.sh/main/${relPath}`;
}

afterEach(() => {
  globalThis.fetch = realFetch;
});

describe('readSource remote fetch retry', () => {
  it('resolves with the body when the first fetch returns 503 and a later attempt returns 200', async () => {
    // Arrange
    const { calls } = stubFetch(async (_call, i) => {
      if (i === 1) {
        return new Response('nope', { status: 503 });
      }
      return new Response('rule source', { status: 200 });
    });

    // Act
    const body = await readSource('Cargo.toml', null, zeroSleep);

    // Assert
    expect(body).toBe('rule source');
    expect(calls.length).toBe(2);
    expect(calls[0]?.url).toContain('raw.githubusercontent.com');
  });

  it('rejects with the combined error after 4 raw attempts and 2 Contents API attempts on persistent 503', async () => {
    // Arrange
    const { calls } = stubFetch(async (call) => {
      if (call.url.includes('raw.githubusercontent.com')) {
        return new Response('unavailable', { status: 503 });
      }
      return new Response('unavailable', { status: 503 });
    });

    // Act
    const err = (await readSource('Cargo.toml', null, zeroSleep).catch((e: unknown) => e)) as Error;

    // Assert
    expect(err).toBeInstanceOf(Error);
    expect(err.message).toContain('Failed to fetch');
    expect(err.message).toContain('503');
    expect(err.message).toContain('after 4 attempts');
    expect(err.message).toContain('Contents API');
    expect(err.message).toContain('after 2 attempts');
    expect(calls.length).toBe(6);
    expect(calls.filter((c) => c.url.includes('raw.githubusercontent.com')).length).toBe(4);
    expect(calls.filter((c) => c.url.includes('api.github.com')).length).toBe(2);
  });

  it('rejects on the first attempt with no retries when the fetch returns 404', async () => {
    // Arrange
    const { calls } = stubFetch(async () => new Response('missing', { status: 404 }));

    // Act
    const err = (await readSource('Cargo.toml', null, zeroSleep).catch((e: unknown) => e)) as Error;

    // Assert
    expect(err).toBeInstanceOf(Error);
    expect(err.message).toContain('Failed to fetch');
    expect(err.message).toContain('404');
    expect(err.message).not.toContain('api.github.com');
    expect(calls.length).toBe(1);
    expect(calls[0]?.url).toBe(rawUrl('Cargo.toml'));
  });

  it('honors a numeric Retry-After header capped at 5 seconds', async () => {
    // Arrange
    const delays: number[] = [];
    const { calls } = stubFetch(async (_call, i) => {
      if (i === 1) {
        return new Response('slow down', { status: 429, headers: { 'Retry-After': '120' } });
      }
      return new Response('ok body', { status: 200 });
    });
    const sleep = (ms: number) => {
      delays.push(ms);
      return Promise.resolve();
    };

    // Act
    const body = await readSource('Cargo.toml', null, sleep);

    // Assert
    expect(body).toBe('ok body');
    expect(calls.length).toBe(2);
    expect(delays).toEqual([5000]);
  });
});

describe('readSource Contents API fallback', () => {
  it('resolves with the body when raw exhausts 503 attempts and the Contents API returns 200', async () => {
    // Arrange
    const { calls } = stubFetch(async (call) => {
      if (call.url.includes('raw.githubusercontent.com')) {
        return new Response('edge unavailable', { status: 503 });
      }
      return new Response('rule source via api', { status: 200 });
    });

    // Act
    const body = await readSource('src/rules/secrets.rs', null, zeroSleep);

    // Assert
    expect(body).toBe('rule source via api');
    expect(calls.length).toBe(5);
    const apiCall = calls[4];
    expect(apiCall?.url).toBe(
      `https://api.github.com/repos/clouatre-labs/furet.sh/contents/src/rules/secrets.rs?ref=main`,
    );
  });

  it('rejects with a combined error naming both transports when both persist 503', async () => {
    // Arrange
    stubFetch(async () => new Response('unavailable', { status: 503 }));

    // Act
    const err = (await readSource('Cargo.toml', null, zeroSleep).catch((e: unknown) => e)) as Error;

    // Assert
    expect(err.message).toBe(
      'Failed to fetch https://raw.githubusercontent.com/clouatre-labs/furet.sh/main/Cargo.toml: 503 after 4 attempts; Contents API: 503 after 2 attempts',
    );
  });

  it('rejects after exactly one API call with the drift-shaped error when the Contents API returns 404', async () => {
    // Arrange
    const { calls } = stubFetch(async (call) => {
      if (call.url.includes('raw.githubusercontent.com')) {
        return new Response('edge unavailable', { status: 503 });
      }
      return new Response('missing', { status: 404 });
    });

    // Act
    const err = (await readSource('Cargo.toml', null, zeroSleep).catch((e: unknown) => e)) as Error;

    // Assert
    expect(calls.filter((c) => c.url.includes('api.github.com')).length).toBe(1);
    expect(err.message).toContain('api.github.com');
    expect(err.message).toContain('Cargo.toml');
    expect(err.message).toContain('ref=main');
    expect(err.message).toContain('404');
  });

  it('treats API 403 as non-retryable with a single API call named in the combined error', async () => {
    // Arrange
    const { calls } = stubFetch(async (call) => {
      if (call.url.includes('raw.githubusercontent.com')) {
        return new Response('edge unavailable', { status: 503 });
      }
      return new Response('forbidden', { status: 403 });
    });

    // Act
    const err = (await readSource('Cargo.toml', null, zeroSleep).catch((e: unknown) => e)) as Error;

    // Assert
    expect(calls.filter((c) => c.url.includes('api.github.com')).length).toBe(1);
    expect(err.message).toContain('Contents API');
    expect(err.message).toContain('403');
  });
});

describe('missingProseAnchors', () => {
  const carriers = (): Record<string, string> => {
    // Arrange: build the same carrier texts main() injects, via the real sources.
    const carriers: Record<string, string> = {
      'policy.md': renderPolicyMarkdown(),
      'overview.md': renderOverviewMarkdown(),
      'exit-code-1': EXIT_CODES.find((e) => e.code === '1')?.meaning ?? '',
      'exit-code-2': EXIT_CODES.find((e) => e.code === '2')?.meaning ?? '',
    };
    for (const carrier of new Set(PROSE_ANCHORS.map((a) => a.carrier))) {
      if (!(carrier in carriers)) {
        carriers[carrier] = PROSE_ANCHORS.filter((a) => a.carrier === carrier)
          .map((a) => `contains ${a.phrase} verbatim.`)
          .join('\n');
      }
    }
    return carriers;
  };

  it('returns [] when every carrier text contains its anchored phrases', () => {
    // Arrange
    const texts = carriers();

    // Act
    const missing = missingProseAnchors(texts);

    // Assert
    expect(missing).toEqual([]);
  });

  it('reports exactly the anchor whose phrase is absent from its carrier text', () => {
    // Arrange: strip one phrase from its carrier.
    const texts = carriers();
    const anchor = PROSE_ANCHORS.find((a) => a.carrier === 'exit-code-2')!;
    texts[anchor.carrier] = texts[anchor.carrier]!.replace(anchor.phrase, 'reworded beyond recognition');

    // Act
    const missing = missingProseAnchors(texts);

    // Assert
    expect(missing).toEqual([{ carrier: anchor.carrier, phrase: anchor.phrase }]);
  });
});
