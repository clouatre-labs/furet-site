// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

/**
 * Build-time syntax highlighters (zero client JS, no external dependency).
 */

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Renders prose with `backtick` spans as escaped HTML with <code> elements. */
export function inlineCode(text: string): string {
  return escapeHtml(text).replace(/`([^`]+)`/g, '<code>$1</code>');
}

export function highlightJson(obj: unknown): string {
  const json = escapeHtml(JSON.stringify(obj, null, 2));
  return json.replace(
    /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)/g,
    (match) => {
      if (match.startsWith('"') && match.endsWith(':')) {
        return `<span class="hs-key">${match.slice(0, -1)}</span>:`;
      }
      if (match.startsWith('"')) {
        const inner = match.slice(1, -1);
        if (/^https?:\/\//.test(inner) || /^\d+(\.\d+)?$/.test(inner)) {
          return `<span class="hs-http">${match}</span>`;
        }
        if (inner === 'approve' || inner === 'deterministic' || inner === 'rule') {
          return `<span class="hs-ok">${match}</span>`;
        }
        if (inner === 'request_changes' || inner === 'issue' || inner === 'needs_human') {
          return `<span class="hs-err">${match}</span>`;
        }
        return `<span class="hs-string">${match}</span>`;
      }
      return `<span class="hs-http">${match}</span>`;
    },
  );
}

function highlightTomlValue(rawEscaped: string): string {
  return rawEscaped.replace(
    /("(?:\\.|[^"\\])*"|'(?:[^'\\]|\\.)*'|\s#.*$|\b(?:true|false)\b|\b\d[\d_]*(?:\.\d+)?\b)/g,
    (match) => {
      if (match.startsWith('"') || match.startsWith("'")) {
        return `<span class="hs-string">${match}</span>`;
      }
      if (match.trimStart().startsWith('#')) {
        return `<span class="hs-comment">${match}</span>`;
      }
      return `<span class="hs-http">${match}</span>`;
    },
  );
}

export function highlightToml(toml: string): string {
  return toml
    .split('\n')
    .map((rawLine) => {
      const line = escapeHtml(rawLine);
      if (/^\s*#/.test(line)) {
        return line.replace(/^(\s*)(#.*)$/, '$1<span class="hs-comment">$2</span>');
      }
      const header = /^(\s*)(\[\[?[^\]\n]+\]\]?)(.*)$/.exec(line);
      if (header) {
        const [, indent, section, rest] = header;
        const tail = rest.replace(/(\s#.*)$/, '<span class="hs-comment">$1</span>');
        return `${indent}<span class="hs-http">${section}</span>${tail}`;
      }
      const kv = /^(\s*)([A-Za-z0-9_.-]+)(\s*=\s*)(.*)$/.exec(line);
      if (kv) {
        const [, indent, key, eq, val] = kv;
        return `${indent}<span class="hs-key">${key}</span>${eq}${highlightTomlValue(val)}`;
      }
      return line;
    })
    .join('\n');
}

function highlightYamlValue(rawEscaped: string): string {
  const trimmed = rawEscaped.trim();
  if (/^(?:&gt;-?|\|-?)$/.test(trimmed)) {
    return rawEscaped.replace(trimmed, `<span class="hs-punct">${trimmed}</span>`);
  }
  const commentMatch = /^([\s\S]*?)(\s+#.*)$/.exec(rawEscaped);
  const body = commentMatch ? commentMatch[1] : rawEscaped;
  const comment = commentMatch ? `<span class="hs-comment">${commentMatch[2]}</span>` : '';

  const highlightedBody = body.replace(
    /(\$\{\{[^}]+\}\}|\[|\]|\b(?:true|false|\d+(?:\.\d+)?)\b|[^\s\[\]$]+|\$(?!\{\{))/g,
    (token) => {
      if (token === '[' || token === ']') {
        return `<span class="hs-punct">${token}</span>`;
      }
      if (token.startsWith('${{') || /^(?:true|false|\d+(?:\.\d+)?)$/.test(token)) {
        return `<span class="hs-ok">${token}</span>`;
      }
      return `<span class="hs-val">${token}</span>`;
    },
  );
  return `${highlightedBody}${comment}`;
}

export function highlightYaml(yaml: string): string {
  return yaml
    .split('\n')
    .map((rawLine) => {
      const line = escapeHtml(rawLine);
      if (/^\s*#/.test(line)) {
        return line.replace(/^(\s*)(#.*)$/, '$1<span class="hs-comment">$2</span>');
      }
      const kv = /^(\s*)(-\s+)?([A-Za-z0-9_.-]+)(:)(.*)$/.exec(line);
      if (kv) {
        const [, indent, dash, key, colon, rest] = kv;
        const dashHtml = dash ? '<span class="hs-punct">-</span> ' : '';
        return `${indent}${dashHtml}<span class="hs-http">${key}</span><span class="hs-punct">${colon}</span>${highlightYamlValue(rest)}`;
      }
      return highlightYamlValue(line);
    })
    .join('\n');
}

export function highlightSnippet(code: string): string {
  return code
    .split('\n')
    .map((rawLine) => {
      const line = escapeHtml(rawLine);
      if (/^\s*(?:\/\/|#)/.test(line)) {
        return line.replace(/^(\s*)(.*)$/, '$1<span class="hs-comment">$2</span>');
      }
      return line.replace(
        /("(?:\\.|[^"\\])*"|'(?:[^'\\]|\\.)*'|\/\/.*$|(?<=\s)#.*$|https?:\/\/[^\s<>"']+|\b\d[\d_]*(?:\.\d+)?\b)/g,
        (match) => {
          if (match.startsWith('"') || match.startsWith("'")) {
            return match;
          }
          if (match.startsWith('//') || match.startsWith('#')) {
            return `<span class="hs-comment">${match}</span>`;
          }
          return `<span class="hs-http">${match}</span>`;
        },
      );
    })
    .join('\n');
}
