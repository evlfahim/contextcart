import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { JsonStorage } from '../src/core/json-storage.js';
import { CaptureService, bumpBundleVersion } from '../src/core/capture.js';
import { DiffService, diffBundles } from '../src/core/diff.js';

let dir: string;
let storage: JsonStorage;
let capture: CaptureService;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'cc-diff-'));
  storage = new JsonStorage(join(dir, 'data.json'));
  capture = new CaptureService(storage);
});
afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

describe('bundle diff', () => {
  it('compares two bundles and reports added/removed items', async () => {
    const a = await capture.addPrompt('p1', { sessionId: 's1' });
    const b = await capture.addPrompt('p2', { sessionId: 's1' });
    const base = await capture.assembleBundle({ name: 'base', sessionId: 's1', itemIds: [a.id, b.id] });
    const c = await capture.addPrompt('p3', { sessionId: 's1' });
    const target = await capture.assembleBundle({ name: 'target', sessionId: 's1', itemIds: [b.id, c.id] });
    const diff = await new DiffService(storage).compare(base.id, target.id);
    expect(diff.addedCount).toBe(1);
    expect(diff.removedCount).toBe(1);
    expect(diff.unchangedCount).toBe(1);
    expect(diff.added[0].id).toBe(c.id);
    expect(diff.removed[0].id).toBe(a.id);
    expect(diff.unchanged[0].id).toBe(b.id);
  });

  it('diffBundles is pure', () => {
    const mk = (id: string) => ({ id, type: 'prompt', title: id, content: id, tags: [], provenance: { source: 's', sessionId: 's', capturedAt: 't' }, createdAt: 't', updatedAt: 't' }) as any;
    const base = { id: 'b', name: 'b', itemIds: ['1'], version: 1, createdAt: 't', updatedAt: 't', provenance: { source: 's', sessionId: 's', capturedAt: 't' } } as any;
    const target = { ...base, id: 't', itemIds: ['2'] } as any;
    const d = diffBundles(base, target, [mk('1')], [mk('2')]);
    expect(d.addedCount).toBe(1);
    expect(d.removedCount).toBe(1);
  });

  it('bumps bundle version', async () => {
    const b = await capture.assembleBundle({ name: 'v', sessionId: 's1', itemIds: [] });
    const bumped = await bumpBundleVersion(storage, b.id);
    expect(bumped.version).toBe(2);
  });
});
