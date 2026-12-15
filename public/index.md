# furet.sh (furet-cli v0.3.1)

Stop asking a chatbot to be a linter.

furet.sh is a local-first deterministic code review CLI in Rust (Apache-2.0).
Layer 0 runs 11 keyless offline rules over git diffs and file trees.
Layer 1 optionally runs one Clef 2 decision-model call via Cloudflare Workers AI (BYOK) and degrades cleanly to Layer 0 without keys.

## Install

```sh
brew install clouatre-labs/tap/furet
cargo install furet-cli
```

## Quickstart

```sh
furet review --base main
furet scan --output sarif
```

## Links

- Repository: https://github.com/clouatre-labs/furet.sh
- Rules: https://furet.sh/rules
- Policy: https://furet.sh/policy
- CLI: https://furet.sh/cli
- Skill: https://furet.sh/skill.md
- MCP: https://furet.sh/mcp
