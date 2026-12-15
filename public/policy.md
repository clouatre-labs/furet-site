# Policy & Layer 1 Configuration

Policy-is-code via `furet.toml` defines gating thresholds and deterministic `risk_area` precedence (`money > auth > ci > data > none`).
Load order: `--policy <PATH>` > repo-root `furet.toml` > built-in defaults (no merge).

## Example `furet.toml`

```toml
[policy]
version = 1

[gate]
fail_on = ["issue"]
needs_human_threshold = 0.65

[risk]
money = { verdict = "request_changes", min_severity = "warning" }
auth  = { verdict = "request_changes", min_severity = "warning" }
```

## Protected Environments (`.furet/environments.toml`)

```toml
protected = ["production", "staging"]
```

## Layer 1 (Optional Clef 2)

- Requires `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` environment variables.
- Single request to `@cf/cloudflare/clef-2`, 10s hard timeout, zero retries, secret redaction before send.
- Missing keys, `--no-model`, or timeouts degrade cleanly to Layer 0 only.
