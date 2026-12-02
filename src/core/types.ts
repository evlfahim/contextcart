export type ItemType = 'file' | 'error' | 'prompt' | 'decision';

export interface Provenance {
  source: string;
  sessionId: string;
  capturedAt: string;
  tool?: string;
}

export interface BaseItem {
  id: string;
  type: ItemType;
  title: string;
  content: string;
  tags: string[];
  provenance: Provenance;
  createdAt: string;
  updatedAt: string;
}

export interface FileItem extends BaseItem {
  type: 'file';
  path: string;
  language?: string;
  sizeBytes?: number;
}

export interface ErrorItem extends BaseItem {
  type: 'error';
  message: string;
  stack?: string;
  exitCode?: number;
}

export interface PromptItem extends BaseItem {
  type: 'prompt';
  model?: string;
  role?: 'user' | 'assistant' | 'system';
}

export interface DecisionItem extends BaseItem {
  type: 'decision';
  rationale?: string;
  alternatives?: string[];
}

export type ContextItem = FileItem | ErrorItem | PromptItem | DecisionItem;

export interface Bundle {
  id: string;
  name: string;
  description?: string;
  itemIds: string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  provenance: Provenance;
}

export const ITEM_TYPES: readonly ItemType[] = ['file', 'error', 'prompt', 'decision'];

export function isItemType(value: unknown): value is ItemType {
  return typeof value === 'string' && (ITEM_TYPES as readonly string[]).includes(value);
}

export function validateItem(item: unknown): item is ContextItem {
  if (typeof item !== 'object' || item === null) return false;
  const it = item as Record<string, unknown>;
  if (typeof it.id !== 'string' || !it.id) return false;
  if (!isItemType(it.type)) return false;
  if (typeof it.title !== 'string') return false;
  if (typeof it.content !== 'string') return false;
  if (!Array.isArray(it.tags) || !it.tags.every((t) => typeof t === 'string')) return false;
  const p = it.provenance as Record<string, unknown> | undefined;
  if (typeof p !== 'object' || p === null) return false;
  if (typeof p.source !== 'string' || typeof p.sessionId !== 'string' || typeof p.capturedAt !== 'string') return false;
  if (typeof it.createdAt !== 'string' || typeof it.updatedAt !== 'string') return false;
  if (it.type === 'file' && typeof it.path !== 'string') return false;
  if (it.type === 'error' && typeof it.message !== 'string') return false;
  return true;
}

export function validateBundle(bundle: unknown): bundle is Bundle {
  if (typeof bundle !== 'object' || bundle === null) return false;
  const b = bundle as Record<string, unknown>;
  if (typeof b.id !== 'string' || !b.id) return false;
  if (typeof b.name !== 'string' || !b.name) return false;
  if (!Array.isArray(b.itemIds) || !b.itemIds.every((i) => typeof i === 'string')) return false;
  if (typeof b.version !== 'number' || !Number.isInteger(b.version) || b.version < 1) return false;
  if (typeof b.createdAt !== 'string' || typeof b.updatedAt !== 'string') return false;
  const p = b.provenance as Record<string, unknown> | undefined;
  if (typeof p !== 'object' || p === null) return false;
  if (typeof p.source !== 'string' || typeof p.sessionId !== 'string' || typeof p.capturedAt !== 'string') return false;
  return true;
}
