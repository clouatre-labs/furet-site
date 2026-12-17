// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

import { BINARY_ASSET, BINARY_URL, RULES, SITE_URL, findRuleById, type RuleFamily } from '../data/furet.ts';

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
    description: 'Generate a minimal GitHub Actions workflow step running furet review or scan with optional SARIF output.',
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
        '- name: Install furet',
        '  run: |',
        `    curl -fsSL -O ${BINARY_URL}`,
        `    curl -fsSL -O ${BINARY_URL}.sha256`,
        `    sha256sum -c ${BINARY_ASSET}.sha256`,
        `    tar -xzf ${BINARY_ASSET} && sudo install ${BINARY_ASSET.replace(/^furet-[\d.]+-/, 'furet-').replace(/\.tar\.gz$/, '')}/furet /usr/local/bin/furet`,
        '- name: Run deterministic review',
        `  run: furet review --base origin/\${{ github.base_ref }} --fail-on ${failOn} --no-model${outputFlag}`,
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
