// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

import { applyStandardHeaders } from './lib/headers.ts';
import { handleMcp } from './worker/mcp.ts';
import { prefersMarkdown, resolveMarkdownTwin } from './worker/negotiate.ts';

export interface Env {
  ASSETS: Fetcher;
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

    const mdTwin = resolveMarkdownTwin(url.pathname);
    if (mdTwin && (request.method === 'GET' || request.method === 'HEAD')) {
      const accept = request.headers.get('Accept');
      if (prefersMarkdown(accept, url.pathname)) {
        const assetUrl = new URL(mdTwin, url.origin);
        const mdResp = await env.ASSETS.fetch(new Request(assetUrl.toString(), { method: request.method }));
        if (mdResp.ok) {
          const headers = new Headers(mdResp.headers);
          headers.set('Content-Type', 'text/markdown; charset=utf-8');
          headers.set('Vary', 'Accept');
          headers.set('Cache-Control', 'public, max-age=3600');
          applyStandardHeaders(headers);
          return new Response(request.method === 'HEAD' ? null : mdResp.body, {
            status: mdResp.status,
            headers,
          });
        }
      }
    }

    const assetResp = await env.ASSETS.fetch(request);
    const headers = new Headers(assetResp.headers);
    if (mdTwin) {
      headers.set('Vary', 'Accept');
    }
    applyStandardHeaders(headers);

    return new Response(request.method === 'HEAD' ? null : assetResp.body, {
      status: assetResp.status,
      headers,
    });
  },
};
