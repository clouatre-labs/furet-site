// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

export type Severity = 'info' | 'suggestion' | 'warning' | 'issue';
export type RuleFamily = 'hygiene' | 'wf' | 'sec' | 'parse' | 'num';

export interface RuleSpec {
  id: string;
  family: RuleFamily;
  slug: string;
  severity: Severity;
  confidence: 'certain' | 'high' | 'medium';
  applies: string;
  summary: string;
  why: string;
  badExample: string;
  goodExample: string;
  remediation: string;
  authority: string;
  externalAuthority?: string;
}

export const SITE_URL = 'https://furet.sh';
export const REPO_URL = 'https://github.com/clouatre-labs/furet.sh';
export const VERSION = '0.7.0';
export const RELEASE_DATE = '2026-12-27';
export const MSRV = '1.100';
export const RUST_EDITION = '2024';

export const INSTALL_COMMANDS = {
  homebrew: 'brew install clouatre-labs/tap/furet',
  cargo: 'cargo install furet-cli',
} as const;

export const FAMILY_DESCRIPTIONS: Record<RuleFamily, { title: string; description: string }> = {
  hygiene: {
    title: 'Hygiene',
    description: 'Repository cleanliness: oversize files and generated artifact detection.',
  },
  wf: {
    title: 'Workflows',
    description: 'GitHub Actions security and reliability: permissions, pwn-requests, cron, environments.',
  },
  sec: {
    title: 'Security',
    description: 'High-confidence credential and secret detection before commit or PR.',
  },
  parse: {
    title: 'Parsing',
    description: 'Fail-open defaults and permissive fallbacks when decoding untrusted input.',
  },
  num: {
    title: 'Numeric',
    description: 'Percent/bps bounds and token-decimal magnitude mistakes.',
  },
};

export const RULES: RuleSpec[] = [
  {
    id: 'hygiene/oversize-file',
    family: 'hygiene',
    slug: 'oversize-file',
    severity: 'suggestion',
    confidence: 'certain',
    applies: 'Non-generated text files over 400 lines (skips .json, .jsonc, .lock, .patch, .diff, .svg, *.min.*)',
    summary: 'File exceeds the oversize line threshold (400 lines).',
    why: 'Large monolithic files slow down code review, hide unrelated changes, and increase merge conflicts. `review` flags it only when the change creates the file over 400 lines or pushes it past; `scan` flags every oversize file.',
    badExample: '// src/engine.rs (401+ lines) — parser, validator, and HTTP client in one file',
    goodExample: '// Split into src/parser.rs, src/validator.rs, and src/client.rs (<= 400 lines each)',
    remediation: 'split the file, or record it in furet-suppress.toml once reviewed',
    authority: `${SITE_URL}/rules/hygiene/oversize-file`,
  },
  {
    id: 'hygiene/generated-file',
    family: 'hygiene',
    slug: 'generated-file',
    severity: 'info',
    confidence: 'high',
    applies: 'Paths matching .min.js, .min.css, .pb.go, _pb2.py, .generated.swift, .g.cs, or lockfiles (package-lock.json, Cargo.lock, pnpm-lock.yaml, yarn.lock, poetry.lock)',
    summary: 'Path matches a generated-code pattern.',
    why: 'Generated files bloat diffs and should be distinguishable from hand-authored logic during review.',
    badExample: 'dist/bundle.min.js',
    goodExample: 'Keep generated outputs marked or excluded from manual review noise.',
    remediation: 'no action needed; generated files are reported for transparency',
    authority: `${SITE_URL}/rules/hygiene/generated-file`,
  },
  {
    id: 'wf/missing-permission',
    family: 'wf',
    slug: 'missing-permission',
    severity: 'issue',
    confidence: 'certain',
    applies: '.github/workflows/*.yml, .github/workflows/*.yaml',
    summary: 'Workflow uses gh pr or gh api without a least-privilege permissions block.',
    why: 'Without explicit permissions, GITHUB_TOKEN inherits broad repository defaults, expanding blast radius. `gh api` and read-only `gh pr` subcommands pass under any permissions block; `gh pr` writes need a write scope.',
    badExample: 'name: positive\non: push\njobs:\n  triage:\n    runs-on: ubuntu-26.04-arm\n    steps:\n      - run: gh pr merge --auto "$PR"',
    goodExample: 'permissions:\n  contents: read\n  pull-requests: write',
    remediation: 'see the linked authority for the recommended fix',
    authority: 'https://docs.github.com/actions/security-for-github-actions/security-guides/automatic-token-authentication',
    externalAuthority: 'https://docs.github.com/actions/security-for-github-actions/security-guides/automatic-token-authentication',
  },
  {
    id: 'wf/pull-request-target',
    family: 'wf',
    slug: 'pull-request-target',
    severity: 'issue',
    confidence: 'high',
    applies: '.github/workflows/*.yml, .github/workflows/*.yaml',
    summary: 'pull_request_target job checks out and executes PR-head code.',
    why: 'pull_request_target runs in the base repo context with write tokens and secrets; checking out untrusted PR head code enables arbitrary code execution.',
    badExample: 'name: positive\non:\n  pull_request_target:\njobs:\n  build:\n    runs-on: ubuntu-26.04-arm\n    steps:\n      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1\n        with:\n          ref: ${{ github.event.pull_request.head.sha }}\n      - run: make test',
    goodExample: 'on:\n  pull_request:\nsteps:\n  - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1\n  - run: make test',
    remediation: 'see the linked authority for the recommended fix',
    authority: 'https://securitylab.github.com/research/github-actions-preventing-pwn-requests/',
    externalAuthority: 'https://securitylab.github.com/research/github-actions-preventing-pwn-requests/',
  },
  {
    id: 'wf/cron-window',
    family: 'wf',
    slug: 'cron-window',
    severity: 'warning',
    confidence: 'medium',
    applies: '.github/workflows/*.yml, .github/workflows/*.yaml',
    summary: 'Scheduled cron expression does not have 5 fields or restricts both day-of-month and day-of-week.',
    why: 'Cron expressions with != 5 fields or non-wildcard day-of-month and day-of-week together (OR semantics in standard cron) rarely fire as authors expect.',
    badExample: 'on:\n  schedule:\n    - cron: "0 0 1 * 1"',
    goodExample: 'on:\n  schedule:\n    - cron: "0 0 1 * *"',
    remediation: 'see the linked authority for the recommended fix',
    authority: 'https://crontab.guru/#0_0_1_*_1',
    externalAuthority: 'https://crontab.guru/#0_0_1_*_1',
  },
  {
    id: 'wf/env-mismatch',
    family: 'wf',
    slug: 'env-mismatch',
    severity: 'issue',
    confidence: 'certain',
    applies: '.github/workflows/*.yml, .github/workflows/*.yaml (when the [environments] table is configured in furet.toml)',
    summary: 'Workflow uses an environment not declared in the [environments] table of furet.toml.',
    why: 'Deploying to an undeclared environment name bypasses protection rules, reviewers, and scoped secrets.',
    badExample: 'environment: production  # undeclared in the [environments] table of furet.toml',
    goodExample: '# furet.toml\n# [environments]\n# protected = ["production"]\nenvironment: production',
    remediation: 'see the linked authority for the recommended fix',
    authority: 'https://docs.github.com/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments',
    externalAuthority: 'https://docs.github.com/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments',
  },
  {
    id: 'wf/removed-permissions',
    family: 'wf',
    slug: 'removed-permissions',
    severity: 'warning',
    confidence: 'high',
    applies: '.github/workflows/*.yml, .github/workflows/*.yaml (diff mode)',
    summary: 'Diff removes a workflow permissions block or a granted scope.',
    why: 'Removing least-privilege grants while privileged usage remains lets GITHUB_TOKEN fall back to broad repository defaults, expanding blast radius.',
    badExample: '-    permissions:\n-      pull-requests: write\n     steps:\n       - run: gh pr merge 1',
    goodExample: 'keep the permissions block, or reduce privileged usage in the same diff',
    remediation: 'see the linked authority for the recommended fix',
    authority: 'https://docs.github.com/actions/security-for-github-actions/security-guides/automatic-token-authentication',
    externalAuthority: 'https://docs.github.com/actions/security-for-github-actions/security-guides/automatic-token-authentication',
  },
  {
    id: 'sec/hardcoded-secret',
    family: 'sec',
    slug: 'hardcoded-secret',
    severity: 'issue',
    confidence: 'high',
    applies: 'All files except paths with a tests, fixtures, or lots directory component',
    summary: 'Hardcoded credential (API key, password, or token) detected.',
    why: 'Committed secrets persist in git history and are harvested within seconds of pushing to public or shared remotes.',
    badExample: 'const config = {\n  apiKey: "sk-live-abcdefghij1234567890",\n};',
    goodExample: 'const config = {\n  apiKey: process.env.API_KEY,\n};',
    remediation: 'move the credential to an environment variable or secrets manager and rotate the exposed value',
    authority: 'https://cwe.mitre.org/data/definitions/798.html',
    externalAuthority: 'https://cwe.mitre.org/data/definitions/798.html',
  },
  {
    id: 'parse/fail-open-cast',
    family: 'parse',
    slug: 'fail-open-cast',
    severity: 'suggestion',
    confidence: 'medium',
    applies: '.rs, .ts, .tsx, .mts, .cts, .js, .mjs, .py',
    summary: 'Parsing failure silently falls back to a default value.',
    why: 'Swallowing parse errors with unwrap_or_default(), silent catch blocks, or nullish casts hides malformed input and causes silent misconfiguration.',
    badExample: 'pub fn load(s: &str) -> Config {\n    let cfg: Config = serde_json::from_str(s).unwrap_or_default();\n    cfg\n}',
    goodExample: 'pub fn load(s: &str) -> anyhow::Result<Config> {\n    Ok(serde_json::from_str(s)?)\n}',
    remediation: 'handle the parse failure explicitly (propagate, reject, or log) instead of silently defaulting',
    authority: `${SITE_URL}/rules/parse/fail-open-cast`,
  },
  {
    id: 'parse/unknown-to-permissive',
    family: 'parse',
    slug: 'unknown-to-permissive',
    severity: 'warning',
    confidence: 'medium',
    applies: '.rs, .ts, .tsx, .mts, .cts, .js, .mjs, .py',
    summary: 'Unknown or unrecognized input maps to an enabled or live state.',
    why: 'Fallback arms (_ => true, default: return true) near a parse or validation call fail open when schemas drift.',
    badExample: 'function isEnabled(raw: string): boolean {\n  const mode = JSON.parse(raw);\n  switch (mode) {\n    case "strict": return true;\n    default: return true;\n  }\n}',
    goodExample: 'function isEnabled(raw: string): boolean {\n  const mode = JSON.parse(raw);\n  switch (mode) {\n    case "strict": return true;\n    default: return false;\n  }\n}',
    remediation: 'handle the parse failure explicitly (propagate, reject, or log) instead of silently defaulting',
    authority: `${SITE_URL}/rules/parse/unknown-to-permissive`,
  },
  {
    id: 'num/percent-bounds',
    family: 'num',
    slug: 'percent-bounds',
    severity: 'suggestion',
    confidence: 'certain',
    applies: '.rs, .ts, .js, .sol',
    summary: 'Percent, basis-points, or rate value outside valid bounds.',
    why: 'Confusing 0.05 (5%) with 5 or 500 bps causes 100x fee, slippage, or rate-limit bugs. Basis points above 10000 are reported as `issue`.',
    badExample: 'pub fn fee_cap() -> i64 {\n    let max_fee_bps = 15_000;\n    max_fee_bps\n}',
    goodExample: 'pub fn fee_cap() -> i64 {\n    let max_fee_bps = 500;\n    max_fee_bps\n}',
    remediation: 'check the units and bounds of the constant; see the linked authority',
    authority: `${SITE_URL}/rules/num/percent-bounds`,
  },
  {
    id: 'num/constant-order-of-magnitude',
    family: 'num',
    slug: 'constant-order-of-magnitude',
    severity: 'warning',
    confidence: 'medium',
    applies: '.rs, .ts, .js, .sol',
    summary: 'Integer literal near wei/decimals context has a suspicious magnitude.',
    why: 'Constants <= 10^8 or >= 10^24 within 3 lines of wei/gwei/decimals/eth/ether declarations often indicate wrong token-decimal scaling.',
    badExample: 'uint8 public decimals = 18;\nuint256 public gasFloor = 5000000;',
    goodExample: 'uint8 public decimals = 18;\nuint256 public gasFloor = 5_000_000_000_000_000;',
    remediation: 'check the units and bounds of the constant; see the linked authority',
    authority: `${SITE_URL}/rules/num/constant-order-of-magnitude`,
  },
];

export const CLI_COMMANDS = [
  {
    command: 'furet review [REFERENCE]',
    description: 'Review a git diff (Layer 0 rules + optional Layer 1 Clef 2 decision model); defaults to the working tree. --base alone diffs BASE...HEAD; REFERENCE requires --base (diffs BASE...REFERENCE); --staged conflicts with --base and REFERENCE.',
    flags: [
      '--base <BASE>',
      '--staged',
      '--fail-on <info|suggestion|warning|issue>',
      '--output <text|json|sarif>',
      '--no-model',
      '--policy <PATH>',
      '--record',
      '--no-suppress',
    ],
  },
  {
    command: 'furet scan [PATH]',
    description: 'Scan a file tree with deterministic Layer 0 rules (gitignore-aware via git ls-files inside git repos; skips .git, node_modules, target, .venv outside); defaults to current directory.',
    flags: [
      '--fail-on <info|suggestion|warning|issue>',
      '--exclude <PATTERN>',
      '--output <text|json|sarif>',
    ],
  },
  {
    command: 'furet policy validate',
    description: 'Validate the policy file and print the effective configuration as JSON (warnings on stderr).',
    flags: ['--policy <PATH>'],
  },
  {
    command: 'furet rules list',
    description: 'List all registered Layer 0 rules with id, severity, confidence, description, and authority metadata.',
    flags: [],
  },
];

export const EXIT_CODES = [
  { code: '0', meaning: 'Clean or approve verdict with no findings at or above --fail-on.' },
  { code: '1', meaning: 'Findings at or above --fail-on, or verdict is request_changes or needs_human (Layer 1 model answers are advisory and never gate).' },
  { code: '2', meaning: 'CLI usage, policy, or runtime/environment error, including REFERENCE without --base, --staged with --base or REFERENCE, an invalid furet.toml, or a corrupt furet-suppress.toml on review or scan.' },
];

export const RISK_AREAS = [
  { area: 'money', priority: 1, description: 'Exact tokens in changed paths or added lines: pay, payment(s), payout(s), charge, refund, wei, billing, invoice, stripe, ledger.' },
  { area: 'auth', priority: 2, description: 'Exact tokens in changed paths or added lines: auth, oauth, jwt, rbac, acl, credential(s), session(s).' },
  { area: 'ci', priority: 3, description: 'Changed paths starting with .github/workflows/.' },
  { area: 'data', priority: 4, description: 'Path tokens: migration(s), schema(s), database, or .sql files.' },
  { area: 'none', priority: 5, description: 'Default low-risk surface when no higher risk area matches.' },
];

export const POLICY_TOML_EXAMPLE = `[policy]
version = 1

[gate]
fail_on = ["issue"]

[risk]
money = { verdict = "request_changes", min_severity = "warning" }
auth  = { verdict = "request_changes", min_severity = "warning" }`;

export const ENVIRONMENTS_TOML_EXAMPLE = `[environments]
protected = ["production", "staging"]`;

export const SUPPRESS_TOML_EXAMPLE = `[[findings]]
fingerprint = "a1b2c3d4e5f60718"
reason = "Reviewed legacy workflow; tracked in #142"`;

// Prose shared by the Astro pages and the Markdown renderers (inline code in backticks).
export const POLICY_LOAD_ORDER =
  'Load order: `--policy <PATH>` > repo-root `furet.toml` > built-in defaults (no merge). The defaults are `fail_on = ["issue"]`, and `request_changes` for `money` and `auth` findings at `warning` or above; those two `[risk]` rules stay unless a file redefines them.';

export const ENVIRONMENTS_NOTE =
  'A missing or empty `[environments]` table is a no-op; a wrong type or unknown key exits `2`.';

export const SUPPRESS_NOTES = [
  'Record accepted findings at the repo root with `furet review --record` (16-hex-char FNV-1a `fingerprint` + optional `reason`). Pass `--no-suppress` to ignore suppressions; a corrupt file fails both `review` and `scan` with exit `2`, an unknown top-level key warns on stderr and is ignored, and a whole-repo `furet scan` (no `--exclude`) reports stale fingerprints on stderr.',
  '`sec/hardcoded-secret` findings are never recorded or suppressed: remove the secret and rotate it.',
  'On pull requests, `furet-suppress.toml` and `furet.toml` are read from the PR head, so a PR could suppress its own findings or loosen the policy. In CI, pass `--no-suppress` and an explicit `--fail-on`, and protect both files with CODEOWNERS.',
];

export const LAYER1_REDACTION =
  'Redaction is best-effort, not a privacy boundary: Layer 0 secret patterns and PEM private-key blocks become `[redacted]`, but secrets the patterns miss (JSON-embedded, unquoted YAML, `.env` values) are sent verbatim. Pass `--no-model` for sensitive repos.';

export const LAYER1_DEGRADE =
  'Missing keys, `--no-model`, no findings, a timeout, or a malformed answer degrade to Layer 0 only and keep every finding; the text report header reads `decision layer: skipped (no key)`, `skipped (--no-model)`, `skipped (no findings)`, or `failed (<reason>)` (a failure also warns on stderr).';

export const CI_NOTE =
  'No furet GitHub Action ships; download the release binary, verify its `.sha256` sidecar, and run `furet review` in a plain step. Set `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` as step `env` to enable Layer 1 (keyless by default).';

export const REPORT_CONTRACT =
  '`review --output json` adds `layer`, `verdict`, `risk_area`, and `layer1` (`status: "ran"|"failed"|"skipped"`, `rejected_drops`); `needs_human` appears when Layer 1 ran and `suppressed` when `> 0`; `input_tokens` and `min_margin` appear when Layer 1 recorded them. SARIF emits `runs[0].properties.layer1Status` and `rejectedDrops`, plus `suppressed` when `> 0`.';

// Mirrors the furet.sh README "Run in CI" workflow.
export const CI_SARIF_SNIPPET = `name: furet review
on:
  pull_request:
permissions: {}
jobs:
  review:
    runs-on: ubuntu-26.04-arm
    permissions:
      contents: read
      security-events: write # upload-sarif
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
          fetch-depth: 0
      - name: furet review
        env:
          VERSION: ${VERSION}
          BASE: origin/\${{ github.base_ref }}
        run: |
          asset="furet-\${VERSION}-aarch64-unknown-linux-gnu.tar.gz"
          url="https://github.com/clouatre-labs/furet.sh/releases/download/v\${VERSION}/\${asset}"
          (cd "$RUNNER_TEMP" && curl -fsSLO "$url" && curl -fsSLO "$url.sha256" \\
            && sha256sum -c "$asset.sha256" && tar -xzf "$asset")
          "$RUNNER_TEMP/furet-aarch64-unknown-linux-gnu/furet" review --base "$BASE" \\
            --no-suppress --fail-on warning --output sarif > furet.sarif
      - uses: github/codeql-action/upload-sarif@536ab0cf61cdc964bbc218ac93b5274e7c297b2c # v4.39.7
        if: always()
        with:
          sarif_file: furet.sarif`;

export const SAMPLE_REPORT_JSON = {
  schema: 'furet.report/v1',
  layer: 'deterministic',
  verdict: 'approve',
  risk_area: 'ci',
  layer1: {
    status: 'skipped',
    rejected_drops: 0,
  },
  findings: [
    {
      rule_id: 'wf/pull-request-target',
      severity: 'issue',
      confidence: 'high',
      file: '.github/workflows/ci.yml',
      line: 10,
      message:
        'workflow triggers on pull_request_target and checks out PR-head code (refs/pull/*/head or head.sha) while running build/test steps in the same untrusted context; a fork can execute arbitrary code with privileged secrets',
      remediation: 'see the linked authority for the recommended fix',
      authority: 'https://securitylab.github.com/research/github-actions-preventing-pwn-requests/',
      origin: 'rule',
    },
  ],
  summary: {
    total: 1,
    by_severity: {
      issue: 1,
    },
  },
};

export function findRuleById(id: string): RuleSpec | undefined {
  return RULES.find((r) => r.id === id);
}

export function renderRuleMarkdown(rule: RuleSpec): string {
  const lines = [
    `# ${rule.id}`,
    '',
    `- Family: \`${rule.family}\``,
    `- Severity: \`${rule.severity}\``,
    `- Confidence: \`${rule.confidence}\``,
    `- Applies to: ${rule.applies}`,
    `- Authority: ${rule.authority}`,
    '',
    '## Summary',
    '',
    rule.summary,
    '',
    '## Why It Matters',
    '',
    rule.why,
    '',
    '## Example',
    '',
    'Bad:',
    '',
    '```text',
    rule.badExample,
    '```',
    '',
    'Good:',
    '',
    '```text',
    rule.goodExample,
    '```',
    '',
    '## Remediation',
    '',
    rule.remediation,
    '',
  ];
  return lines.join('\n');
}

export function renderOverviewMarkdown(): string {
  const familyCount = Object.keys(FAMILY_DESCRIPTIONS).length;
  const familyRows = (Object.keys(FAMILY_DESCRIPTIONS) as RuleFamily[]).map((fam) => {
    const count = RULES.filter((r) => r.family === fam).length;
    return `- \`${fam}/\` (${count}): ${FAMILY_DESCRIPTIONS[fam].description}`;
  });
  return [
    `# furet.sh (furet-cli v${VERSION})`,
    '',
    'Stop asking a chatbot to be a linter.',
    '',
    `furet.sh is a local-first deterministic code review CLI in Rust (Apache-2.0, Rust ${MSRV}+ / edition ${RUST_EDITION}).`,
    `Layer 0 runs ${RULES.length} keyless offline rules across ${familyCount} families over git diffs and file trees.`,
    'Layer 1 optionally runs one Clef 2 decision-model call via Cloudflare Workers AI (BYOK) and degrades cleanly to Layer 0 without keys; its answers are advisory and never change the findings or the verdict.',
    '',
    '## Install',
    '',
    '```sh',
    INSTALL_COMMANDS.homebrew,
    INSTALL_COMMANDS.cargo,
    '```',
    '',
    '## Quickstart',
    '',
    '```sh',
    'furet review --base main',
    'furet scan --output sarif',
    '```',
    '',
    `## Layer 0 Families (${RULES.length} rules)`,
    '',
    ...familyRows,
    '',
    '## Sample Report (`furet.report/v1`)',
    '',
    '```json',
    JSON.stringify(SAMPLE_REPORT_JSON, null, 2),
    '```',
    '',
    '## Links',
    '',
    `- Repository: ${REPO_URL}`,
    `- Rules: ${SITE_URL}/rules`,
    `- Policy: ${SITE_URL}/policy`,
    `- CLI: ${SITE_URL}/cli`,
    `- Skill: ${SITE_URL}/skill.md`,
    `- llms.txt: ${SITE_URL}/llms.txt`,
    `- llms-full.txt: ${SITE_URL}/llms-full.txt`,
    `- MCP: ${SITE_URL}/mcp`,
    `- WebMCP: ${SITE_URL}/.well-known/webmcp.json`,
    '',
  ].join('\n');
}

export function renderRulesIndexMarkdown(): string {
  const familyCount = Object.keys(FAMILY_DESCRIPTIONS).length;
  const lines = [
    '# furet.sh Layer 0 Rules',
    '',
    `Version: ${VERSION} (${RULES.length} rules across ${familyCount} families)`,
    '',
  ];
  for (const fam of Object.keys(FAMILY_DESCRIPTIONS) as RuleFamily[]) {
    const info = FAMILY_DESCRIPTIONS[fam];
    lines.push(`## ${info.title} (\`${fam}/\`)`, '', info.description, '');
    for (const rule of RULES.filter((r) => r.family === fam)) {
      lines.push(`### ${rule.id}`, '');
      lines.push(`- Severity: \`${rule.severity}\` | Confidence: \`${rule.confidence}\``);
      lines.push(`- Summary: ${rule.summary}`);
      lines.push(`- Remediation: ${rule.remediation}`);
      lines.push(`- Details: ${SITE_URL}/rules/${rule.family}/${rule.slug}`);
      lines.push('');
    }
  }
  return lines.join('\n');
}

export function renderPolicyMarkdown(): string {
  const riskRows = RISK_AREAS.map((r) => `- \`${r.area}\` (priority ${r.priority}): ${r.description}`);
  return [
    '# Policy & Layer 1 Configuration',
    '',
    'Policy-as-code via `furet.toml` sets the fail-on severity and per-`risk_area` verdict rules; `risk_area` precedence (`money > auth > ci > data > none`) is built in.',
    POLICY_LOAD_ORDER,
    '',
    '## Example `furet.toml`',
    '',
    '```toml',
    POLICY_TOML_EXAMPLE,
    '```',
    '',
    '## Protected Environments (furet.toml `[environments]`)',
    '',
    '```toml',
    ENVIRONMENTS_TOML_EXAMPLE,
    '```',
    '',
    `Used by \`wf/env-mismatch\`. ${ENVIRONMENTS_NOTE}`,
    '',
    '## Acceptance Tracking (`furet-suppress.toml`)',
    '',
    ...SUPPRESS_NOTES.flatMap((note) => [note, '']),
    '```toml',
    SUPPRESS_TOML_EXAMPLE,
    '```',
    '',
    '## Deterministic Risk Areas',
    '',
    ...riskRows,
    '',
    '## Layer 1 (Optional Clef 2)',
    '',
    '- Requires `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` environment variables (unless `--no-model` is set), and runs only when Layer 0 leaves findings to judge.',
    '- Single request to `@cf/cloudflare/clef-2` with the findings and each file\'s path, hunk headers, and added lines, capped at 4 KiB/file and 32 KiB total, 10s hard timeout, zero retries.',
    `- ${LAYER1_REDACTION}`,
    '- Retention is governed by Cloudflare\'s Workers AI data usage policy (https://developers.cloudflare.com/workers-ai/platform/data-usage/), which states zero data retention for standard inference requests; furet does not control it.',
    '- Returns `needs_human` and per-finding `keep` / `drop` / `escalate` verdicts; Layer 1 is advisory — the model\'s answers are displayed and recorded but never change the findings or the verdict, so the model can never block the run (the verdict comes only from the deterministic `[risk]` rules).',
    `- ${LAYER1_DEGRADE}`,
    '',
  ].join('\n');
}

export function renderCliMarkdown(): string {
  const lines = [
    '# furet CLI Reference',
    '',
    `Binary: \`furet\` (crate \`furet-cli\` v${VERSION}, Rust ${MSRV}+ / edition ${RUST_EDITION})`,
    '',
    '## Subcommands',
    '',
  ];
  for (const cmd of CLI_COMMANDS) {
    lines.push(`### \`${cmd.command}\``);
    lines.push('');
    lines.push(cmd.description);
    if (cmd.flags.length > 0) {
      lines.push('');
      lines.push('Flags: ' + cmd.flags.map((f) => `\`${f}\``).join(', '));
    }
    lines.push('');
  }
  lines.push('## Exit Codes', '');
  for (const exit of EXIT_CODES) {
    lines.push(`- \`${exit.code}\`: ${exit.meaning}`);
  }
  lines.push('');
  lines.push(
    '## GitHub Actions (SARIF)',
    '',
    CI_NOTE,
    '',
    '```yaml',
    CI_SARIF_SNIPPET,
    '```',
    '',
  );
  lines.push('## Report Contract (`furet.report/v1`)', '');
  lines.push(REPORT_CONTRACT, '');
  lines.push('```json', JSON.stringify(SAMPLE_REPORT_JSON, null, 2), '```', '');
  return lines.join('\n');
}

export function renderSkillMarkdown(): string {
  return [
    '---',
    'name: furet-review',
    'description: Run deterministic local-first code review with furet and self-repair findings from furet.report/v1 JSON.',
    '---',
    '',
    '# furet.sh Agent Skill',
    '',
    'Use `furet` to catch deterministic CI, security, parsing, numeric, and hygiene defects locally before opening a pull request.',
    '',
    '## 1. Install or Verify',
    '',
    '```sh',
    'command -v furet || brew install clouatre-labs/tap/furet || cargo install furet-cli',
    `# prebuilt binaries: ${REPO_URL}/releases`,
    '```',
    '',
    '## 2. Run Machine-Readable Review',
    '',
    '```sh',
    'furet review --base main --no-model --output json',
    '```',
    '',
    '- Exit `0`: clean or approved.',
    '- Exit `1`: findings at or above `--fail-on` (or `request_changes` / `needs_human`).',
    '- Exit `2`: CLI usage, policy, or runtime error.',
    '',
    '## 3. Self-Repair Loop',
    '',
    '1. Parse `findings[]` in the `furet.report/v1` JSON output.',
    '2. Inspect `rule_id`, `file`, `line`, `message`, `remediation`, and `authority`.',
    '3. Apply the minimal fix at `file:line`, commit it (`--base` diffs `main...HEAD`, so uncommitted edits are not reviewed), and re-run `furet review --base main --no-model --output json` until exit code `0`.',
    '',
  ].join('\n');
}

export type DocTopic = 'overview' | 'cli' | 'policy' | 'schema' | 'skill';

export function getDocByTopic(topic: DocTopic): string {
  switch (topic) {
    case 'overview':
      return renderOverviewMarkdown();
    case 'cli':
      return renderCliMarkdown();
    case 'policy':
      return renderPolicyMarkdown();
    case 'schema':
      return JSON.stringify(SAMPLE_REPORT_JSON, null, 2);
    case 'skill':
      return renderSkillMarkdown();
  }
}
