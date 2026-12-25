import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// A new deploy removes the old hashed files. An app left open then fails to load
// its next lazy screen, so fetch the current version once. Never loop or reload offline.
window.addEventListener('vite:preloadError', event => {
  const KEY = 'sb_preload_reload';
  let last = 0;
  try { last = Number(sessionStorage.getItem(KEY)) || 0; } catch { return; }
  if (!navigator.onLine || Date.now() - last < 60000) return;
  try { sessionStorage.setItem(KEY, String(Date.now())); } catch { return; }
  event.preventDefault();
  location.reload();
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
      .then(reg => console.log('[SW] registered:', reg.scope))
      .catch(err => console.warn('[SW] failed:', err));
  });
}
