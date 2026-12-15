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
    `- [OpenAPI Spec](${SITE_URL}/openapi.json): Machine-readable API surface for programmatic agents.`,
    `- [A2A Agent Card](${SITE_URL}/.well-known/agent-card.json): Agent2Agent peer discovery card.`,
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

export function buildAgentsTxt(): string {
  return [
    'furet.sh agent notes (see https://agentskills.io and the site skill at /skill.md)',
    '',
    'Site: furet.sh -- local-first deterministic code review CLI in Rust. This site',
    'publishes the rule corpus, policy guide, CLI reference, and machine-readable',
    'discovery surfaces for coding agents.',
    '',
    'Allowed agent actions:',
    '- Read and fetch any public page or static asset.',
    '- Fetch machine-readable discovery surfaces: llms.txt, llms-full.txt,',
    '  skill.md, sitemap.xml, rss.xml, /openapi.json,',
    '  /.well-known/agent-card.json, /.well-known/mcp.json,',
    '  /.well-known/x402.',
    '- Call POST /mcp (MCP Streamable HTTP, stateless) with tools list_rules,',
    '  get_rule, get_doc.',
    '',
    'Rate limits:',
    '- Public read surfaces: standard CDN caching applies; crawl politely.',
    '- POST /mcp is stateless and free; no paid endpoints exist on this origin.',
    '',
    'Notes:',
    '- /skill.md is the canonical Agent Skill file for the site.',
    '- /.well-known/mcp.json is the MCP server card (SEP-2127 discovery).',
    '- This file is descriptive only. There are no allow/deny crawl directives',
    '  here; see robots.txt for crawler policy.',
    '',
  ].join('\n');
}

export function buildAgentCard(): string {
  return (
    JSON.stringify(
      {
        name: 'furet.sh',
        description:
          'furet.sh machine surfaces for coding agents: deterministic Layer 0 rules corpus, policy guide, CLI reference, and a read-only MCP server. The only supported transport is MCP Streamable HTTP at POST /mcp (stateless); there is no A2A JSON-RPC endpoint.',
        url: SITE_URL,
        version: VERSION,
        provider: {
          organization: 'clouatre-labs',
          url: 'https://github.com/clouatre-labs/furet.sh',
        },
        capabilities: {
          streaming: false,
          pushNotifications: false,
        },
        defaultInputModes: ['text/plain'],
        defaultOutputModes: ['text/markdown', 'application/json'],
        supportedInterfaces: [
          {
            url: `${SITE_URL}/mcp`,
            protocolBinding: 'JSONRPC',
            protocolVersion: '1.0',
          },
        ],
        skills: [
          {
            id: 'lookup-rule',
            name: 'lookup-rule',
            description:
              'Look up a furet.sh Layer 0 rule by ID or family via MCP Streamable HTTP (tools list_rules, get_rule, get_doc at POST /mcp). This is MCP transport, not A2A JSON-RPC.',
            tags: ['rules', 'discovery', 'mcp'],
          },
        ],
      },
      null,
      2,
    ) + '\n'
  );
}

export function buildX402Manifest(): string {
  return (
    JSON.stringify(
      {
        x402Version: 2,
        kind: 'resource-server',
        name: 'furet.sh',
        description:
          'Free machine-readable discovery surfaces for coding agents. This origin has no paid endpoints; all listed resources are free to fetch.',
        updated: '2026-12-14T00:00:00Z',
        resources: [
          `${SITE_URL}/llms.txt`,
          `${SITE_URL}/skill.md`,
          `${SITE_URL}/.well-known/mcp.json`,
          `${SITE_URL}/.well-known/agent-card.json`,
          `${SITE_URL}/openapi.json`,
          `${SITE_URL}/rss.xml`,
        ],
      },
      null,
      2,
    ) + '\n'
  );
}

export function buildOpenApiJson(): string {
  const freeGet = {
    get: {
      responses: {
        '200': { description: 'OK' },
      },
    },
  };
  return (
    JSON.stringify(
      {
        openapi: '3.1.0',
        info: {
          title: 'furet.sh',
          version: VERSION,
          description:
            'Free machine-readable surfaces of furet.sh. POST /mcp is a stateless MCP Streamable HTTP endpoint.',
        },
        servers: [{ url: SITE_URL }],
        'x-payment-info': {
          protocols: [{ x402: {} }],
          price: { mode: 'fixed', currency: 'USD', amount: '0' },
        },
        paths: {
          '/': freeGet,
          '/llms.txt': freeGet,
          '/openapi.json': freeGet,
          '/rss.xml': freeGet,
          '/skill.md': freeGet,
          '/.well-known/mcp.json': freeGet,
          '/mcp': {
            post: {
              requestBody: {
                content: {
                  'application/json': {
                    schema: {
                      type: 'object',
                      additionalProperties: true,
                    },
                  },
                },
              },
              responses: {
                '200': { description: 'OK' },
              },
            },
          },
        },
      },
      null,
      2,
    ) + '\n'
  );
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
  await emit('agents.txt', buildAgentsTxt());
  await emit('.well-known/agent-card.json', buildAgentCard());
  await emit('.well-known/x402', buildX402Manifest());
  await emit('openapi.json', buildOpenApiJson());
}

await main();
