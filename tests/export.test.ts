import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CaptureService, ExportService } from '../src/core/index.js';
import { JsonStorage } from '../src/core/json-storage.js';

let dir: string;
let storage: JsonStorage;
let capture: CaptureService;
let exporter: ExportService;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'cc-export-'));
  storage = new JsonStorage(join(dir, 'data.json'));
  capture = new CaptureService(storage);
  exporter = new ExportService(storage);
});
afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

describe('export', () => {
  it('exports a bundle to JSON with metadata', async () => {
    const f = await capture.addFile('const x = 1;', { path: 'src/a.ts', sessionId: 's1', tags: ['code'] });
    const e = await capture.addError('boom', { message: 'boom', sessionId: 's1' });
    const b = await capture.assembleBundle({ name: 'B', sessionId: 's1', itemIds: [f.id, e.id] });
    const out = await exporter.exportBundle(b.id);
    const parsed = JSON.parse(out.json);
    expect(parsed.bundle.name).toBe('B');
    expect(parsed.metadata.itemCount).toBe(2);
    expect(parsed.metadata.countsByType).toEqual({ file: 1, error: 1 });
    expect(parsed.metadata.tags).toContain('code');
    expect(parsed.items).toHaveLength(2);
  });

  it('exports a bundle to Markdown with metadata and items', async () => {
    const p = await capture.addPrompt('hello', { sessionId: 's1', model: 'gpt' });
    const b = await capture.assembleBundle({ name: 'Prompts', sessionId: 's1', itemIds: [p.id] });
    const out = await exporter.exportBundle(b.id);
    expect(out.markdown).toContain('# Prompts');
    expect(out.markdown).toContain('**Session:** s1');
    expect(out.markdown).toContain('[PROMPT]');
    expect(out.markdown).toContain('hello');
  });

  it('throws for missing bundle', async () => {
    await expect(exporter.exportBundle('nope')).rejects.toThrow('not found');
  });
});
