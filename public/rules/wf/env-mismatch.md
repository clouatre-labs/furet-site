# wf/env-mismatch

- Family: `wf`
- Severity: `issue`
- Confidence: `high`
- Authority: https://docs.github.com/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments

## Summary

Workflow uses an environment not declared in .furet/environments.toml.

## Why It Matters

Deploying to an undeclared environment name bypasses protection rules, reviewers, and scoped secrets.

## Example

Bad:

```text
environment: prod-typo
```

Good:

```text
# .furet/environments.toml: protected = ["production"]
environment: production
```

## Remediation

Align the workflow environment name with .furet/environments.toml.
