import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CaptureService } from '../src/core/index.js';
import { JsonStorage } from '../src/core/json-storage.js';

let dir: string;
let storage: JsonStorage;
let cap: CaptureService;

beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'cc-capture-'));
  storage = new JsonStorage(path.join(dir, 'data.json'));
  cap = new CaptureService(storage);
});
afterEach(async () => { await fs.rm(dir, { recursive: true, force: true }); });

describe('CaptureService', () => {
  it('adds typed items with provenance', async () => {
    const f = await cap.addFile('const x = 1;', { path: 'src/a.ts', sessionId: 's1', source: 'test', tags: ['code'] });
    expect(f.type).toBe('file');
    expect(f.provenance.sessionId).toBe('s1');
    expect(f.tags).toContain('code');
    const e = await cap.addError('boom', { message: 'boom', sessionId: 's1', exitCode: 1 });
    expect(e.type).toBe('error');
    const p = await cap.addPrompt('hello', { sessionId: 's1', role: 'user' });
    expect(p.type).toBe('prompt');
    const d = await cap.addDecision('use json', { sessionId: 's1', rationale: 'simple' });
    expect(d.type).toBe('decision');
  });

  it('tags and untags items', async () => {
    const f = await cap.addFile('x', { path: 'a.ts', sessionId: 's1', tags: ['a'] });
    const t = await cap.tagItem(f.id, ['b', 'a']);
    expect(t.tags.sort()).toEqual(['a', 'b']);
    const u = await cap.untagItem(f.id, ['a']);
    expect(u.tags).toEqual(['b']);
  });

  it('assembles bundle from filter with provenance', async () => {
    await cap.addFile('a', { path: 'a.ts', sessionId: 's1', tags: ['x'] });
    await cap.addFile('b', { path: 'b.ts', sessionId: 's1', tags: ['y'] });
    await cap.addFile('c', { path: 'c.ts', sessionId: 's2', tags: ['x'] });
    const b = await cap.assembleBundle({ name: 'b1', sessionId: 's1', filter: { tag: 'x' } });
    expect(b.itemIds.length).toBe(1);
    expect(b.provenance.sessionId).toBe('s1');
    expect(b.version).toBe(1);
  });

  it('assembles bundle from explicit itemIds and validates existence', async () => {
    const f = await cap.addFile('a', { path: 'a.ts', sessionId: 's1' });
    const b = await cap.assembleBundle({ name: 'b2', sessionId: 's1', itemIds: [f.id] });
    expect(b.itemIds).toEqual([f.id]);
    await expect(cap.assembleBundle({ name: 'b3', sessionId: 's1', itemIds: ['nope'] })).rejects.toThrow();
  });
});
