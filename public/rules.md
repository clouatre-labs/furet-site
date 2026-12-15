# furet.sh Layer 0 Rules

Version: 0.3.1 (11 rules across 5 families)

## hygiene/oversize-file

- Severity: `suggestion` | Confidence: `certain`
- Summary: File exceeds the oversize line threshold (400 lines).
- Remediation: split the file or suppress with an inline ignore once reviewed (threshold: 400 lines)
- Details: https://furet.sh/rules/hygiene/oversize-file

## hygiene/generated-file

- Severity: `info` | Confidence: `high`
- Summary: Path matches a generated-code pattern.
- Remediation: no action needed; generated files are reported for transparency
- Details: https://furet.sh/rules/hygiene/generated-file

## wf/missing-permission

- Severity: `issue` | Confidence: `certain`
- Summary: Workflow uses gh pr or gh api without a least-privilege permissions block.
- Remediation: see the linked authority for the recommended fix
- Details: https://furet.sh/rules/wf/missing-permission

## wf/pull-request-target

- Severity: `issue` | Confidence: `high`
- Summary: pull_request_target job checks out and executes PR-head code.
- Remediation: see the linked authority for the recommended fix
- Details: https://furet.sh/rules/wf/pull-request-target

## wf/cron-window

- Severity: `warning` | Confidence: `medium`
- Summary: Scheduled cron expression has invalid fields or sets both day-of-month and day-of-week.
- Remediation: see the linked authority for the recommended fix
- Details: https://furet.sh/rules/wf/cron-window

## wf/env-mismatch

- Severity: `issue` | Confidence: `certain`
- Summary: Workflow uses an environment not declared in .furet/environments.toml.
- Remediation: see the linked authority for the recommended fix
- Details: https://furet.sh/rules/wf/env-mismatch

## sec/hardcoded-secret

- Severity: `issue` | Confidence: `high`
- Summary: Hardcoded credential (API key, password, or token) detected.
- Remediation: move the credential to an environment variable or secrets manager and rotate the exposed value
- Details: https://furet.sh/rules/sec/hardcoded-secret

## parse/fail-open-cast

- Severity: `suggestion` | Confidence: `medium`
- Summary: Parsing failure silently falls back to a default value.
- Remediation: handle the parse failure explicitly (propagate, reject, or log) instead of silently defaulting
- Details: https://furet.sh/rules/parse/fail-open-cast

## parse/unknown-to-permissive

- Severity: `warning` | Confidence: `medium`
- Summary: Unknown or unrecognized input maps to an enabled or live state.
- Remediation: handle the parse failure explicitly (propagate, reject, or log) instead of silently defaulting
- Details: https://furet.sh/rules/parse/unknown-to-permissive

## num/percent-bounds

- Severity: `issue` | Confidence: `certain`
- Summary: Percent, basis-points, or rate value outside valid bounds.
- Remediation: check the units and bounds of the constant; see the linked authority
- Details: https://furet.sh/rules/num/percent-bounds

## num/constant-order-of-magnitude

- Severity: `warning` | Confidence: `medium`
- Summary: Integer literal near wei/decimals context has a suspicious magnitude.
- Remediation: check the units and bounds of the constant; see the linked authority
- Details: https://furet.sh/rules/num/constant-order-of-magnitude
