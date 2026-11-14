// Składa wszystko z jednego kodu:
//   index.html               — strona w JEDNYM pliku (moduły JS, CSS i fonty w środku, zero zależności)
//   dist/chrome/, dist/firefox/ i paczki .zip — wtyczka do przeglądarki (ten sam interfejs w panelu bocznym)
// Uruchom: node scripts/build.mjs
import { readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync, readdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative, resolve } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const pkg = JSON.parse(read('package.json'));
const engineVersion = read('src/index.js').match(/export const VERSION = '([^']+)'/)?.[1];
if (engineVersion !== pkg.version) throw new Error(`Różne wersje: package.json ${pkg.version}, src/index.js ${engineVersion}`);

// --- mini-bundler: każdy moduł we własnym zakresie, importy → odczyt z rejestru ---
function bundle(entry) {
  const modules = new Map();
  function load(id) {
    if (modules.has(id)) return;
    modules.set(id, null);
    let code = read(id);
    const exports = [];
    const deps = [];
    const dep = (spec) => {
      const target = relative(root, resolve(dirname(join(root, id)), spec));
      deps.push(target);
      return target;
    };
    const names = (list) =>
      list.split(',').map((x) => x.trim()).filter(Boolean).map((x) => {
        const [a, b] = x.split(/\s+as\s+/);
        return { from: a.trim(), to: (b ?? a).trim() };
      });
    code = code.replace(/export\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"];?/g, (_, list, spec) => {
      const t = dep(spec);
      const n = names(list);
      exports.push(...n.map((x) => x.to));
      return `const { ${n.map((x) => (x.from === x.to ? x.from : `${x.from}: ${x.to}`)).join(', ')} } = __m[${JSON.stringify(t)}];`;
    });
    code = code.replace(/import\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"];?/g, (_, list, spec) => {
      const t = dep(spec);
      const n = names(list);
      return `const { ${n.map((x) => (x.from === x.to ? x.from : `${x.from}: ${x.to}`)).join(', ')} } = __m[${JSON.stringify(t)}];`;
    });
    if (/^\s*import\s/m.test(code)) throw new Error(`Nieobsługiwany import w ${id}`);
    code = code.replace(/^export\s+(async\s+function|function|const|let|class)\s+([A-Za-z_$][\w$]*)/gm, (_, kw, name) => {
      exports.push(name);
      return `${kw} ${name}`;
    });
    if (/^export\s/m.test(code)) throw new Error(`Nieobsługiwany eksport w ${id}`);
    for (const d of deps) load(d);
    modules.set(id, { code, exports, deps });
  }
  load(entry);

  // kolejność: zależności przed modułami, które ich używają
  const order = [];
  const seen = new Set();
  const visit = (id) => {
    if (seen.has(id)) return;
    seen.add(id);
    for (const d of modules.get(id).deps) visit(d);
    order.push(id);
  };
  visit(entry);

  const code =
    'const __m = Object.create(null);\n' +
    order
      .map((id) => {
        const m = modules.get(id);
        return `// ===== ${id} =====\n__m[${JSON.stringify(id)}] = (() => {\n${m.code}\nreturn { ${m.exports.join(', ')} };\n})();`;
      })
      .join('\n');
  return { code, order };
}

// {{PART:nazwa}} → app/parts/nazwa.html. Podstawiamy funkcją / split-join, żeby „$&” w treści nie było wzorcem.
const withParts = (html) => html.replace(/\{\{PART:([\w-]+)\}\}/g, (_, name) => read(`app/parts/${name}.html`).trimEnd());
const fill = (html, map) => Object.entries(map).reduce((h, [k, v]) => h.split(`{{${k}}}`).join(v), html);
const LEFTOVER = /\{\{(PART:[\w-]+|FONTS|STYLE|SCRIPT|VERSION)\}\}/;

const FONTS = [['Sora-Regular.woff2', 400], ['Sora-SemiBold.woff2', 600], ['Sora-Bold.woff2', 700]];
const fontFace = (src, weight) => `@font-face{font-family:'Sora';font-style:normal;font-weight:${weight};font-display:swap;src:url(${src}) format('woff2')}`;

// ---------- 1. strona: jeden plik ----------
{
  const { code, order } = bundle('app/app.js');
  const fonts = FONTS.map(([file, w]) => fontFace(`data:font/woff2;base64,${readFileSync(join(root, 'app/fonts', file)).toString('base64')}`, w)).join('\n');
  const shell = withParts(read('app/index.html'));
  if (LEFTOVER.test(fill(shell, { FONTS: '', STYLE: '', SCRIPT: '', VERSION: '' }))) throw new Error('Niepodstawiony znacznik {{…}} w app/index.html');
  const html = fill(shell, {
    FONTS: fonts,
    STYLE: read('app/style.css'),
    SCRIPT: code.replace(/<\/script/gi, '<\\/script'),
    VERSION: pkg.version,
  });
  writeFileSync(join(root, 'index.html'), html);
  console.log(`index.html: ${(html.length / 1024).toFixed(0)} KB, moduły: ${order.join(', ')}`);
}

// ---------- 2. wtyczka: Chrome/Edge i Firefox ----------
const DESCRIPTION = 'Ukryj imiona, nazwiska, PESEL i inne dane, zanim wkleisz tekst do AI. Przywróć je w odpowiedzi. Działa lokalnie.';
if (DESCRIPTION.length > 132) throw new Error(`Opis wtyczki ma ${DESCRIPTION.length} znaków, limit sklepu to 132`);
// Panel: tylko pliki z wtyczki, zero połączeń (connect-src przez default-src 'none')
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; form-action 'none'; base-uri 'none'";
const ICONS = { 16: 'icons/16.png', 32: 'icons/32.png', 48: 'icons/48.png', 128: 'icons/128.png' };

function manifest(target) {
  const m = {
    manifest_version: 3,
    name: 'CzystyPrompt — ukryj dane osobowe przed AI',
    short_name: 'CzystyPrompt',
    version: pkg.version,
    description: DESCRIPTION,
    homepage_url: 'https://czystyprompt.nocodework.io',
    icons: ICONS,
    action: { default_title: 'CzystyPrompt — otwórz panel', default_icon: { 16: ICONS[16], 32: ICONS[32] } },
    // Bez dostępu do stron: zaznaczenie czytamy tylko po kliknięciu (activeTab + scripting)
    permissions: ['contextMenus', 'storage', 'activeTab', 'scripting'],
    commands: {
      'mask-selection': { suggested_key: { default: 'Alt+Shift+U' }, description: 'Ukryj dane osobowe w zaznaczonym tekście' },
      'restore-selection': { suggested_key: { default: 'Alt+Shift+P' }, description: 'Przywróć dane w zaznaczonej odpowiedzi AI' },
    },
    content_security_policy: { extension_pages: CSP },
  };
  if (target === 'chrome') {
    m.permissions.unshift('sidePanel');
    m.side_panel = { default_path: 'sidepanel.html' };
    m.background = { service_worker: 'background.js' };
    m.minimum_chrome_version = '116';
  } else {
    m.sidebar_action = { default_panel: 'sidepanel.html', default_title: 'CzystyPrompt', default_icon: { 16: ICONS[16], 32: ICONS[32] }, open_at_install: false };
    m.background = { scripts: ['background.js'] };
    m.browser_specific_settings = {
      gecko: { id: 'czystyprompt@nocodework.io', strict_min_version: '140.0', data_collection_permissions: { required: ['none'] } },
    };
  }
  return m;
}

const iconDir = join(root, 'ext/icons');
const missing = Object.values(ICONS).filter((p) => !existsSync(join(root, 'ext', p)));
if (missing.length) throw new Error(`Brak ikon wtyczki: ${missing.join(', ')}`);

const panel = bundle('ext/panel.js');
const panelHtml = fill(withParts(read('ext/sidepanel.html')), { VERSION: pkg.version });
if (LEFTOVER.test(panelHtml)) throw new Error('Niepodstawiony znacznik {{…}} w ext/sidepanel.html');
if (/\sstyle="/.test(panelHtml)) throw new Error('Atrybut style="" w panelu — CSP wtyczki go zablokuje, użyj klasy w CSS');
const panelCss = [FONTS.map(([file, w]) => fontFace(`fonts/${file}`, w)).join('\n'), read('app/style.css'), read('ext/panel.css')].join('\n');

for (const target of ['chrome', 'firefox']) {
  const out = join(root, 'dist', target);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'fonts'), { recursive: true });
  mkdirSync(join(out, 'icons'), { recursive: true });
  writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest(target), null, 2) + '\n');
  writeFileSync(join(out, 'sidepanel.html'), panelHtml);
  writeFileSync(join(out, 'panel.css'), panelCss);
  writeFileSync(join(out, 'panel.js'), `// CzystyPrompt ${pkg.version} — panel wtyczki, złożony z kodu: https://github.com/nocodework/czystyprompt\n` + panel.code);
  copyFileSync(join(root, 'ext/background.js'), join(out, 'background.js'));
  for (const [file] of FONTS) copyFileSync(join(root, 'app/fonts', file), join(out, 'fonts', file));
  for (const f of readdirSync(iconDir).filter((f) => f.endsWith('.png'))) copyFileSync(join(iconDir, f), join(out, 'icons', f));
  const zip = join(root, 'dist', `czystyprompt-${target}-${pkg.version}.zip`);
  rmSync(zip, { force: true });
  execFileSync('zip', ['-r', '-X', '-q', zip, '.'], { cwd: out });
  console.log(`dist/${target}/ + ${relative(root, zip)}`);
}
