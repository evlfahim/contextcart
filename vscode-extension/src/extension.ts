import * as vscode from 'vscode';
import { execFile } from 'child_process';
import * as path from 'path';

const ITEM_TYPES = ['prompt', 'file', 'error', 'decision'] as const;

function repoRoot(): string {
  const folder = vscode.workspace.workspaceFolders?.[0];
  return folder ? folder.uri.fsPath : process.cwd();
}

function runCli(args: string[]): Promise<string> {
  const root = repoRoot();
  const cli = path.join(root, 'bin', 'contextcart.mjs');
  return new Promise((resolve, reject) => {
    execFile(process.execPath, [cli, ...args], { cwd: root, timeout: 30000 }, (err, stdout, stderr) => {
      if (err) reject(new Error(stderr || err.message));
      else resolve(stdout);
    });
  });
}

async function captureItem(): Promise<void> {
  const type = await vscode.window.showQuickPick(ITEM_TYPES, { placeHolder: 'Item type' });
  if (!type) return;
  const title = await vscode.window.showInputBox({ prompt: 'Title', ignoreFocusOut: true });
  if (!title) return;
  const content = await vscode.window.showInputBox({ prompt: 'Content', ignoreFocusOut: true, placeHolder: 'Paste content here' });
  if (!content) return;
  const tags = await vscode.window.showInputBox({ prompt: 'Tags (comma-separated, optional)' });
  const session = vscode.workspace.workspaceFolders?.[0]?.name ?? 'vscode';
  try {
    const args = ['add', type, '--session', session, '--title', title, '--content', content];
    if (tags) args.push('--tags', tags);
    await runCli(args);
    vscode.window.showInformationMessage(`ContextCart: captured ${type} "${title}"`);
  } catch (e) {
    vscode.window.showErrorMessage(`ContextCart capture failed: ${(e as Error).message}`);
  }
}

async function exportBundle(): Promise<void> {
  let list: string;
  try { list = await runCli(['bundles']); }
  catch (e) { vscode.window.showErrorMessage(`ContextCart: ${(e as Error).message}`); return; }
  const lines = list.split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) { vscode.window.showWarningMessage('ContextCart: no bundles yet. Capture items and create a bundle first.'); return; }
  const picked = await vscode.window.showQuickPick(lines, { placeHolder: 'Select bundle to export' });
  if (!picked) return;
  const bundleId = picked.split(/\s+/)[0];
  const format = await vscode.window.showQuickPick(['markdown', 'json'], { placeHolder: 'Export format' });
  if (!format) return;
  try {
    const stdout = await runCli(['export', bundleId, '--format', format === 'json' ? 'json' : 'md']);
    const doc = await vscode.workspace.openTextDocument({ content: stdout, language: format === 'json' ? 'json' : 'markdown' });
    await vscode.window.showTextDocument(doc, { preview: true });
  } catch (e) {
    vscode.window.showErrorMessage(`ContextCart export failed: ${(e as Error).message}`);
  }
}

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.commands.registerCommand('contextcart.capture', captureItem),
    vscode.commands.registerCommand('contextcart.export', exportBundle)
  );
}

export function deactivate(): void {}
