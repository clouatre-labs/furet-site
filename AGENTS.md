# AGENTS.md

## Project overview

`clouatre-labs/furet-site` is the website and agent-ready documentation for [furet.sh](https://furet.sh) (`clouatre-labs/furet.sh`, crate `furet-cli`). It builds static HTML + Markdown twins with Astro 7 (`output: 'static'`, `build.format: 'file'`) and serves them via Cloudflare Workers Static Assets (`src/worker.ts`), with `Accept: text/markdown` negotiation, `/llms.txt`, `/llms-full.txt`, `/skill.md`, stateless read-only `POST /mcp`, and feature-detected `document.modelContext` WebMCP.

## Stack & Commands

```bash
# install: bun install
# dev:     bun run dev
# check:   bun run check
# test:    bun run test
# sync:    bun run verify-sync
# build:   bun run build
# lint:    actionlint && zizmor --min-severity medium .github/workflows && bunx markdownlint-cli2 '**/*.md' && uvx reuse lint
```

## Standards

- GPG sign and DCO sign-off every commit: `git commit -S --signoff -m "type(scope): subject"`.
- Branch from `origin/main`, squash-merge via PR after `CI Result` and `DCO` pass.
- Treat all repositories as public: no secrets, API keys, credentials, or PII.
- Add REUSE SPDX headers (`SPDX-License-Identifier`, `SPDX-FileCopyrightText`) to new source files.
- Pin all GitHub Actions and reusable workflows to full commit SHAs; validate with `actionlint` and `zizmor --min-severity medium`.
- Runner policy: private repos run every job on `oci-arm` only; public repos use `ubuntu-26.04-arm` only.
- Add new check jobs to `CI Result`'s `needs` in `.github/workflows/ci.yml`.
- Keep `src/data/furet.ts` in sync with `clouatre-labs/furet.sh` (`Cargo.toml`, `src/rules/`, `docs/SPEC.md`).

## Testing

- One happy path and one edge case per behavior; AAA pattern (Arrange, Act, Assert).

## Do not

- Add dependencies without justification in the PR description.
- Edit generated files in `public/` directly; edit `src/data/furet.ts`, `src/lib/headers.ts`, or `scripts/generate-static.ts` instead.

## Read before editing

- `CONTRIBUTING.md`: commits, branches, PR flow.
- `docs/REPO-STANDARDS.md`: repo-specific artifacts; shared baseline in `clouatre-labs/.github`.

## Issues and pull requests

Before writing an issue or PR body, run `gh repo view --json issueTemplates,pullRequestTemplates` and fill in every heading of the matching template. Templates are inherited from [clouatre-labs/.github](https://github.com/clouatre-labs/.github), so this repo has no copies.
