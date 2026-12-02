import { VERSION } from '../core/index';

const app = document.getElementById('app');
if (app) {
  app.innerHTML = `<main><h1>ContextCart</h1><p>Core engine v${VERSION} — scaffold ready.</p></main>`;
}
