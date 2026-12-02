import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CaptureService, ExportService, DiffService, bumpBundleVersion } from '../src/core/index.js';
import { JsonStorage } from '../src/core/json-storage.js';

let dir: string;
let storage: JsonStorage;
let cap: CaptureService;
let exporter: ExportService;
let diff: DiffService;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'cc-engine-'));
  storage = new JsonStorage(join(dir, 'data.json'));
  cap = new CaptureService(storage);
  exporter = new ExportService(storage);
  diff = new DiffService(storage);
});
afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

describe('capture edge cases', () => {
  it('rejects invalid items (missing path for file)', async () => {
    await expect(cap.addFile('x', { path: undefined as any, sessionId: 's1' })).rejects.toThrow();
  });

  it('dedupes tags on add and tagItem', async () => {
    const f = await cap.addFile('x', { path: 'a.ts', sessionId: 's1', tags: ['a', 'a', 'b'] });
    expect(f.tags.sort()).toEqual(['a', 'b']);
    const t = await cap.tagItem(f.id, ['b', 'c']);
    expect(t.tags.sort()).toEqual(['a', 'b', 'c']);
  });

  it('tagItem/untagItem throw for missing item', async () => {
    await expect(cap.tagItem('nope', ['x'])).rejects.toThrow('not found');
    await expect(cap.untagItem('nope', ['x'])).rejects.toThrow('not found');
  });

  it('assembles bundle via query filter', async () => {
    await cap.addPrompt('find me please', { sessionId: 's1' });
    await cap.addPrompt('unrelated', { sessionId: 's1' });
    const b = await cap.assembleBundle({ name: 'q', sessionId: 's1', filter: { query: 'please' } });
    expect(b.itemIds).toHaveLength(1);
  });

  it('decision item carries rationale and alternatives', async () => {
    const d = await cap.addDecision('pick json', { sessionId: 's1', rationale: 'simple', alternatives: ['sqlite', 'csv'] });
    expect((d as any).rationale).toBe('simple');
    expect((d as any).alternatives).toEqual(['sqlite', 'csv']);
  });
});

describe('export edge cases', () => {
  it('exports empty bundle', async () => {
    const b = await cap.assembleBundle({ name: 'empty', sessionId: 's1', itemIds: [] });
    const out = await exporter.exportBundle(b.id);
    expect(out.items).toHaveLength(0);
    expect(out.markdown).toContain('_No items in this bundle._');
    const parsed = JSON.parse(out.json);
    expect(parsed.metadata.itemCount).toBe(0);
    expect(parsed.metadata.tags).toEqual([]);
  });

  it('markdown includes decision alternatives and error exit code', async () => {
    const d = await cap.addDecision('pick', { sessionId: 's1', rationale: 'r', alternatives: ['a', 'b'] });
    const e = await cap.addError('boom', { message: 'boom', sessionId: 's1', exitCode: 2 });
    const b = await cap.assembleBundle({ name: 'mixed', sessionId: 's1', itemIds: [d.id, e.id] });
    const out = await exporter.exportBundle(b.id);
    expect(out.markdown).toContain('- a');
    expect(out.markdown).toContain('**Exit code:** 2');
  });

  it('json export is valid and sorted tags', async () => {
    const f = await cap.addFile('x', { path: 'a.ts', sessionId: 's1', tags: ['z', 'a'] });
    const b = await cap.assembleBundle({ name: 't', sessionId: 's1', itemIds: [f.id] });
    const parsed = JSON.parse((await exporter.exportBundle(b.id)).json);
    expect(parsed.metadata.tags).toEqual(['a', 'z']);
  });
});

describe('diff edge cases', () => {
  it('throws for missing bundles', async () => {
    await expect(diff.compare('nope', 'nope2')).rejects.toThrow('not found');
  });

  it('identical bundles report all unchanged', async () => {
    const a = await cap.addPrompt('p', { sessionId: 's1' });
    const b1 = await cap.assembleBundle({ name: 'b1', sessionId: 's1', itemIds: [a.id] });
    const b2 = await cap.assembleBundle({ name: 'b2', sessionId: 's1', itemIds: [a.id] });
    const d = await diff.compare(b1.id, b2.id);
    expect(d.addedCount).toBe(0);
    expect(d.removedCount).toBe(0);
    expect(d.unchangedCount).toBe(1);
  });

  it('bumpBundleVersion increments and persists', async () => {
    const b = await cap.assembleBundle({ name: 'v', sessionId: 's1', itemIds: [] });
    const v2 = await bumpBundleVersion(storage, b.id);
    const v3 = await bumpBundleVersion(storage, b.id);
    expect(v2.version).toBe(2);
    expect(v3.version).toBe(3);
    const stored = await storage.getBundle(b.id);
    expect(stored?.version).toBe(3);
  });

  it('bumpBundleVersion throws for missing bundle', async () => {
    await expect(bumpBundleVersion(storage, 'nope')).rejects.toThrow('not found');
  });
});
