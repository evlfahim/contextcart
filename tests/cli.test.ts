import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const run = promisify(execFile);
let dir: string;
let db: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'contextcart-cli-'));
  db = path.join(dir, 'data.json');
});
afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

async function cli(...args: string[]) {
  return run('npx', ['tsx', 'src/cli/index.ts', ...args], {
    env: { ...process.env, CONTEXTCART_DB: db },
  });
}

describe('CLI', () => {
  it('adds an item, bundles it, and exports markdown', async () => {
    const add = await cli('add', 'prompt', '--session', 's1', '--content', 'hello', '--tags', 'a,b');
    const item = JSON.parse(add.stdout);
    expect(item.type).toBe('prompt');
    expect(item.tags).toEqual(['a', 'b']);

    const bundle = await cli('bundle', '--name', 'B1', '--session', 's1');
    const b = JSON.parse(bundle.stdout);
    expect(b.itemIds).toContain(item.id);

    const exp = await cli('export', b.id);
    expect(exp.stdout).toContain('# B1');
    expect(exp.stdout).toContain('hello');
  }, 60000);

  it('lists bundles and diffs two bundles', async () => {
    await cli('add', 'decision', '--session', 's2', '--content', 'use sqlite');
    const b1 = await cli('bundle', '--name', 'B1', '--session', 's2');
    const b2 = await cli('bundle', '--name', 'B2', '--session', 's2');
    const id1 = JSON.parse(b1.stdout).id;
    const id2 = JSON.parse(b2.stdout).id;
    const list = await cli('bundles');
    expect(list.stdout).toContain('B1');
    const d = await cli('diff', id1, id2);
    expect(d.stdout).toContain('unchanged');
  }, 60000);
});
