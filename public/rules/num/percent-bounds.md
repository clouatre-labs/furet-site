# num/percent-bounds

- Family: `num`
- Severity: `issue`
- Confidence: `certain`
- Applies to: .rs, .ts, .js, .sol
- Authority: https://furet.sh/rules/num/percent-bounds

## Summary

Percent, basis-points, or rate value outside valid bounds.

## Why It Matters

Confusing 0.05 (5%) with 5 or 500 bps causes 100x fee, slippage, or rate-limit bugs.

## Example

Bad:

```text
pub fn fee_cap() -> i64 {
    let max_fee_bps = 15_000;
    max_fee_bps
}
```

Good:

```text
pub fn fee_cap() -> i64 {
    let max_fee_bps = 500;
    max_fee_bps
}
```

## Remediation

check the units and bounds of the constant; see the linked authority
