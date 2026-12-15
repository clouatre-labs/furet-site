# sec/hardcoded-secret

- Family: `sec`
- Severity: `issue`
- Confidence: `high`
- Authority: https://cwe.mitre.org/data/definitions/798.html

## Summary

Hardcoded credential (API key, password, or token) detected.

## Why It Matters

Committed secrets persist in git history and are harvested within seconds of pushing to public or shared remotes.

## Example

Bad:

```text
const API_KEY = "sk_live_EXAMPLE_0000000000000000";
```

Good:

```text
const API_KEY = process.env.API_KEY;
```

## Remediation

Move the credential to an environment variable or secrets manager and rotate the exposed value.
