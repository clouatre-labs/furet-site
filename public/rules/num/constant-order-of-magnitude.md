# num/constant-order-of-magnitude

- Family: `num`
- Severity: `warning`
- Confidence: `medium`
- Authority: https://furet.sh/rules/num/constant-order-of-magnitude

## Summary

Integer literal near wei/decimals context has a suspicious magnitude.

## Why It Matters

Off-by-one-zero errors in 1e6 (USDC) vs 1e18 (wei) constants cause catastrophic accounting errors.

## Example

Bad:

```text
const ONE_USDC = 1_000_000_000_000_000_000; // 18 decimals instead of 6
```

Good:

```text
const ONE_USDC = 1_000_000; // 6 decimals
```

## Remediation

Check token decimals and use explicit unit constants or checked helpers.
