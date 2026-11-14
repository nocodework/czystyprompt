// CzystyPrompt — tło wtyczki: menu pod prawym przyciskiem, skróty klawiszowe, otwieranie panelu.
// Wtyczka nie ma stałego dostępu do stron. Zaznaczony tekst czyta dopiero po Twoim kliknięciu w menu albo skrócie
// (uprawnienie activeTab) i przekazuje go wyłącznie do panelu wtyczki przez chrome.storage.session (pamięć przeglądarki).
// Nie ma tu żadnego połączenia z siecią.

const api = globalThis.browser ?? globalThis.chrome;
const INCOMING = 'czystyprompt.incoming';
const WINDOW = 'czystyprompt.panelWindow';
const MENU = [
  { id: 'mask', title: 'Ukryj dane osobowe (krok 1)' },
  { id: 'restore', title: 'Przywróć dane w odpowiedzi AI (krok 2)' },
];
const hasSidePanel = !!api.sidePanel?.open; // Chrome, Edge
const hasSidebar = !!api.sidebarAction?.open; // Firefox

// Menu zostaje zapamiętane przez przeglądarkę, więc tworzymy je przy instalacji i aktualizacji (po kolei, bez dubli)
let menuJob = Promise.resolve();
function setupMenu() {
  const add = (item) => new Promise((done) => api.contextMenus.create(item, () => { void api.runtime.lastError; done(); }));
  menuJob = menuJob.then(async () => {
    try { await api.contextMenus.removeAll(); } catch { /* nic do usunięcia */ }
    await add({ id: 'czystyprompt', title: 'CzystyPrompt', contexts: ['selection'] });
    for (const m of MENU) await add({ id: m.id, parentId: 'czystyprompt', title: m.title, contexts: ['selection'] });
  });
  return menuJob;
}
api.runtime.onInstalled.addListener(setupMenu);

// Ikona na pasku otwiera panel (Chrome, Edge), pasek boczny (Firefox) albo małe okno (przeglądarka bez panelu)
if (api.sidePanel?.setPanelBehavior) api.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
else api.action.onClicked.addListener(() => (hasSidebar ? api.sidebarAction.toggle() : openWindow()));

// Przeglądarka bez panelu bocznego: ten sam panel w małym oknie obok
async function openWindow() {
  try {
    const id = (await api.storage.session.get(WINDOW))?.[WINDOW];
    if (id != null) return await api.windows.update(id, { focused: true });
  } catch { /* okno zamknięte — otwieramy nowe */ }
  const w = await api.windows.create({ url: api.runtime.getURL('sidepanel.html'), type: 'popup', width: 440, height: 860 });
  await api.storage.session.set({ [WINDOW]: w.id });
}

// Wywoływać od razu w obsłudze kliknięcia — przeglądarka otwiera panel tylko w odpowiedzi na gest użytkownika
function openPanel(tab) {
  try {
    if (hasSidePanel) return api.sidePanel.open({ windowId: tab.windowId }).catch(() => {});
    if (hasSidebar) return api.sidebarAction.open().catch(() => {});
    return openWindow().catch(() => {});
  } catch { /* panel otworzy się z ikony */ }
}

// Uruchamiane na stronie: zaznaczenie z podziałem na wiersze (menu przeglądarki skleja wiersze w jeden)
function readSelection() {
  const el = document.activeElement;
  const field = el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && /^(text|search|email|tel|url)$/.test(el.type));
  if (field && el.selectionEnd > el.selectionStart) return el.value.slice(el.selectionStart, el.selectionEnd);
  return String(window.getSelection() ?? '');
}

async function selectedText(tab, frameId, fallback = '') {
  try {
    const [res] = await api.scripting.executeScript({ target: { tabId: tab.id, frameIds: [frameId || 0] }, func: readSelection });
    if (typeof res?.result === 'string' && res.result.trim()) return res.result;
  } catch { /* strona przeglądarki, PDF, obca ramka — zostaje tekst z menu */ }
  return fallback;
}

async function deliver(tab, kind, text) {
  if (!text || !text.trim()) return;
  const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  // Panel w małym oknie ma inne okno niż strona, więc wtedy bez adresu okna (przyjmie każdy panel)
  const windowId = hasSidePanel || hasSidebar ? tab.windowId : null;
  await api.storage.session.set({ [INCOMING]: { id, kind, text, windowId, at: Date.now() } });
}

function onMenuClick(info, tab) {
  if (!tab || !MENU.some((m) => m.id === info.menuItemId)) return;
  openPanel(tab);
  return selectedText(tab, info.frameId, info.selectionText ?? '').then((t) => deliver(tab, info.menuItemId, t));
}

function onCommand(command, tab) {
  if (!tab) return;
  const kind = command === 'restore-selection' ? 'restore' : 'mask';
  openPanel(tab);
  return selectedText(tab, 0).then((t) => deliver(tab, kind, t));
}

api.contextMenus.onClicked.addListener(onMenuClick);
api.commands.onCommand.addListener(onCommand);
