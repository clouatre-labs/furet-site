// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

import { describe, expect, it } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RELEASE_DATE, RULES, SITE_URL, VERSION } from '../src/data/furet.ts';

const PUBLIC_DIR = join(import.meta.dir, '..', 'public');

describe('Generated machine surfaces drift check', () => {
  it('generates llms.txt, llms-full.txt, skill.md, sitemap.xml, _headers, and well-known manifests', () => {
    for (const rel of [
      'llms.txt',
      'llms-full.txt',
      'skill.md',
      'sitemap.xml',
      '_headers',
      '_redirects',
      '.well-known/mcp.json',
      '.well-known/webmcp.json',
      '.well-known/security.txt',
      'agents.txt',
      '.well-known/agent-card.json',
      '.well-known/x402',
      'openapi.json',
      '.well-known/api-catalog',
      '.well-known/oauth-authorization-server',
      '.well-known/oauth-protected-resource',
      '.well-known/agent-auth.json',
      '.well-known/agent-skills/index.json',
      '.well-known/ard.json',
    ]) {
      const full = join(PUBLIC_DIR, rel);
      expect(existsSync(full)).toBe(true);
      expect(readFileSync(full, 'utf8').length).toBeGreaterThan(20);
    }

    for (const rel of [
      'openapi.json',
      '.well-known/agent-card.json',
      '.well-known/api-catalog',
      '.well-known/oauth-authorization-server',
      '.well-known/oauth-protected-resource',
      '.well-known/agent-auth.json',
      '.well-known/agent-skills/index.json',
      '.well-known/ard.json',
    ]) {
      const parsed = JSON.parse(readFileSync(join(PUBLIC_DIR, rel), 'utf8'));
      expect(typeof parsed).toBe('object');
    }
    const x402 = JSON.parse(readFileSync(join(PUBLIC_DIR, '.well-known/x402'), 'utf8')) as {
      x402Version: number;
      updated: string;
    };
    expect(x402.x402Version).toBe(2);
    expect(x402.updated).toBe(`${RELEASE_DATE}T00:00:00Z`);

    const authMd = readFileSync(join(PUBLIC_DIR, 'auth.md'), 'utf8');
    expect(authMd).not.toContain('stateful endpoint');
    expect(authMd).toContain('stateless MCP Streamable HTTP');

    const llms = readFileSync(join(PUBLIC_DIR, 'llms.txt'), 'utf8');
    expect(llms).toContain(`v${VERSION}`);
    expect(llms).toContain(`${SITE_URL}/openapi.json`);
    expect(llms).toContain(`${SITE_URL}/.well-known/agent-card.json`);
    const sitemap = readFileSync(join(PUBLIC_DIR, 'sitemap.xml'), 'utf8');
    expect(sitemap).toContain('https://furet.sh/rules/hygiene/oversize-file');
  });

  it('commits og.png and favicon.png as non-trivial PNG assets', () => {
    for (const rel of ['og.png', 'favicon.png']) {
      const full = join(PUBLIC_DIR, rel);
      expect(existsSync(full)).toBe(true);
      const bytes = readFileSync(full);
      expect(bytes.length).toBeGreaterThan(200);
      // PNG magic bytes: 89 50 4E 47 0D 0A 1A 0A
      expect(Array.from(bytes.subarray(0, 8))).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    }
  });

  it('generates a non-empty .md twin for every registered rule', () => {
    const llms = readFileSync(join(PUBLIC_DIR, 'llms.txt'), 'utf8');
    for (const rule of RULES) {
      const mdPath = join(PUBLIC_DIR, `rules/${rule.family}/${rule.slug}.md`);
      expect(existsSync(mdPath)).toBe(true);
      expect(readFileSync(mdPath, 'utf8')).toContain(`# ${rule.id}`);
      expect(llms).toContain(rule.id);
    }
  });
});
