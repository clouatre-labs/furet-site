// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

import type { APIRoute } from 'astro';
import { RELEASE_DATE, REPO_URL, RULES, SITE_URL, VERSION } from '../data/furet.ts';

export const prerender = true;

export const GET: APIRoute = () => {
  const pubDate = new Date(`${RELEASE_DATE}T00:00:00Z`).toUTCString();
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>furet.sh Releases</title>
    <link>${SITE_URL}/</link>
    <description>Release notes for furet-cli (local-first deterministic code review CLI).</description>
    <atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml" />
    <item>
      <title>furet-cli v${VERSION}</title>
      <link>${REPO_URL}/releases/tag/v${VERSION}</link>
      <guid isPermaLink="true">${REPO_URL}/releases/tag/v${VERSION}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${RULES.length} keyless Layer 0 rules across hygiene, wf, sec, parse, and num; optional Layer 1 Clef 2 decision model; text, JSON (furet.report/v1), and SARIF 2.1.0 outputs.</description>
    </item>
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
};
