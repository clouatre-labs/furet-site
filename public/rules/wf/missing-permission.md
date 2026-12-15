# wf/missing-permission

- Family: `wf`
- Severity: `issue`
- Confidence: `high`
- Authority: https://docs.github.com/actions/security-for-github-actions/security-guides/automatic-token-authentication

## Summary

Workflow uses gh pr or gh api without a least-privilege permissions block.

## Why It Matters

Without explicit permissions, GITHUB_TOKEN inherits broad repository defaults, expanding blast radius.

## Example

Bad:

```text
jobs:
  triage:
    runs-on: ubuntu-26.04-arm
    steps:
      - run: gh pr comment "$PR" --body "ok"
```

Good:

```text
permissions:
  contents: read
  pull-requests: write
```

## Remediation

Declare a minimal top-level or job-level permissions block.
