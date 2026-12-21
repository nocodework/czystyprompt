// Wspólny interfejs strony i panelu wtyczki. Obudowa (app/app.js albo ext/panel.js) podaje, gdzie zapisywać:
//   env.local    — pamięć trwała, używana tylko po zaznaczeniu „Zapamiętaj”
//   env.volatile — pamięć do zamknięcia przeglądarki na listę i ustawienia (wtyczka) albo null (strona: nie zapisujemy)
//   env.tab      — słownik sesji (strona: karta, wtyczka: do zamknięcia przeglądarki)
//   env.kind     — 'strona' | 'wtyczka' (trafia do szablonu zgłoszenia błędu)
// Każdy magazyn ma synchroniczne get/set/del na tekstach.
import { Session, CATEGORIES, VERSION, parseList, detectTable } from '../src/index.js';

const $ = (s) => document.querySelector(s);

// Elementy budujemy z węzłów, bez innerHTML: tekst z pól nigdy nie staje się kodem HTML
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  el.append(...kids.flat().filter((k) => k != null && k !== false));
  return el;
}

const CAT_ORDER = ['pesel', 'nip', 'regon', 'konto', 'email', 'telefon', 'dokument', 'adres', 'urodzenie', 'wiek', 'profil', 'karta', 'kwota', 'data'];
const CAT_SHORT = { konto: 'Konto bankowe', dokument: 'Dowód, paszport', urodzenie: 'Data urodzenia', profil: 'Linki do profili', data: 'Wszystkie daty' };
const SETTINGS = { people: 'czystyprompt.people', terms: 'czystyprompt.terms', keep: 'czystyprompt.keep', options: 'czystyprompt.options' };
const REMEMBER = 'czystyprompt.remember';
const SESSION = 'czystyprompt.session';

export function startApp(env) {
  const { local, tab } = env;
  const volatile = env.volatile ?? null;

  const els = {
    people: $('#people'), terms: $('#terms'), keep: $('#keep'), cats: $('#cats'), optDict: $('#optDict'), remember: $('#remember'),
    tablebar: $('#tablebar'), tbInfo: $('#tbInfo'), chips: $('#chips'), hideSel: $('#hideSel'), pop: $('#pop'), popAction: $('#popAction'),
    src: $('#src'), masked: $('#masked'), stats: $('#stats'), warn: $('#warn'), copyMasked: $('#copyMasked'),
    ai: $('#ai'), restored: $('#restored'), rstats: $('#rstats'), rwarn: $('#rwarn'), copyRestored: $('#copyRestored'),
    rows: $('#rows'), dictCount: $('#dictCount'), peopleCount: $('#peopleCount'), toast: $('#toast'), clear: $('#clear'),
  };

  // ---------- ustawienia ----------

  const defaults = new Session().options;
  for (const cat of CAT_ORDER) {
    els.cats.append(h('label', { class: 'check' }, h('input', { type: 'checkbox', 'data-cat': cat }), h('span', { class: 'box' }), CAT_SHORT[cat] ?? CATEGORIES[cat].label));
  }

  function readOptions() {
    const categories = {};
    for (const i of els.cats.querySelectorAll('input')) categories[i.dataset.cat] = i.checked;
    return {
      mode: document.querySelector('input[name=mode]:checked').value,
      useDictionary: els.optDict.checked,
      categories,
    };
  }

  function writeOptions(o) {
    for (const i of els.cats.querySelectorAll('input')) i.checked = !!(o.categories ?? defaults.categories)[i.dataset.cat];
    els.optDict.checked = o.useDictionary !== false;
    const mode = o.mode === 'tags' ? 'tags' : 'natural';
    document.querySelector(`input[name=mode][value=${mode}]`).checked = true;
  }

  const remembered = local.get(REMEMBER) === '1';
  els.remember.checked = remembered;
  const from = remembered ? local : volatile;
  if (from) {
    els.people.value = from.get(SETTINGS.people) ?? '';
    els.terms.value = from.get(SETTINGS.terms) ?? '';
    els.keep.value = from.get(SETTINGS.keep) ?? '';
    try { writeOptions(JSON.parse(from.get(SETTINGS.options) ?? '{}')); } catch { writeOptions(defaults); }
  } else writeOptions(defaults);

  // Z „Zapamiętaj” zapis trwały, bez niego — tylko do zamknięcia przeglądarki (wtyczka) albo wcale (strona).
  function persistSettings() {
    const values = {
      [SETTINGS.people]: els.people.value,
      [SETTINGS.terms]: els.terms.value,
      [SETTINGS.keep]: els.keep.value,
      [SETTINGS.options]: JSON.stringify(readOptions()),
    };
    const keepIn = els.remember.checked ? local : volatile;
    const dropFrom = els.remember.checked ? volatile : local;
    if (els.remember.checked) local.set(REMEMBER, '1');
    else local.del(REMEMBER);
    for (const [k, v] of Object.entries(values)) {
      keepIn?.set(k, v);
      dropFrom?.del(k);
    }
  }

  // ---------- sesja ----------
  // „committed” to słownik, z którego przywracamy. Podgląd liczymy na kopii, a zapisujemy dopiero przy kopiowaniu,
  // żeby pisanie litera po literze nie tworzyło śmieciowych osób w słowniku.

  const readSession = () => {
    try {
      const saved = tab.get(SESSION);
      return saved ? Session.fromJSON(JSON.parse(saved)) : new Session();
    } catch { return new Session(); }
  };
  let committed = readSession();

  const apply = (s) => {
    if (s.peopleText !== els.people.value) s.setPeople(els.people.value);
    if (s.termsText !== els.terms.value) s.setTerms(els.terms.value);
    if (s.keepText !== els.keep.value) s.setKeep(els.keep.value);
    s.setOptions(readOptions());
    return s;
  };
  const previewSession = () => apply(Session.fromJSON(JSON.parse(JSON.stringify(committed.toJSON()))));
  const saveSession = () => tab.set(SESSION, JSON.stringify(committed.toJSON()));

  // ---------- rysowanie ----------

  const catName = (cat) => {
    if (cat === 'osoba') return 'osoba';
    if (cat === 'kolumna') return 'komórka tabeli';
    const label = CATEGORIES[cat]?.label ?? 'ukryte';
    return label === label.toLocaleUpperCase('pl') ? label : label.toLocaleLowerCase('pl'); // PESEL zostaje PESEL
  };

  function renderSegments(target, segments, kind) {
    target.replaceChildren(
      ...segments.map((s, i) => {
        if (!s.cat) return s.text;
        const title = kind === 'mask' ? `Ukryte (${catName(s.cat)}): ${s.original}. Kliknij, żeby nie ukrywać.` : `W odpowiedzi AI było: ${s.original}`;
        return h('mark', { class: kind === 'mask' ? 'r' : 'back', 'data-cat': s.cat, 'data-i': i, title }, s.text);
      }),
    );
  }

  const plural = (n, one, few, many) => {
    const n10 = n % 10, n100 = n % 100;
    if (n === 1) return one;
    if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few;
    return many;
  };

  function statsLine(stats) {
    const parts = [];
    if (stats.osoby) parts.push([h('b', {}, String(stats.osoby)), ` ${plural(stats.osoby, 'osoba', 'osoby', 'osób')}`]);
    for (const [cat, n] of Object.entries(stats)) {
      if (cat === 'osoby' || cat === 'osoba') continue;
      parts.push([h('b', {}, String(n)), ` × ${cat === 'custom' ? 'słowo z listy' : catName(cat)}`]);
    }
    if (!parts.length) return ['Nie znaleziono nazwisk ani numerów. Opis sytuacji nadal może wskazywać osobę, więc przeczytaj tekst, zanim go wyślesz.'];
    return ['Ukryto: ', ...parts.flatMap((p, i) => (i ? [' · ', ...p] : p))];
  }

  // ---------- tabela z Excela ----------

  let table = null;
  let tableSig = '';
  let tableHide = [];
  function refreshTable() {
    const tb = detectTable(els.src.value);
    if (!tb) { table = null; tableSig = ''; els.tablebar.hidden = true; return; }
    const sig = `${tb.delim}|${tb.header}|${tb.columns.map((c) => c.name).join('|')}|${tb.columns.length}`;
    if (sig !== tableSig) { tableSig = sig; tableHide = previewSession().suggestColumns(tb); }
    table = tb;
    const rows = tb.rows.length - (tb.header ? 1 : 0);
    const cols = tb.columns.length;
    els.tbInfo.textContent = `Tabela: ${rows} ${plural(rows, 'wiersz', 'wiersze', 'wierszy')}, ${cols} ${plural(cols, 'kolumna', 'kolumny', 'kolumn')}.`;
    els.chips.replaceChildren(
      ...tb.columns.map((c, i) =>
        h('button', { class: 'chip', type: 'button', 'data-i': i, 'aria-pressed': String(!!tableHide[i]) }, h('span', { class: 'l' }, c.letter), c.name || `Kolumna ${c.letter}`),
      ),
    );
    els.tablebar.hidden = false;
  }
  const tableOpts = () => (table ? { table, hide: tableHide } : {});
  els.chips.addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    const i = Number(b.dataset.i);
    tableHide[i] = !tableHide[i];
    updateMasked();
  });

  let lastMasked = null;
  function updateMasked() {
    const text = els.src.value;
    closePop();
    refreshTable();
    if (!text.trim()) {
      els.masked.replaceChildren();
      els.stats.textContent = '';
      els.warn.hidden = true;
      els.copyMasked.disabled = true;
      lastMasked = null;
      return;
    }
    const r = previewSession().anonymize(text, tableOpts());
    lastMasked = r;
    renderSegments(els.masked, r.segments, 'mask');
    els.stats.replaceChildren(...statsLine(r.stats));
    els.copyMasked.disabled = false;
    if (r.warnings.length) {
      els.warn.hidden = false;
      els.warn.replaceChildren(
        h('b', {}, 'Uwaga: dane szczególnej kategorii.'),
        ` W tekście są informacje o: ${r.warnings
          .map((w) => `${w.label} (${w.words.join(', ')})`)
          .join('; ')}. CzystyPrompt ich nie usuwa, bo to nie są nazwiska ani numery. Zastanów się, czy AI naprawdę musi je dostać.`,
      );
    } else els.warn.hidden = true;
  }

  function updateRestored() {
    const text = els.ai.value;
    if (!text.trim()) {
      els.restored.replaceChildren();
      els.rstats.textContent = '';
      els.rwarn.hidden = true;
      els.copyRestored.disabled = true;
      return null;
    }
    const r = committed.restore(text);
    renderSegments(els.restored, r.segments, 'back');
    els.copyRestored.disabled = false;
    els.rstats.replaceChildren(
      ...(r.count
        ? ['Przywrócono: ', h('b', {}, String(r.count)), ` ${plural(r.count, 'miejsce', 'miejsca', 'miejsc')}`]
        : [committed.entities.length || committed.values.size
            ? 'Nie znalazłem tu pseudonimów z tej sesji.'
            : 'Słownik sesji jest pusty — najpierw ukryj tekst w kroku 1 i skopiuj go.']),
    );
    if (r.warnings.length) {
      els.rwarn.hidden = false;
      els.rwarn.replaceChildren(...r.warnings.flatMap((w, i) => (i ? [h('br'), w] : [w])));
    } else els.rwarn.hidden = true;
    return r;
  }

  function renderDict() {
    const rows = committed.mapping();
    els.dictCount.textContent = rows.length ? `${rows.length} ${plural(rows.length, 'pozycja', 'pozycje', 'pozycji')}` : 'pusty';
    els.rows.replaceChildren(
      ...(rows.length
        ? rows.map((r) => {
            const kind = r.kind === 'osoba' ? 'osoba' : r.kind.toLocaleLowerCase('pl');
            return h('li', {}, h('span', {}, h('span', { class: 'k' }, kind), r.original), h('span', { class: 'arrow' }, '→'), h('span', { class: 'fake' }, r.replacement));
          })
        : [h('li', { class: 'empty' }, 'Tu zobaczysz, co na co zamieniliśmy. Słownik powstaje, gdy skopiujesz tekst w kroku 1.')]),
    );
  }

  function updatePeopleCount() {
    const n = parseList(els.people.value).length;
    els.peopleCount.textContent = n ? `${n} ${plural(n, 'osoba', 'osoby', 'osób')}` : '';
  }

  // ---------- kopiowanie ----------

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.append(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    }
  }

  let toastTimer;
  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('on'), 2600);
  }

  async function copyMasked() {
    if (!els.src.value.trim()) return;
    apply(committed);
    refreshTable();
    const r = committed.anonymize(els.src.value, tableOpts());
    saveSession();
    renderDict();
    const ok = await copy(r.text);
    toast(ok ? 'Skopiowane. Wklej do AI, a odpowiedź wklej w kroku 2.' : 'Nie udało się skopiować — zaznacz tekst i skopiuj ręcznie.');
    updateRestored();
  }

  async function copyRestored() {
    const r = committed.restore(els.ai.value);
    const ok = await copy(r.text);
    toast(ok ? 'Skopiowane z prawdziwymi danymi.' : 'Nie udało się skopiować — zaznacz tekst i skopiuj ręcznie.');
  }

  // ---------- zakładki i skróty ----------

  let step = 1;
  function show(n) {
    step = n;
    $('#tab1').setAttribute('aria-selected', String(n === 1));
    $('#tab2').setAttribute('aria-selected', String(n === 2));
    $('#step1').hidden = n !== 1;
    $('#step2').hidden = n !== 2;
    if (n === 2) updateRestored();
  }
  $('#tab1').addEventListener('click', () => show(1));
  $('#tab2').addEventListener('click', () => show(2));

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      step === 1 ? copyMasked() : copyRestored();
    }
  });

  // Ctrl+V poza polami: wklej do aktualnego kroku
  document.addEventListener('paste', (e) => {
    const t = e.target;
    if (t instanceof HTMLTextAreaElement || t instanceof HTMLInputElement) return;
    const text = e.clipboardData?.getData('text/plain');
    if (!text) return;
    e.preventDefault();
    const field = step === 1 ? els.src : els.ai;
    field.value = text;
    field.dispatchEvent(new Event('input'));
    field.focus();
  });

  // ---------- zdarzenia ----------

  let timer;
  const debounce = (fn, ms = 120) => () => { clearTimeout(timer); timer = setTimeout(fn, ms); };
  els.src.addEventListener('input', debounce(updateMasked));
  els.ai.addEventListener('input', debounce(updateRestored));
  for (const el of [els.people, els.terms, els.keep]) {
    el.addEventListener('input', debounce(() => { updatePeopleCount(); updateMasked(); persistSettings(); }, 200));
  }
  document.querySelector('aside.settings').addEventListener('change', (e) => {
    if (e.target === els.remember) { persistSettings(); toast(els.remember.checked ? 'Zapamiętam listę i ustawienia w tej przeglądarce.' : 'Usunięte z pamięci przeglądarki.'); return; }
    persistSettings();
    updateMasked();
  });
  els.copyMasked.addEventListener('click', copyMasked);
  els.copyRestored.addEventListener('click', copyRestored);

  $('#demo').addEventListener('click', () => {
    if (!els.people.value.trim()) els.people.value = 'Jan Kowalski\nKatarzyna Nowak-Jeziorańska\nWilk Piotr';
    if (!els.terms.value.trim()) els.terms.value = 'Transbud = Firma';
    els.src.value = `Notatka z rozmowy okresowej — Transbud, dział logistyki, 14.10.2026.

Rozmowę z Janem Kowalskim przeprowadziła Anna Zielińska. Kasia z kadr (p. Nowak-Jeziorańska) potwierdziła, że Kowalski chce przejść na pół etatu od stycznia.
Jan dobrze ocenia współpracę z Piotrem Wilkiem, ale ma uwagi do pana Brzęczyszczykiewicza. Wilk zgłosił się na mentora dla nowych osób.

Kontakt: jan.kowalski@example.com, tel. 601 234 567. PESEL 99610101230, konto PL61 1090 1014 0000 0712 1981 2874.
Adres: ul. Długa 5/3, 00-950 Warszawa.`;
    updatePeopleCount();
    updateMasked();
    persistSettings();
  });

  $('#save').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(committed.toJSON(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    a.download = `czystyprompt-sesja-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $('#load').addEventListener('click', () => $('#loadFile').click());
  $('#loadFile').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      committed = Session.fromJSON(JSON.parse(await file.text()));
      els.people.value = committed.peopleText ?? '';
      els.terms.value = committed.termsText ?? '';
      writeOptions(committed.options);
      saveSession();
      renderDict();
      updatePeopleCount();
      updateMasked();
      updateRestored();
      toast('Sesja wczytana. Możesz przywracać odpowiedzi.');
    } catch (err) {
      toast(err.message || 'To nie jest plik sesji CzystyPrompt.');
    }
    e.target.value = '';
  });

  // Czyszczenie w dwóch kliknięciach (okno „confirm” nie wszędzie działa, np. w panelu bocznym)
  let clearArmed = 0;
  const disarm = () => { clearArmed = 0; els.clear.textContent = 'Wyczyść sesję'; els.clear.classList.remove('armed'); };
  els.clear.addEventListener('click', () => {
    if (Date.now() - clearArmed > 4000) {
      clearArmed = Date.now();
      els.clear.textContent = 'Na pewno? Kliknij jeszcze raz';
      els.clear.classList.add('armed');
      toast('Po wyczyszczeniu nie przywrócisz odpowiedzi AI do wcześniejszych tekstów.');
      setTimeout(() => { if (clearArmed && Date.now() - clearArmed >= 4000) disarm(); }, 4100);
      return;
    }
    disarm();
    committed.reset();
    tab.del(SESSION);
    // Czyścimy wszystko, co może zawierać dane: oba teksty, tabelę, słownik i listę osób.
    // Lista zostaje tylko wtedy, gdy użytkownik sam zaznaczył „Zapamiętaj”.
    els.src.value = '';
    els.ai.value = '';
    table = null; tableSig = ''; tableHide = [];
    const kept = els.remember.checked;
    if (!kept) {
      els.people.value = '';
      els.terms.value = '';
      els.keep.value = '';
      persistSettings();
    }
    updatePeopleCount();
    renderDict();
    updateMasked();
    updateRestored();
    toast(kept ? 'Wyczyszczone: teksty i słownik. Zapamiętana lista zostaje, odznacz „Zapamiętaj”, żeby ją usunąć.' : 'Wyczyszczone: teksty, słownik i lista osób.');
  });

  // ---------- ręcznie: ukryj zaznaczone / nie ukrywaj ----------

  const sameLine = (a, b) => a.toLocaleLowerCase('pl') === b.toLocaleLowerCase('pl');
  const linesOf = (ta) => ta.value.split('\n').map((l) => l.trim()).filter(Boolean);
  function addLine(ta, line) {
    const lines = linesOf(ta);
    if (!lines.some((l) => sameLine(l.split('=')[0].trim(), line))) lines.push(line);
    ta.value = lines.join('\n');
  }
  function removeLine(ta, line) {
    ta.value = linesOf(ta).filter((l) => !sameLine(l, line)).join('\n');
  }
  const titleCase = (s) => s.replace(/(^|[\s-])(\p{Ll})/gu, (m, a, b) => a + b.toLocaleUpperCase('pl'));

  let pendingSel = '';
  function trackSelection() {
    let t = '';
    if (document.activeElement === els.src) {
      t = els.src.value.slice(els.src.selectionStart, els.src.selectionEnd);
    } else {
      const sel = getSelection();
      if (sel && !sel.isCollapsed && els.masked.contains(sel.anchorNode) && els.masked.contains(sel.focusNode)) {
        // zaznaczenie zahaczające o już ukryte fragmenty pomijamy
        const touchesMark = [...els.masked.querySelectorAll('mark')].some((m) => sel.containsNode(m, true));
        if (!touchesMark) t = sel.toString();
      }
    }
    t = t.trim().replace(/\s+/g, ' ');
    if (t.length < 2 || t.length > 80 || /[\[\]]/.test(t)) t = '';
    pendingSel = t;
    els.hideSel.disabled = !t;
    els.hideSel.textContent = t ? `Ukryj „${t.length > 24 ? t.slice(0, 23) + '…' : t}”` : 'Ukryj zaznaczone';
  }
  document.addEventListener('selectionchange', trackSelection);
  for (const ev of ['select', 'keyup', 'mouseup']) els.src.addEventListener(ev, trackSelection);
  els.hideSel.addEventListener('mousedown', (e) => e.preventDefault()); // nie zabieraj zaznaczenia
  els.hideSel.addEventListener('click', () => {
    const t = pendingSel;
    if (!t) return;
    // „Jan Wiśniewski” → lista osób (odmiana, zdrobnienia); reszta → słowa do ukrycia
    const person = /^\p{Lu}[\p{Ll}'’-]+(?:[ -]\p{Lu}[\p{Ll}'’-]+){1,2}$/u.test(t);
    if (person) addLine(els.people, t);
    else addLine(els.terms, t);
    removeLine(els.keep, t);
    updatePeopleCount();
    persistSettings();
    updateMasked();
    toast(person ? `Dodane do „Twoi ludzie”: ${t}` : `Dodane do „Słowa do ukrycia”: ${t}`);
    pendingSel = '';
    els.hideSel.disabled = true;
    els.hideSel.textContent = 'Ukryj zaznaczone';
  });

  let popDo = null;
  function closePop() { els.pop.hidden = true; popDo = null; }
  els.masked.addEventListener('click', (e) => {
    const m = e.target.closest('mark.r');
    if (!m || !getSelection().isCollapsed) return;
    const seg = lastMasked?.segments[Number(m.dataset.i)];
    if (!seg) return;
    if (seg.cat === 'kolumna') {
      const col = table?.columns[seg.col];
      els.popAction.textContent = `Pokaż kolumnę „${col?.name || `Kolumna ${col?.letter ?? ''}`}”`;
      popDo = () => { tableHide[seg.col] = false; updateMasked(); };
    } else {
      const word = seg.cat === 'osoba' && seg.base ? titleCase(seg.base) : seg.original;
      els.popAction.textContent = `Nie ukrywaj „${word}”`;
      popDo = () => {
        addLine(els.keep, word);
        persistSettings();
        updateMasked();
        toast(`„${word}” nie będzie ukrywane. Cofniesz to w ustawieniach: „Nie ukrywaj”.`);
      };
    }
    const r = m.getBoundingClientRect();
    els.pop.hidden = false;
    const w = els.pop.offsetWidth;
    els.pop.style.left = `${Math.max(8, Math.min(r.left + scrollX, scrollX + innerWidth - w - 8))}px`;
    els.pop.style.top = `${r.bottom + scrollY + 6}px`;
    els.popAction.focus();
    e.stopPropagation();
  });
  els.popAction.addEventListener('click', () => { const f = popDo; closePop(); f?.(); });
  document.addEventListener('click', (e) => { if (!els.pop.hidden && !els.pop.contains(e.target)) closePop(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePop(); });
  addEventListener('resize', closePop);

  // motyw
  const theme = local.get('czystyprompt.theme');
  if (theme) document.documentElement.dataset.theme = theme;
  $('#theme').addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme
      ? document.documentElement.dataset.theme === 'dark'
      : matchMedia('(prefers-color-scheme: dark)').matches;
    const next = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    local.set('czystyprompt.theme', next);
  });

  // ustawienia na wąskim ekranie (telefon, panel boczny)
  const aside = $('#settings');
  const toggle = $('#settingsToggle');
  if (matchMedia('(max-width: 860px)').matches) aside.classList.add('collapsed');
  toggle.addEventListener('click', () => {
    const collapsed = aside.classList.toggle('collapsed');
    toggle.setAttribute('aria-expanded', String(!collapsed));
    toggle.textContent = collapsed ? 'Ustawienia ▸' : 'Ustawienia ▾';
  });

  // Zgłoszenie błędu: gotowy szablon maila, bez treści z pól (mogą zawierać prawdziwe dane)
  $('#report').href = 'mailto:czystyprompt@nocodework.io?subject=' + encodeURIComponent(`CzystyPrompt ${VERSION} (${env.kind}) — zgłoszenie`) + '&body=' + encodeURIComponent(
    'Uwaga: nie wklejaj prawdziwych danych osobowych. Przepisz przykład ze zmyślonymi imionami i nazwiskami.\n\n' +
    'Tekst (zmyślony):\n\n\nCo zrobił CzystyPrompt:\n\n\nCo powinien zrobić:\n\n\n' +
    `Wersja: ${VERSION} (${env.kind}), przeglądarka: ${navigator.userAgent}`);
  if (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) for (const k of document.querySelectorAll('kbd.mod')) k.textContent = '⌘';
  updatePeopleCount();
  renderDict();
  updateMasked();

  // ---------- dla obudowy (wtyczka) ----------

  // Tekst z zaznaczenia na stronie: krok 1 (ukryj) albo krok 2 (przywróć)
  function load(kind, text) {
    closePop();
    if (kind === 'restore') {
      show(2);
      els.ai.value = text;
      els.ai.scrollTop = 0;
      return updateRestored();
    }
    show(1);
    els.src.value = text;
    els.src.scrollTop = 0;
    updateMasked();
    return lastMasked;
  }

  // Słownik zmieniony w innym oknie (wtyczka: panele w kilku oknach dzielą jedną sesję)
  function reloadSession() {
    committed = readSession();
    renderDict();
    updateRestored();
  }

  return { load, show, toast, reloadSession };
}
