// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

import { describe, expect, it } from 'bun:test';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SITE_URL, renderSkillMarkdown } from '../src/data/furet.ts';
import type { Env } from '../src/worker.ts';
import {
  buildAgentAuthJson,
  buildAgentSkillsIndex,
  buildApiCatalog,
  buildArdJson,
  buildOauthAuthServer,
  buildOauthProtectedResource,
  buildPoppyJson,
} from '../scripts/generate-static.ts';
import { LINK_HEADER } from '../src/lib/headers.ts';

const PUBLIC_DIR = join(import.meta.dir, '..', 'public');
const skillMd = renderSkillMarkdown();

describe('isitagentready Level 5 artifacts', () => {
  it('emits a linkset+json api-catalog anchored at SITE_URL with describedby entries', () => {
    const catalog = JSON.parse(buildApiCatalog()) as {
      linkset: Array<{ anchor: string; describedby: Array<{ href: string; type: string }> }>;
    };
    expect(catalog.linkset).toHaveLength(1);
    expect(catalog.linkset[0]?.anchor).toBe(SITE_URL);
    const hrefs = catalog.linkset[0]?.describedby.map((d) => d.href);
    expect(hrefs).toContain(`${SITE_URL}/llms.txt`);
    expect(hrefs).toContain(`${SITE_URL}/llms-full.txt`);
    expect(hrefs).toContain(`${SITE_URL}/skill.md`);
    expect(catalog.linkset[0]?.describedby.every((d) => d.type.length > 0)).toBe(true);
  });

  it('serves api-catalog as application/linkset+json via the generated _headers file', () => {
    const headers = readFileSync(join(PUBLIC_DIR, '_headers'), 'utf8');
    expect(headers).toContain('/.well-known/api-catalog');
    expect(headers).toContain('Content-Type: application/linkset+json');
    expect(headers).toContain('/.well-known/oauth-authorization-server');
    expect(headers).toContain('/.well-known/oauth-protected-resource');
    expect(LINK_HEADER).toContain('rel="api-catalog"');
    expect(LINK_HEADER).toContain('rel="agent-skills"');
    expect(LINK_HEADER).toContain('rel="ard"');
    expect(LINK_HEADER).toContain('rel="search"');
  });

  it('declares anonymous oauth authorization metadata referencing existing auth.md and agent-auth.json', () => {
    const as = JSON.parse(buildOauthAuthServer()) as {
      issuer: string;
      response_types_supported: string[];
      agent_auth: { skill: string; register_uri: string };
    };
    expect(as.issuer).toBe(SITE_URL);
    expect(as.response_types_supported).toEqual([]);
    expect(as.agent_auth.skill).toBe(`${SITE_URL}/auth.md`);
    expect(as.agent_auth.register_uri).toBe(`${SITE_URL}/.well-known/agent-auth.json`);
    expect(existsSync(join(PUBLIC_DIR, 'auth.md'))).toBe(true);
    expect(existsSync(join(PUBLIC_DIR, '.well-known/agent-auth.json'))).toBe(true);
    const agentAuth = JSON.parse(buildAgentAuthJson()) as {
      registration_required: boolean;
      identity_types_supported: string[];
    };
    expect(agentAuth.registration_required).toBe(false);
    expect(agentAuth.identity_types_supported).toEqual(['anonymous']);
    expect(readFileSync(join(PUBLIC_DIR, 'auth.md'), 'utf8')).toContain('No registration is required');
  });

  it('fabricates no token or registration endpoints', () => {
    const raw = buildOauthAuthServer();
    expect(raw).not.toContain('token_endpoint');
    expect(raw).not.toContain('registration_endpoint');
    expect(raw).not.toContain('authorization_endpoint');
    const pr = JSON.parse(buildOauthProtectedResource()) as {
      resource: string;
      authorization_servers: string[];
      scopes_supported: string[];
      bearer_methods_supported: string[];
    };
    expect(pr.resource).toBe(SITE_URL);
    expect(pr.authorization_servers).toEqual([SITE_URL]);
    expect(pr.scopes_supported).toEqual(['public']);
    expect(pr.bearer_methods_supported).toEqual(['header']);
  });

  it('publishes an agent-skills index whose digest equals sha256 of the emitted skill.md', () => {
    const index = JSON.parse(buildAgentSkillsIndex(skillMd)) as {
      $schema: string;
      skills: Array<{ name: string; description: string; type: string; url: string; digest: string }>;
    };
    expect(index.$schema).toBe('https://schemas.agentskills.io/discovery/0.2.0/schema.json');
    const skill = index.skills[0];
    const frontmatterName = skillMd.match(/^name: (.+)$/m)?.[1] ?? '';
    const frontmatterDescription = skillMd.match(/^description: (.+)$/m)?.[1] ?? '';
    expect(skill?.name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(skill?.name).toBe(frontmatterName);
    expect(skill?.description).toBe(frontmatterDescription);
    expect(skill?.type).toBe('skill-md');
    expect(skill?.url).toBe('/skill.md');
    const expected = createHash('sha256').update(skillMd, 'utf8').digest('hex');
    expect(skill?.digest).toBe(`sha256:${expected}`);
    expect(readFileSync(join(PUBLIC_DIR, 'skill.md'), 'utf8')).toBe(skillMd);
  });

  it('publishes a Poppy 1.0 manifest with an organization and at least one channel', () => {
    const poppy = JSON.parse(buildPoppyJson()) as {
      protocol_version: string;
      organization: { name: string; domain: string };
      apis: Array<{ type: string; url: string; description: string }>;
      web: Record<string, never>;
    };
    expect(poppy.protocol_version).toBe('1.0');
    expect(poppy.organization).toEqual({ name: 'furet.sh', domain: 'furet.sh' });
    expect(poppy.apis.length).toBeGreaterThan(0);
    expect(poppy.apis.every((a) => ['openapi', 'mcp'].includes(a.type))).toBe(true);
    expect(poppy.apis.every((a) => a.url.startsWith('https://') && a.description.length > 0)).toBe(
      true,
    );
    expect(poppy.web).toEqual({});
    expect(readFileSync(join(PUBLIC_DIR, '.well-known/poppy.json'), 'utf8')).toBe(buildPoppyJson());
  });

  it('publishes ard.json with specVersion 0.91, a did:web host, and urn:air entries', () => {
    const ard = JSON.parse(buildArdJson()) as {
      specVersion: string;
      host: { displayName: string; identifier: string };
      entries: Array<{ identifier: string; url: string; representativeQueries: string[] }>;
    };
    expect(ard.specVersion).toBe('0.91');
    expect(ard.host.identifier).toBe('did:web:furet.sh');
    expect(ard.entries.length).toBeGreaterThan(5);
    expect(ard.entries.every((e) => e.identifier.startsWith('urn:air:furet.sh:'))).toBe(true);
    expect(ard.entries.every((e) => e.representativeQueries.length > 0)).toBe(true);
    const urls = ard.entries.map((e) => e.url);
    expect(urls).toContain(`${SITE_URL}/.well-known/mcp.json`);
    expect(urls).toContain(`${SITE_URL}/auth.md`);
  });

  it('serves /.well-known/search without q as 200 text/markdown usage doc', async () => {
    // Arrange
    const worker = (await import('../src/worker.ts')).default;
    const env: Env = { ASSETS: { fetch: async () => new Response(null, { status: 500 }) } as unknown as Fetcher };

    // Act
    const res = await worker.fetch(new Request('https://furet.sh/.well-known/search'), env);

    // Assert
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
    expect(res.headers.get('Accept-Query')).toBe('q');
    const body = await res.text();
    expect(body).toContain('# Search for Agents');
    expect(body).toContain('https://furet.sh/llms.txt');
  });

  it('serves /.well-known/search?q= with markdown results heading and links from the corpus', async () => {
    // Arrange
    const worker = (await import('../src/worker.ts')).default;
    const env: Env = {
      ASSETS: {
        fetch: async (req: Request) => {
          const path = new URL(req.url).pathname;
          try {
            const body = readFileSync(join(PUBLIC_DIR, path.slice(1)), 'utf8');
            return new Response(body, { status: 200 });
          } catch {
            return new Response(null, { status: 404 });
          }
        },
      } as unknown as Fetcher,
    };

    // Act
    const res = await worker.fetch(new Request('https://furet.sh/.well-known/search?q=pull-request-target'), env);

    // Assert
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
    const body = await res.text();
    expect(body).toContain('# Search results for "pull-request-target"');
    expect(body).toContain('](https://furet.sh/');
  });

  it('serves /.well-known/search?q= deterministically (byte-identical across calls)', async () => {
    // Arrange
    const worker = (await import('../src/worker.ts')).default;
    const env: Env = {
      ASSETS: {
        fetch: async (req: Request) => {
          const path = new URL(req.url).pathname;
          try {
            const body = readFileSync(join(PUBLIC_DIR, path.slice(1)), 'utf8');
            return new Response(body, { status: 200 });
          } catch {
            return new Response(null, { status: 404 });
          }
        },
      } as unknown as Fetcher,
    };

    // Act
    const first = await worker.fetch(new Request('https://furet.sh/.well-known/search?q=review'), env);
    const second = await worker.fetch(new Request('https://furet.sh/.well-known/search?q=review'), env);

    // Assert
    expect(await first.text()).toBe(await second.text());
  });

  it('serves /.well-known/search?q=<unknown> as 200 markdown with a no-matches line', async () => {
    // Arrange
    const worker = (await import('../src/worker.ts')).default;
    const env: Env = {
      ASSETS: {
        fetch: async (req: Request) => {
          const path = new URL(req.url).pathname;
          try {
            const body = readFileSync(join(PUBLIC_DIR, path.slice(1)), 'utf8');
            return new Response(body, { status: 200 });
          } catch {
            return new Response(null, { status: 404 });
          }
        },
      } as unknown as Fetcher,
    };

    // Act
    const res = await worker.fetch(new Request('https://furet.sh/.well-known/search?q=zzzqqqxyzzy'), env);

    // Assert
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).toContain('# Search results for "zzzqqqxyzzy"');
    expect(body).toContain('(no matches)');
  });

  it('emits the three agent search meta tags in BaseLayout head', () => {
    // Arrange
    const layout = readFileSync(join(import.meta.dir, '..', 'src', 'layouts', 'BaseLayout.astro'), 'utf8');

    // Assert
    expect(layout).toContain('name="agent:endpoint"');
    expect(layout).toContain('name="agent:method"');
    expect(layout).toContain('name="agent:instructions"');
    expect(layout).toContain('/.well-known/search?q={query}');
    expect(layout).toContain('Results are returned in Markdown.');
  });
});
