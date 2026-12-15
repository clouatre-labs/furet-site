// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

import { RULES } from '../data/furet.ts';

interface AcceptEntry {
  type: string;
  subtype: string;
  q: number;
  specificity: number;
  index: number;
}

const RULE_PATHS = new Set(RULES.map((r) => `/rules/${r.family}/${r.slug}`));

export function parseAccept(header: string | null): AcceptEntry[] {
  if (!header) return [];
  const entries: AcceptEntry[] = [];
  let index = 0;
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
    entries.push({ type, subtype, q, specificity, index });
    index += 1;
  }
  return entries;
}

function matchesEntry(entry: AcceptEntry, targetType: string, targetSubtype: string): boolean {
  return (
    (entry.type === targetType && entry.subtype === targetSubtype) ||
    (entry.type === targetType && entry.subtype === '*') ||
    (entry.type === '*' && entry.subtype === '*')
  );
}

export function acceptQuality(entries: AcceptEntry[], mediaType: string): number {
  const [targetType, targetSubtype] = mediaType.toLowerCase().split('/');
  let bestSpec = -1;
  let bestQ = 0;
  for (const entry of entries) {
    if (matchesEntry(entry, targetType, targetSubtype) && entry.specificity > bestSpec) {
      bestSpec = entry.specificity;
      bestQ = entry.q;
    }
  }
  return bestQ;
}

function bestMatchEntry(entries: AcceptEntry[], mediaType: string): AcceptEntry | null {
  const [targetType, targetSubtype] = mediaType.toLowerCase().split('/');
  let best: AcceptEntry | null = null;
  for (const entry of entries) {
    if (matchesEntry(entry, targetType, targetSubtype) && (best === null || entry.specificity > best.specificity)) {
      best = entry;
    }
  }
  return best;
}

export type RootVariant = 'plain' | 'markdown' | 'html' | 'json';

/** Server preference tiebreak: plain > markdown > html > json. */
const SERVER_PREFERENCE: Array<{ variant: RootVariant; mediaType: string }> = [
  { variant: 'plain', mediaType: 'text/plain' },
  { variant: 'markdown', mediaType: 'text/markdown' },
  { variant: 'html', mediaType: 'text/html' },
  { variant: 'json', mediaType: 'application/json' },
];

/**
 * RFC 9110 ranked selection: q descending, then client order of appearance
 * as listed in the Accept header, then server preference as final tiebreak.
 */
export function negotiateRoot(acceptHeader: string | null): RootVariant | null {
  if (!acceptHeader) return null;
  const entries = parseAccept(acceptHeader);
  if (entries.length === 0) return null;
  let winner: { variant: RootVariant; q: number; index: number } | null = null;
  for (const { variant, mediaType } of SERVER_PREFERENCE) {
    const q = acceptQuality(entries, mediaType);
    if (q <= 0) continue;
    const match = bestMatchEntry(entries, mediaType);
    if (!match) continue;
    if (winner === null || q > winner.q || (q === winner.q && match.index < winner.index)) {
      winner = { variant, q, index: match.index };
    }
  }
  return winner === null ? null : winner.variant;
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

export function prefersMarkdown(acceptHeader: string | null, _pathname: string): boolean {
  const variant = negotiateRoot(acceptHeader);
  // No explicit type preference (e.g. Accept: * /* from bots): prefer the twin.
  return variant === 'plain' || variant === 'markdown' || variant === null;
}
