// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

export const CSP_HEADER = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "form-action 'self'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  'upgrade-insecure-requests',
].join('; ');

export const LINK_HEADER = [
  '</llms.txt>; rel="describedby"',
  '</sitemap.xml>; rel="sitemap"',
  '</skill.md>; rel="agent-skills"',
  '</.well-known/mcp.json>; rel="mcp"',
  '</.well-known/webmcp.json>; rel="webmcp"',
  '</rss.xml>; rel="alternate"; type="application/rss+xml"',
  '</agents.txt>; rel="agents"',
  '</.well-known/agent-card.json>; rel="agent-card"',
  '</openapi.json>; rel="service-desc"',
  '</.well-known/api-catalog>; rel="api-catalog"',
  '</.well-known/agent-skills/index.json>; rel="agent-skills"',
  '</.well-known/ard.json>; rel="ard"',
  '</.well-known/search?q={query}>; rel="search"',
].join(', ');

export const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy': CSP_HEADER,
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

export function applyStandardHeaders(headers: Headers, includeLink = true): void {
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    headers.set(key, value);
  }
  if (includeLink) {
    headers.set('Link', LINK_HEADER);
  }
}

export function renderCloudflareHeadersFile(): string {
  const lines = ['/*'];
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    lines.push(`  ${key}: ${value}`);
  }
  lines.push(`  Link: ${LINK_HEADER}`);
  lines.push('');
  lines.push('/llms.txt');
  lines.push('  Content-Type: text/plain; charset=utf-8');
  lines.push('');
  lines.push('/llms-full.txt');
  lines.push('  Content-Type: text/plain; charset=utf-8');
  lines.push('');
  lines.push('/*.md');
  lines.push('  Content-Type: text/markdown; charset=utf-8');
  lines.push('  Vary: Accept');
  lines.push('');
  lines.push('/.well-known/x402');
  lines.push('  Content-Type: application/json; charset=utf-8');
  lines.push('');
  lines.push('/.well-known/api-catalog');
  lines.push('  Content-Type: application/linkset+json');
  lines.push('');
  lines.push('/.well-known/oauth-authorization-server');
  lines.push('  Content-Type: application/json');
  lines.push('');
  lines.push('/.well-known/oauth-protected-resource');
  lines.push('  Content-Type: application/json');
  lines.push('');
  lines.push('/rules/*.md');
  lines.push('  Content-Type: text/markdown; charset=utf-8');
  lines.push('  Vary: Accept');
  lines.push('');
  return lines.join('\n');
}
