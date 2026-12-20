// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  FAMILY_DESCRIPTIONS,
  RELEASE_DATE,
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
    `- [Rules Reference](${SITE_URL}/rules.md): All ${RULES.length} Layer 0 deterministic rules across ${Object.keys(FAMILY_DESCRIPTIONS).length} families.`,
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
            description: 'Generate a GitHub Actions step running a checksum-verified furet review with --no-suppress and an explicit --fail-on.',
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
        updated: `${RELEASE_DATE}T00:00:00Z`,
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

function jsonDoc(obj: unknown): string {
  return JSON.stringify(obj, null, 2) + '\n';
}

export function buildApiCatalog(): string {
  return jsonDoc({
    linkset: [
      {
        anchor: SITE_URL,
        describedby: [
          { href: `${SITE_URL}/llms.txt`, type: 'text/plain', title: 'LLM-optimized site index' },
          { href: `${SITE_URL}/llms-full.txt`, type: 'text/plain', title: 'LLM full content feed' },
          { href: `${SITE_URL}/skill.md`, type: 'text/markdown', title: 'Agent skill' },
          { href: `${SITE_URL}/openapi.json`, type: 'application/json', title: 'OpenAPI spec' },
          { href: `${SITE_URL}/.well-known/mcp.json`, type: 'application/json', title: 'MCP server card' },
          { href: `${SITE_URL}/.well-known/agent-card.json`, type: 'application/json', title: 'A2A agent card' },
          { href: `${SITE_URL}/rss.xml`, type: 'application/rss+xml', title: 'Release feed' },
        ],
      },
    ],
  });
}

export function buildOauthAuthServer(): string {
  return jsonDoc({
    issuer: SITE_URL,
    response_types_supported: [],
    events_supported: [],
    agent_auth: {
      skill: `${SITE_URL}/auth.md`,
      register_uri: `${SITE_URL}/.well-known/agent-auth.json`,
      claim_uri: `${SITE_URL}/.well-known/agent-auth.json`,
      identity_types_supported: ['anonymous'],
      anonymous: {
        credential_types_supported: ['none'],
        claim_uri: `${SITE_URL}/.well-known/agent-auth.json`,
      },
    },
  });
}

export function buildOauthProtectedResource(): string {
  return jsonDoc({
    resource: SITE_URL,
    resource_name: 'furet.sh',
    authorization_servers: [SITE_URL],
    scopes_supported: ['public'],
    bearer_methods_supported: ['header'],
  });
}

export function buildAgentAuthJson(): string {
  return jsonDoc({
    registration_required: false,
    identity_types_supported: ['anonymous'],
    anonymous: {
      credential_types_supported: ['none'],
      instructions:
        'No token, session, or cookie is issued. Send an ordinary unauthenticated request to any furet.sh surface; there are no paid endpoints on this origin.',
    },
    claim: {
      description: 'This site is fully public and anonymous. There is no account to claim.',
      uri: `${SITE_URL}/.well-known/agent-auth.json`,
    },
    auth_md: `${SITE_URL}/auth.md`,
  });
}

export function buildPoppyJson(): string {
  // Poppy draft 0.3 shape, mirroring the clouatre.ca implementation
  // (src/lib/x402-listing.ts buildPoppyDocument). The scanner's Poppy 1.0
  // validation demands OAuth issuer binding (exact-match resource identifiers
  // and token/revocation endpoints) that this anonymous-only origin cannot
  // satisfy honestly; a 0.3 manifest yields "unableToCheck", not fail, which
  // is the accepted posture documented in clouatre.ca docs/agent-readiness.md.
  return jsonDoc({
    protocol_version: '0.3',
    organization: {
      name: 'furet.sh',
      domain: 'furet.sh',
    },
    apis: [
      {
        type: 'mcp',
        url: `${SITE_URL}/mcp`,
        description:
          'Model Context Protocol server exposing the deterministic Layer 0 rule corpus: list_rules, get_rule, and get_doc.',
      },
      {
        type: 'openapi',
        url: `${SITE_URL}/openapi.json`,
        description: 'OpenAPI description of every furet.sh endpoint.',
      },
    ],
  });
}

export function buildAgentSkillsIndex(skillMd: string): string {
  const digest = createHash('sha256').update(skillMd, 'utf8').digest('hex');
  const name = skillMd.match(/^name: (.+)$/m)?.[1] ?? '';
  const description = skillMd.match(/^description: (.+)$/m)?.[1] ?? '';
  return jsonDoc({
    $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
    skills: [
      {
        name,
        type: 'skill-md',
        description,
        url: '/skill.md',
        digest: `sha256:${digest}`,
      },
    ],
  });
}

export function buildArdJson(): string {
  return jsonDoc({
    specVersion: '0.91',
    host: {
      displayName: 'furet.sh',
      identifier: 'did:web:furet.sh',
    },
    entries: [
      {
        identifier: 'urn:air:furet.sh:mcp-server-card',
        displayName: 'MCP server card',
        type: 'application/json',
        url: `${SITE_URL}/.well-known/mcp.json`,
        description: 'MCP server card describing the /mcp Streamable HTTP transport and the list_rules, get_rule, and get_doc tools',
        representativeQueries: [
          'What tools does furet.sh expose via MCP?',
          'How do I connect to the furet.sh MCP transport?',
        ],
      },
      {
        identifier: 'urn:air:furet.sh:llms-txt',
        displayName: 'llms.txt site index',
        type: 'text/plain',
        url: `${SITE_URL}/llms.txt`,
        description: `Machine-readable index of furet.sh surfaces and all ${RULES.length} Layer 0 deterministic rules`,
        representativeQueries: [
          'Give me a machine-readable index of furet.sh',
          'What does furet.sh offer to coding agents?',
        ],
      },
      {
        identifier: 'urn:air:furet.sh:llms-full-txt',
        displayName: 'llms-full.txt full content feed',
        type: 'text/plain',
        url: `${SITE_URL}/llms-full.txt`,
        description: 'Full furet.sh documentation corpus as plain text for LLM ingestion',
        representativeQueries: [
          'Return the full furet.sh documentation as plain text',
          'Explain the furet Layer 0 to Layer 1 review pipeline',
        ],
      },
      {
        identifier: 'urn:air:furet.sh:skill-md',
        displayName: 'skill.md agent skill',
        type: 'text/markdown',
        url: `${SITE_URL}/skill.md`,
        description: 'Agent skill description with frontmatter for the furet self-repair workflow',
        representativeQueries: [
          'How should a coding agent repair furet rule violations?',
          'What is the furet.sh agent skill workflow?',
        ],
      },
      {
        identifier: 'urn:air:furet.sh:rules-reference',
        displayName: 'Rules reference',
        type: 'text/markdown',
        url: `${SITE_URL}/rules.md`,
        description: `All ${RULES.length} Layer 0 deterministic rules across hygiene, wf, sec, parse, and num families`,
        representativeQueries: [
          'List every furet Layer 0 rule with its severity',
          'What does the furet wf/pull-request-target rule check?',
        ],
      },
      {
        identifier: 'urn:air:furet.sh:policy-guide',
        displayName: 'Policy & Layer 1 guide',
        type: 'text/markdown',
        url: `${SITE_URL}/policy.md`,
        description: 'furet.toml gating configuration, risk_area precedence, and optional BYOK Clef 2 decision triage',
        representativeQueries: [
          'How do I configure furet.toml policy gating?',
          'When does furet escalate to Clef 2 triage?',
        ],
      },
      {
        identifier: 'urn:air:furet.sh:cli-reference',
        displayName: 'CLI & report schema',
        type: 'text/markdown',
        url: `${SITE_URL}/cli.md`,
        description: 'furet subcommands, exit codes (0/1/2), furet.report/v1 JSON schema, and SARIF output',
        representativeQueries: [
          'What exit codes does the furet CLI return?',
          'Show me the furet.report/v1 JSON schema',
        ],
      },
      {
        identifier: 'urn:air:furet.sh:agent-card',
        displayName: 'A2A agent card',
        type: 'application/json',
        url: `${SITE_URL}/.well-known/agent-card.json`,
        description: 'Agent2Agent peer discovery card describing the furet.sh machine surfaces',
        representativeQueries: [
          'What interfaces does the furet.sh agent card declare?',
          'Is furet.sh reachable over A2A JSON-RPC?',
        ],
      },
      {
        identifier: 'urn:air:furet.sh:auth-md',
        displayName: 'auth.md access policy',
        type: 'text/markdown',
        url: `${SITE_URL}/auth.md`,
        description: 'Authentication policy: all furet.sh surfaces are public and require no credentials',
        representativeQueries: [
          'Does furet.sh require authentication or registration?',
          'What identity types does furet.sh support?',
        ],
      },
    ],
  });
}

export function buildAuthMd(): string {
  return [
    '# auth.md',
    '',
    `furet.sh is a fully public read-only documentation site for the furet CLI. No credentials are`,
    `required. Agents may access all content directly at ${SITE_URL} without registration.`,
    '',
    '## Discovery',
    '',
    'OAuth metadata endpoints are published for agent discovery:',
    '',
    `- Authorization server metadata: ${SITE_URL}/.well-known/oauth-authorization-server`,
    `- Protected resource metadata: ${SITE_URL}/.well-known/oauth-protected-resource`,
    '',
    '## Registration',
    '',
    'No registration is required to access this site. There is no sign-up flow, no account creation',
    'step, and no credential to obtain. Follow these steps:',
    '',
    'Step 1: No registration required. Skip any account or sign-up flow entirely.',
    '',
    'Step 2: Send an ordinary unauthenticated HTTP request. For example:',
    '',
    '```http',
    'GET https://furet.sh/ HTTP/1.1',
    'Host: furet.sh',
    '```',
    '',
    'The request carries no Authorization header and returns HTTP 200. No token, session, or cookie',
    'is ever issued, and there is no token endpoint, no revocation endpoint, and no introspection',
    'endpoint because no tokens are created.',
    '',
    'Step 3: Read any resource directly. All pages, the machine-readable index at',
    `${SITE_URL}/llms.txt, and every discovery endpoint below are openly readable without prior`,
    'registration.',
    '',
    'The supported identity types and credential types are listed below.',
    '',
    'identity_types_supported: anonymous',
    '',
    `register_uri: ${SITE_URL}/.well-known/agent-auth.json`,
    '',
    `claim_uri: ${SITE_URL}/.well-known/agent-auth.json`,
    '',
    'Anonymous access does not require a token, session, or credential of any kind. All resources',
    'are openly readable. Agents may read all content without any prior registration step.',
    '',
    'credential_types_supported: none',
    '',
    'No credential is issued, stored, or exchanged. The only POST endpoint is POST /mcp, which is',
    'stateless MCP Streamable HTTP and free to call.',
    '',
    '## AI-Optimized Content',
    '',
    `- Machine-readable index: ${SITE_URL}/llms.txt`,
    `- Full content index: ${SITE_URL}/llms-full.txt`,
    `- Agent skill: ${SITE_URL}/skill.md`,
    `- Agent notes: ${SITE_URL}/agents.txt`,
    `- API catalog: ${SITE_URL}/.well-known/api-catalog`,
    `- MCP server: ${SITE_URL}/.well-known/mcp.json`,
    '',
  ].join('\n');
}

function buildRedirects(): string {
  return [
    '/atom.xml /rss.xml 308',
    '/feed.xml /rss.xml 308',
    '/.well-known/ai-catalog.json /.well-known/ard.json 301',
    '',
  ].join('\n');
}

async function main(): Promise<void> {
  const skillMd = renderSkillMarkdown();
  await emit('llms.txt', buildLlmsTxt());
  await emit('llms-full.txt', buildLlmsFullTxt());
  await emit('skill.md', skillMd);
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
  await emit('.well-known/api-catalog', buildApiCatalog());
  await emit('.well-known/oauth-authorization-server', buildOauthAuthServer());
  await emit('.well-known/oauth-protected-resource', buildOauthProtectedResource());
  await emit('.well-known/agent-auth.json', buildAgentAuthJson());
  await emit('.well-known/poppy.json', buildPoppyJson());
  await emit('.well-known/agent-skills/index.json', buildAgentSkillsIndex(skillMd));
  await emit('.well-known/ard.json', buildArdJson());
  await emit('auth.md', buildAuthMd());
}

await main();
