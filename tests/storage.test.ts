import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { JsonStorage } from '../src/core/json-storage.js';
import type { ContextItem, Bundle } from '../src/core/index.js';

let dir: string;
let storage: JsonStorage;

const now = new Date().toISOString();
const item: ContextItem = {
  id: 'i1', type: 'prompt', title: 't', content: 'hello world', tags: ['a'],
  provenance: { source: 'test', sessionId: 's1', capturedAt: now },
  createdAt: now, updatedAt: now,
};
const bundle: Bundle = {
  id: 'b1', name: 'bundle', itemIds: ['i1'], version: 1,
  createdAt: now, updatedAt: now,
  provenance: { source: 'test', sessionId: 's1', capturedAt: now },
};

beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'cc-storage-'));
  storage = new JsonStorage(path.join(dir, 'data.json'));
});
afterEach(async () => { await fs.rm(dir, { recursive: true, force: true }); });

describe('JsonStorage', () => {
  it('adds and gets items', async () => {
    await storage.addItem(item);
    expect((await storage.getItem('i1'))?.title).toBe('t');
  });
  it('lists with filters', async () => {
    await storage.addItem(item);
    expect((await storage.listItems({ tag: 'a' })).length).toBe(1);
    expect((await storage.listItems({ tag: 'zzz' })).length).toBe(0);
    expect((await storage.listItems({ query: 'hello' })).length).toBe(1);
    expect((await storage.listItems({ sessionId: 's1' })).length).toBe(1);
  });
  it('updates and deletes items, cleaning bundle refs', async () => {
    await storage.addItem(item);
    await storage.addBundle(bundle);
    await storage.updateItem('i1', { title: 't2' });
    expect((await storage.getItem('i1'))?.title).toBe('t2');
    expect(await storage.deleteItem('i1')).toBe(true);
    expect((await storage.getBundle('b1'))?.itemIds).toEqual([]);
  });
  it('adds, lists, updates, deletes bundles', async () => {
    await storage.addBundle(bundle);
    expect((await storage.listBundles()).length).toBe(1);
    await storage.updateBundle('b1', { name: 'b2' });
    expect((await storage.getBundle('b1'))?.name).toBe('b2');
    expect(await storage.deleteBundle('b1')).toBe(true);
    expect(await storage.deleteBundle('b1')).toBe(false);
  });
  it('rejects duplicate ids', async () => {
    await storage.addItem(item);
    await expect(storage.addItem(item)).rejects.toThrow();
  });
});
