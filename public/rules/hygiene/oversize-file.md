# hygiene/oversize-file

- Family: `hygiene`
- Severity: `suggestion`
- Confidence: `certain`
- Applies to: All non-generated files (> 400 lines)
- Authority: https://furet.sh/rules/hygiene/oversize-file

## Summary

File exceeds the oversize line threshold (400 lines).

## Why It Matters

Large monolithic files slow down code review, hide unrelated changes, and increase merge conflicts.

## Example

Bad:

```text
// src/engine.rs (401+ lines) — parser, validator, and HTTP client in one file
```

Good:

```text
// Split into src/parser.rs, src/validator.rs, and src/client.rs (<= 400 lines each)
```

## Remediation

split the file or suppress with an inline ignore once reviewed (threshold: 400 lines)
