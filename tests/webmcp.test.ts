// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

import { describe, expect, it } from 'bun:test';
import { WEBMCP_TOOLS, registerWebMcpTools } from '../src/lib/webmcp-tools.ts';

describe('WebMCP tools', () => {
  it('executes lookup_rule and generate_ci_snippet', async () => {
    const lookup = WEBMCP_TOOLS.find((t) => t.name === 'lookup_rule')!;
    const snippet = WEBMCP_TOOLS.find((t) => t.name === 'generate_ci_snippet')!;

    const found = (await lookup.execute({ id: 'sec/hardcoded-secret' })) as { found: boolean; rule: { id: string } };
    expect(found.found).toBe(true);
    expect(found.rule.id).toBe('sec/hardcoded-secret');

    const missing = (await lookup.execute({ id: 'sec/missing' })) as { found: boolean };
    expect(missing.found).toBe(false);

    const ci = (await snippet.execute({ failOn: 'warning', sarif: true })) as { yaml: string };
    expect(ci.yaml).toContain('--fail-on warning');
    expect(ci.yaml).toContain('--output sarif > furet.sarif');
    expect(ci.yaml).toContain('--no-suppress');
    expect(ci.yaml).toContain('sha256sum -c');
  });

  it('registers tools when document.modelContext is present and degrades when absent', () => {
    const registered: string[] = [];
    const count = registerWebMcpTools({
      modelContext: {
        registerTool: (tool) => registered.push(tool.name),
      },
    });
    expect(count).toBe(2);
    expect(registered).toEqual(['lookup_rule', 'generate_ci_snippet']);
    expect(registerWebMcpTools({})).toBe(0);
  });
});
