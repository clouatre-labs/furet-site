// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

import { applyStandardHeaders } from './lib/headers.ts';
import { SITE_URL } from './data/furet.ts';
import { handleMcp } from './worker/mcp.ts';
import { RULES } from './data/furet.ts';
import { negotiateRoot, resolveMarkdownTwin, type RootVariant } from './worker/negotiate.ts';

export interface Env {
  ASSETS: Fetcher;
}

const ROOT_MANIFEST = {
  name: 'furet.sh',
  url: SITE_URL,
  description: `Local-first deterministic code review CLI in Rust with ${RULES.length} keyless Layer 0 rules and an optional advisory Clef 2 decision call.`,
  endpoints: {
    llmsTxt: `${SITE_URL}/llms.txt`,
    llmsFullTxt: `${SITE_URL}/llms-full.txt`,
    skillMd: `${SITE_URL}/skill.md`,
    mcp: `${SITE_URL}/mcp`,
    mcpCard: `${SITE_URL}/.well-known/mcp.json`,
    agentCard: `${SITE_URL}/.well-known/agent-card.json`,
    openapi: `${SITE_URL}/openapi.json`,
    rss: `${SITE_URL}/rss.xml`,
    sitemap: `${SITE_URL}/sitemap.xml`,
    agentsTxt: `${SITE_URL}/agents.txt`,
  },
};

const SEARCH_DOC = `# Search for Agents

\`https://furet.sh/.well-known/search?q=<terms>\` returns the top 5 matching Markdown sections;
without \`q\` it returns this page. All surfaces are also public Markdown and JSON documents an
agent can fetch and index locally.

## Usage

1. Fetch the machine-readable site index:

\`\`\`sh
curl https://furet.sh/llms.txt
\`\`\`

2. Fetch the agent skill for the self-repair workflow:

\`\`\`sh
curl https://furet.sh/skill.md
\`\`\`

3. Fetch any page as Markdown with a content-negotiated GET:

\`\`\`sh
curl -H 'Accept: text/markdown' https://furet.sh/
\`\`\`

The index at \`/llms.txt\` links every rule document (\`/rules/<family>/<slug>.md\`), the policy
and CLI guides, and the machine endpoints (\`/llms-full.txt\`, \`/.well-known/mcp.json\`,
\`/.well-known/agent-card.json\`, \`/openapi.json\`, \`/rss.xml\`, \`/sitemap.xml\`,
\`/agents.txt\`). Fetch \`/llms-full.txt\` for the entire corpus in one request.
`;

/** Markdown twins searchable via /.well-known/search?q= (same mapping as resolveMarkdownTwin). */
const SEARCH_CORPUS: string[] = [
  '/index.md',
  '/rules.md',
  '/policy.md',
  '/cli.md',
  ...RULES.map((r) => `/rules/${r.family}/${r.slug}.md`),
];

const SNIPPET_MAX_LENGTH = 180;

interface SearchSection {
  title: string;
  body: string;
  url: string;
}

/** Canonical page URL for a markdown twin path (index.md -> /). */
function canonicalUrl(mdPath: string): string {
  const page = mdPath === '/index.md' ? '/' : mdPath.replace(/\.md$/, '');
  return new URL(page, SITE_URL).toString();
}

/** Split a markdown document into sections at headings; section title is the heading text. */
function splitSections(md: string, url: string): SearchSection[] {
  const sections: SearchSection[] = [];
  let title = '';
  let lines: string[] = [];
  for (const line of md.split('\n')) {
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      if (title || lines.some((l) => l.trim().length > 0)) {
        sections.push({ title, body: lines.join('\n'), url });
      }
      title = heading[2].trim();
      lines = [];
    } else {
      lines.push(line);
    }
  }
  if (title || lines.some((l) => l.trim().length > 0)) {
    sections.push({ title, body: lines.join('\n'), url });
  }
  return sections;
}

/** Deterministic case-insensitive keyword score; title matches weigh above body matches. */
function scoreSection(section: SearchSection, terms: string[]): number {
  const titleLower = section.title.toLowerCase();
  const bodyLower = section.body.toLowerCase();
  let score = 0;
  for (const term of terms) {
    if (titleLower.includes(term)) score += 5;
    if (bodyLower.includes(term)) score += 1;
  }
  return score;
}

function snippet(body: string): string {
  const text = body
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('|') && !l.startsWith('```'))
    .join(' ')
    .replace(/\s+/g, ' ');
  return text.length > SNIPPET_MAX_LENGTH ? `${text.slice(0, SNIPPET_MAX_LENGTH)}...` : text;
}

async function searchCorpus(q: string, env: Env, origin: string): Promise<string> {
  const terms = q.toLowerCase().split(/\s+/).filter((t) => t.length > 0);
  const fetched = await Promise.all(
    SEARCH_CORPUS.map(async (mdPath) => {
      const assetUrl = new URL(mdPath, origin);
      const mdResp = await env.ASSETS.fetch(new Request(assetUrl.toString()));
      if (!mdResp.ok) return null;
      return { mdPath, md: await mdResp.text() };
    }),
  );
  const scored: Array<{ section: SearchSection; score: number }> = [];
  for (const entry of fetched) {
    if (!entry) continue;
    const url = canonicalUrl(entry.mdPath);
    for (const section of splitSections(entry.md, url)) {
      const score = scoreSection(section, terms);
      if (score > 0) scored.push({ section, score });
    }
  }
  // Deterministic order: score desc, then URL asc, then first appearance in document.
  scored.sort((a, b) => {
    if (a.score !== b.score) return b.score - a.score;
    if (a.section.url !== b.section.url) return a.section.url < b.section.url ? -1 : 1;
    return 0;
  });
  const lines = [`# Search results for "${q}"`, ''];
  if (scored.length === 0) {
    lines.push('(no matches)');
    return lines.join('\n');
  }
  for (const { section } of scored.slice(0, 5)) {
    const label = section.title.length > 0 ? section.title : section.url;
    lines.push(`- [${label}](${section.url})`);
    const snip = snippet(section.body);
    if (snip.length > 0) lines.push(`  ${snip}`);
  }
  return lines.join('\n');
}

async function serveSearch(request: Request, env: Env): Promise<Response> {
  const q = new URL(request.url).searchParams.get('q');
  const body = q === null || q.trim().length === 0 ? SEARCH_DOC : await searchCorpus(q.trim(), env, new URL(request.url).origin);
  const headers = new Headers();
  headers.set('Content-Type', 'text/markdown; charset=utf-8');
  headers.set('Vary', 'Accept');
  headers.set('Accept-Query', 'q');
  cacheHeaders(headers);
  headers.append('Link', '</.well-known/search>; rel="self"');
  return new Response(request.method === 'HEAD' ? null : body, { status: 200, headers });
}

function isReadRequest(method: string): boolean {
  return method === 'GET' || method === 'HEAD';
}

function cacheHeaders(headers: Headers): void {
  headers.set('Cache-Control', 'public, max-age=3600');
  applyStandardHeaders(headers);
}

async function serveMarkdownTwin(
  request: Request,
  env: Env,
  mdTwin: string,
  variant: RootVariant,
): Promise<Response> {
  const assetUrl = new URL(mdTwin, new URL(request.url).origin);
  const mdResp = await env.ASSETS.fetch(new Request(assetUrl.toString(), { method: request.method }));
  if (!mdResp.ok) return mdResp;
  const headers = new Headers(mdResp.headers);
  headers.set('Content-Type', variant === 'plain' ? 'text/plain; charset=utf-8' : 'text/markdown; charset=utf-8');
  headers.set('Vary', 'Accept');
  cacheHeaders(headers);
  return new Response(request.method === 'HEAD' ? null : mdResp.body, {
    status: mdResp.status,
    headers,
  });
}

function serveRootJson(method: string): Response {
  const headers = new Headers();
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Vary', 'Accept');
  cacheHeaders(headers);
  return new Response(method === 'HEAD' ? null : JSON.stringify(ROOT_MANIFEST, null, 2), {
    status: 200,
    headers,
  });
}

function serveJson404(): Response {
  const headers = new Headers();
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Vary', 'Accept');
  applyStandardHeaders(headers);
  return new Response(JSON.stringify({ error: 'not_found' }), { status: 404, headers });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.hostname === 'www.furet.sh') {
      url.hostname = 'furet.sh';
      return Response.redirect(url.toString(), 301);
    }

    if (url.pathname === '/mcp') {
      return handleMcp(request);
    }

    if (url.pathname === '/.well-known/search' && isReadRequest(request.method)) {
      return serveSearch(request, env);
    }

    const isRead = isReadRequest(request.method);
    const accept = request.headers.get('Accept');

    const mdTwin = isRead ? resolveMarkdownTwin(url.pathname) : null;
    if (mdTwin) {
      const variant = negotiateRoot(accept);
      if (url.pathname === '/' && variant === 'json') {
        return serveRootJson(request.method);
      }
      if (variant === 'plain' || variant === 'markdown') {
        const mdResp = await serveMarkdownTwin(request, env, mdTwin, variant);
        if (mdResp.ok) return mdResp;
      }
    }

    const assetResp = await env.ASSETS.fetch(request);
    const headers = new Headers(assetResp.headers);
    if (mdTwin) {
      headers.set('Vary', 'Accept');
    }
    if (assetResp.status === 404 && negotiateRoot(accept) === 'json') {
      return serveJson404();
    }
    applyStandardHeaders(headers);

    return new Response(request.method === 'HEAD' ? null : assetResp.body, {
      status: assetResp.status,
      headers,
    });
  },
};
