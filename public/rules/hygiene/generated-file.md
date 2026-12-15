# hygiene/generated-file

- Family: `hygiene`
- Severity: `info`
- Confidence: `certain`
- Authority: https://furet.sh/rules/hygiene/generated-file

## Summary

Path matches a generated-code pattern.

## Why It Matters

Generated files bloat diffs and should be distinguishable from hand-authored logic during review.

## Example

Bad:

```text
src/proto/generated_pb.rs
```

Good:

```text
Keep generated outputs marked or excluded from manual review noise.
```

## Remediation

No action needed; generated files are reported for transparency.
