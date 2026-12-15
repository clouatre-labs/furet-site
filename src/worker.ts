// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

import { applyStandardHeaders } from './lib/headers.ts';
import { SITE_URL } from './data/furet.ts';
import { handleMcp } from './worker/mcp.ts';
import { negotiateRoot, resolveMarkdownTwin, type RootVariant } from './worker/negotiate.ts';

export interface Env {
  ASSETS: Fetcher;
}

const ROOT_MANIFEST = {
  name: 'furet.sh',
  url: SITE_URL,
  description: 'Local-first deterministic code review CLI in Rust with 11 keyless Layer 0 rules and optional Clef 2 decision triage.',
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

\`https://furet.sh/.well-known/search\` describes how to search furet.sh content. There is no
query API; all surfaces are public Markdown and JSON documents an agent can fetch and index
locally.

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

function serveSearchDoc(method: string): Response {
  const headers = new Headers();
  headers.set('Content-Type', 'text/markdown; charset=utf-8');
  headers.set('Vary', 'Accept');
  cacheHeaders(headers);
  return new Response(method === 'HEAD' ? null : SEARCH_DOC, { status: 200, headers });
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
      return serveSearchDoc(request.method);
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
