// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

import {
  RULES,
  SITE_URL,
  VERSION,
  findRuleById,
  getDocByTopic,
  type DocTopic,
  type RuleFamily,
} from '../data/furet.ts';
import { applyStandardHeaders } from '../lib/headers.ts';

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

const VALID_TOPICS = new Set<DocTopic>(['overview', 'cli', 'policy', 'schema', 'skill']);
const VALID_FAMILIES = new Set<RuleFamily>(['hygiene', 'wf', 'sec', 'parse', 'num']);

const MCP_TOOLS = [
  {
    name: 'list_rules',
    description: 'List furet.sh Layer 0 deterministic rules, optionally filtered by family.',
    inputSchema: {
      type: 'object',
      properties: {
        family: {
          type: 'string',
          enum: ['hygiene', 'wf', 'sec', 'parse', 'num'],
          description: 'Optional rule family filter.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_rule',
    description: 'Get full documentation, example, and remediation for a furet.sh rule ID.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Rule ID such as wf/pull-request-target' },
      },
      required: ['id'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_doc',
    description: 'Get furet.sh documentation by topic (overview, cli, policy, schema, skill).',
    inputSchema: {
      type: 'object',
      properties: {
        topic: {
          type: 'string',
          enum: ['overview', 'cli', 'policy', 'schema', 'skill'],
        },
      },
      required: ['topic'],
      additionalProperties: false,
    },
  },
];

function corsHeaders(): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Protocol-Version',
  };
}

function jsonRpcResponse(id: string | number | null, result: unknown, status = 200): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...corsHeaders(),
  });
  applyStandardHeaders(headers, false);
  return new Response(JSON.stringify({ jsonrpc: '2.0', id, result }), { status, headers });
}

function jsonRpcError(id: string | number | null, code: number, message: string, status = 200): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...corsHeaders(),
  });
  applyStandardHeaders(headers, false);
  return new Response(JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } }), { status, headers });
}

function callTool(name: string, args: Record<string, unknown>): { content: Array<{ type: 'text'; text: string }>; isError?: boolean } {
  if (name === 'list_rules') {
    const rawFamily = typeof args.family === 'string' ? args.family.trim() : '';
    if (rawFamily && !VALID_FAMILIES.has(rawFamily as RuleFamily)) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Unknown family: ${rawFamily}` }],
      };
    }
    const items = rawFamily ? RULES.filter((r) => r.family === rawFamily) : RULES;
    const payload = items.map((r) => ({
      id: r.id,
      family: r.family,
      severity: r.severity,
      confidence: r.confidence,
      summary: r.summary,
      url: `${SITE_URL}/rules/${r.family}/${r.slug}`,
    }));
    return { content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }] };
  }

  if (name === 'get_rule') {
    const id = typeof args.id === 'string' ? args.id.trim() : '';
    const rule = id ? findRuleById(id) : undefined;
    if (!rule) {
      return { isError: true, content: [{ type: 'text', text: `Unknown rule: ${id || '(empty)'}` }] };
    }
    return { content: [{ type: 'text', text: JSON.stringify(rule, null, 2) }] };
  }

  if (name === 'get_doc') {
    const topic = typeof args.topic === 'string' ? (args.topic.trim() as DocTopic) : ('' as DocTopic);
    if (!VALID_TOPICS.has(topic)) {
      return { isError: true, content: [{ type: 'text', text: `Unknown topic: ${topic}` }] };
    }
    return { content: [{ type: 'text', text: getDocByTopic(topic) }] };
  }

  return { isError: true, content: [{ type: 'text', text: `Unknown tool: ${name}` }] };
}

export async function handleMcp(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') {
    const headers = new Headers(corsHeaders());
    applyStandardHeaders(headers, false);
    return new Response(null, { status: 204, headers });
  }

  if (request.method === 'GET' || request.method === 'HEAD') {
    const accept = (request.headers.get('Accept') ?? '').toLowerCase();
    if (!accept.includes('application/json') && !accept.includes('text/event-stream')) {
      const headers = new Headers({ Location: '/' });
      applyStandardHeaders(headers, false);
      return new Response(null, { status: 302, headers });
    }
    const headers = new Headers({ Allow: 'POST, OPTIONS', 'Content-Type': 'application/json; charset=utf-8' });
    applyStandardHeaders(headers, false);
    return new Response(JSON.stringify({ error: 'Method Not Allowed; use POST /mcp' }), {
      status: 405,
      headers,
    });
  }

  if (request.method !== 'POST') {
    return new Response(null, { status: 405, headers: { Allow: 'POST, OPTIONS' } });
  }

  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return jsonRpcError(null, -32700, 'Parse error', 400);
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return jsonRpcError(null, -32600, 'Invalid Request', 400);
  }

  const body = parsed as JsonRpcRequest;
  const id = body.id ?? null;
  const method = body.method;

  if (method === 'initialize') {
    return jsonRpcResponse(id, {
      protocolVersion: '2025-03-26',
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: 'furet.sh', version: VERSION },
    });
  }

  if (method === 'notifications/initialized') {
    return new Response(null, { status: 202, headers: corsHeaders() });
  }

  if (method === 'tools/list') {
    return jsonRpcResponse(id, { tools: MCP_TOOLS });
  }

  if (method === 'tools/call') {
    const params =
      typeof body.params === 'object' && body.params !== null && !Array.isArray(body.params)
        ? body.params
        : null;
    if (!params) {
      return jsonRpcError(id, -32602, 'Invalid params', 400);
    }
    const name = typeof params.name === 'string' ? params.name : '';
    const args = (typeof params.arguments === 'object' && params.arguments !== null && !Array.isArray(params.arguments)
      ? params.arguments
      : {}) as Record<string, unknown>;
    return jsonRpcResponse(id, callTool(name, args));
  }

  return jsonRpcError(id, -32601, `Method not found: ${String(method)}`);
}
