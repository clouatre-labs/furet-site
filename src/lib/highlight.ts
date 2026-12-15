// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

/**
 * Build-time JSON syntax highlighter (zero client JS, no external dependency).
 */
export function highlightJson(obj: unknown): string {
  const json = JSON.stringify(obj, null, 2);
  return json
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(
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
