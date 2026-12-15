# num/percent-bounds

- Family: `num`
- Severity: `issue`
- Confidence: `high`
- Authority: https://furet.sh/rules/num/percent-bounds

## Summary

Percent, basis-points, or rate value outside valid bounds.

## Why It Matters

Confusing 0.05 (5%) with 5 or 500 bps causes 100x fee, slippage, or rate-limit bugs.

## Example

Bad:

```text
const MAX_FEE_BPS: u16 = 15_000; // > 10_000 bps (100%)
```

Good:

```text
const MAX_FEE_BPS: u16 = 500; // 5.00%
```

## Remediation

Verify units (percent 0..100, ratio 0.0..1.0, bps 0..10000) and enforce bounds.
