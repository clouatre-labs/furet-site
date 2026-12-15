# auth.md

furet.sh is a fully public read-only documentation site for the furet CLI. No credentials are
required. Agents may access all content directly at https://furet.sh without registration.

## Discovery

OAuth metadata endpoints are published for agent discovery:

- Authorization server metadata: https://furet.sh/.well-known/oauth-authorization-server
- Protected resource metadata: https://furet.sh/.well-known/oauth-protected-resource

## Registration

No registration is required to access this site. There is no sign-up flow, no account creation
step, and no credential to obtain. Follow these steps:

Step 1: No registration required. Skip any account or sign-up flow entirely.

Step 2: Send an ordinary unauthenticated HTTP request. For example:

```
GET https://furet.sh/ HTTP/1.1
Host: furet.sh

```

The request carries no Authorization header and returns HTTP 200. No token, session, or cookie
is ever issued, and there is no token endpoint, no revocation endpoint, and no introspection
endpoint because no tokens are created.

Step 3: Read any resource directly. All pages, the machine-readable index at
https://furet.sh/llms.txt, and every discovery endpoint below are openly readable without prior
registration.

The supported identity types and credential types are listed below.

identity_types_supported: anonymous

register_uri: https://furet.sh/.well-known/agent-auth.json

claim_uri: https://furet.sh/.well-known/agent-auth.json

Anonymous access does not require a token, session, or credential of any kind. All resources
are openly readable. Agents may read all content without any prior registration step.

credential_types_supported: none

No credential is issued, stored, or exchanged. The only stateful endpoint is POST /mcp, which
is stateless MCP Streamable HTTP and free to call.

## AI-Optimized Content

- Machine-readable index: https://furet.sh/llms.txt
- Full content index: https://furet.sh/llms-full.txt
- Agent skill: https://furet.sh/skill.md
- Agent notes: https://furet.sh/agents.txt
- API catalog: https://furet.sh/.well-known/api-catalog
- MCP server: https://furet.sh/.well-known/mcp.json
