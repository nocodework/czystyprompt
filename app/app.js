// Obudowa strony (czystyprompt.nocodework.io i plik pobrany na dysk). Cały interfejs jest w ui.js.
import { startApp } from './ui.js';
import { VERSION } from '../src/index.js';

const safe = (storage) => ({
  get(k) { try { return storage().getItem(k); } catch { return null; } },
  set(k, v) { try { storage().setItem(k, v); } catch { /* prywatne okno — trudno */ } },
  del(k) { try { storage().removeItem(k); } catch { /* jw. */ } },
});

// Słownik sesji trzymamy wyłącznie w pamięci tej karty: znika po jej zamknięciu albo odświeżeniu.
// Nie używamy sessionStorage, bo Chromium zapisuje go na dysku (przywracanie sesji) i zostaje tam po zamknięciu.
const memory = () => {
  const m = new Map();
  return { get: (k) => m.get(k) ?? null, set: (k, v) => { m.set(k, v); }, del: (k) => { m.delete(k); } };
};
// Sprzątanie po wersjach do 0.3.0, które trzymały słownik w sessionStorage
try { window.sessionStorage.removeItem('czystyprompt.session'); } catch { /* prywatne okno */ }

startApp({
  kind: 'strona',
  local: safe(() => window.localStorage),
  volatile: null, // bez „Zapamiętaj” strona nie zapisuje listy ani ustawień
  tab: memory(),
});

document.title = `CzystyPrompt ${VERSION} — ukryj dane osobowe przed ChatGPT i innym AI`;
// Z dysku (file://) nie ma czego pobierać ani informacji o hostingu
if (location.protocol === 'file:') for (const el of document.querySelectorAll('.web-only')) el.remove();
