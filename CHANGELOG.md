# Changelog

## 0.1.0

Initial release.

- Typed item model (`file`, `error`, `prompt`, `decision`) with provenance metadata
- Local-first storage (JSON file for Node, localStorage for the web UI)
- Capture API: add items, tag them, assemble bundles with provenance
- One-click export to Markdown and JSON with bundle metadata
- Bundle versioning and diff between sessions
- Search and filter captured context
- Web UI (Vite): capture panel, item list with filters/search, bundle view and export button
- CLI: `add`, `bundle`, `export`, `list`, `bundles`, `diff`
- VS Code extension skeleton (`ContextCart: Capture Item`, `ContextCart: Export Bundle`)
- Vitest suite including smoke checks for the web storage path and extension activation
