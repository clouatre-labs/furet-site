// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

import { afterEach, describe, expect, it } from 'bun:test';
import { readSource, resolveRef, unknownPolicyKeys } from '../scripts/verify-sync.ts';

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
    const body = await readSource('Cargo.toml', null, 'main', zeroSleep);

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
    const err = (await readSource('Cargo.toml', null, 'main', zeroSleep).catch((e: unknown) => e)) as Error;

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
    const err = (await readSource('Cargo.toml', null, 'main', zeroSleep).catch((e: unknown) => e)) as Error;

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
    const body = await readSource('Cargo.toml', null, 'main', sleep);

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
    const body = await readSource('src/rules/secrets.rs', null, 'main', zeroSleep);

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
    const err = (await readSource('Cargo.toml', null, 'main', zeroSleep).catch((e: unknown) => e)) as Error;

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
    const err = (await readSource('Cargo.toml', null, 'main', zeroSleep).catch((e: unknown) => e)) as Error;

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
    const err = (await readSource('Cargo.toml', null, 'main', zeroSleep).catch((e: unknown) => e)) as Error;

    // Assert
    expect(calls.filter((c) => c.url.includes('api.github.com')).length).toBe(1);
    expect(err.message).toContain('Contents API');
    expect(err.message).toContain('403');
  });
});

describe('resolveRef', () => {
  const realRef = process.env.FURET_REF;

  afterEach(() => {
    if (realRef === undefined) delete process.env.FURET_REF;
    else process.env.FURET_REF = realRef;
  });

  it('returns the tag of the latest release', async () => {
    // Arrange
    delete process.env.FURET_REF;
    const { calls } = stubFetch(async () => new Response('{"tag_name":"v9.9.9"}', { status: 200 }));

    // Act
    const ref = await resolveRef(zeroSleep);

    // Assert
    expect(ref).toBe('v9.9.9');
    expect(calls.map((c) => c.url)).toEqual(['https://api.github.com/repos/clouatre-labs/furet.sh/releases/latest']);
  });

  it('returns FURET_REF without calling the API', async () => {
    // Arrange
    process.env.FURET_REF = 'my-branch';
    const { calls } = stubFetch(async () => new Response('unused', { status: 500 }));

    // Act
    const ref = await resolveRef(zeroSleep);

    // Assert
    expect(ref).toBe('my-branch');
    expect(calls.length).toBe(0);
  });
});

describe('unknownPolicyKeys', () => {
  const parseRs = `
struct PolicyFile {
    gate: GateTable,
    risk: BTreeMap<String, Lenient<RiskTable>>,
    #[serde(flatten)]
    unknown: Unknown,
}
struct GateTable {
    fail_on: Option<Lenient<Vec<Lenient<Severity>>>>,
    #[serde(flatten)]
    unknown: Unknown,
}
`;
  const modRs = `
pub struct RiskRule {
    pub verdict: Verdict,
    pub min_severity: Severity,
}
`;

  it('returns [] when the parser declares every key', () => {
    // Arrange
    const toml = '[gate]\nfail_on = ["issue"]\n[risk]\nmoney = { verdict = "needs_human", min_severity = "info" }';

    // Act
    const unknown = unknownPolicyKeys(toml, parseRs, modRs);

    // Assert
    expect(unknown).toEqual([]);
  });

  it('reports undeclared keys, including a flattened catch-all name', () => {
    // Arrange
    const toml = '[gate]\nneeds_human_threshold = 0.65\nunknown = 1\n[risk]\nauth = { level = 1 }';

    // Act
    const unknown = unknownPolicyKeys(toml, parseRs, modRs);

    // Assert
    expect(unknown).toEqual(['gate.needs_human_threshold', 'gate.unknown', 'risk.auth.level']);
  });
});
