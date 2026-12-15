// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

import { RULES } from '../data/furet.ts';

interface AcceptEntry {
  type: string;
  subtype: string;
  q: number;
  specificity: number;
}

const RULE_PATHS = new Set(RULES.map((r) => `/rules/${r.family}/${r.slug}`));

export function parseAccept(header: string | null): AcceptEntry[] {
  if (!header) return [];
  const entries: AcceptEntry[] = [];
  for (const rawPart of header.split(',')) {
    const part = rawPart.trim();
    if (!part) continue;
    const [mediaRange, ...params] = part.split(';').map((s) => s.trim());
    const [type = '', subtype = ''] = mediaRange.toLowerCase().split('/');
    if (!type || !subtype) continue;
    let q = 1;
    for (const param of params) {
      const [k, v] = param.split('=').map((s) => s.trim());
      if (k === 'q' && v !== undefined) {
        const parsed = Number.parseFloat(v);
        if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 1) {
          q = parsed;
        }
      }
    }
    const specificity = type === '*' ? 0 : subtype === '*' ? 1 : 2;
    entries.push({ type, subtype, q, specificity });
  }
  return entries;
}

export function acceptQuality(entries: AcceptEntry[], mediaType: string): number {
  const [targetType, targetSubtype] = mediaType.toLowerCase().split('/');
  let bestSpec = -1;
  let bestQ = 0;
  for (const entry of entries) {
    if (entry.type === targetType && entry.subtype === targetSubtype) {
      if (entry.specificity > bestSpec) {
        bestSpec = entry.specificity;
        bestQ = entry.q;
      }
    } else if (entry.type === targetType && entry.subtype === '*' && entry.specificity > bestSpec) {
      bestSpec = entry.specificity;
      bestQ = entry.q;
    } else if (entry.type === '*' && entry.subtype === '*' && entry.specificity > bestSpec) {
      bestSpec = entry.specificity;
      bestQ = entry.q;
    }
  }
  return bestQ;
}

export function resolveMarkdownTwin(pathname: string): string | null {
  const clean = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  if (clean === '/') return '/index.md';
  if (clean === '/rules') return '/rules.md';
  if (clean === '/policy') return '/policy.md';
  if (clean === '/cli') return '/cli.md';
  if (RULE_PATHS.has(clean)) return `${clean}.md`;
  return null;
}

export function prefersMarkdown(acceptHeader: string | null, pathname: string): boolean {
  if (!acceptHeader) return false;
  const entries = parseAccept(acceptHeader);
  if (entries.length === 0) return false;
  const mdQ = acceptQuality(entries, 'text/markdown');
  const htmlQ = acceptQuality(entries, 'text/html');
  if (mdQ > htmlQ && mdQ > 0) return true;
  if (pathname === '/') {
    const plainQ = acceptQuality(entries, 'text/plain');
    if (plainQ > htmlQ && plainQ > 0) return true;
  }
  return false;
}
