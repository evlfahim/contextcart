# ContextCart

A local-first context cart for AI sessions: capture files, terminal errors, prompts and decisions as typed items, then export them as a reusable, portable bundle — instead of a tangled chat log.

## Screenshots

_No screenshots yet — drop images into `docs/screenshots/` and reference them here, e.g. `![Web UI](docs/screenshots/web-ui.png)`._

## Why ContextCart vs. the alternatives

| Approach | Problem | ContextCart |
| --- | --- | --- |
| Raw chat logs | Mix prompts, code and errors with no structure | Typed items (`file`/`error`/`prompt`/`decision`) with provenance |
| Copy-paste context dumps | Not reusable or portable | One-click Markdown/JSON export with bundle metadata |
| Cloud-only session history | Locks context in one tool | Local-first storage (JSON file / localStorage), no paid services |

## Features

- Typed items: `file`, `error`, `prompt`, `decision`
- Local-first storage (JSON file / localStorage) — no paid services
- One-click export to Markdown or JSON with provenance metadata
- Bundle versioning and diff between sessions
- Search and filter captured context
- Web UI (Vite) + CLI + VS Code extension wrapper around the same core engine

## Install

Requires Node.js 20+.

```
npm install
```

## Run

Web UI:

```
npm run dev
```

Open the printed URL (default http://localhost:5173). Data is stored in browser localStorage.

CLI:

```
npm run cli -- <command> [args]
# or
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

Storage: `CONTEXTCART_DB` env var, default `./.contextcart/data.json`.

## Tests

```
npm test           # vitest run
npm run typecheck  # tsc --noEmit
```

## VS Code extension

The extension in `vscode-extension/` is a thin UI layer over the same core engine, shelling out to the `contextcart` CLI.

```
cd vscode-extension
npm install
npm run compile
```

Then press F5 in VS Code to launch an Extension Development Host. Commands: `ContextCart: Capture Item` and `ContextCart: Export Bundle`.

## Becoming a plugin

The core engine is framework-free TypeScript in `src/core/` with a `Storage` interface (`src/core/storage.ts`; Node-only `JsonStorage` in `src/core/json-storage.ts`). Any host can wrap it:

1. Implement `Storage` (e.g. `JsonStorage` for Node, `BrowserStorage` for the web).
2. Instantiate services: `CaptureService`, `ExportService`, `DiffService`, plus `bumpBundleVersion`.
3. Keep UI/CLI/extension layers thin — they call the services and render results.

To add a new host (e.g. a VS Code extension, a Tauri app, a mobile wrapper): reuse `src/core` unchanged; only write a new `Storage` implementation and a thin adapter. The CLI (`src/cli/index.ts`) is the reference example of a thin wrapper; the VS Code extension (`vscode-extension/src/extension.ts`) is the reference example of a UI-layer wrapper.

## Project layout

```
src/core/      framework-free TypeScript engine (types, storage, capture, export, diff)
src/cli/       CLI wrapper around the core engine
src/web/       Vite web UI (browser-compatible storage)
bin/           contextcart shim
vscode-extension/  VS Code extension skeleton
tests/         Vitest suite
```

## Data model

Items are typed (`file`, `error`, `prompt`, `decision`) with provenance (`source`, `tool`, `sessionId`, `capturedAt`, `tags`). Bundles group items by session with a name, description, version and provenance metadata. Exports include bundle metadata, item counts by type, sorted tags and full items.
