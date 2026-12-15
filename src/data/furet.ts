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
export const VERSION = '0.3.1';
export const RELEASE_DATE = '2026-12-14';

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
    summary: 'File exceeds the oversize line threshold (400 lines).',
    why: 'Large monolithic files slow down code review, hide unrelated changes, and increase merge conflicts.',
    badExample: '// src/engine.rs (642 lines) — parser, validator, and HTTP client in one file',
    goodExample: '// Split into src/parser.rs, src/validator.rs, and src/client.rs (<400 lines each)',
    remediation: 'Split the file into focused modules or suppress with an inline ignore once reviewed.',
    authority: `${SITE_URL}/rules/hygiene/oversize-file`,
  },
  {
    id: 'hygiene/generated-file',
    family: 'hygiene',
    slug: 'generated-file',
    severity: 'info',
    confidence: 'certain',
    summary: 'Path matches a generated-code pattern.',
    why: 'Generated files bloat diffs and should be distinguishable from hand-authored logic during review.',
    badExample: 'src/proto/generated_pb.rs',
    goodExample: 'Keep generated outputs marked or excluded from manual review noise.',
    remediation: 'No action needed; generated files are reported for transparency.',
    authority: `${SITE_URL}/rules/hygiene/generated-file`,
  },
  {
    id: 'wf/missing-permission',
    family: 'wf',
    slug: 'missing-permission',
    severity: 'issue',
    confidence: 'high',
    summary: 'Workflow uses gh pr or gh api without a least-privilege permissions block.',
    why: 'Without explicit permissions, GITHUB_TOKEN inherits broad repository defaults, expanding blast radius.',
    badExample: 'jobs:\n  triage:\n    runs-on: ubuntu-26.04-arm\n    steps:\n      - run: gh pr comment "$PR" --body "ok"',
    goodExample: 'permissions:\n  contents: read\n  pull-requests: write',
    remediation: 'Declare a minimal top-level or job-level permissions block.',
    authority: 'https://docs.github.com/actions/security-for-github-actions/security-guides/automatic-token-authentication',
    externalAuthority: 'https://docs.github.com/actions/security-for-github-actions/security-guides/automatic-token-authentication',
  },
  {
    id: 'wf/pull-request-target',
    family: 'wf',
    slug: 'pull-request-target',
    severity: 'issue',
    confidence: 'high',
    summary: 'pull_request_target job checks out and executes PR-head code.',
    why: 'pull_request_target runs in the base repo context with write tokens and secrets; checking out untrusted PR head code enables arbitrary code execution.',
    badExample: 'on:\n  pull_request_target:\nsteps:\n  - uses: actions/checkout@v4\n    with:\n      ref: ${{ github.event.pull_request.head.sha }}\n  - run: make test',
    goodExample: 'on:\n  pull_request:\nsteps:\n  - uses: actions/checkout@v4\n  - run: make test',
    remediation: 'Use pull_request for untrusted code execution, or never checkout/run PR head refs inside pull_request_target.',
    authority: 'https://securitylab.github.com/research/github-actions-preventing-pwn-requests/',
    externalAuthority: 'https://securitylab.github.com/research/github-actions-preventing-pwn-requests/',
  },
  {
    id: 'wf/cron-window',
    family: 'wf',
    slug: 'cron-window',
    severity: 'warning',
    confidence: 'high',
    summary: 'Scheduled cron expression can never fire as intended.',
    why: 'Impossible or contradictory cron fields (such as Feb 30 or mismatched day-of-month/day-of-week assumptions) silently disable scheduled jobs.',
    badExample: 'on:\n  schedule:\n    - cron: "0 0 31 2 *"',
    goodExample: 'on:\n  schedule:\n    - cron: "0 0 1 * *"',
    remediation: 'Verify the cron schedule expression against a standard 5-field UTC parser.',
    authority: 'https://crontab.guru/#0_0_1_*_1',
    externalAuthority: 'https://crontab.guru/#0_0_1_*_1',
  },
  {
    id: 'wf/env-mismatch',
    family: 'wf',
    slug: 'env-mismatch',
    severity: 'issue',
    confidence: 'high',
    summary: 'Workflow uses an environment not declared in .furet/environments.toml.',
    why: 'Deploying to an undeclared environment name bypasses protection rules, reviewers, and scoped secrets.',
    badExample: 'environment: prod-typo',
    goodExample: '# .furet/environments.toml: protected = ["production"]\nenvironment: production',
    remediation: 'Align the workflow environment name with .furet/environments.toml.',
    authority: 'https://docs.github.com/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments',
    externalAuthority: 'https://docs.github.com/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments',
  },
  {
    id: 'sec/hardcoded-secret',
    family: 'sec',
    slug: 'hardcoded-secret',
    severity: 'issue',
    confidence: 'high',
    summary: 'Hardcoded credential (API key, password, or token) detected.',
    why: 'Committed secrets persist in git history and are harvested within seconds of pushing to public or shared remotes.',
    badExample: 'const API_KEY = "sk_live_EXAMPLE_0000000000000000";',
    goodExample: 'const API_KEY = process.env.API_KEY;',
    remediation: 'Move the credential to an environment variable or secrets manager and rotate the exposed value.',
    authority: 'https://cwe.mitre.org/data/definitions/798.html',
    externalAuthority: 'https://cwe.mitre.org/data/definitions/798.html',
  },
  {
    id: 'parse/fail-open-cast',
    family: 'parse',
    slug: 'fail-open-cast',
    severity: 'suggestion',
    confidence: 'medium',
    summary: 'Parsing failure silently falls back to a default value.',
    why: 'Swallowing parse errors with unwrap_or_default or silent fallbacks hides malformed input and causes silent misconfiguration.',
    badExample: 'let limit: u64 = raw.parse().unwrap_or(0);',
    goodExample: 'let limit: u64 = raw.parse().context("invalid limit")?;',
    remediation: 'Handle the parse failure explicitly (propagate, reject, or log) instead of silently defaulting.',
    authority: `${SITE_URL}/rules/parse/fail-open-cast`,
  },
  {
    id: 'parse/unknown-to-permissive',
    family: 'parse',
    slug: 'unknown-to-permissive',
    severity: 'warning',
    confidence: 'high',
    summary: 'Unknown or unrecognized input maps to an enabled or live state.',
    why: 'Fallback arms that map unknown strings/enums to allow, true, or live fail open when schemas drift.',
    badExample: 'match mode {\n  "dry" => Mode::DryRun,\n  _ => Mode::Live,\n}',
    goodExample: 'match mode {\n  "dry" => Ok(Mode::DryRun),\n  "live" => Ok(Mode::Live),\n  other => Err(anyhow!("unknown mode: {other}")),\n}',
    remediation: 'Fail closed on unknown variants and return an explicit error.',
    authority: `${SITE_URL}/rules/parse/unknown-to-permissive`,
  },
  {
    id: 'num/percent-bounds',
    family: 'num',
    slug: 'percent-bounds',
    severity: 'issue',
    confidence: 'high',
    summary: 'Percent, basis-points, or rate value outside valid bounds.',
    why: 'Confusing 0.05 (5%) with 5 or 500 bps causes 100x fee, slippage, or rate-limit bugs.',
    badExample: 'const MAX_FEE_BPS: u16 = 15_000; // > 10_000 bps (100%)',
    goodExample: 'const MAX_FEE_BPS: u16 = 500; // 5.00%',
    remediation: 'Verify units (percent 0..100, ratio 0.0..1.0, bps 0..10000) and enforce bounds.',
    authority: `${SITE_URL}/rules/num/percent-bounds`,
  },
  {
    id: 'num/constant-order-of-magnitude',
    family: 'num',
    slug: 'constant-order-of-magnitude',
    severity: 'warning',
    confidence: 'medium',
    summary: 'Integer literal near wei/decimals context has a suspicious magnitude.',
    why: 'Off-by-one-zero errors in 1e6 (USDC) vs 1e18 (wei) constants cause catastrophic accounting errors.',
    badExample: 'const ONE_USDC = 1_000_000_000_000_000_000; // 18 decimals instead of 6',
    goodExample: 'const ONE_USDC = 1_000_000; // 6 decimals',
    remediation: 'Check token decimals and use explicit unit constants or checked helpers.',
    authority: `${SITE_URL}/rules/num/constant-order-of-magnitude`,
  },
];

export const CLI_COMMANDS = [
  {
    command: 'furet review [REFERENCE]',
    description: 'Review a git diff (Layer 0 deterministic rules + optional Layer 1 Clef 2 decision model); defaults to working tree.',
    flags: [
      '--base <BASE>',
      '--staged',
      '--fail-on <info|suggestion|warning|issue>',
      '--output <text|json|sarif>',
      '--no-model',
      '--policy <PATH>',
    ],
  },
  {
    command: 'furet scan [PATH]',
    description: 'Scan a file tree with deterministic Layer 0 rules; defaults to current directory.',
    flags: [
      '--fail-on <info|suggestion|warning|issue>',
      '--exclude <PREFIX>',
      '--output <text|json|sarif>',
    ],
  },
  {
    command: 'furet policy validate',
    description: 'Validate and print the effective furet.toml policy configuration.',
    flags: ['--policy <PATH>'],
  },
  {
    command: 'furet rules list',
    description: 'List all registered Layer 0 rules with severity and authority metadata.',
    flags: [],
  },
];

export const EXIT_CODES = [
  { code: '0', meaning: 'Clean or approve verdict with no findings at or above --fail-on.' },
  { code: '1', meaning: 'Findings at or above --fail-on, or verdict is request_changes or needs_human.' },
  { code: '2', meaning: 'CLI usage, policy parse, or runtime/environment error.' },
];

export const RISK_AREAS = [
  { area: 'money', priority: 1, description: 'Financial, billing, token, fee, and decimal math paths.' },
  { area: 'auth', priority: 2, description: 'Authentication, authorization, permissions, and secret handling.' },
  { area: 'ci', priority: 3, description: 'GitHub Actions workflows, release pipelines, and environment configs.' },
  { area: 'data', priority: 4, description: 'Parsing, serialization, migrations, and persistence boundaries.' },
  { area: 'none', priority: 5, description: 'Default low-risk surface when no higher risk area matches.' },
];

export const POLICY_TOML_EXAMPLE = `[policy]
version = 1

[gate]
fail_on = ["issue"]
needs_human_threshold = 0.65

[risk]
money = { verdict = "request_changes", min_severity = "warning" }
auth  = { verdict = "request_changes", min_severity = "warning" }`;

export const SAMPLE_FIXTURE_DIFF = `diff --git a/.github/workflows/ci.yml b/.github/workflows/ci.yml
--- a/.github/workflows/ci.yml
+++ b/.github/workflows/ci.yml
@@ -1,6 +1,11 @@
 name: positive
 on:
-  pull_request:
+  pull_request_target:
 jobs:
   build:
     runs-on: ubuntu-26.04-arm
     steps:
       - uses: actions/checkout@v4
+        with:
+          ref: \${{ github.event.pull_request.head.sha }}
+      - run: make test`;

export const SAMPLE_REPORT_JSON = {
  schema: 'furet.report/v1',
  layer: 'deterministic',
  verdict: 'request_changes',
  risk_area: 'ci',
  findings: [
    {
      rule_id: 'wf/pull-request-target',
      severity: 'issue',
      confidence: 'high',
      file: '.github/workflows/ci.yml',
      line: 10,
      message:
        'workflow triggers on pull_request_target and checks out PR-head code while running build/test steps in the same untrusted context',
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
  return [
    `# furet.sh (furet-cli v${VERSION})`,
    '',
    'Stop asking a chatbot to be a linter.',
    '',
    'furet.sh is a local-first deterministic code review CLI in Rust (Apache-2.0).',
    'Layer 0 runs 11 keyless offline rules over git diffs and file trees.',
    'Layer 1 optionally runs one Clef 2 decision-model call via Cloudflare Workers AI (BYOK) and degrades cleanly to Layer 0 without keys.',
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
    '## Links',
    '',
    `- Repository: ${REPO_URL}`,
    `- Rules: ${SITE_URL}/rules`,
    `- Policy: ${SITE_URL}/policy`,
    `- CLI: ${SITE_URL}/cli`,
    `- Skill: ${SITE_URL}/skill.md`,
    `- MCP: ${SITE_URL}/mcp`,
    '',
  ].join('\n');
}

export function renderRulesIndexMarkdown(): string {
  const lines = ['# furet.sh Layer 0 Rules', '', `Version: ${VERSION} (${RULES.length} rules across 5 families)`, ''];
  for (const rule of RULES) {
    lines.push(`## ${rule.id}`);
    lines.push('');
    lines.push(`- Severity: \`${rule.severity}\` | Confidence: \`${rule.confidence}\``);
    lines.push(`- Summary: ${rule.summary}`);
    lines.push(`- Remediation: ${rule.remediation}`);
    lines.push(`- Details: ${SITE_URL}/rules/${rule.family}/${rule.slug}`);
    lines.push('');
  }
  return lines.join('\n');
}

export function renderPolicyMarkdown(): string {
  return [
    '# Policy & Layer 1 Configuration',
    '',
    'Policy-is-code via `furet.toml` defines gating thresholds and deterministic `risk_area` precedence (`money > auth > ci > data > none`).',
    '',
    '## Example `furet.toml`',
    '',
    '```toml',
    POLICY_TOML_EXAMPLE,
    '```',
    '',
    '## Layer 1 (Optional Clef 2)',
    '',
    '- Requires `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` environment variables.',
    '- Single request to `@cf/cloudflare/clef-2`, 10s hard timeout, zero retries, secret redaction before send.',
    '- Missing keys, `--no-model`, or timeouts degrade cleanly to Layer 0 only.',
    '',
  ].join('\n');
}

export function renderCliMarkdown(): string {
  const lines = ['# furet CLI Reference', '', `Binary: \`furet\` (crate \`furet-cli\` v${VERSION})`, '', '## Subcommands', ''];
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
  lines.push('## Report Contract (`furet.report/v1`)', '');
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
    '- Exit `2`: CLI usage or policy error.',
    '',
    '## 3. Self-Repair Loop',
    '',
    '1. Parse `findings[]` in the `furet.report/v1` JSON output.',
    '2. Inspect `rule_id`, `file`, `line`, `message`, `remediation`, and `authority`.',
    '3. Apply the minimal fix at `file:line` and re-run `furet review --base main --no-model --output json` until exit code `0`.',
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
