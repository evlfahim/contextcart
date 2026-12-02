import type { Bundle, ContextItem } from './types.js';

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

export const EMPTY_STORAGE_DATA: StorageData = { items: [], bundles: [] };

