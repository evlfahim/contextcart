import type { Bundle, ContextItem } from '../core/index.js';
import { validateBundle, validateItem } from '../core/index.js';
import type { Storage } from '../core/index.js';

const KEY = 'contextcart.data.v1';

interface BrowserData {
  items: ContextItem[];
  bundles: Bundle[];
}

function load(): BrowserData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { items: [], bundles: [] };
    const parsed = JSON.parse(raw) as Partial<BrowserData>;
    return {
      items: Array.isArray(parsed.items) ? parsed.items.filter(validateItem) : [],
      bundles: Array.isArray(parsed.bundles) ? parsed.bundles.filter(validateBundle) : [],
    };
  } catch {
    return { items: [], bundles: [] };
  }
}

function save(data: BrowserData): void {
  localStorage.setItem(KEY, JSON.stringify(data));
}

export class BrowserStorage implements Storage {
  async addItem(item: ContextItem): Promise<ContextItem> {
    if (!validateItem(item)) throw new Error('Invalid item');
    const data = load();
    if (data.items.some((i) => i.id === item.id)) throw new Error(`Item ${item.id} already exists`);
    data.items.push(item);
    save(data);
    return item;
  }

  async listItems(filter?: { type?: string; tag?: string; sessionId?: string; query?: string }): Promise<ContextItem[]> {
    const data = load();
    return data.items.filter((i) => {
      if (filter?.type && i.type !== filter.type) return false;
      if (filter?.tag && !i.tags.includes(filter.tag)) return false;
      if (filter?.sessionId && i.provenance.sessionId !== filter.sessionId) return false;
      if (filter?.query) {
        const q = filter.query.toLowerCase();
        const hay = `${i.title} ${i.content} ${i.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  async getItem(id: string): Promise<ContextItem | undefined> {
    return load().items.find((i) => i.id === id);
  }

  async updateItem(id: string, patch: Partial<ContextItem>): Promise<ContextItem> {
    const data = load();
    const idx = data.items.findIndex((i) => i.id === id);
    if (idx === -1) throw new Error(`Item ${id} not found`);
    const updated = { ...data.items[idx], ...patch, id, updatedAt: new Date().toISOString() } as ContextItem;
    if (!validateItem(updated)) throw new Error('Invalid item after update');
    data.items[idx] = updated;
    save(data);
    return updated;
  }

  async deleteItem(id: string): Promise<boolean> {
    const data = load();
    const before = data.items.length;
    data.items = data.items.filter((i) => i.id !== id);
    if (data.items.length === before) return false;
    data.bundles = data.bundles.map((b) => ({ ...b, itemIds: b.itemIds.filter((x) => x !== id) }));
    save(data);
    return true;
  }

  async addBundle(bundle: Bundle): Promise<Bundle> {
    if (!validateBundle(bundle)) throw new Error('Invalid bundle');
    const data = load();
    if (data.bundles.some((b) => b.id === bundle.id)) throw new Error(`Bundle ${bundle.id} already exists`);
    data.bundles.push(bundle);
    save(data);
    return bundle;
  }

  async listBundles(): Promise<Bundle[]> {
    return load().bundles;
  }

  async getBundle(id: string): Promise<Bundle | undefined> {
    return load().bundles.find((b) => b.id === id);
  }

  async updateBundle(id: string, patch: Partial<Bundle>): Promise<Bundle> {
    const data = load();
    const idx = data.bundles.findIndex((b) => b.id === id);
    if (idx === -1) throw new Error(`Bundle ${id} not found`);
    const updated = { ...data.bundles[idx], ...patch, id, updatedAt: new Date().toISOString() } as Bundle;
    if (!validateBundle(updated)) throw new Error('Invalid bundle after update');
    data.bundles[idx] = updated;
    save(data);
    return updated;
  }

  async deleteBundle(id: string): Promise<boolean> {
    const data = load();
    const before = data.bundles.length;
    data.bundles = data.bundles.filter((b) => b.id !== id);
    if (data.bundles.length === before) return false;
    save(data);
    return true;
  }
}
