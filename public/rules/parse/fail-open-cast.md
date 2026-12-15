# parse/fail-open-cast

- Family: `parse`
- Severity: `suggestion`
- Confidence: `medium`
- Authority: https://furet.sh/rules/parse/fail-open-cast

## Summary

Parsing failure silently falls back to a default value.

## Why It Matters

Swallowing parse errors with unwrap_or_default or silent fallbacks hides malformed input and causes silent misconfiguration.

## Example

Bad:

```text
let limit: u64 = raw.parse().unwrap_or(0);
```

Good:

```text
let limit: u64 = raw.parse().context("invalid limit")?;
```

## Remediation

Handle the parse failure explicitly (propagate, reject, or log) instead of silently defaulting.
