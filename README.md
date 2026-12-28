# furet-site

Official website and agent-ready documentation for [furet.sh](https://furet.sh) (`furet-cli`), a local-first deterministic code review CLI in Rust.

## Stack

- **Framework:** Astro 7 (pure static output, `build.format: 'file'`)
- **Runtime & Deploy:** Cloudflare Workers Static Assets (`wrangler.toml`) + thin Worker (`src/worker.ts`)
- **Agentic Surfaces:**
  - `Accept: text/markdown` content negotiation with static `.md` twins and `Vary: Accept`
  - `/llms.txt`, `/llms-full.txt`, and `/skill.md` generated from `src/data/furet.ts`
  - Stateless Streamable HTTP `POST /mcp` (`list_rules`, `get_rule`, `get_doc`) + `/.well-known/mcp.json`
  - Feature-detected `document.modelContext` WebMCP (`lookup_rule`, `generate_ci_snippet`) + `/.well-known/webmcp.json`

## Development

```sh
bun install
bun run dev
bun run check
bun run test
bun run verify-sync
bun run build
```

## Agentic surface policy

The agent surfaces above are frozen: kept working and synced with `furet-cli` releases, but no new agent-surface features are added until the tool sees real external adoption (see clouatre-labs/furet.sh#124). Contributions in that area should start with an issue demonstrating usage.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md): Conventional Commits, GPG signature, DCO sign-off, and REUSE SPDX headers on new source files.
