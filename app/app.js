// Obudowa strony (czystyprompt.nocodework.io i plik pobrany na dysk). Cały interfejs jest w ui.js.
import { startApp } from './ui.js';
import { VERSION } from '../src/index.js';

const safe = (storage) => ({
  get(k) { try { return storage().getItem(k); } catch { return null; } },
  set(k, v) { try { storage().setItem(k, v); } catch { /* prywatne okno — trudno */ } },
  del(k) { try { storage().removeItem(k); } catch { /* jw. */ } },
});

startApp({
  kind: 'strona',
  local: safe(() => window.localStorage),
  volatile: null, // bez „Zapamiętaj” strona nic nie zapisuje
  tab: safe(() => window.sessionStorage),
});

document.title = `CzystyPrompt ${VERSION} — ukryj dane osobowe przed ChatGPT i innym AI`;
// Z dysku (file://) nie ma czego pobierać ani informacji o hostingu
if (location.protocol === 'file:') for (const el of document.querySelectorAll('.web-only')) el.remove();
