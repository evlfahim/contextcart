# ContextCart VS Code Extension

Thin UI layer over the ContextCart core engine (via the `contextcart` CLI).

## Commands
- `ContextCart: Capture Item` — pick a type (prompt/file/error/decision), title, content, optional tags; captured via `contextcart add`.
- `ContextCart: Export Bundle` — pick a bundle, export as Markdown or JSON in a preview tab.

## Build
```
cd vscode-extension
npm install
npm run compile
```
Then press F5 in VS Code to launch an Extension Development Host, or package with `vsce package`.

The extension shells out to `bin/contextcart.mjs` in the workspace root, so the repo must be open as a workspace folder.
