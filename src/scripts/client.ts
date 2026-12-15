// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

import { registerWebMcpTools } from '../lib/webmcp-tools.ts';

function bindCopyButtons(): void {
  const buttons = document.querySelectorAll<HTMLButtonElement>('button[data-copy]');
  for (const btn of buttons) {
    btn.addEventListener('click', async () => {
      const text = btn.dataset.copy;
      if (!text || !navigator.clipboard) return;
      const prev = btn.textContent;
      try {
        await navigator.clipboard.writeText(text);
        btn.textContent = 'Copied';
        setTimeout(() => {
          btn.textContent = prev;
        }, 1400);
      } catch {
        btn.textContent = 'Copy failed';
      }
    });
  }
}

bindCopyButtons();
registerWebMcpTools();
