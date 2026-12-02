# ContextCart

> A local-first context cart that captures files, errors, prompts and decisions from an AI session into a reusable, exportable bundle instead of a tangled chat log.

Task: ContextCart: local-first context cart for AI sessions that captures files, errors, prompts and decisions into a reusable bundle with one-click export; better than chat logs by making context portable #productivity #vscode #web _(idea from Jarvis)_

## Why it is better than what exists
- Raw chat logs that mix prompts, code and errors with no structure
- Copy-paste context dumps that are not reusable or portable
- Cloud-only session history that locks context in one tool

## Features
- Capture files, terminal errors, prompts and decisions as typed items
- One-click export to Markdown/JSON bundle with provenance
- Local-first storage (SQLite/JSON files) with no paid services
- Bundle versioning and diff between sessions
- Search and filter captured context
- VS Code extension wrapper around the core engine

## Stack
TypeScript/Node (core engine) + plain web UI (Vite), local SQLite/JSON storage

## Becoming a plugin
VS Code extension: core engine lives in a framework-free TypeScript package (src/core) with a CLI; the extension is a thin UI layer calling the same engine via child process/IPC, so the same logic powers the web app and the extension

## Steps
- [x] 1. Scaffold TypeScript project with Vite web UI, Vitest, and a src/core package boundary
- [x] 2. Define typed item model (file, error, prompt, decision) and bundle schema in src/core
- [x] 3. Implement local storage layer (JSON/SQLite) with add/list/get/delete for items and bundles
- [x] 4. Implement capture API: add items, tag them, and assemble a bundle with provenance metadata
- [x] 5. Implement one-click export to Markdown and JSON with bundle metadata
- [x] 6. Build web UI: capture panel, item list with filters/search, bundle view and export button
- [x] 7. Add bundle diff/versioning: compare two bundles and show added/removed items
- [x] 8. Add CLI (contextcart add/bundle/export) wrapping the core engine
- [x] 9. Write tests for core engine (capture, export, diff) and run them
- [x] 10. Create VS Code extension skeleton that calls the CLI/core and registers a capture command
- [x] 11. Write README with run instructions and plugin-wrapping guide
- [x] 12. Add contextcart.export to vscode-extension activationEvents
- [x] 13. Make src/core/storage.ts browser-safe via lazy node:fs/node:path imports to remove Vite externalization warnings
- [ ] 14. Print a specific missing-flag error (e.g. --content or --session) in CLI add before usage
- [ ] 15. Add a smoke test or README note verifying the web UI storage path and extension activation on older VS Code engines
