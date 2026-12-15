# hygiene/oversize-file

- Family: `hygiene`
- Severity: `suggestion`
- Confidence: `certain`
- Authority: https://furet.sh/rules/hygiene/oversize-file

## Summary

File exceeds the oversize line threshold (400 lines).

## Why It Matters

Large monolithic files slow down code review, hide unrelated changes, and increase merge conflicts.

## Example

Bad:

```text
// src/engine.rs (642 lines) — parser, validator, and HTTP client in one file
```

Good:

```text
// Split into src/parser.rs, src/validator.rs, and src/client.rs (<400 lines each)
```

## Remediation

Split the file into focused modules or suppress with an inline ignore once reviewed.
