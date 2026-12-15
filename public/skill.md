---
name: furet-review
description: Run deterministic local-first code review with furet and self-repair findings from furet.report/v1 JSON.
---

# furet.sh Agent Skill

Use `furet` to catch deterministic CI, security, parsing, numeric, and hygiene defects locally before opening a pull request.

## 1. Install or Verify

```sh
command -v furet || brew install clouatre-labs/tap/furet || cargo install furet-cli
```

## 2. Run Machine-Readable Review

```sh
furet review --base main --no-model --output json
```

- Exit `0`: clean or approved.
- Exit `1`: findings at or above `--fail-on` (or `request_changes` / `needs_human`).
- Exit `2`: CLI usage or policy error.

## 3. Self-Repair Loop

1. Parse `findings[]` in the `furet.report/v1` JSON output.
2. Inspect `rule_id`, `file`, `line`, `message`, `remediation`, and `authority`.
3. Apply the minimal fix at `file:line` and re-run `furet review --base main --no-model --output json` until exit code `0`.
