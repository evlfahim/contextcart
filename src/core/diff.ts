import type { Bundle, ContextItem } from './types.js';
import type { Storage } from './storage.js';

export interface BundleDiff {
  base: Bundle;
  target: Bundle;
  added: ContextItem[];
  removed: ContextItem[];
  unchanged: ContextItem[];
  addedCount: number;
  removedCount: number;
  unchangedCount: number;
}

export function diffBundles(base: Bundle, target: Bundle, baseItems: ContextItem[], targetItems: ContextItem[]): BundleDiff {
  const baseMap = new Map(baseItems.map((i) => [i.id, i]));
  const targetMap = new Map(targetItems.map((i) => [i.id, i]));
  const added: ContextItem[] = [];
  const removed: ContextItem[] = [];
  const unchanged: ContextItem[] = [];
  for (const item of targetItems) {
    if (!baseMap.has(item.id)) added.push(item);
    else unchanged.push(item);
  }
  for (const item of baseItems) {
    if (!targetMap.has(item.id)) removed.push(item);
  }
  return {
    base,
    target,
    added,
    removed,
    unchanged,
    addedCount: added.length,
    removedCount: removed.length,
    unchangedCount: unchanged.length,
  };
}

export class DiffService {
  constructor(private readonly storage: Storage) {}

  private async itemsFor(bundle: Bundle): Promise<ContextItem[]> {
    const items: ContextItem[] = [];
    for (const id of bundle.itemIds) {
      const it = await this.storage.getItem(id);
      if (it) items.push(it);
    }
    return items;
  }

  async compare(baseId: string, targetId: string): Promise<BundleDiff> {
    const base = await this.storage.getBundle(baseId);
    const target = await this.storage.getBundle(targetId);
    if (!base) throw new Error(`Bundle ${baseId} not found`);
    if (!target) throw new Error(`Bundle ${targetId} not found`);
    const [baseItems, targetItems] = await Promise.all([this.itemsFor(base), this.itemsFor(target)]);
    return diffBundles(base, target, baseItems, targetItems);
  }
}
