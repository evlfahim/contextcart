#!/usr/bin/env node
import { CaptureService, ExportService, DiffService } from '../core/index.js';
import { JsonStorage } from '../core/json-storage.js';
import type { ItemType } from '../core/index.js';
import { ITEM_TYPES } from '../core/index.js';
import { promises as fs } from 'node:fs';
import path from 'node:path';

const DB_PATH = process.env.CONTEXTCART_DB ?? path.join(process.cwd(), '.contextcart', 'data.json');

function usage(): never {
  console.error(`contextcart - local-first context cart

Usage:
  contextcart add <file|error|prompt|decision> --content <text> --session <id> [options]
  contextcart bundle --name <name> --session <id> [--tag <t>] [--type <t>] [--query <q>] [--description <d>]
  contextcart export <bundleId> [--format md|json] [--out <file>]
  contextcart list [--type <t>] [--tag <t>] [--session <id>] [--query <q>]
  contextcart bundles
  contextcart diff <baseBundleId> <targetBundleId>

Options for add:
  --title <t> --tags <a,b> --source <s> --tool <t>
  file:    --path <p> [--language <l>] [--size <n>]
  error:   --message <m> [--stack <s>] [--exit-code <n>]
  prompt:  [--model <m>] [--role user|assistant|system]
  decision:[--rationale <r>] [--alternatives <a,b>]

Env: CONTEXTCART_DB (default ./.contextcart/data.json)`);
  process.exit(2);
}

function parseArgs(argv: string[]): { positional: string[]; flags: Map<string, string> } {
  const positional: string[] = [];
  const flags = new Map<string, string>();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) flags.set(key, 'true');
      else { flags.set(key, next); i++; }
    } else positional.push(a);
  }
  return { positional, flags };
}

function flag(flags: Map<string, string>, name: string): string | undefined {
  const v = flags.get(name);
  return v === 'true' ? '' : v;
}
function flagList(flags: Map<string, string>, name: string): string[] | undefined {
  const v = flag(flags, name);
  if (!v) return undefined;
  return v.split(',').map((s) => s.trim()).filter(Boolean);
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const { positional, flags } = parseArgs(rest);
  const storage = new JsonStorage(DB_PATH);
  const capture = new CaptureService(storage);
  const exporter = new ExportService(storage);
  const diff = new DiffService(storage);

  switch (cmd) {
    case 'add': {
      const type = positional[0] as ItemType;
      if (!type || !ITEM_TYPES.includes(type)) usage();
      const sessionId = flag(flags, 'session');
      const content = flag(flags, 'content');
      const missing: string[] = [];
      if (!sessionId) missing.push('--session');
      if (!content) missing.push('--content');
      if (type === 'file' && !flag(flags, 'path')) missing.push('--path');
      if (missing.length) {
        console.error(`Error: missing required flag${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}`);
        usage();
      }
      const sid = sessionId!;
      const text = content!;
      const tags = flagList(flags, 'tags');
      const opts = { sessionId: sid, tags, title: flag(flags, 'title'), source: flag(flags, 'source'), tool: flag(flags, 'tool') };
      let item;
      if (type === 'file') {
        const p = flag(flags, 'path')!;
        const size = flag(flags, 'size');
        item = await capture.addFile(text, { ...opts, path: p, language: flag(flags, 'language'), sizeBytes: size ? Number(size) : undefined });
      } else if (type === 'error') {
        const message = flag(flags, 'message') ?? text;
        const exit = flag(flags, 'exit-code');
        item = await capture.addError(text, { ...opts, message, stack: flag(flags, 'stack'), exitCode: exit ? Number(exit) : undefined });
      } else if (type === 'prompt') {
        const role = flag(flags, 'role') as 'user' | 'assistant' | 'system' | undefined;
        item = await capture.addPrompt(text, { ...opts, model: flag(flags, 'model'), role });
      } else {
        item = await capture.addDecision(text, { ...opts, rationale: flag(flags, 'rationale'), alternatives: flagList(flags, 'alternatives') });
      }
      console.log(JSON.stringify(item, null, 2));
      return;
    }
    case 'bundle': {
      const name = flag(flags, 'name');
      const sessionId = flag(flags, 'session');
      if (!name || !sessionId) usage();
      const type = flag(flags, 'type') as ItemType | undefined;
      const bundle = await capture.assembleBundle({
        name, sessionId,
        description: flag(flags, 'description'),
        source: flag(flags, 'source'),
        tool: flag(flags, 'tool'),
        filter: { type, tag: flag(flags, 'tag'), query: flag(flags, 'query') },
      });
      console.log(JSON.stringify(bundle, null, 2));
      return;
    }
    case 'export': {
      const bundleId = positional[0];
      if (!bundleId) usage();
      const format = (flag(flags, 'format') ?? 'md') as 'md' | 'json';
      const out = flag(flags, 'out');
      const result = await exporter.exportBundle(bundleId);
      const text = format === 'json' ? result.json : result.markdown;
      if (out) {
        await fs.writeFile(out, text, 'utf8');
        console.error(`Wrote ${out}`);
      } else {
        console.log(text);
      }
      return;
    }
    case 'list': {
      const items = await storage.listItems({
        type: flag(flags, 'type'),
        tag: flag(flags, 'tag'),
        sessionId: flag(flags, 'session'),
        query: flag(flags, 'query'),
      });
      for (const i of items) console.log(`${i.id}  [${i.type}]  ${i.title}`);
      return;
    }
    case 'bundles': {
      const bundles = await storage.listBundles();
      for (const b of bundles) console.log(`${b.id}  v${b.version}  ${b.name}  (${b.itemIds.length} items)`);
      return;
    }
    case 'diff': {
      const [baseId, targetId] = positional;
      if (!baseId || !targetId) usage();
      const d = await diff.compare(baseId, targetId);
      console.log(`+${d.addedCount} added, -${d.removedCount} removed, =${d.unchangedCount} unchanged`);
      for (const i of d.added) console.log(`  + [${i.type}] ${i.title}`);
      for (const i of d.removed) console.log(`  - [${i.type}] ${i.title}`);
      return;
    }
    default:
      usage();
  }
}

main().catch((err) => {
  console.error(`Error: ${err?.message ?? err}`);
  process.exit(1);
});
