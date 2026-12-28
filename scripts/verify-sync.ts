// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

/**
 * Verifies src/data/furet.ts against clouatre-labs/furet.sh (Cargo.toml + src/*.rs) so
 * version, rule IDs, severities, confidences, authority URLs, and policy keys never drift.
 * Compares with the latest release tag, or FURET_REF when set; a local checkout
 * (FURET_REPO_PATH or a sibling furet.sh) is read as is.
 *
 * Remote fetches prefer raw.githubusercontent.com; when the raw transport exhausts its
 * attempts on a retryable status (but not 404), readSource falls back to the GitHub
 * Contents API on api.github.com (a different backend from the raw Fastly edge).
 * Authorization is sent only when one of FURET_TOKEN ?? GH_TOKEN ?? GITHUB_TOKEN is set.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  CLI_COMMANDS,
  MSRV,
  POLICY_TOML_EXAMPLE,
  RULES,
  RUST_EDITION,
  SAMPLE_REPORT_JSON,
  SUPPRESS_TOML_EXAMPLE,
  VERSION,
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

const API_REPO_URL = 'https://api.github.com/repos/clouatre-labs/furet.sh';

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
  ref: string,
  sleep: Sleep = defaultSleep,
): Promise<string> {
  if (localRoot) {
    return readFileSync(join(localRoot, relPath), 'utf8');
  }
  const url = `https://raw.githubusercontent.com/clouatre-labs/furet.sh/${ref}/${relPath}`;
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
    return await fetchGitHubApi(
      `${API_REPO_URL}/contents/${relPath}?ref=${ref}`,
      'application/vnd.github.raw',
      sleep,
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(
      `Failed to fetch ${url}: ${lastStatus} after ${attempts} attempts; Contents API: ${msg}`,
    );
  }
}

/** The ref to compare against: FURET_REF, else the latest release tag. */
export async function resolveRef(sleep: Sleep = defaultSleep): Promise<string> {
  if (process.env.FURET_REF) {
    return process.env.FURET_REF;
  }
  const url = `${API_REPO_URL}/releases/latest`;
  const body = await fetchGitHubApi(url, 'application/vnd.github+json', sleep).catch((e: Error) => {
    throw new Error(`Failed to resolve the latest release from ${url}: ${e.message}`);
  });
  const tag = (JSON.parse(body) as { tag_name?: string }).tag_name;
  if (!tag) {
    throw new Error(`No tag_name in ${url}`);
  }
  return tag;
}

async function fetchGitHubApi(url: string, accept: string, sleep: Sleep): Promise<string> {
  const headers: Record<string, string> = {
    Accept: accept,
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

<<<<<<< Updated upstream
// Anchored prose from the #82 corrections: if any phrase is removed or reworded,
// verify-sync fails so the Drift Check workflow auto-files an issue.
export const PROSE_ANCHORS: ReadonlyArray<{ carrier: string; phrase: string }> = [
  { carrier: 'policy.md', phrase: 'an unknown top-level key warns on stderr and is ignored' },
  { carrier: 'policy.md', phrase: 'fails both `review` and `scan`' },
  { carrier: 'policy.md', phrase: 'advisory' },
  { carrier: 'overview.md', phrase: 'advisory and never change the findings or the verdict' },
  { carrier: 'exit-code-1', phrase: 'advisory and never gate' },
  { carrier: 'exit-code-2', phrase: 'corrupt furet-suppress.toml on review or scan' },
];

/**
 * Pure helper: given the carrier texts, returns anchors whose phrase is absent.
 */
export function missingProseAnchors(
  carriers: Readonly<Record<string, string>>,
): Array<{ carrier: string; phrase: string }> {
  return PROSE_ANCHORS.filter(({ carrier, phrase }) => !carriers[carrier]?.includes(phrase));
}

=======
>>>>>>> Stashed changes
function backoffMs(attempt: number): number {
  return 1000 * 2 ** (attempt - 1);
}

function retryAfterDelayMs(header: string | null): number | null {
  if (header === null) return null;
  const seconds = Number(header);
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  return Math.min(seconds * 1000, MAX_RETRY_DELAY_MS);
}

/** Field names of a Rust struct, leaving out `#[serde(flatten)]` catch-alls. */
function structFields(rustSrc: string, name: string): Set<string> {
  const body = rustSrc.match(new RegExp(`struct ${name}\\s*\\{([\\s\\S]*?)\\n\\}`))?.[1] ?? '';
  const declared = body.replace(/#\[serde\(flatten\)\]\s*(?:pub\s+)?\w+:.*/g, '');
  return new Set([...declared.matchAll(/^\s*(?:pub\s+)?(\w+):/gm)].map((m) => m[1]));
}

/**
 * Keys of a furet.toml the CLI would not know: parse.rs declares the tables, and
 * policy/mod.rs the keys of a `[risk]` rule. Risk area names are free-form.
 */
export function unknownPolicyKeys(toml: string, parseRs: string, modRs: string): string[] {
  const top = structFields(parseRs, 'PolicyFile');
  const tables: Record<string, Set<string>> = {
    policy: structFields(parseRs, 'PolicyMeta'),
    gate: structFields(parseRs, 'GateTable'),
    environments: structFields(parseRs, 'EnvironmentsTable'),
  };
  const ruleKeys = structFields(modRs, 'RiskRule');
  const unknown: string[] = [];
  for (const [table, entries] of Object.entries(Bun.TOML.parse(toml) as Record<string, object>)) {
    if (!top.has(table)) {
      unknown.push(table);
      continue;
    }
    for (const [key, value] of Object.entries(entries)) {
      if (table !== 'risk') {
        if (!tables[table]?.has(key)) unknown.push(`${table}.${key}`);
        continue;
      }
      for (const ruleKey of Object.keys(value as object)) {
        if (!ruleKeys.has(ruleKey)) unknown.push(`risk.${key}.${ruleKey}`);
      }
    }
  }
  return unknown;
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
  const ref = localRoot ? '' : await resolveRef();

  const cargoToml = await readSource('Cargo.toml', localRoot, ref);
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

  const mainRs = await readSource('src/main.rs', localRoot, ref);
  for (const sub of ['review', 'scan', 'policy', 'rules']) {
    if (!CLI_COMMANDS.some((c) => c.command.startsWith(`furet ${sub}`))) {
      errors.push(`Missing CLI subcommand on site: furet ${sub}`);
    }
    if (!new RegExp(`\\b${sub}\\b`, 'i').test(mainRs)) {
      errors.push(`Subcommand ${sub} no longer present in src/main.rs`);
    }
  }

  const reviewRs = await readSource('src/review.rs', localRoot, ref);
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

  const suppressRs = await readSource('src/suppress.rs', localRoot, ref);
  if (suppressRs.includes('furet-suppress.toml')) {
    const policyMd = renderPolicyMarkdown();
    if (!policyMd.includes('furet-suppress.toml') || !SUPPRESS_TOML_EXAMPLE.includes('fingerprint')) {
      errors.push('Site policy documentation is missing furet-suppress.toml');
    }
  }

  const parseRs = await readSource('src/policy/parse.rs', localRoot, ref);
  const modRs = await readSource('src/policy/mod.rs', localRoot, ref);
  for (const key of unknownPolicyKeys(POLICY_TOML_EXAMPLE, parseRs, modRs)) {
    errors.push(`POLICY_TOML_EXAMPLE key unknown to the CLI policy parser: ${key}`);
  }

  const rustMetas: RustRuleMeta[] = [];
  for (const file of RULE_FILES) {
    const src = await readSource(`src/rules/${file}`, localRoot, ref);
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

<<<<<<< Updated upstream
  const carriers: Record<string, string> = {
    'policy.md': renderPolicyMarkdown(),
    'overview.md': renderOverviewMarkdown(),
    'exit-code-1': EXIT_CODES.find((e) => e.code === '1')?.meaning ?? '',
    'exit-code-2': EXIT_CODES.find((e) => e.code === '2')?.meaning ?? '',
  };
  for (const { carrier, phrase } of missingProseAnchors(carriers)) {
    errors.push(`Prose anchor missing in ${carrier}: "${phrase}"`);
  }

=======
>>>>>>> Stashed changes
  if (errors.length > 0) {
    console.error('Drift detected between furet-site and furet.sh:');
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(
<<<<<<< Updated upstream
    `verify-sync OK (${localRoot ? 'local' : `remote ${UPSTREAM_REF}`} v${VERSION}, ${rustMetas.length} rules verified)`,
=======
    `verify-sync OK (${localRoot ? 'local' : `remote ${ref}`}, site v${VERSION}, ${rustMetas.length} rules verified)`,
>>>>>>> Stashed changes
  );
}

if (import.meta.main) {
  await main();
}
