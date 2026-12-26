// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

import { afterEach, describe, expect, it } from 'bun:test';
import { readSource } from '../scripts/verify-sync.ts';

const zeroSleep = () => Promise.resolve();

const realFetch = globalThis.fetch;

function stubFetch(handler: () => Response | Promise<Response>): void {
  globalThis.fetch = (async (_input: RequestInfo | URL, _init?: RequestInit) => handler()) as typeof fetch;
}

afterEach(() => {
  globalThis.fetch = realFetch;
});

describe('readSource remote fetch retry', () => {
  it('resolves with the body when the first fetch returns 503 and a later attempt returns 200', async () => {
    // Arrange
    let calls = 0;
    stubFetch(async () => {
      calls++;
      if (calls === 1) {
        return new Response('nope', { status: 503 });
      }
      return new Response('rule source', { status: 200 });
    });

    // Act
    const body = await readSource('Cargo.toml', null, zeroSleep);

    // Assert
    expect(body).toBe('rule source');
    expect(calls).toBe(2);
  });

  it('rejects with the explicit failed-to-fetch error after all 4 attempts on persistent 503', async () => {
    // Arrange
    let calls = 0;
    stubFetch(async () => {
      calls++;
      return new Response('unavailable', { status: 503 });
    });

    // Act
    const err = (await readSource('Cargo.toml', null, zeroSleep).catch((e: unknown) => e)) as Error;

    // Assert
    expect(err).toBeInstanceOf(Error);
    expect(err.message).toContain('Failed to fetch');
    expect(err.message).toContain('503');
    expect(err.message).toContain('4 attempts');
    expect(calls).toBe(4);
  });

  it('rejects on the first attempt with no retries when the fetch returns 404', async () => {
    // Arrange
    let calls = 0;
    stubFetch(async () => {
      calls++;
      return new Response('missing', { status: 404 });
    });

    // Act
    const err = (await readSource('Cargo.toml', null, zeroSleep).catch((e: unknown) => e)) as Error;

    // Assert
    expect(err).toBeInstanceOf(Error);
    expect(err.message).toContain('Failed to fetch');
    expect(err.message).toContain('404');
    expect(calls).toBe(1);
  });

  it('honors a numeric Retry-After header capped at 5 seconds', async () => {
    // Arrange
    const delays: number[] = [];
    let calls = 0;
    stubFetch(async () => {
      calls++;
      if (calls === 1) {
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
    expect(calls).toBe(2);
    expect(delays).toEqual([5000]);
  });
});
