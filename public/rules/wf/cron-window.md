# wf/cron-window

- Family: `wf`
- Severity: `warning`
- Confidence: `medium`
- Applies to: .github/workflows/*.yml, .github/workflows/*.yaml
- Authority: https://crontab.guru/#0_0_1_*_1

## Summary

Scheduled cron expression has invalid fields or sets both day-of-month and day-of-week.

## Why It Matters

Cron expressions with != 5 fields or non-wildcard day-of-month and day-of-week together (OR semantics in standard cron) rarely fire as authors expect.

## Example

Bad:

```text
on:
  schedule:
    - cron: "0 0 1 * 1"
```

Good:

```text
on:
  schedule:
    - cron: "0 0 1 * *"
```

## Remediation

see the linked authority for the recommended fix
