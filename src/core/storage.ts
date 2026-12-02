import type { Bundle, ContextItem } from './types.js';
import { validateBundle, validateItem } from './types.js';

export interface Storage {
  addItem(item: ContextItem): Promise<ContextItem>;
  listItems(filter?: { type?: string; tag?: string; sessionId?: string; query?: string }): Promise<ContextItem[]>;
  getItem(id: string): Promise<ContextItem | undefined>;
  updateItem(id: string, patch: Partial<ContextItem>): Promise<ContextItem>;
  deleteItem(id: string): Promise<boolean>;
  addBundle(bundle: Bundle): Promise<Bundle>;
  listBundles(): Promise<Bundle[]>;
  getBundle(id: string): Promise<Bundle | undefined>;
  updateBundle(id: string, patch: Partial<Bundle>): Promise<Bundle>;
  deleteBundle(id: string): Promise<boolean>;
}

export interface StorageData {
  items: ContextItem[];
  bundles: Bundle[];
}

const EMPTY: StorageData = { items: [], bundles: [] };

export class JsonStorage implements Storage {
  constructor(private readonly filePath: string) {}

  private async load(): Promise<StorageData> {
    try {
      const { promises: fs } = await import('node:fs');
      const raw = await fs.readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StorageData>;
      return {
        items: Array.isArray(parsed.items) ? parsed.items.filter(validateItem) : [],
        bundles: Array.isArray(parsed.bundles) ? parsed.bundles.filter(validateBundle) : [],
      };
    } catch (err: any) {
      if (err?.code === 'ENOENT') return { ...EMPTY, items: [], bundles: [] };
      throw err;
    }
  }

  private async save(data: StorageData): Promise<void> {
    const { promises: fs } = await import('node:fs');
    const path = await import('node:path');
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(data, null, 2), 'utf8');
    await fs.rename(tmp, this.filePath);
  }

  // Items
  async addItem(item: ContextItem): Promise<ContextItem> {
    if (!validateItem(item)) throw new Error('Invalid item');
    const data = await this.load();
    if (data.items.some((i) => i.id === item.id)) throw new Error(`Item ${item.id} already exists`);
    data.items.push(item);
    await this.save(data);
    return item;
  }

  async listItems(filter?: { type?: string; tag?: string; sessionId?: string; query?: string }): Promise<ContextItem[]> {
    const data = await this.load();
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
    const data = await this.load();
    return data.items.find((i) => i.id === id);
  }

  async updateItem(id: string, patch: Partial<ContextItem>): Promise<ContextItem> {
    const data = await this.load();
    const idx = data.items.findIndex((i) => i.id === id);
    if (idx === -1) throw new Error(`Item ${id} not found`);
    const updated = { ...data.items[idx], ...patch, id, updatedAt: new Date().toISOString() } as ContextItem;
    if (!validateItem(updated)) throw new Error('Invalid item after update');
    data.items[idx] = updated;
    await this.save(data);
    return updated;
  }

  async deleteItem(id: string): Promise<boolean> {
    const data = await this.load();
    const before = data.items.length;
    data.items = data.items.filter((i) => i.id !== id);
    if (data.items.length === before) return false;
    // remove dangling references from bundles
    data.bundles = data.bundles.map((b) => ({ ...b, itemIds: b.itemIds.filter((x) => x !== id) }));
    await this.save(data);
    return true;
  }

  // Bundles
  async addBundle(bundle: Bundle): Promise<Bundle> {
    if (!validateBundle(bundle)) throw new Error('Invalid bundle');
    const data = await this.load();
    if (data.bundles.some((b) => b.id === bundle.id)) throw new Error(`Bundle ${bundle.id} already exists`);
    data.bundles.push(bundle);
    await this.save(data);
    return bundle;
  }

  async listBundles(): Promise<Bundle[]> {
    const data = await this.load();
    return data.bundles;
  }

  async getBundle(id: string): Promise<Bundle | undefined> {
    const data = await this.load();
    return data.bundles.find((b) => b.id === id);
  }

  async updateBundle(id: string, patch: Partial<Bundle>): Promise<Bundle> {
    const data = await this.load();
    const idx = data.bundles.findIndex((b) => b.id === id);
    if (idx === -1) throw new Error(`Bundle ${id} not found`);
    const updated = { ...data.bundles[idx], ...patch, id, updatedAt: new Date().toISOString() } as Bundle;
    if (!validateBundle(updated)) throw new Error('Invalid bundle after update');
    data.bundles[idx] = updated;
    await this.save(data);
    return updated;
  }

  async deleteBundle(id: string): Promise<boolean> {
    const data = await this.load();
    const before = data.bundles.length;
    data.bundles = data.bundles.filter((b) => b.id !== id);
    if (data.bundles.length === before) return false;
    await this.save(data);
    return true;
  }
}
