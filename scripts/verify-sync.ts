// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

/**
 * Verifies src/data/furet.ts against clouatre-labs/furet.sh (Cargo.toml + src/rules/*.rs)
 * so version, rule IDs, severities, confidences, and authority URLs never drift.
 *
 * Remote fetches prefer raw.githubusercontent.com; when the raw transport exhausts its
 * attempts on a retryable status (but not 404), readSource falls back to the GitHub
 * Contents API on api.github.com (a different backend from the raw Fastly edge).
 * Authorization is sent only when one of FURET_TOKEN ?? GH_TOKEN ?? GITHUB_TOKEN is set.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  BINARY_ASSET,
  CLI_COMMANDS,
  MSRV,
  RULES,
  RUST_EDITION,
  SAMPLE_REPORT_JSON,
  SUPPRESS_TOML_EXAMPLE,
  EXIT_CODES,
  VERSION,
  renderOverviewMarkdown,
  renderPolicyMarkdown,
} from '../src/data/furet.ts';

// workflow rules live in a subdirectory since the #238 file split; mod.rs has no RuleMeta blocks
const RULE_FILES = [
  'hygiene.rs',
  'secrets.rs',
  'parsing.rs',
  'numeric.rs',
  'workflow/cron_window.rs',
  'workflow/env_mismatch.rs',
  'workflow/missing_permission.rs',
  'workflow/pull_request_target.rs',
  'workflow/removed_permissions.rs',
];

interface RustRuleMeta {
  id: string;
  severity: string;
  confidence: string;
  authority: string;
}

const UPSTREAM_REF = process.env.FURET_REF ?? 'main';

const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);
const MAX_ATTEMPTS = 4;
const MAX_RETRY_DELAY_MS = 5000;
const CONTENTS_API_MAX_ATTEMPTS = 2;
const API_SLEEP_MS = 1000;

type Sleep = (ms: number) => Promise<void>;

const defaultSleep: Sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function readSource(
  relPath: string,
  localRoot: string | null,
  sleep: Sleep = defaultSleep,
): Promise<string> {
  if (localRoot) {
    return readFileSync(join(localRoot, relPath), 'utf8');
  }
  const url = `https://raw.githubusercontent.com/clouatre-labs/furet.sh/${UPSTREAM_REF}/${relPath}`;
  let attempts = 0;
  let lastStatus: number | undefined;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    attempts = attempt;
    let res: Response;
    try {
      res = await fetch(url);
    } catch (e) {
      if (attempt < MAX_ATTEMPTS) {
        await sleep(backoffMs(attempt));
        continue;
      }
      throw new Error(`Failed to fetch ${url} after ${attempts} attempts`, { cause: e });
    }
    if (res.ok) {
      return res.text();
    }
    lastStatus = res.status;
    if (!RETRYABLE_STATUSES.has(res.status) || attempt === MAX_ATTEMPTS) {
      break;
    }
    const retryAfterMs = retryAfterDelayMs(res.headers.get('Retry-After'));
    await sleep(retryAfterMs ?? backoffMs(attempt));
  }
  if (lastStatus === 404) {
    throw new Error(`Failed to fetch ${url}: ${lastStatus} (after ${attempts} attempts)`);
  }
  try {
    return await fetchViaContentsApi(relPath, sleep);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(
      `Failed to fetch ${url}: ${lastStatus} after ${attempts} attempts; Contents API: ${msg}`,
    );
  }
}

async function fetchViaContentsApi(relPath: string, sleep: Sleep): Promise<string> {
  const url = `https://api.github.com/repos/clouatre-labs/furet.sh/contents/${relPath}?ref=${UPSTREAM_REF}`;
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github.raw',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'furet-site-verify-sync',
  };
  const token = process.env.FURET_TOKEN ?? process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  let attempts = 0;
  let lastStatus: number | undefined;
  for (let attempt = 1; attempt <= CONTENTS_API_MAX_ATTEMPTS; attempt++) {
    attempts = attempt;
    let res: Response;
    try {
      res = await fetch(url, { headers });
    } catch (e) {
      if (attempt < CONTENTS_API_MAX_ATTEMPTS) {
        await sleep(API_SLEEP_MS);
        continue;
      }
      throw new Error(`network error after ${attempts} attempts`, { cause: e });
    }
    if (res.ok) {
      return res.text();
    }
    lastStatus = res.status;
    if (res.status === 404) {
      throw new Error(`Failed to fetch ${url}: 404 (after ${attempts} attempts)`);
    }
    if (!RETRYABLE_STATUSES.has(res.status) || res.status === 403 || attempt === CONTENTS_API_MAX_ATTEMPTS) {
      break;
    }
    await sleep(API_SLEEP_MS);
  }
  throw new Error(`${lastStatus} after ${attempts} attempts`);
}

// Anchored prose from the #82 corrections: if any phrase is removed or reworded,
// verify-sync fails so the Drift Check workflow auto-files an issue.
export const PROSE_ANCHORS: ReadonlyArray<{ carrier: string; phrase: string }> = [
  { carrier: 'policy.md', phrase: 'an unknown top-level key warns on stderr and is ignored' },
  { carrier: 'policy.md', phrase: 'fails both `review` and `scan`' },
  { carrier: 'policy.md', phrase: 'advisory' },
  { carrier: 'overview.md', phrase: 'advisory and never change the findings or the verdict' },
  { carrier: 'exit-code-1', phrase: 'advisory and never gate' },
  { carrier: 'exit-code-2', phrase: 'corrupt furet-suppress.toml on review or scan' },
  { carrier: 'policy.html', phrase: 'unknown top-level' },
  { carrier: 'policy.html', phrase: 'fails both' },
];

/**
 * Pure helper: given the carrier texts, returns anchors whose phrase is absent.
 */
export function missingProseAnchors(
  carriers: Readonly<Record<string, string>>,
): Array<{ carrier: string; phrase: string }> {
  return PROSE_ANCHORS.filter(({ carrier, phrase }) => !carriers[carrier]?.includes(phrase));
}

function backoffMs(attempt: number): number {
  return 1000 * 2 ** (attempt - 1);
}

function retryAfterDelayMs(header: string | null): number | null {
  if (header === null) return null;
  const seconds = Number(header);
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  return Math.min(seconds * 1000, MAX_RETRY_DELAY_MS);
}


function parseRuleMetas(rustSrc: string): RustRuleMeta[] {
  const metas: RustRuleMeta[] = [];
  const blockRe = /RuleMeta\s*\{([\s\S]*?)\}/g;
  for (const match of rustSrc.matchAll(blockRe)) {
    const block = match[1] ?? '';
    const id = block.match(/id:\s*"([^"]+)"/)?.[1];
    const sev = block.match(/severity:\s*Severity::(\w+)/)?.[1]?.toLowerCase();
    const conf = block.match(/confidence:\s*Confidence::(\w+)/)?.[1]?.toLowerCase();
    const auth = block.match(/authority:\s*"([^"]+)"/)?.[1];
    if (id && sev && conf && auth) {
      metas.push({ id, severity: sev, confidence: conf, authority: auth });
    }
  }
  return metas;
}

async function main(): Promise<void> {
  const envRoot = process.env.FURET_REPO_PATH;
  const forceRemote = process.env.FURET_REMOTE === '1';
  const siblingRoot = resolve(import.meta.dirname, '..', '..', 'furet.sh');
  const localRoot = forceRemote
    ? null
    : envRoot && existsSync(envRoot)
      ? envRoot
      : !envRoot && existsSync(siblingRoot)
        ? siblingRoot
        : null;

  const cargoToml = await readSource('Cargo.toml', localRoot);
  const cargoVersion = cargoToml.match(/^version\s*=\s*"([^"]+)"/m)?.[1];
  const cargoMsrv = cargoToml.match(/^rust-version\s*=\s*"([^"]+)"/m)?.[1];
  const cargoEdition = cargoToml.match(/^edition\s*=\s*"([^"]+)"/m)?.[1];
  const errors: string[] = [];

  if (cargoVersion !== VERSION) {
    errors.push(`Version mismatch: site has ${VERSION}, Cargo.toml has ${cargoVersion ?? 'unknown'}`);
  }
  if (cargoMsrv && cargoMsrv !== MSRV) {
    errors.push(`MSRV mismatch: site has ${MSRV}, Cargo.toml has ${cargoMsrv}`);
  }
  if (cargoEdition && cargoEdition !== RUST_EDITION) {
    errors.push(`Rust edition mismatch: site has ${RUST_EDITION}, Cargo.toml has ${cargoEdition}`);
  }

  const mainRs = await readSource('src/main.rs', localRoot);
  for (const sub of ['review', 'scan', 'policy', 'rules']) {
    if (!CLI_COMMANDS.some((c) => c.command.startsWith(`furet ${sub}`))) {
      errors.push(`Missing CLI subcommand on site: furet ${sub}`);
    }
    if (!new RegExp(`\\b${sub}\\b`, 'i').test(mainRs)) {
      errors.push(`Subcommand ${sub} no longer present in src/main.rs`);
    }
  }

  const reviewRs = await readSource('src/review.rs', localRoot);
  const reviewCmd = CLI_COMMANDS.find((c) => c.command.startsWith('furet review'));
  const reviewFlagsText = reviewCmd?.flags.join(' ') ?? '';
  for (const match of reviewRs.matchAll(/#\[arg\(long[^\]]*\)\]\s*pub\(crate\)\s+(\w+):/g)) {
    const flag = `--${match[1].replaceAll('_', '-')}`;
    if (!reviewFlagsText.includes(flag)) {
      errors.push(`Missing furet review flag on site: ${flag}`);
    }
  }

  if (reviewRs.includes('layer1:') && !('layer1' in SAMPLE_REPORT_JSON)) {
    errors.push('SAMPLE_REPORT_JSON is missing layer1 field present in src/review.rs');
  }

  const suppressRs = await readSource('src/suppress.rs', localRoot);
  if (suppressRs.includes('furet-suppress.toml')) {
    const policyMd = renderPolicyMarkdown();
    if (!policyMd.includes('furet-suppress.toml') || !SUPPRESS_TOML_EXAMPLE.includes('fingerprint')) {
      errors.push('Site policy documentation is missing furet-suppress.toml');
    }
  }

  const rustMetas: RustRuleMeta[] = [];
  for (const file of RULE_FILES) {
    const src = await readSource(`src/rules/${file}`, localRoot);
    rustMetas.push(...parseRuleMetas(src));
  }

  const siteById = new Map(RULES.map((r) => [r.id, r]));
  const rustById = new Map(rustMetas.map((r) => [r.id, r]));

  for (const [id, rm] of rustById) {
    const sm = siteById.get(id);
    if (!sm) {
      errors.push(`Missing rule on site: ${id}`);
      continue;
    }
    if (sm.severity !== rm.severity) {
      errors.push(`${id}: severity site=${sm.severity} vs rust=${rm.severity}`);
    }
    if (sm.confidence !== rm.confidence) {
      errors.push(`${id}: confidence site=${sm.confidence} vs rust=${rm.confidence}`);
    }
    if (sm.authority !== rm.authority) {
      errors.push(`${id}: authority site=${sm.authority} vs rust=${rm.authority}`);
    }
  }

  for (const id of siteById.keys()) {
    if (!rustById.has(id)) {
      errors.push(`Extra rule on site not in Rust source: ${id}`);
    }
  }

  // Release-asset drift: BINARY_ASSET must exist on the GitHub release for VERSION.
  // Network-dependent; skipped (with a warning) when the API is unreachable.
  try {
    const res = await fetch(`https://api.github.com/repos/clouatre-labs/furet.sh/releases/tags/v${VERSION}`, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'furet-site-verify-sync' },
    });
    if (res.status === 404) {
      errors.push(`Release tag v${VERSION} not found on GitHub`);
    } else if (res.ok) {
      const release = (await res.json()) as { assets?: Array<{ name: string }> };
      const names = new Set(release.assets?.map((a) => a.name) ?? []);
      if (names.size > 0 && !names.has(BINARY_ASSET)) {
        errors.push(
          `BINARY_ASSET ${BINARY_ASSET} not in v${VERSION} release assets (${[...names].filter((n) => n.endsWith('.tar.gz') && !n.endsWith('.tar.gz.sha256')).join(', ')})`,
        );
      }
    }
  } catch (e) {
    console.warn('verify-sync: GitHub API unreachable, skipped release-asset check', e);
  }

  const carriers: Record<string, string> = {
    'policy.md': renderPolicyMarkdown(),
    'overview.md': renderOverviewMarkdown(),
    'exit-code-1': EXIT_CODES.find((e) => e.code === '1')?.meaning ?? '',
    'exit-code-2': EXIT_CODES.find((e) => e.code === '2')?.meaning ?? '',
    'policy.html': readFileSync(join(import.meta.dirname, '..', 'src', 'pages', 'policy.astro'), 'utf8'),
  };
  for (const { carrier, phrase } of missingProseAnchors(carriers)) {
    errors.push(`Prose anchor missing in ${carrier}: "${phrase}"`);
  }

  if (errors.length > 0) {
    console.error('Drift detected between furet-site and furet.sh:');
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(
    `verify-sync OK (${localRoot ? 'local' : `remote ${UPSTREAM_REF}`} v${VERSION}, ${rustMetas.length} rules verified, release assets checked)`,
  );
}

if (import.meta.main) {
  await main();
}
