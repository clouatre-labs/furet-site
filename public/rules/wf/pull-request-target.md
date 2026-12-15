# wf/pull-request-target

- Family: `wf`
- Severity: `issue`
- Confidence: `high`
- Authority: https://securitylab.github.com/research/github-actions-preventing-pwn-requests/

## Summary

pull_request_target job checks out and executes PR-head code.

## Why It Matters

pull_request_target runs in the base repo context with write tokens and secrets; checking out untrusted PR head code enables arbitrary code execution.

## Example

Bad:

```text
on:
  pull_request_target:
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

Use pull_request for untrusted code execution, or never checkout/run PR head refs inside pull_request_target.
