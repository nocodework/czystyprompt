// Obudowa panelu bocznego wtyczki. Cały interfejs jest w app/ui.js — ten sam co na stronie.
// Zapis: chrome.storage.session (w pamięci, znika po zamknięciu przeglądarki) i chrome.storage.local (tylko po „Zapamiętaj”).
// Nic nie wychodzi do sieci: panel nie ma uprawnień do stron, a jego CSP blokuje każde połączenie.
import { startApp } from '../app/ui.js';

const api = globalThis.browser ?? globalThis.chrome;
const INCOMING = 'czystyprompt.incoming'; // tekst zaznaczony na stronie, podany przez background.js
const SESSION = 'czystyprompt.session';
const HOWTO = 'czystyprompt.howtoSeen';

// Synchroniczne get/set/del na kopii w pamięci, zapis do przeglądarki w tle
async function area(storage) {
  let all = {};
  try { all = (await storage.get(null)) ?? {}; } catch { /* brak dostępu — działamy bez zapisu */ }
  const cache = new Map(Object.entries(all));
  const quiet = (p) => { try { p?.catch?.(() => {}); } catch { /* jw. */ } };
  return {
    cache,
    get: (k) => (cache.has(k) ? cache.get(k) : null),
    set: (k, v) => { cache.set(k, v); quiet(storage.set({ [k]: v })); },
    del: (k) => { cache.delete(k); quiet(storage.remove(k)); },
  };
}

async function main() {
  const [local, sess] = await Promise.all([area(api.storage.local), area(api.storage.session)]);
  const app = startApp({ kind: 'wtyczka', local, volatile: sess, tab: sess });

  document.querySelector('#rememberHint').textContent =
    'Bez tego lista zostaje tylko do zamknięcia przeglądarki. Nie włączaj na cudzym komputerze.';
  document.querySelector('#dictHint').textContent =
    'Słownik znika po zamknięciu przeglądarki. Plik sesji zawiera prawdziwe dane — trzymaj go u siebie.';

  // Instrukcja otwarta tylko za pierwszym razem
  const howto = document.querySelector('#howto');
  howto.open = local.get(HOWTO) !== '1';
  howto.addEventListener('toggle', () => { if (!howto.open) local.set(HOWTO, '1'); });

  // Tekst z menu pod prawym przyciskiem albo ze skrótu. Panel może się dopiero otwierać,
  // więc najpierw nasłuch, potem odczyt tego, co już czeka.
  let myWindow = null;
  let lastId = null;
  let ready = false;
  const queue = [];
  const take = (msg) => {
    if (!msg || typeof msg !== 'object' || msg.id === lastId) return;
    if (!ready) { queue.push(msg); return; }
    if (myWindow != null && msg.windowId != null && msg.windowId !== myWindow) return; // dla panelu w innym oknie
    lastId = msg.id;
    sess.del(INCOMING);
    if (Date.now() - (msg.at ?? 0) > 60_000 || typeof msg.text !== 'string' || !msg.text.trim()) return;
    if (msg.kind === 'restore') {
      const r = app.load('restore', msg.text);
      app.toast(r?.count ? 'Odpowiedź wczytana. Sprawdź i kliknij „Kopiuj”.' : 'Odpowiedź wczytana, ale nie ma w niej pseudonimów z tej sesji.');
    } else {
      app.load('mask', msg.text);
      app.toast('Tekst wczytany. Sprawdź podświetlenia i kliknij „Kopiuj do AI”.');
    }
    howto.open = false;
  };

  api.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'session') return;
    if (changes[INCOMING]?.newValue) take(changes[INCOMING].newValue);
    const s = changes[SESSION];
    if (s && (s.newValue ?? null) !== sess.get(SESSION)) {
      if (s.newValue == null) sess.cache.delete(SESSION);
      else sess.cache.set(SESSION, s.newValue);
      app.reloadSession();
    }
  });

  try { myWindow = (await api.windows.getCurrent()).id; } catch { /* bez tego przyjmujemy z każdego okna */ }
  ready = true;
  for (const msg of queue.splice(0)) take(msg);
  try { take((await api.storage.session.get(INCOMING))?.[INCOMING]); } catch { /* jw. */ }

  // Skróty klawiszowe: pokazujemy te, które ustawił użytkownik
  try {
    const cmds = await api.commands.getAll();
    const by = Object.fromEntries(cmds.map((c) => [c.name, c.shortcut]));
    document.querySelector('#kMask').textContent = by['mask-selection'] || 'brak — ustaw niżej';
    document.querySelector('#kRestore').textContent = by['restore-selection'] || 'brak — ustaw niżej';
  } catch { /* zostają domyślne */ }
  document.querySelector('#shortcuts').addEventListener('click', () => {
    if (api.commands.openShortcutSettings) api.commands.openShortcutSettings(); // Firefox
    else api.tabs.create({ url: 'chrome://extensions/shortcuts' }); // Chrome, Edge (Edge sam przekierowuje)
  });
}

main();
