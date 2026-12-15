# parse/unknown-to-permissive

- Family: `parse`
- Severity: `warning`
- Confidence: `medium`
- Applies to: .rs, .ts, .mts, .cts, .js, .mjs
- Authority: https://furet.sh/rules/parse/unknown-to-permissive

## Summary

Unknown or unrecognized input maps to an enabled or live state.

## Why It Matters

Fallback arms (_ => true, default: return true) near a parse or validation call fail open when schemas drift.

## Example

Bad:

```text
function isEnabled(raw: string): boolean {
  const mode = JSON.parse(raw);
  switch (mode) {
    case "strict": return true;
    default: return true;
  }
}
```

Good:

```text
function isEnabled(raw: string): boolean {
  const mode = JSON.parse(raw);
  switch (mode) {
    case "strict": return true;
    default: return false;
  }
}
```

## Remediation

handle the parse failure explicitly (propagate, reject, or log) instead of silently defaulting
