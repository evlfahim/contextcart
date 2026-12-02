# ContextCart

A local-first context cart for AI sessions. Captures files, terminal errors, prompts and decisions as typed items into a reusable, exportable bundle — instead of a tangled chat log.

## Features

- Typed items: `file`, `error`, `prompt`, `decision`
- Local-first storage (JSON file / localStorage) — no paid services
- One-click export to Markdown or JSON with provenance metadata
- Bundle versioning and diff between sessions
- Search and filter captured context
- Web UI (Vite) + CLI + VS Code extension wrapper around the same core engine

## Project layout

```
src/core/      framework-free TypeScript engine (types, storage, capture, export, diff)
                  storage.ts is browser-safe (no node imports); json-storage.ts holds the Node-only JsonStorage
src/cli/       CLI wrapper around the core engine
src/web/       Vite web UI (browser-compatible storage)
bin/           contextcart shim
vscode-extension/  VS Code extension skeleton
tests/         Vitest suite
```

## Requirements

- Node.js 20+

## Install

```
npm install
```

## Run the web UI

```
npm run dev
```

Open the printed URL (default http://localhost:5173). Data is stored in browser localStorage.

## Build

```
npm run build      # tsc --noEmit + vite build -> dist/
```

## Tests

```
npm test           # vitest run
npm run typecheck  # tsc --noEmit
```

## CLI

```
npm run cli -- <command> [args]
# or
npx tsx src/cli/index.ts <command> [args]
# or via the bin shim
node bin/contextcart.mjs <command> [args]
```

Commands:

```
contextcart add <file|error|prompt|decision> --content <text> --session <id> [options]
contextcart bundle --name <name> --session <id> [--tag <t>] [--type <t>] [--query <q>] [--description <d>]
contextcart export <bundleId> [--format md|json] [--out <file>]
contextcart list [--type <t>] [--tag <t>] [--session <id>] [--query <q>]
contextcart bundles
contextcart diff <baseBundleId> <targetBundleId>
```

Per-type `add` flags:

- file: `--path <p> [--language <l>] [--size <n>]`
- error: `--message <m> [--stack <s>] [--exit-code <n>]`
- prompt: `[--model <m>] [--role user|assistant|system]`
- decision: `[--rationale <r>] [--alternatives <a,b>]`

All commands also accept `--title`, `--tags <a,b>`, `--source <s>`, `--tool <t>`.

Storage: `CONTEXTCART_DB` env var, default `./.contextcart/data.json`.

Example:

```
npm run cli -- add prompt --session demo --title "Why SQLite" --content "Use local SQLite for offline-first" --model gpt-5 --tags arch,storage
npm run cli -- bundle --name "Demo session" --session demo --tag arch
npm run cli -- export <bundleId> --format md --out bundle.md
```

## VS Code extension

The extension in `vscode-extension/` is a thin UI layer over the same core engine, shelling out to the `contextcart` CLI.

```
cd vscode-extension
npm install
npm run compile
```

Then press F5 in VS Code to launch an Extension Development Host. Commands:

- `ContextCart: Capture Item`
- `ContextCart: Export Bundle`

The extension expects the repo root to be open as a workspace folder (it resolves `bin/contextcart.mjs` relative to the workspace).

### Smoke checks

`tests/smoke.test.ts` verifies two things on every `npm test` run:

- **Web UI storage path** — `BrowserStorage` round-trips an item through a mocked `localStorage` (the same `contextcart.data.v1` key the web app uses), so the browser storage path is exercised without a real browser.
- **Extension activation** — `vscode-extension/package.json` declares an `activationEvents` entry for every contributed command (`contextcart.capture`, `contextcart.export`), so older VS Code engines (which do not auto-generate `onCommand` activation) still activate the extension. The declared engine is `^1.85.0`; the smoke test asserts the engine is present and is a 1.x range.

## Plugin-wrapping guide

The core engine is framework-free TypeScript in `src/core/` with a `Storage` interface (`src/core/storage.ts`; Node-only `JsonStorage` lives in `src/core/json-storage.ts`). Any host can wrap it:

1. Implement `Storage` (e.g. `JsonStorage` for Node, `BrowserStorage` for the web).
2. Instantiate services: `CaptureService`, `ExportService`, `DiffService`, plus `bumpBundleVersion`.
3. Keep UI/CLI/extension layers thin — they call the services and render results.

To add a new host (e.g. a VS Code extension, a Tauri app, a mobile wrapper):

- Reuse `src/core` unchanged; only write a new `Storage` implementation and a thin adapter.
- For Node hosts, use `JsonStorage` with a file path.
- For browser hosts, use a localStorage-backed `Storage`.
- The CLI (`src/cli/index.ts`) is the reference example of a thin wrapper; the VS Code extension (`vscode-extension/src/extension.ts`) is the reference example of a UI-layer wrapper.

## Data model

Items are typed (`file`, `error`, `prompt`, `decision`) with provenance (`source`, `tool`, `sessionId`, `capturedAt`, `tags`). Bundles group items by session with a name, description, version and provenance metadata. Exports include bundle metadata, item counts by type, sorted tags and full items.
