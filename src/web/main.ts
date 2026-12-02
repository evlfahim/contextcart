import { VERSION, CaptureService, ExportService, DiffService, bumpBundleVersion, ITEM_TYPES, type Bundle, type ContextItem, type ItemType } from '../core/index.js';
import { BrowserStorage } from './storage.js';

const storage = new BrowserStorage();
const capture = new CaptureService(storage);
const exporter = new ExportService(storage);
const differ = new DiffService(storage);

const app = document.getElementById('app')!;

const state = {
  tab: 'items' as 'items' | 'bundles',
  typeFilter: '' as '' | ItemType,
  query: '',
  sessionId: '',
  selectedBundleId: null as string | null,
  exportText: '',
  exportFormat: 'markdown' as 'markdown' | 'json',
  diffBaseId: null as string | null,
  diffText: '',
};

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

function toast(msg: string) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2200);
}

function download(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

async function render() {
  const items = await storage.listItems({ type: state.typeFilter || undefined, query: state.query || undefined, sessionId: state.sessionId || undefined });
  const bundles = await storage.listBundles();
  const selectedBundle = state.selectedBundleId ? bundles.find((b) => b.id === state.selectedBundleId) ?? null : null;

  app.innerHTML = `
    <header class="top">
      <h1>ContextCart <span class="ver">v${VERSION}</span></h1>
      <div class="chip">${items.length} items · ${bundles.length} bundles</div>
    </header>
    <div class="grid">
      <section class="panel">
        <h2>Capture</h2>
        <label>Session ID</label>
        <input id="sessionId" value="${esc(state.sessionId)}" placeholder="session-1" />
        <label>Type</label>
        <select id="type">${ITEM_TYPES.map((t) => `<option value="${t}">${t}</option>`).join('')}</select>
        <label>Title</label>
        <input id="title" placeholder="Optional title" />
        <label>Content</label>
        <textarea id="content" placeholder="Paste content…"></textarea>
        <label>Tags (comma separated)</label>
        <input id="tags" placeholder="bug, auth" />
        <div id="extra"></div>
        <div class="row" style="margin-top:10px">
          <button id="addBtn">Add item</button>
          <button class="secondary" id="bundleBtn">New bundle</button>
        </div>
        <div id="captureMsg" style="margin-top:8px;font-size:12px;color:var(--muted)"></div>
      </section>
      <section class="panel">
        <div class="tabs">
          <button class="${state.tab === 'items' ? 'active' : ''}" data-tab="items">Items</button>
          <button class="${state.tab === 'bundles' ? 'active' : ''}" data-tab="bundles">Bundles</button>
        </div>
        ${state.tab === 'items' ? renderItems(items) : renderBundles(bundles, selectedBundle)}
      </section>
    </div>
    ${selectedBundle ? renderBundleView(selectedBundle, bundles) : ''}
  `;

  bindCapture();
  bindTabs();
  bindItems(items);
  bindBundles(bundles);
  bindBundleView(selectedBundle, bundles);
}

function renderItems(items: ContextItem[]): string {
  return `
    <div class="filters">
      <input id="query" placeholder="Search…" value="${esc(state.query)}" />
      <select id="typeFilter">
        <option value="">All types</option>
        ${ITEM_TYPES.map((t) => `<option value="${t}" ${state.typeFilter === t ? 'selected' : ''}>${t}</option>`).join('')}
      </select>
    </div>
    <div id="itemList">
      ${items.length === 0 ? '<div class="empty">No items yet. Capture one on the left.</div>' : items.map(renderItem).join('')}
    </div>
  `;
}

function renderItem(it: ContextItem): string {
  const extra = it.type === 'file' ? `<div class="meta">${esc(it.path)}</div>`
    : it.type === 'error' ? `<div class="meta">${esc(it.message)}</div>`
    : it.type === 'decision' && it.rationale ? `<div class="meta">${esc(it.rationale)}</div>`
    : '';
  return `
    <div class="item" data-id="${it.id}">
      <div class="head">
        <span class="badge ${it.type}">${it.type}</span>
        <span class="title">${esc(it.title)}</span>
        <button class="danger" data-del="${it.id}" title="Delete">✕</button>
      </div>
      <div class="meta">${new Date(it.provenance.capturedAt).toLocaleString()} · ${esc(it.provenance.sessionId)}</div>
      ${extra}
      <pre>${esc(it.content)}</pre>
      ${it.tags.length ? `<div class="tags">${it.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>` : ''}
    </div>
  `;
}

function renderBundles(bundles: Bundle[], selected: Bundle | null): string {
  return `
    <div class="filters">
      <input id="bundleName" placeholder="New bundle name" />
      <button id="createBundleBtn">Create bundle</button>
    </div>
    <div id="bundleList">
      ${bundles.length === 0 ? '<div class="empty">No bundles yet.</div>' : bundles.map((b) => `
        <div class="bundle-card ${selected?.id === b.id ? 'active' : ''}" data-bundle="${b.id}">
          <h3>${esc(b.name)}</h3>
          <div class="meta">${b.itemIds.length} items · v${b.version} · ${new Date(b.createdAt).toLocaleString()}</div>
        </div>
      `).join('')}
    </div>
  `;
}

function renderBundleView(b: Bundle, all: Bundle[]): string {
  return `
    <section class="panel export-area">
      <h2>Bundle: ${esc(b.name)}</h2>
      <div class="row">
        <button id="exportMd">Export Markdown</button>
        <button id="exportJson" class="secondary">Export JSON</button>
        <button id="copyBtn" class="secondary">Copy</button>
      </div>
      <pre id="exportPreview">${esc(state.exportText || 'Click Export to preview.')}</pre>
      <h3>Version diff</h3>
      <div class="row">
        <select id="diffBase">
          <option value="">Compare with…</option>
          ${all.filter((x) => x.id !== b.id).map((x) => `<option value="${x.id}" ${state.diffBaseId === x.id ? 'selected' : ''}>${esc(x.name)} (v${x.version})</option>`).join('')}
        </select>
        <button id="diffBtn" class="secondary">Diff</button>
        <button id="bumpBtn" class="secondary">Bump version</button>
      </div>
      <pre id="diffPreview">${esc(state.diffText || 'Select a base bundle and click Diff.')}</pre>
    </section>
  `;
}

function bindCapture() {
  const typeSel = document.getElementById('type') as HTMLSelectElement;
  const extra = document.getElementById('extra')!;
  const renderExtra = () => {
    const t = typeSel.value;
    if (t === 'file') extra.innerHTML = `<label>Path</label><input id="extraPath" placeholder="src/foo.ts" />`;
    else if (t === 'error') extra.innerHTML = `<label>Message</label><input id="extraMsg" placeholder="Error message" />`;
    else if (t === 'prompt') extra.innerHTML = `<label>Model (optional)</label><input id="extraModel" placeholder="gpt-4" />`;
    else extra.innerHTML = `<label>Rationale (optional)</label><input id="extraRationale" placeholder="Why this decision" />`;
  };
  typeSel.addEventListener('change', renderExtra);
  renderExtra();

  document.getElementById('sessionId')!.addEventListener('input', (e) => { state.sessionId = (e.target as HTMLInputElement).value; });

  document.getElementById('addBtn')!.addEventListener('click', async () => {
    const sessionId = (document.getElementById('sessionId') as HTMLInputElement).value.trim() || 'default';
    const title = (document.getElementById('title') as HTMLInputElement).value.trim() || undefined;
    const content = (document.getElementById('content') as HTMLTextAreaElement).value.trim();
    const tags = (document.getElementById('tags') as HTMLInputElement).value.split(',').map((s) => s.trim()).filter(Boolean);
    if (!content) { toast('Content is required'); return; }
    const t = typeSel.value as ItemType;
    const msg = document.getElementById('captureMsg')!;
    try {
      if (t === 'file') {
        const path = (document.getElementById('extraPath') as HTMLInputElement).value.trim();
        if (!path) { toast('Path is required for file items'); return; }
        await capture.addFile(content, { sessionId, title, tags, path });
      } else if (t === 'error') {
        const message = (document.getElementById('extraMsg') as HTMLInputElement).value.trim() || content.slice(0, 120);
        await capture.addError(content, { sessionId, title, tags, message });
      } else if (t === 'prompt') {
        const model = (document.getElementById('extraModel') as HTMLInputElement).value.trim() || undefined;
        await capture.addPrompt(content, { sessionId, title, tags, model });
      } else {
        const rationale = (document.getElementById('extraRationale') as HTMLInputElement).value.trim() || undefined;
        await capture.addDecision(content, { sessionId, title, tags, rationale });
      }
      msg.textContent = 'Item added ✓';
      (document.getElementById('content') as HTMLTextAreaElement).value = '';
      (document.getElementById('title') as HTMLInputElement).value = '';
      (document.getElementById('tags') as HTMLInputElement).value = '';
      await render();
    } catch (err: any) {
      msg.textContent = `Error: ${err.message}`;
    }
  });

  document.getElementById('bundleBtn')!.addEventListener('click', async () => {
    const sessionId = (document.getElementById('sessionId') as HTMLInputElement).value.trim() || 'default';
    const name = prompt('Bundle name?');
    if (!name) return;
    try {
      const b = await capture.assembleBundle({ name, sessionId, filter: { sessionId } });
      state.selectedBundleId = b.id;
      state.tab = 'bundles';
      toast(`Bundle "${b.name}" created`);
      await render();
    } catch (err: any) {
      toast(`Error: ${err.message}`);
    }
  });
}

function bindTabs() {
  document.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      state.tab = (btn as HTMLElement).dataset.tab as 'items' | 'bundles';
      await render();
    });
  });
}

function bindItems(items: ContextItem[]) {
  const q = document.getElementById('query') as HTMLInputElement | null;
  const tf = document.getElementById('typeFilter') as HTMLSelectElement | null;
  if (q) q.addEventListener('input', async () => { state.query = q.value; await render(); });
  if (tf) tf.addEventListener('change', async () => { state.typeFilter = tf.value as ItemType | ''; await render(); });
  document.querySelectorAll('[data-del]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await storage.deleteItem((btn as HTMLElement).dataset.del!);
      await render();
    });
  });
}

function bindBundles(bundles: Bundle[]) {
  const createBtn = document.getElementById('createBundleBtn');
  const nameInput = document.getElementById('bundleName') as HTMLInputElement | null;
  if (createBtn && nameInput) {
    createBtn.addEventListener('click', async () => {
      const name = nameInput.value.trim();
      if (!name) { toast('Bundle name required'); return; }
      const sessionId = state.sessionId || 'default';
      try {
        const b = await capture.assembleBundle({ name, sessionId, filter: { sessionId } });
        state.selectedBundleId = b.id;
        toast(`Bundle "${b.name}" created`);
        await render();
      } catch (err: any) { toast(`Error: ${err.message}`); }
    });
  }
  document.querySelectorAll('[data-bundle]').forEach((card) => {
    card.addEventListener('click', async () => {
      state.selectedBundleId = (card as HTMLElement).dataset.bundle!;
      state.exportText = '';
      await render();
    });
  });
}

function bindBundleView(bundle: Bundle | null, all: Bundle[]) {
  if (!bundle) return;
  const md = document.getElementById('exportMd');
  const js = document.getElementById('exportJson');
  const copy = document.getElementById('copyBtn');
  const preview = document.getElementById('exportPreview');
  const doExport = async (fmt: 'markdown' | 'json') => {
    const result = await exporter.exportBundle(bundle.id);
    state.exportFormat = fmt;
    state.exportText = fmt === 'markdown' ? result.markdown : result.json;
    if (preview) preview.textContent = state.exportText;
    download(`${bundle.name.replace(/[^a-z0-9-_]+/gi, '-')}.${fmt === 'markdown' ? 'md' : 'json'}`, state.exportText, fmt === 'markdown' ? 'text/markdown' : 'application/json');
  };
  md?.addEventListener('click', () => doExport('markdown'));
  js?.addEventListener('click', () => doExport('json'));
  const diffBtn = document.getElementById('diffBtn');
  const diffBase = document.getElementById('diffBase') as HTMLSelectElement | null;
  const bumpBtn = document.getElementById('bumpBtn');
  diffBtn?.addEventListener('click', async () => {
    const baseId = diffBase?.value;
    if (!baseId) { toast('Select a base bundle'); return; }
    state.diffBaseId = baseId;
    const d = await differ.compare(baseId, bundle.id);
    state.diffText = `Added (${d.addedCount}):\n${d.added.map((i) => `+ [${i.type}] ${i.title}`).join('\n') || '  (none)'}\n\nRemoved (${d.removedCount}):\n${d.removed.map((i) => `- [${i.type}] ${i.title}`).join('\n') || '  (none)'}\n\nUnchanged: ${d.unchangedCount}`;
    const p = document.getElementById('diffPreview');
    if (p) p.textContent = state.diffText;
  });
  bumpBtn?.addEventListener('click', async () => {
    await bumpBundleVersion(storage, bundle.id);
    toast('Bundle version bumped');
    await render();
  });
  copy?.addEventListener('click', async () => {
    if (!state.exportText) await doExport(state.exportFormat);
    await navigator.clipboard.writeText(state.exportText);
    toast('Copied to clipboard');
  });
}

render();
