// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

function bindCopyAnchors(): void {
  const links = document.querySelectorAll<HTMLAnchorElement>('.onboard-bar[data-copy]');
  for (const link of links) {
    link.addEventListener('click', async (event) => {
      const text = link.dataset.copy;
      if (!text || !navigator.clipboard) return;
      event.preventDefault();
      const badge = link.querySelector<HTMLElement>('[data-badge]');
      try {
        await navigator.clipboard.writeText(text);
        link.dataset.state = 'copied';
        if (badge) badge.textContent = 'copied';
        setTimeout(() => {
          delete link.dataset.state;
          if (badge) badge.textContent = 'copy';
        }, 1400);
      } catch {
        window.location.assign(link.href);
      }
    });
  }
}

bindCopyAnchors();
if ('modelContext' in document || 'modelContext' in navigator) {
  void import('../lib/webmcp-tools.ts').then((mod) => mod.registerWebMcpTools());
}
