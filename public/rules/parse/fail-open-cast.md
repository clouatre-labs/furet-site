# parse/fail-open-cast

- Family: `parse`
- Severity: `suggestion`
- Confidence: `medium`
- Applies to: .rs, .ts, .mts, .cts, .js, .mjs
- Authority: https://furet.sh/rules/parse/fail-open-cast

## Summary

Parsing failure silently falls back to a default value.

## Why It Matters

Swallowing parse errors with unwrap_or_default(), silent catch blocks, or nullish casts hides malformed input and causes silent misconfiguration.

## Example

Bad:

```text
pub fn load(s: &str) -> Config {
    let cfg: Config = serde_json::from_str(s).unwrap_or_default();
    cfg
}
```

Good:

```text
pub fn load(s: &str) -> anyhow::Result<Config> {
    Ok(serde_json::from_str(s)?)
}
```

## Remediation

handle the parse failure explicitly (propagate, reject, or log) instead of silently defaulting
