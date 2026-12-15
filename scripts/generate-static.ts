// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  RULES,
  SITE_URL,
  VERSION,
  renderCliMarkdown,
  renderOverviewMarkdown,
  renderPolicyMarkdown,
  renderRuleMarkdown,
  renderRulesIndexMarkdown,
  renderSkillMarkdown,
} from '../src/data/furet.ts';
import { renderCloudflareHeadersFile } from '../src/lib/headers.ts';

const PUBLIC_DIR = fileURLToPath(new URL('../public', import.meta.url));

async function emit(relPath: string, content: string): Promise<void> {
  const fullPath = join(PUBLIC_DIR, relPath);
  await mkdir(dirname(fullPath), { recursive: true });
  await writeFile(fullPath, content, 'utf8');
}

function buildLlmsTxt(): string {
  const lines = [
    `# furet.sh (furet-cli v${VERSION})`,
    '',
    '> Local-first deterministic code review CLI in Rust. Stop asking a chatbot to be a linter.',
    '',
    '## Core Docs (Markdown)',
    '',
    `- [Overview](${SITE_URL}/index.md): Thesis, install, Layer 0 -> Layer 1 pipeline.`,
    `- [Rules Reference](${SITE_URL}/rules.md): All ${RULES.length} Layer 0 deterministic rules across 5 families.`,
    `- [Policy & Layer 1](${SITE_URL}/policy.md): furet.toml gating, risk_area precedence, optional BYOK Clef 2.`,
    `- [CLI & Report Schema](${SITE_URL}/cli.md): Subcommands, exit codes (0/1/2), furet.report/v1 JSON, SARIF.`,
    `- [Agent Skill](${SITE_URL}/skill.md): Self-repair workflow for coding agents.`,
    '',
    '## Machine Endpoints',
    '',
    `- [Full Corpus](${SITE_URL}/llms-full.txt): Single-fetch Markdown corpus.`,
    `- [MCP Endpoint](${SITE_URL}/mcp): Stateless Streamable HTTP MCP (list_rules, get_rule, get_doc).`,
    `- [MCP Server Card](${SITE_URL}/.well-known/mcp.json): SEP-2127 discovery metadata.`,
    `- [WebMCP Manifest](${SITE_URL}/.well-known/webmcp.json): Browser document.modelContext tool descriptors.`,
    '',
    '## Layer 0 Rules',
    '',
  ];
  for (const rule of RULES) {
    lines.push(`- [${rule.id}](${SITE_URL}/rules/${rule.family}/${rule.slug}.md): ${rule.summary}`);
  }
  lines.push('');
  return lines.join('\n');
}

function buildLlmsFullTxt(): string {
  const sections = [
    renderOverviewMarkdown().trimEnd(),
    '---',
    renderRulesIndexMarkdown().trimEnd(),
    '---',
    renderPolicyMarkdown().trimEnd(),
    '---',
    renderCliMarkdown().trimEnd(),
    '---',
    renderSkillMarkdown().trimEnd(),
  ];
  for (const rule of RULES) {
    sections.push('---');
    sections.push(renderRuleMarkdown(rule).trimEnd());
  }
  return sections.join('\n\n') + '\n';
}

function buildMcpCard(): string {
  return (
    JSON.stringify(
      {
        $schema: 'https://modelcontextprotocol.io/schemas/server-card/2026-07-28.json',
        name: 'furet.sh',
        title: 'furet.sh Documentation & Rules MCP',
        description:
          'Read-only stateless MCP server exposing furet.sh Layer 0 rules, CLI reference, policy guide, and furet.report/v1 schema.',
        version: VERSION,
        transport: {
          type: 'streamable-http',
          url: `${SITE_URL}/mcp`,
          stateless: true,
        },
        capabilities: {
          tools: true,
        },
        tools: ['list_rules', 'get_rule', 'get_doc'],
      },
      null,
      2,
    ) + '\n'
  );
}

function buildWebMcpManifest(): string {
  return (
    JSON.stringify(
      {
        schema_version: '0.1',
        name: 'furet.sh',
        registration: 'document.modelContext.registerTool',
        tools: [
          {
            name: 'lookup_rule',
            description: 'Look up a furet.sh Layer 0 rule by ID or family.',
            readOnlyHint: true,
          },
          {
            name: 'generate_ci_snippet',
            description: 'Generate a GitHub Actions workflow snippet running furet review or scan.',
            readOnlyHint: true,
          },
        ],
      },
      null,
      2,
    ) + '\n'
  );
}

function buildSitemapXml(): string {
  const urls = [
    `${SITE_URL}/`,
    `${SITE_URL}/rules`,
    `${SITE_URL}/policy`,
    `${SITE_URL}/cli`,
    ...RULES.map((r) => `${SITE_URL}/rules/${r.family}/${r.slug}`),
  ];
  const entries = urls.map((u) => `  <url>\n    <loc>${u}</loc>\n  </url>`).join('\n');
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entries,
    '</urlset>',
    '',
  ].join('\n');
}

function buildSecurityTxt(): string {
  return [
    'Contact: https://github.com/clouatre-labs/furet.sh/security/advisories/new',
    'Expires: 2027-12-31T23:59:59Z',
    'Preferred-Languages: en, fr',
    `Canonical: ${SITE_URL}/.well-known/security.txt`,
    'Policy: https://github.com/clouatre-labs/furet.sh/blob/main/SECURITY.md',
    '',
  ].join('\n');
}

function buildRedirects(): string {
  return ['/atom.xml /rss.xml 308', '/feed.xml /rss.xml 308', ''].join('\n');
}

async function main(): Promise<void> {
  await emit('llms.txt', buildLlmsTxt());
  await emit('llms-full.txt', buildLlmsFullTxt());
  await emit('skill.md', renderSkillMarkdown());
  await emit('index.md', renderOverviewMarkdown());
  await emit('rules.md', renderRulesIndexMarkdown());
  await emit('policy.md', renderPolicyMarkdown());
  await emit('cli.md', renderCliMarkdown());

  for (const rule of RULES) {
    await emit(`rules/${rule.family}/${rule.slug}.md`, renderRuleMarkdown(rule));
  }

  await emit('.well-known/mcp.json', buildMcpCard());
  await emit('.well-known/webmcp.json', buildWebMcpManifest());
  await emit('.well-known/security.txt', buildSecurityTxt());
  await emit('sitemap.xml', buildSitemapXml());
  await emit('_headers', renderCloudflareHeadersFile());
  await emit('_redirects', buildRedirects());
}

await main();
