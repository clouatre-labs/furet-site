# furet.sh Layer 0 Rules

Version: 0.3.1 (11 rules across 5 families)

## hygiene/oversize-file

- Severity: `suggestion` | Confidence: `certain`
- Summary: File exceeds the oversize line threshold (400 lines).
- Remediation: Split the file into focused modules or suppress with an inline ignore once reviewed.
- Details: https://furet.sh/rules/hygiene/oversize-file

## hygiene/generated-file

- Severity: `info` | Confidence: `certain`
- Summary: Path matches a generated-code pattern.
- Remediation: No action needed; generated files are reported for transparency.
- Details: https://furet.sh/rules/hygiene/generated-file

## wf/missing-permission

- Severity: `issue` | Confidence: `high`
- Summary: Workflow uses gh pr or gh api without a least-privilege permissions block.
- Remediation: Declare a minimal top-level or job-level permissions block.
- Details: https://furet.sh/rules/wf/missing-permission

## wf/pull-request-target

- Severity: `issue` | Confidence: `high`
- Summary: pull_request_target job checks out and executes PR-head code.
- Remediation: Use pull_request for untrusted code execution, or never checkout/run PR head refs inside pull_request_target.
- Details: https://furet.sh/rules/wf/pull-request-target

## wf/cron-window

- Severity: `warning` | Confidence: `high`
- Summary: Scheduled cron expression can never fire as intended.
- Remediation: Verify the cron schedule expression against a standard 5-field UTC parser.
- Details: https://furet.sh/rules/wf/cron-window

## wf/env-mismatch

- Severity: `issue` | Confidence: `high`
- Summary: Workflow uses an environment not declared in .furet/environments.toml.
- Remediation: Align the workflow environment name with .furet/environments.toml.
- Details: https://furet.sh/rules/wf/env-mismatch

## sec/hardcoded-secret

- Severity: `issue` | Confidence: `high`
- Summary: Hardcoded credential (API key, password, or token) detected.
- Remediation: Move the credential to an environment variable or secrets manager and rotate the exposed value.
- Details: https://furet.sh/rules/sec/hardcoded-secret

## parse/fail-open-cast

- Severity: `suggestion` | Confidence: `medium`
- Summary: Parsing failure silently falls back to a default value.
- Remediation: Handle the parse failure explicitly (propagate, reject, or log) instead of silently defaulting.
- Details: https://furet.sh/rules/parse/fail-open-cast

## parse/unknown-to-permissive

- Severity: `warning` | Confidence: `high`
- Summary: Unknown or unrecognized input maps to an enabled or live state.
- Remediation: Fail closed on unknown variants and return an explicit error.
- Details: https://furet.sh/rules/parse/unknown-to-permissive

## num/percent-bounds

- Severity: `issue` | Confidence: `high`
- Summary: Percent, basis-points, or rate value outside valid bounds.
- Remediation: Verify units (percent 0..100, ratio 0.0..1.0, bps 0..10000) and enforce bounds.
- Details: https://furet.sh/rules/num/percent-bounds

## num/constant-order-of-magnitude

- Severity: `warning` | Confidence: `medium`
- Summary: Integer literal near wei/decimals context has a suspicious magnitude.
- Remediation: Check token decimals and use explicit unit constants or checked helpers.
- Details: https://furet.sh/rules/num/constant-order-of-magnitude
