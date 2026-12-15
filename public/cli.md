# furet CLI Reference

Binary: `furet` (crate `furet-cli` v0.3.1)

## Subcommands

### `furet review [REFERENCE]`

Review a git diff (Layer 0 rules + optional Layer 1 Clef 2 decision model); defaults to working tree unless --base or --staged is passed.

Flags: `--base <BASE>`, `--staged`, `--fail-on <info|suggestion|warning|issue>`, `--output <text|json|sarif>`, `--no-model`, `--policy <PATH>`

### `furet scan [PATH]`

Scan a file tree with deterministic Layer 0 rules (skips .git, node_modules, target, .venv); defaults to current directory.

Flags: `--fail-on <info|suggestion|warning|issue>`, `--exclude <PATTERN>`, `--output <text|json|sarif>`

### `furet policy validate`

Validate and print the effective furet.toml policy configuration.

Flags: `--policy <PATH>`

### `furet rules list`

List all registered Layer 0 rules with severity, confidence, override status, and authority metadata.

## Exit Codes

- `0`: Clean or approve verdict with no findings at or above --fail-on.
- `1`: Findings at or above --fail-on, or verdict is request_changes or needs_human.
- `2`: CLI usage, policy parse, or runtime/environment error.

## Report Contract (`furet.report/v1`)

```json
{
  "schema": "furet.report/v1",
  "layer": "deterministic",
  "verdict": "approve",
  "risk_area": "ci",
  "findings": [
    {
      "rule_id": "wf/pull-request-target",
      "severity": "issue",
      "confidence": "high",
      "file": ".github/workflows/ci.yml",
      "line": 10,
      "message": "workflow triggers on pull_request_target and checks out PR-head code (refs/pull/*/head or head.sha) while running build/test steps in the same untrusted context; a fork can execute arbitrary code with privileged secrets",
      "remediation": "see the linked authority for the recommended fix",
      "authority": "https://securitylab.github.com/research/github-actions-preventing-pwn-requests/",
      "origin": "rule"
    }
  ],
  "summary": {
    "total": 1,
    "by_severity": {
      "issue": 1
    }
  }
}
```
