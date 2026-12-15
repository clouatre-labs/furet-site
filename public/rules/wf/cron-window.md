# wf/cron-window

- Family: `wf`
- Severity: `warning`
- Confidence: `high`
- Authority: https://crontab.guru/#0_0_1_*_1

## Summary

Scheduled cron expression can never fire as intended.

## Why It Matters

Impossible or contradictory cron fields (such as Feb 30 or mismatched day-of-month/day-of-week assumptions) silently disable scheduled jobs.

## Example

Bad:

```text
on:
  schedule:
    - cron: "0 0 31 2 *"
```

Good:

```text
on:
  schedule:
    - cron: "0 0 1 * *"
```

## Remediation

Verify the cron schedule expression against a standard 5-field UTC parser.
