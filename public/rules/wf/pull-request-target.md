# wf/pull-request-target

- Family: `wf`
- Severity: `issue`
- Confidence: `high`
- Applies to: .github/workflows/*.yml, .github/workflows/*.yaml
- Authority: https://securitylab.github.com/research/github-actions-preventing-pwn-requests/

## Summary

pull_request_target job checks out and executes PR-head code.

## Why It Matters

pull_request_target runs in the base repo context with write tokens and secrets; checking out untrusted PR head code enables arbitrary code execution.

## Example

Bad:

```text
name: positive
on:
  pull_request_target:
jobs:
  build:
    runs-on: ubuntu-26.04-arm
    steps:
      - uses: actions/checkout@v4
        with:
          ref: ${{ github.event.pull_request.head.sha }}
      - run: make test
```

Good:

```text
on:
  pull_request:
steps:
  - uses: actions/checkout@v4
  - run: make test
```

## Remediation

see the linked authority for the recommended fix
