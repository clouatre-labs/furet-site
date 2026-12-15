// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

/**
 * Verifies src/data/furet.ts against clouatre-labs/furet.sh (Cargo.toml + src/rules/*.rs)
 * so version, rule IDs, severities, confidences, and authority URLs never drift.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { RULES, VERSION } from '../src/data/furet.ts';

const RULE_FILES = ['hygiene.rs', 'workflow.rs', 'secrets.rs', 'parsing.rs', 'numeric.rs'];

interface RustRuleMeta {
  id: string;
  severity: string;
  confidence: string;
  authority: string;
}

const UPSTREAM_REF = process.env.FURET_REF ?? 'main';

async function readSource(relPath: string, localRoot: string | null): Promise<string> {
  if (localRoot) {
    return readFileSync(join(localRoot, relPath), 'utf8');
  }
  const url = `https://raw.githubusercontent.com/clouatre-labs/furet.sh/${UPSTREAM_REF}/${relPath}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url}: ${res.status}`);
  }
  return res.text();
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
  const errors: string[] = [];

  if (cargoVersion !== VERSION) {
    errors.push(`Version mismatch: site has ${VERSION}, Cargo.toml has ${cargoVersion ?? 'unknown'}`);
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

  if (errors.length > 0) {
    console.error('Drift detected between furet-site and furet.sh:');
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(
    `verify-sync OK (${localRoot ? 'local' : `remote ${UPSTREAM_REF}`} v${VERSION}, ${rustMetas.length} rules verified)`,
  );
}

await main();
