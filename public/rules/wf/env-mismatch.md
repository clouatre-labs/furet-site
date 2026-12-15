# wf/env-mismatch

- Family: `wf`
- Severity: `issue`
- Confidence: `certain`
- Applies to: .github/workflows/*.yml, .github/workflows/*.yaml (when .furet/environments.toml is configured)
- Authority: https://docs.github.com/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments

## Summary

Workflow uses an environment not declared in .furet/environments.toml.

## Why It Matters

Deploying to an undeclared environment name bypasses protection rules, reviewers, and scoped secrets.

## Example

Bad:

```text
environment: production  # undeclared in .furet/environments.toml
```

Good:

```text
# .furet/environments.toml: protected = ["production"]
environment: production
```

## Remediation

see the linked authority for the recommended fix
