// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

import { describe, expect, it } from 'bun:test';
import { highlightSnippet, highlightToml, highlightYaml } from '../src/lib/highlight.ts';

describe('highlightToml', () => {
  it('highlights section headers, keys, strings, numbers, and comments', () => {
    // Arrange
    const input = '[gate]\n# comment\nfail_on = ["issue"]\nthreshold = 0.65';

    // Act
    const out = highlightToml(input);

    // Assert
    expect(out).toContain('<span class="hs-http">[gate]</span>');
    expect(out).toContain('<span class="hs-comment"># comment</span>');
    expect(out).toContain('<span class="hs-key">fail_on</span>');
    expect(out).toContain('<span class="hs-string">"issue"</span>');
    expect(out).toContain('<span class="hs-http">0.65</span>');
  });

  it('escapes HTML characters before highlighting', () => {
    // Arrange
    const input = 'note = "<script>alert(1)</script>"';

    // Act
    const out = highlightToml(input);

    // Assert
    expect(out).not.toContain('<script>');
    expect(out).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });
});

describe('highlightYaml', () => {
  it('highlights YAML keys, expressions, flags, and comments', () => {
    // Arrange
    const input = 'jobs:\n  furet:\n    # run review\n    - run: furet review --base ${{ github.base_ref }}';

    // Act
    const out = highlightYaml(input);

    // Assert
    expect(out).toContain('<span class="hs-key">jobs</span>:');
    expect(out).toContain('<span class="hs-comment"># run review</span>');
    expect(out).toContain('<span class="hs-http">--base</span>');
    expect(out).toContain('<span class="hs-http">${{ github.base_ref }}</span>');
  });

  it('escapes HTML angle brackets in YAML values', () => {
    // Arrange
    const input = 'run: echo "<tag>"';

    // Act
    const out = highlightYaml(input);

    // Assert
    expect(out).toContain('&lt;tag&gt;');
    expect(out).not.toContain('<tag>');
  });
});

describe('highlightSnippet', () => {
  it('highlights comments and numeric literals while leaving quoted strings intact', () => {
    // Arrange
    const input = '// header comment\nlet max_fee_bps = 15_000;\nconst s = "sk-123 # not a comment";';

    // Act
    const out = highlightSnippet(input);

    // Assert
    expect(out).toContain('<span class="hs-comment">// header comment</span>');
    expect(out).toContain('<span class="hs-http">15_000</span>');
    expect(out).toContain('"sk-123 # not a comment"');
  });

  it('escapes HTML tags in snippets', () => {
    // Arrange
    const input = 'Result<Config>';

    // Act
    const out = highlightSnippet(input);

    // Assert
    expect(out).toBe('Result&lt;Config&gt;');
  });
});
