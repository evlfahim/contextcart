import type { Bundle, ContextItem, ItemType, Provenance } from './types.js';
import { validateItem } from './types.js';
import type { Storage } from './storage.js';

export interface CaptureOptions {
  sessionId: string;
  source?: string;
  tool?: string;
  tags?: string[];
  title?: string;
}

export interface AddFileOptions extends CaptureOptions {
  path: string;
  language?: string;
  sizeBytes?: number;
}
export interface AddErrorOptions extends CaptureOptions {
  message: string;
  stack?: string;
  exitCode?: number;
}
export interface AddPromptOptions extends CaptureOptions {
  model?: string;
  role?: 'user' | 'assistant' | 'system';
}
export interface AddDecisionOptions extends CaptureOptions {
  rationale?: string;
  alternatives?: string[];
}

export interface BundleOptions {
  name: string;
  description?: string;
  itemIds?: string[];
  filter?: { type?: ItemType; tag?: string; sessionId?: string; query?: string };
  sessionId: string;
  source?: string;
  tool?: string;
}

export class CaptureService {
  constructor(private readonly storage: Storage) {}

  private provenance(opts: CaptureOptions): Provenance {
    return {
      source: opts.source ?? 'capture',
      sessionId: opts.sessionId,
      capturedAt: new Date().toISOString(),
      ...(opts.tool ? { tool: opts.tool } : {}),
    };
  }

  private async add(type: ItemType, content: string, opts: CaptureOptions, extra: Record<string, unknown>): Promise<ContextItem> {
    const now = new Date().toISOString();
    const item = {
      id: crypto.randomUUID(),
      type,
      title: opts.title ?? content.slice(0, 80),
      content,
      tags: [...new Set(opts.tags ?? [])],
      provenance: this.provenance(opts),
      createdAt: now,
      updatedAt: now,
      ...extra,
    } as ContextItem;
    if (!validateItem(item)) throw new Error('Invalid captured item');
    return this.storage.addItem(item);
  }

  addFile(content: string, opts: AddFileOptions): Promise<ContextItem> {
    return this.add('file', content, opts, { path: opts.path, ...(opts.language ? { language: opts.language } : {}), ...(opts.sizeBytes !== undefined ? { sizeBytes: opts.sizeBytes } : {}) });
  }
  addError(content: string, opts: AddErrorOptions): Promise<ContextItem> {
    return this.add('error', content, opts, { message: opts.message, ...(opts.stack ? { stack: opts.stack } : {}), ...(opts.exitCode !== undefined ? { exitCode: opts.exitCode } : {}) });
  }
  addPrompt(content: string, opts: AddPromptOptions): Promise<ContextItem> {
    return this.add('prompt', content, opts, { ...(opts.model ? { model: opts.model } : {}), ...(opts.role ? { role: opts.role } : {}) });
  }
  addDecision(content: string, opts: AddDecisionOptions): Promise<ContextItem> {
    return this.add('decision', content, opts, { ...(opts.rationale ? { rationale: opts.rationale } : {}), ...(opts.alternatives ? { alternatives: opts.alternatives } : {}) });
  }

  async tagItem(id: string, tags: string[]): Promise<ContextItem> {
    const item = await this.storage.getItem(id);
    if (!item) throw new Error(`Item ${id} not found`);
    const merged = [...new Set([...item.tags, ...tags])];
    return this.storage.updateItem(id, { tags: merged });
  }

  async untagItem(id: string, tags: string[]): Promise<ContextItem> {
    const item = await this.storage.getItem(id);
    if (!item) throw new Error(`Item ${id} not found`);
    const drop = new Set(tags);
    return this.storage.updateItem(id, { tags: item.tags.filter((t) => !drop.has(t)) });
  }

  async assembleBundle(opts: BundleOptions): Promise<Bundle> {
    let itemIds = opts.itemIds;
    if (!itemIds) {
      const items = await this.storage.listItems({
        type: opts.filter?.type,
        tag: opts.filter?.tag,
        sessionId: opts.filter?.sessionId ?? opts.sessionId,
        query: opts.filter?.query,
      });
      itemIds = items.map((i) => i.id);
    }
    // verify all referenced items exist
    for (const id of itemIds) {
      const it = await this.storage.getItem(id);
      if (!it) throw new Error(`Item ${id} not found`);
    }
    const now = new Date().toISOString();
    const bundle: Bundle = {
      id: crypto.randomUUID(),
      name: opts.name,
      ...(opts.description ? { description: opts.description } : {}),
      itemIds,
      version: 1,
      createdAt: now,
      updatedAt: now,
      provenance: {
        source: opts.source ?? 'capture',
        sessionId: opts.sessionId,
        capturedAt: now,
        ...(opts.tool ? { tool: opts.tool } : {}),
      },
    };
    return this.storage.addBundle(bundle);
  }
}

export async function bumpBundleVersion(storage: import('./storage.js').Storage, id: string): Promise<import('./types.js').Bundle> {
  const bundle = await storage.getBundle(id);
  if (!bundle) throw new Error(`Bundle ${id} not found`);
  return storage.updateBundle(id, { version: bundle.version + 1, updatedAt: new Date().toISOString() });
}
