// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

import { describe, expect, it } from 'bun:test';
import {
  buildAgentCard,
  buildAgentsTxt,
  buildOpenApiJson,
  buildX402Manifest,
} from '../scripts/generate-static.ts';
import { renderCloudflareHeadersFile } from '../src/lib/headers.ts';
import { SITE_URL } from '../src/data/furet.ts';

describe('buildAgentsTxt', () => {
  it('contains title, Site, Allowed actions lines and references skill.md and mcp.json', () => {
    // Arrange
    const txt = buildAgentsTxt();

    // Act
    const hasTitle = txt.includes('agentskills.io') && txt.includes('/skill.md');
    const hasSite = txt.includes('Site:');
    const hasActions = txt.includes('Allowed agent actions:');
    const hasMcp = txt.includes('/.well-known/mcp.json');

    // Assert
    expect(hasTitle).toBe(true);
    expect(hasSite).toBe(true);
    expect(hasActions).toBe(true);
    expect(hasMcp).toBe(true);
  });
});

describe('buildAgentCard', () => {
  it('parses with protocolVersion 1.0 and a skills array', () => {
    // Arrange & Act
    const card = JSON.parse(buildAgentCard());

    // Assert
    expect(card.protocolVersion === undefined || card.protocolVersion === '1.0').toBe(true);
    expect(card.supportedInterfaces[0].protocolVersion).toBe('1.0');
    expect(Array.isArray(card.skills)).toBe(true);
    expect(card.capabilities.streaming).toBe(false);
    expect(card.capabilities.pushNotifications).toBe(false);
  });

  it('url fields start with SITE_URL and description mentions MCP transport', () => {
    // Arrange
    const card = JSON.parse(buildAgentCard());

    // Act
    const urls = [card.url, card.supportedInterfaces[0].url];

    // Assert
    for (const u of urls) {
      expect(u.startsWith(SITE_URL)).toBe(true);
    }
    expect(card.supportedInterfaces[0].url).toBe(`${SITE_URL}/mcp`);
    expect(card.description.includes('MCP')).toBe(true);
    expect(card.skills[0].description.includes('MCP')).toBe(true);
  });
});

describe('buildX402Manifest', () => {
  it('has numeric x402Version 2, kind resource-server, and non-empty absolute https resources', () => {
    // Arrange & Act
    const manifest = JSON.parse(buildX402Manifest());

    // Assert
    expect(manifest.x402Version).toBe(2);
    expect(manifest.kind).toBe('resource-server');
    expect(manifest.resources.length).toBeGreaterThan(0);
    for (const r of manifest.resources) {
      expect(r.startsWith('https://')).toBe(true);
    }
  });

  it('omits fabricated settlement fields', () => {
    // Arrange
    const manifest = JSON.parse(buildX402Manifest());

    // Act & Assert
    expect('payTo' in manifest).toBe(false);
    expect('network' in manifest).toBe(false);
    expect('asset' in manifest).toBe(false);
    expect('facilitator' in manifest).toBe(false);
  });
});

describe('buildOpenApiJson', () => {
  it('parses as OpenAPI 3.1 with x-payment-info and POST /mcp', () => {
    // Arrange & Act
    const doc = JSON.parse(buildOpenApiJson());

    // Assert
    expect(doc.openapi.startsWith('3.1')).toBe(true);
    expect(doc['x-payment-info'].price.amount).toBe('0');
    expect(doc.paths['/mcp'].post).toBeDefined();
    expect(doc.paths['/skill.md'].get).toBeDefined();
    expect(doc.paths['/.well-known/mcp.json'].get).toBeDefined();
  });

  it('POST /mcp requestBody is permissive with no fabricated response schema', () => {
    // Arrange
    const doc = JSON.parse(buildOpenApiJson());
    const post = doc.paths['/mcp'].post;

    // Act
    const schema = post.requestBody.content['application/json'].schema;

    // Assert
    expect(schema.type).toBe('object');
    expect(schema.additionalProperties).toBe(true);
    expect(post.responses['200'].description).toBe('OK');
    expect(post.responses['200'].content).toBeUndefined();
  });
});

describe('renderCloudflareHeadersFile', () => {
  it('contains the x402 content-type block and new Link entries without breaking existing lines', () => {
    // Arrange
    const out = renderCloudflareHeadersFile();

    // Act
    const lines = out.split('\n');

    // Assert
    expect(lines).toContain('/.well-known/x402');
    expect(out.includes('Content-Type: application/json; charset=utf-8')).toBe(true);
    expect(out.includes('</agents.txt>; rel="agents"')).toBe(true);
    expect(out.includes('</.well-known/agent-card.json>; rel="agent-card"')).toBe(true);
    expect(out.includes('</openapi.json>; rel="service-desc"')).toBe(true);
    // existing lines preserved
    expect(lines).toContain('/llms.txt');
    expect(out.includes('</llms.txt>; rel="describedby"')).toBe(true);
    expect(out.includes('</rss.xml>; rel="alternate"; type="application/rss+xml"')).toBe(true);
  });
});
