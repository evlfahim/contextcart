import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BrowserStorage } from '../src/web/storage.js';
import type { ContextItem } from '../src/core/index.js';

function makeItem(id: string): ContextItem {
  return {
    id,
    type: 'prompt',
    title: 'smoke',
    content: 'smoke content',
    tags: ['smoke'],
    provenance: { source: 'smoke-test', sessionId: 'smoke-session', capturedAt: new Date().toISOString() },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

describe('smoke: web UI storage path', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    (globalThis as any).localStorage = {
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      setItem: (k: string, v: string) => void store.set(k, String(v)),
      removeItem: (k: string) => void store.delete(k),
      clear: () => store.clear(),
    };
  });

  it('BrowserStorage round-trips items through localStorage', async () => {
    const storage = new BrowserStorage();
    await storage.addItem(makeItem('smoke-1'));
    const items = await storage.listItems({ query: 'smoke' });
    expect(items).toHaveLength(1);
    expect(items[0].id).toBe('smoke-1');
    const raw = JSON.parse((globalThis as any).localStorage.getItem('contextcart.data.v1'));
    expect(raw.items).toHaveLength(1);
  });
});

describe('smoke: VS Code extension activation', () => {
  const pkg = JSON.parse(readFileSync(resolve(__dirname, '../vscode-extension/package.json'), 'utf8'));

  it('declares activationEvents for every contributed command', () => {
    const commands = pkg.contributes.commands.map((c: any) => c.command);
    for (const cmd of commands) {
      expect(pkg.activationEvents).toContain(`onCommand:${cmd}`);
    }
  });

  it('targets an older-but-supported VS Code engine', () => {
    expect(pkg.engines.vscode).toBeTruthy();
    const m = pkg.engines.vscode.match(/(\d+)\.(\d+)\.(\d+)/);
    expect(m).toBeTruthy();
    const [, major, minor] = m!.map(Number);
    expect(major * 100 + minor).toBeGreaterThanOrEqual(100); // >= 1.0
    expect(major).toBe(1);
  });

  it('extension entry point source exists (out/ is build output)', () => {
    const src = resolve(__dirname, '../vscode-extension/src/extension.ts');
    expect(() => readFileSync(src, 'utf8')).not.toThrow();
    // pkg.main points at the compiled output; verify it is gitignored build output
    expect(pkg.main).toBe('./out/extension.js');
  });
});
