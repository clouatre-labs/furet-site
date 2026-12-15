# hygiene/generated-file

- Family: `hygiene`
- Severity: `info`
- Confidence: `high`
- Applies to: Paths matching .min.js, .min.css, .pb.go, _pb2.py, .generated.swift, .g.cs, or lockfiles
- Authority: https://furet.sh/rules/hygiene/generated-file

## Summary

Path matches a generated-code pattern.

## Why It Matters

Generated files bloat diffs and should be distinguishable from hand-authored logic during review.

## Example

Bad:

```text
dist/bundle.min.js
```

Good:

```text
Keep generated outputs marked or excluded from manual review noise.
```

## Remediation

no action needed; generated files are reported for transparency
