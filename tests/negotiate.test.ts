// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

import { describe, expect, it } from 'bun:test';
import { acceptQuality, parseAccept, prefersMarkdown, resolveMarkdownTwin } from '../src/worker/negotiate.ts';

describe('Accept content negotiation', () => {
  it('prefers markdown when text/markdown has higher q-value than text/html', () => {
    const accept = 'text/html;q=0.8, text/markdown;q=1.0';
    expect(prefersMarkdown(accept, '/')).toBe(true);
    expect(prefersMarkdown(accept, '/rules/wf/pull-request-target')).toBe(true);
  });

  it('respects explicit q=0 and browser text/html preference', () => {
    const entries = parseAccept('text/html, application/xhtml+xml, */*;q=0.8, text/markdown;q=0');
    expect(acceptQuality(entries, 'text/markdown')).toBe(0);
    expect(prefersMarkdown('text/html, */*;q=0.8', '/')).toBe(false);
  });

  it('resolves all supported HTML routes to static .md twins', () => {
    expect(resolveMarkdownTwin('/')).toBe('/index.md');
    expect(resolveMarkdownTwin('/rules')).toBe('/rules.md');
    expect(resolveMarkdownTwin('/rules/hygiene/oversize-file')).toBe('/rules/hygiene/oversize-file.md');
    expect(resolveMarkdownTwin('/unknown-route')).toBeNull();
  });
});
