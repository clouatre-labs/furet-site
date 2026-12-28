# Repository Standards

Org-wide methodology — runner policy, branch protection, golden workflows —
lives in the shared baseline:
[clouatre-labs/.github/docs/REPO-STANDARDS.md](https://github.com/clouatre-labs/.github/blob/main/docs/REPO-STANDARDS.md).
This file lists only this repo's specific artifacts.

## Artifacts

| Artifact | Purpose | Source |
|---|---|---|
| `.github/workflows/ci.yml` | Required check `CI Result`; calls golden `lint-commits` and `security-lint`; add language jobs here and to `ci-result`'s `needs` | golden callers |
| `.github/workflows/deploy.yml` | `wrangler deploy` on push to `main` | repo |
<<<<<<< Updated upstream
| `.github/workflows/drift-check.yml` | Daily and `furet-release` `verify-sync`; opens a drift issue on failure | repo |
=======
| `.github/workflows/drift-check.yml` | Daily and `furet-release` `verify-sync`; opens a drift issue on failure and closes it on success | repo |
>>>>>>> Stashed changes
| `.github/actionlint.yaml` | Declares `oci-arm` to `actionlint` | repo |
| `.github/instructions/pr-review.md` | PR review instructions for AI reviewers | repo |
| `REUSE.toml`, `LICENSES/Apache-2.0.txt` | REUSE 3.2 licensing; new source files carry SPDX headers | repo |
| `.github/renovate.json` | Extends org preset `local>clouatre-labs/.github//default`; no root `renovate.json` | org preset |
| `.github/zizmor.yml` | Targeted suppressions (`ref-version-mismatch`, `stale-action-refs` on `ci.yml`) with reasons | repo |
| `.commitlintrc.yml`, `.markdownlint.jsonc` | Commitlint and markdownlint rules read by golden workflows | repo |
