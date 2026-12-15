# num/constant-order-of-magnitude

- Family: `num`
- Severity: `warning`
- Confidence: `medium`
- Applies to: .rs, .ts, .js, .sol
- Authority: https://furet.sh/rules/num/constant-order-of-magnitude

## Summary

Integer literal near wei/decimals context has a suspicious magnitude.

## Why It Matters

Constants <= 10^8 or >= 10^24 within 3 lines of wei/gwei/decimals/eth/ether declarations often indicate wrong token-decimal scaling.

## Example

Bad:

```text
uint8 public decimals = 18;
uint256 public gasFloor = 5000000;
```

Good:

```text
uint8 public decimals = 18;
uint256 public gasFloor = 5_000_000_000_000_000;
```

## Remediation

check the units and bounds of the constant; see the linked authority
