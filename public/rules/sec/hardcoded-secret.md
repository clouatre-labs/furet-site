# sec/hardcoded-secret

- Family: `sec`
- Severity: `issue`
- Confidence: `high`
- Applies to: All non-test, non-fixture files
- Authority: https://cwe.mitre.org/data/definitions/798.html

## Summary

Hardcoded credential (API key, password, or token) detected.

## Why It Matters

Committed secrets persist in git history and are harvested within seconds of pushing to public or shared remotes.

## Example

Bad:

```text
const config = {
  apiKey: "sk-live-abcdefghij1234567890",
};
```

Good:

```text
const config = {
  apiKey: process.env.API_KEY,
};
```

## Remediation

move the credential to an environment variable or secrets manager and rotate the exposed value
