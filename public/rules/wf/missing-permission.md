# wf/missing-permission

- Family: `wf`
- Severity: `issue`
- Confidence: `certain`
- Applies to: .github/workflows/*.yml, .github/workflows/*.yaml
- Authority: https://docs.github.com/actions/security-for-github-actions/security-guides/automatic-token-authentication

## Summary

Workflow uses gh pr or gh api without a least-privilege permissions block.

## Why It Matters

Without explicit permissions, GITHUB_TOKEN inherits broad repository defaults, expanding blast radius.

## Example

Bad:

```text
name: positive
on: push
jobs:
  triage:
    runs-on: ubuntu-26.04-arm
    steps:
      - run: gh pr merge --auto "$PR"
```

Good:

```text
permissions:
  contents: read
  pull-requests: write
```

## Remediation

see the linked authority for the recommended fix
