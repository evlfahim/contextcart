import type { Bundle, ContextItem } from './types.js';
import type { JsonStorage } from './storage.js';

export interface BundleExport {
  bundle: Bundle;
  items: ContextItem[];
  json: string;
  markdown: string;
}

function itemBody(item: ContextItem): string {
  const lines: string[] = [];
  switch (item.type) {
    case 'file':
      lines.push(`**Path:** \`${item.path}\``);
      if (item.language) lines.push(`**Language:** ${item.language}`);
      if (item.sizeBytes !== undefined) lines.push(`**Size:** ${item.sizeBytes} bytes`);
      break;
    case 'error':
      lines.push(`**Message:** ${item.message}`);
      if (item.exitCode !== undefined) lines.push(`**Exit code:** ${item.exitCode}`);
      if (item.stack) lines.push(`**Stack:**\n\n\`\`\`\n${item.stack}\n\`\`\``);
      break;
    case 'prompt':
      if (item.model) lines.push(`**Model:** ${item.model}`);
      if (item.role) lines.push(`**Role:** ${item.role}`);
      break;
    case 'decision':
      if (item.rationale) lines.push(`**Rationale:** ${item.rationale}`);
      if (item.alternatives?.length) lines.push(`**Alternatives:**\n${item.alternatives.map((a) => `- ${a}`).join('\n')}`);
      break;
  }
  return lines.join('\n\n');
}

export function buildBundleJson(bundle: Bundle, items: ContextItem[]): string {
  const counts: Record<string, number> = {};
  for (const it of items) counts[it.type] = (counts[it.type] ?? 0) + 1;
  const payload = {
    bundle: {
      id: bundle.id,
      name: bundle.name,
      description: bundle.description,
      version: bundle.version,
      createdAt: bundle.createdAt,
      updatedAt: bundle.updatedAt,
      provenance: bundle.provenance,
      itemIds: bundle.itemIds,
    },
    metadata: {
      exportedAt: new Date().toISOString(),
      itemCount: items.length,
      countsByType: counts,
      tags: [...new Set(items.flatMap((i) => i.tags))].sort(),
    },
    items,
  };
  return JSON.stringify(payload, null, 2);
}

export function buildBundleMarkdown(bundle: Bundle, items: ContextItem[]): string {
  const counts: Record<string, number> = {};
  for (const it of items) counts[it.type] = (counts[it.type] ?? 0) + 1;
  const tags = [...new Set(items.flatMap((i) => i.tags))].sort();
  const out: string[] = [];
  out.push(`# ${bundle.name}`);
  out.push('');
  if (bundle.description) {
    out.push(bundle.description);
    out.push('');
  }
  out.push('## Bundle metadata');
  out.push('');
  out.push(`- **ID:** \`${bundle.id}\``);
  out.push(`- **Version:** ${bundle.version}`);
  out.push(`- **Created:** ${bundle.createdAt}`);
  out.push(`- **Updated:** ${bundle.updatedAt}`);
  out.push(`- **Source:** ${bundle.provenance.source}`);
  out.push(`- **Session:** ${bundle.provenance.sessionId}`);
  if (bundle.provenance.tool) out.push(`- **Tool:** ${bundle.provenance.tool}`);
  out.push(`- **Items:** ${items.length} (${Object.entries(counts).map(([t, n]) => `${t}: ${n}`).join(', ') || 'none'})`);
  if (tags.length) out.push(`- **Tags:** ${tags.map((t) => `\`${t}\``).join(', ')}`);
  out.push('');
  out.push('## Items');
  out.push('');
  if (items.length === 0) {
    out.push('_No items in this bundle._');
    out.push('');
  }
  for (const item of items) {
    out.push(`### [${item.type.toUpperCase()}] ${item.title}`);
    out.push('');
    out.push(`- **ID:** \`${item.id}\`  |  **Captured:** ${item.provenance.capturedAt}  |  **Source:** ${item.provenance.source}`);
    if (item.tags.length) out.push(`- **Tags:** ${item.tags.map((t) => `\`${t}\``).join(', ')}`);
    const body = itemBody(item);
    if (body) {
      out.push('');
      out.push(body);
    }
    out.push('');
    out.push('**Content:**');
    out.push('');
    out.push('```');
    out.push(item.content);
    out.push('```');
    out.push('');
  }
  return out.join('\n');
}

export class ExportService {
  constructor(private readonly storage: JsonStorage) {}

  async exportBundle(bundleId: string): Promise<BundleExport> {
    const bundle = await this.storage.getBundle(bundleId);
    if (!bundle) throw new Error(`Bundle ${bundleId} not found`);
    const items: ContextItem[] = [];
    for (const id of bundle.itemIds) {
      const it = await this.storage.getItem(id);
      if (it) items.push(it);
    }
    return {
      bundle,
      items,
      json: buildBundleJson(bundle, items),
      markdown: buildBundleMarkdown(bundle, items),
    };
  }
}
