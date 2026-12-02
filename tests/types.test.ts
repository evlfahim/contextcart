import { describe, it, expect } from 'vitest';
import { validateItem, validateBundle, isItemType, type FileItem } from '../src/core/index.js';

const prov = { source: 'test', sessionId: 's1', capturedAt: new Date().toISOString() };

describe('item model', () => {
  it('validates a file item', () => {
    const item: FileItem = { id: 'i1', type: 'file', title: 't', content: 'c', tags: [], provenance: prov, createdAt: prov.capturedAt, updatedAt: prov.capturedAt, path: 'a.ts' };
    expect(validateItem(item)).toBe(true);
  });
  it('rejects invalid items', () => {
    expect(validateItem({ id: 'i1', type: 'file' })).toBe(false);
    expect(validateItem(null)).toBe(false);
    expect(isItemType('nope')).toBe(false);
  });
  it('validates a bundle', () => {
    expect(validateBundle({ id: 'b1', name: 'n', itemIds: ['i1'], version: 1, createdAt: prov.capturedAt, updatedAt: prov.capturedAt, provenance: prov })).toBe(true);
    expect(validateBundle({ id: 'b1', name: 'n', itemIds: [1], version: 0, createdAt: '', updatedAt: '', provenance: prov })).toBe(false);
  });
});
