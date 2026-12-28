// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

import { RULES, SITE_URL, VERSION, findRuleById, type RuleFamily } from '../data/furet.ts';

export interface WebMcpToolDescriptor {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations: { readOnlyHint: boolean };
  execute: (input: Record<string, unknown>) => Promise<unknown>;
}

export const WEBMCP_TOOLS: WebMcpToolDescriptor[] = [
  {
    name: 'lookup_rule',
    description: 'Look up a furet.sh Layer 0 rule by exact id (e.g. wf/pull-request-target) or filter by family.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Exact rule ID such as wf/pull-request-target' },
        family: {
          type: 'string',
          enum: ['hygiene', 'wf', 'sec', 'parse', 'num'],
          description: 'Optional family filter when id is omitted',
        },
      },
    },
    annotations: { readOnlyHint: true },
    execute: async (input) => {
      const id = typeof input.id === 'string' ? input.id.trim() : '';
      if (id) {
        const rule = findRuleById(id);
        return rule ? { found: true, rule } : { found: false, error: `Unknown rule: ${id}` };
      }
      const family = typeof input.family === 'string' ? (input.family.trim() as RuleFamily) : undefined;
      const items = family ? RULES.filter((r) => r.family === family) : RULES;
      return {
        count: items.length,
        rules: items.map((r) => ({
          id: r.id,
          family: r.family,
          severity: r.severity,
          summary: r.summary,
          url: `${SITE_URL}/rules/${r.family}/${r.slug}`,
        })),
      };
    },
  },
  {
    name: 'generate_ci_snippet',
    description: 'Generate a GitHub Actions step that downloads a checksum-verified furet release and runs furet review with --no-suppress, an explicit --fail-on, and optional SARIF output.',
    inputSchema: {
      type: 'object',
      properties: {
        failOn: {
          type: 'string',
          enum: ['info', 'suggestion', 'warning', 'issue'],
          description: 'Minimum severity that fails CI (default: issue)',
        },
        sarif: {
          type: 'boolean',
          description: 'Emit SARIF 2.1.0 output for GitHub Code Scanning',
        },
      },
    },
    annotations: { readOnlyHint: true },
    execute: async (input) => {
      const failOn = typeof input.failOn === 'string' ? input.failOn : 'issue';
      const sarif = input.sarif === true;
      const outputFlag = sarif ? ' --output sarif > furet.sarif' : '';
      const yaml = [
        '# Mirrors the furet.sh README "Run in CI" step (ubuntu-26.04-arm runner).',
        '# Requires a pull_request trigger and actions/checkout with fetch-depth: 0.',
        '- name: furet review',
        '  env:',
        `    VERSION: ${VERSION}`,
        '    BASE: origin/${{ github.base_ref }}',
        '  run: |',
        '    asset="furet-${VERSION}-aarch64-unknown-linux-gnu.tar.gz"',
        '    url="https://github.com/clouatre-labs/furet.sh/releases/download/v${VERSION}/${asset}"',
        '    (cd "$RUNNER_TEMP" && curl -fsSLO "$url" && curl -fsSLO "$url.sha256" \\',
        '      && sha256sum -c "$asset.sha256" && tar -xzf "$asset")',
        '    "$RUNNER_TEMP/furet-aarch64-unknown-linux-gnu/furet" review --base "$BASE" \\',
        `      --no-suppress --fail-on ${failOn}${outputFlag}`,
      ].join('\n');
      return { failOn, sarif, yaml };
    },
  },
];

interface ModelContextLike {
  registerTool?: (tool: {
    name: string;
    description: string;
    inputSchema: Record<string, unknown>;
    annotations?: { readOnlyHint?: boolean };
    execute: (input: Record<string, unknown>) => Promise<unknown>;
  }) => void;
}

export function registerWebMcpTools(
  doc: { modelContext?: ModelContextLike } = document as unknown as { modelContext?: ModelContextLike },
): number {
  const ctx = doc?.modelContext;
  if (!ctx || typeof ctx.registerTool !== 'function') {
    return 0;
  }
  let registered = 0;
  for (const tool of WEBMCP_TOOLS) {
    try {
      ctx.registerTool({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
        annotations: tool.annotations,
        execute: (input) => tool.execute(input ?? {}),
      });
      registered += 1;
    } catch {
      // Best-effort registration; ignore Origin Trial / draft spec mismatches.
    }
  }
  return registered;
}
