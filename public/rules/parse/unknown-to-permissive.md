# parse/unknown-to-permissive

- Family: `parse`
- Severity: `warning`
- Confidence: `high`
- Authority: https://furet.sh/rules/parse/unknown-to-permissive

## Summary

Unknown or unrecognized input maps to an enabled or live state.

## Why It Matters

Fallback arms that map unknown strings/enums to allow, true, or live fail open when schemas drift.

## Example

Bad:

```text
match mode {
  "dry" => Mode::DryRun,
  _ => Mode::Live,
}
```

Good:

```text
match mode {
  "dry" => Ok(Mode::DryRun),
  "live" => Ok(Mode::Live),
  other => Err(anyhow!("unknown mode: {other}")),
}
```

## Remediation

Fail closed on unknown variants and return an explicit error.
