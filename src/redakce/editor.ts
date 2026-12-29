// Redakce v prohlížeči: seznam článků, editor textu (Tiptap), fotky a publikování. Server je v api.ts.
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import { TableKit } from '@tiptap/extension-table';

type Clanek = { CLANEK_ID: number | null } & Record<`CLANEK_${'FLAG' | 'DATUM' | 'AUTOR' | 'KATEGORIE' | 'NADPIS' | 'BODY' | 'TAGS' | 'INTRO_IMG' | 'FULL_IMG' | 'META_DESC'}`, string | null>;
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const pole = (id: string) => $<HTMLInputElement>(id);
const API = '/redakce/api/';
const STARY_WEB = 'https://www.golftour.cz/';
const MAX_STRANA = 1600;

// ---- zprávy a server ----
let casovac = 0;
function zprava(text: string, druh: 'ok' | 'chyba' | 'prace' = 'ok') {
  const z = $('zprava');
  clearTimeout(casovac);
  z.textContent = text; z.dataset.druh = druh; z.hidden = !text;
  if (druh === 'ok' && text) casovac = window.setTimeout(() => { z.hidden = true; }, 8000);
}
let cekaNaPrihlaseni: Promise<void> | null = null;
/** Otevře přihlášení nad rozepsaným článkem, takže se při vypršení nic neztratí. */
function prihlasit(): Promise<void> {
  return (cekaNaPrihlaseni ??= new Promise<void>((hotovo) => {
    const okno = $<HTMLDialogElement>('prihlaseni');
    okno.showModal();
    $<HTMLFormElement>('p-form').onsubmit = async (e) => {
      e.preventDefault();
      $('p-chyba').textContent = '';
      const r = await fetch(`${API}prihlaseni`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ heslo: pole('heslo').value }) }).catch(() => null);
      if (r?.ok) { pole('heslo').value = ''; okno.close(); $('odhlasit').hidden = false; cekaNaPrihlaseni = null; hotovo(); return; }
      $('p-chyba').textContent = (await r?.json().catch(() => null))?.chyba ?? 'Server neodpovídá. Zkontroluj připojení k internetu.';
    };
  }));
}
$('prihlaseni').addEventListener('cancel', (e) => e.preventDefault());
async function api(cesta: string, o: RequestInit = {}): Promise<any> {
  let r: Response;
  try { r = await fetch(API + cesta, o); } catch { throw new Error('Server neodpovídá. Zkontroluj připojení k internetu.'); }
  if (r.status === 401) { await prihlasit(); return api(cesta, o); }
  const d = await r.json().catch(() => null);
  if (!r.ok || !d) throw new Error(d?.chyba ?? `Server vrátil chybu ${r.status}.`);
  $('odhlasit').hidden = false;
  return d;
}
const poslat = (cesta: string, metoda: string, data: unknown) => api(cesta, { method: metoda, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
const text = (e: unknown) => (e instanceof Error ? e.message : String(e));

// ---- adresy fotek ----
// Obrázky ze starých článků mají adresu "images/aaa/articles/…": nejdřív se zkusí kopie na tomto webu, pak starý web. Do databáze se nic nepřepisuje.
function ukazat(img: HTMLImageElement, adresa: string, slozka = '') {
  const a = adresa.replace(/\\/g, '/');
  let dalsi: string[] = [];
  if (/^(https?:|data:|blob:|\/(?!images\/))/i.test(a)) dalsi = [a];
  else if (slozka) dalsi = [`/img/article/${slozka}/${a.replace(/^.*article\/(intro|full)\//i, '').replace(/^\/+/, '')}`, `/img/article/${a.replace(/^.*article\//i, '').replace(/^\/+/, '')}`];
  else { const c = a.replace(/^\/+/, ''); dalsi = [c.replace(/^images\/aaa\/articles?\//i, '/img/article/'), STARY_WEB + c].filter((x) => /^(\/|https)/.test(x)); }
  img.onerror = () => { const d = dalsi.shift(); if (d) img.src = d; else img.onerror = null; };
  img.src = dalsi.shift() ?? a;
}

// ---- fotky: zmenšení v prohlížeči a nahrání ----
async function zmensit(f: File): Promise<Blob> {
  if (f.type === 'image/gif') return f; // animace by se zmenšením ztratila
  const b = await createImageBitmap(f).catch(() => { throw new Error(`Fotku ${f.name} prohlížeč neumí otevřít. Ulož ji jako JPG a zkus to znovu.`); });
  const m = Math.min(1, MAX_STRANA / Math.max(b.width, b.height));
  const p = document.createElement('canvas');
  p.width = Math.max(1, Math.round(b.width * m)); p.height = Math.max(1, Math.round(b.height * m));
  const g = p.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(b, 0, 0, p.width, p.height);
  b.close();
  const doTypu = (t: string) => new Promise<Blob | null>((ok) => p.toBlob(ok, t, 0.84));
  const webp = await doTypu('image/webp');
  if (webp?.type === 'image/webp') return webp;
  // Safari neumí uložit WebP; PNG (průhlednost) zůstane PNG
  const jiny = await doTypu(f.type === 'image/png' ? 'image/png' : 'image/jpeg');
  if (!jiny) throw new Error(`Fotku ${f.name} se nepodařilo zmenšit.`);
  return jiny;
}
let nahrava = 0;
async function nahrat(f: File): Promise<string> {
  nahrava++;
  zprava(nahrava > 1 ? `Nahrávám fotky (${nahrava})…` : 'Nahrávám fotku…', 'prace');
  try {
    const b = await zmensit(f);
    return (await api(`foto?nazev=${encodeURIComponent(f.name)}`, { method: 'POST', headers: { 'Content-Type': b.type }, body: b })).adresa;
  } finally { if (!--nahrava) zprava(''); }
}
const obrazky = (d: DataTransfer | null) => [...(d?.files ?? [])].filter((f) => f.type.startsWith('image/') || /\.hei[cf]$/i.test(f.name));
async function doTextu(soubory: File[], pozice?: number) {
  let chyba = '';
  const pro = clanek;
  // popořadě, aby fotky zůstaly v pořadí, v jakém byly vybrané
  for (const f of soubory) {
    try {
      const src = await nahrat(f);
      if (clanek !== pro) return; // mezitím byl otevřený jiný článek
      const kam = Math.min(pozice ?? editor.state.selection.to, editor.state.doc.content.size);
      const pred = editor.state.doc.content.size;
      editor.chain().insertContentAt(kam, { type: 'image', attrs: { src } }).run();
      pozice = kam + editor.state.doc.content.size - pred;
    } catch (e) { chyba = text(e); }
  }
  if (chyba) zprava(chyba, 'chyba');
}

// ---- editor textu ----
const zarovnani = (e: HTMLElement) => { const a = (e.getAttribute('align') || e.style.float).toLowerCase(); return ['left', 'right', 'center'].includes(a) ? a : null; };
const Fotka = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: { default: null, parseHTML: (e) => e.getAttribute('width') ?? (e.style.width.replace(/px$/, '') || null) },
      // obtékání textem; vzhled a mezery určuje global.css (.clanek-body img[align])
      align: { default: null, parseHTML: (e) => zarovnani(e) },
    };
  },
  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement('img');
      const nastav = (n: typeof node) => {
        dom.alt = n.attrs.alt ?? '';
        if (n.attrs.width) dom.setAttribute('width', n.attrs.width); else dom.removeAttribute('width');
        if (n.attrs.align) dom.setAttribute('align', n.attrs.align); else dom.removeAttribute('align');
      };
      let src = node.attrs.src;
      ukazat(dom, src ?? ''); nastav(node);
      return { dom, ignoreMutation: () => true, update: (n) => { if (n.type !== node.type) return false; nastav(n); if (n.attrs.src !== src) ukazat(dom, (src = n.attrs.src) ?? ''); return true; } };
    };
  },
});
const editor = new Editor({
  element: $('text'),
  extensions: [
    StarterKit.configure({ heading: { levels: [2, 3, 4] }, link: { openOnClick: false, defaultProtocol: 'https', HTMLAttributes: { target: null, rel: null } } }),
    Fotka, TableKit.configure({ table: { resizable: false } }), Placeholder.configure({ placeholder: 'Začni psát…' }),
  ],
  editorProps: {
    attributes: { 'aria-label': 'Text článku' },
    handleDrop: (view, e, _s, presun) => {
      const f = presun ? [] : obrazky(e.dataTransfer);
      if (!f.length) return false;
      e.preventDefault();
      void doTextu(f, view.posAtCoords({ left: e.clientX, top: e.clientY })?.pos);
      return true;
    },
    handlePaste: (_v, e) => {
      // Word dává do schránky text i obrázek celého výběru; soubor se použije, jen když ve schránce není text
      const f = obrazky(e.clipboardData);
      if (!f.length || e.clipboardData?.getData('text/html').replace(/<img[^>]*>|<[^>]+>|\s/g, '')) return false;
      void doTextu(f);
      return true;
    },
  },
  onUpdate: () => { textZmenen = true; zmena(); },
  onTransaction: () => nastroje(),
});
// soubor puštěný mimo text by jinak otevřel fotku místo stránky a rozepsaný článek by zmizel
for (const u of ['dragover', 'drop']) window.addEventListener(u, (e) => e.preventDefault());

const externi = (a: string) => /^https?:/i.test(a) && new URL(a).host !== location.host;
function nastroje() {
  if (!$('nastroje')) return;
  for (const b of document.querySelectorAll<HTMLButtonElement>('#nastroje [data-a]')) {
    const a = b.dataset.a!;
    if (['bold', 'italic', 'bulletList', 'orderedList', 'link'].includes(a)) b.setAttribute('aria-pressed', String(editor.isActive(a)));
  }
  $<HTMLSelectElement>('styl').value = editor.isActive('heading', { level: 2 }) ? '2' : editor.isActive('heading') ? '3' : '0';
  const foto = editor.isActive('image');
  $('n-foto').hidden = !foto;
  if (foto) {
    const at = editor.getAttributes('image');
    if (document.activeElement !== $('foto-alt')) pole('foto-alt').value = at.alt ?? '';
    for (const b of document.querySelectorAll<HTMLButtonElement>('[data-sirka]')) b.setAttribute('aria-pressed', String((at.width ?? '') === b.dataset.sirka));
    for (const b of document.querySelectorAll<HTMLButtonElement>('[data-align]')) b.setAttribute('aria-pressed', String((at.align ?? '') === b.dataset.align));
  }
  $('n-tabulka').hidden = !editor.isActive('table');
}
// kliknutí na tlačítko nesmí vzít kurzor z textu
for (const n of document.querySelectorAll('.red-nastroje')) n.addEventListener('mousedown', (e) => { if ((e.target as HTMLElement).closest('button')) e.preventDefault(); });
$('nastroje').addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).closest<HTMLElement>('[data-a]')?.dataset.a;
  const c = editor.chain().focus();
  if (a === 'bold') c.toggleBold().run();
  else if (a === 'italic') c.toggleItalic().run();
  else if (a === 'bulletList') c.toggleBulletList().run();
  else if (a === 'orderedList') c.toggleOrderedList().run();
  else if (a === 'table') c.insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
  else if (a === 'undo') c.undo().run();
  else if (a === 'redo') c.redo().run();
  else if (a === 'foto') vybrat((f) => doTextu(f), true);
  else if (a === 'link') { $('n-odkaz').hidden = !$('n-odkaz').hidden; pole('odkaz-adresa').value = editor.getAttributes('link').href ?? ''; if (!$('n-odkaz').hidden) $('odkaz-adresa').focus(); }
});
$('styl').addEventListener('change', () => {
  const u = Number($<HTMLSelectElement>('styl').value);
  if (u) editor.chain().focus().setHeading({ level: u as 2 | 3 }).run(); else editor.chain().focus().setParagraph().run();
  editor.view.focus();
});
function vlozOdkaz() {
  let a = pole('odkaz-adresa').value.trim();
  if (!a) return;
  if (/^[^\s@/:]+@[^\s@/]+\.\w+$/.test(a)) a = `mailto:${a}`;
  else if (!/^([a-z][a-z\d+.-]*:|\/|#)/i.test(a)) a = `https://${a}`;
  let vne = false;
  try { vne = externi(a); } catch { zprava('Adresa odkazu není správně.', 'chyba'); return; }
  const at = { href: a, target: vne ? '_blank' : null, rel: vne ? 'noopener' : null };
  if (editor.state.selection.empty && !editor.isActive('link')) editor.chain().focus().insertContent({ type: 'text', text: a.replace(/^(https?:\/\/|mailto:)/, ''), marks: [{ type: 'link', attrs: at }] }).run();
  else editor.chain().focus().extendMarkRange('link').setLink(at).run();
  $('n-odkaz').hidden = true;
  editor.view.focus();
}
$('odkaz-ok').onclick = vlozOdkaz;
$('odkaz-adresa').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); vlozOdkaz(); } };
$('odkaz-pryc').onclick = () => { editor.chain().focus().extendMarkRange('link').unsetLink().run(); $('n-odkaz').hidden = true; };
$('n-foto').addEventListener('click', (e) => { 
  const { sirka, align } = (e.target as HTMLElement).dataset, at = editor.getAttributes('image');
  const obteka = (a: unknown) => a === 'left' || a === 'right';
  // velká fotka přes celou šířku nemá vedle sebe místo na text: volba obtékání ji zmenší, volba Velká obtékání zruší
  if (sirka !== undefined) editor.chain().focus().updateAttributes('image', { width: sirka || null, ...(!sirka && obteka(at.align) ? { align: null } : {}) }).run();
  else if (align !== undefined) editor.chain().focus().updateAttributes('image', { align: align || null, ...(obteka(align) && !at.width ? { width: '35%' } : {}) }).run();
});
$('foto-alt').oninput = () => editor.commands.updateAttributes('image', { alt: pole('foto-alt').value || null });
$('foto-smazat').onclick = () => editor.chain().focus().deleteSelection().run();
$('n-tabulka').addEventListener('click', (e) => { const t = (e.target as HTMLElement).dataset.t as 'addRowAfter' | undefined; if (t) editor.chain().focus()[t]().run(); });

function vybrat(kam: (f: File[]) => void, vic: boolean) {
  const s = pole('soubor');
  s.multiple = vic; s.value = '';
  s.onchange = () => { if (s.files?.length) kam([...s.files]); };
  s.click();
}

// ---- co by editor ze starého článku zahodil ----
const ZNA = new Set('P H2 H3 H4 STRONG B EM I U S STRIKE DEL A UL OL LI BR IMG TABLE THEAD TBODY TFOOT TR TH TD BLOCKQUOTE HR COLGROUP COL CODE PRE'.split(' '));
function neumi(html: string): string[] {
  const d = new DOMParser().parseFromString(html, 'text/html').body, co = new Set<string>();
  for (const e of d.querySelectorAll('*')) {
    if (['IFRAME', 'VIDEO', 'OBJECT', 'EMBED'].includes(e.tagName)) co.add('vložené video nebo mapa');
    else if (e.tagName === 'H1') co.add('velký nadpis');
    else if (!ZNA.has(e.tagName)) { if (!(e.tagName === 'SPAN' && !e.attributes.length)) co.add('rozvržení stránky'); }
    // obtékání fotky (align, float), její šířku a okraje editor zná
    const fotka = e.tagName === 'IMG', styl = fotka ? [...(e as HTMLElement).style].some((x) => !/^(float|width|margin(-\w+)?)$/.test(x)) : e.getAttribute('style');
    if (styl || e.getAttribute('class') || (e.getAttribute('align') && !(fotka && zarovnani(e as HTMLElement))) || e.getAttribute('bgcolor')) co.add('barvy, zarovnání a velikosti');
  }
  if (d.querySelector('a img')) co.add('odkazy na obrázcích');
  return [...co];
}
/** Prostý text bez značek (starší články) na odstavce, stejně jako to dělá web. */
function naHtml(t: string): string {
  if (!t.trim() || /<[a-z][\s\S]*>/i.test(t)) return t;
  const d = document.createElement('div');
  for (const o of t.trim().split(/\r?\n\s*\r?\n/)) { const p = document.createElement('p'); o.split(/\r?\n/).forEach((r, i) => { if (i) p.append(document.createElement('br')); p.append(r); }); d.append(p); }
  return d.innerHTML;
}
/** Staré HTML do náhledu: skripty se nespustí a obrázky dostanou funkční adresu. */
function vlozHtml(kam: HTMLElement, html: string) {
  const d = new DOMParser().parseFromString(naHtml(html), 'text/html').body;
  for (const e of d.querySelectorAll('script')) e.remove();
  for (const e of d.querySelectorAll('*')) for (const a of [...e.attributes]) if (/^on/i.test(a.name)) e.removeAttribute(a.name);
  for (const t of d.querySelectorAll('table')) { const o = document.createElement('div'); o.className = 'tabulka'; t.replaceWith(o); o.append(t); }
  const adresy = [...d.querySelectorAll('img')].map((i) => { const a = i.getAttribute('src') ?? ''; i.removeAttribute('src'); return a; });
  kam.replaceChildren(...d.childNodes);
  kam.querySelectorAll('img').forEach((i, n) => ukazat(i, adresy[n]));
}

// ---- otevřený článek ----
let clanky: Clanek[] = [];
let clanek: Clanek | null = null;
let zmeneno = false, textZmenen = false, uklada = false;
let tagy: string[] = [];
const fotky: Record<string, string | null> = { FULL_IMG: null, INTRO_IMG: null };
const naTagy = (t: string | null) => (t ?? '').split(/[#,;|\n]+/).map((x) => x.trim()).filter(Boolean);
const unikatni = (h: string[]) => [...new Map(h.filter(Boolean).map((x) => [x.toLocaleLowerCase('cs'), x])).values()].sort((a, b) => a.localeCompare(b, 'cs'));
const dnes = () => new Date().toLocaleDateString('sv-SE');
const datumCesky = (d: string | null) => { const m = d?.match(/^(\d{4})-(\d\d)-(\d\d)/); return m && m[1] !== '0000' ? `${Number(m[3])}. ${Number(m[2])}. ${m[1]}` : ''; };

function stav() {
  const naWebu = clanek?.CLANEK_FLAG === 'Y';
  $('stav').textContent = `${naWebu ? 'Na webu' : 'Koncept'}${zmeneno ? ', neuložené změny' : ''}`;
  $('koncept').hidden = naWebu; $('stahnout').hidden = !naWebu;
  $('publikovat').textContent = naWebu ? 'Uložit změny na web' : 'Publikovat';
  for (const id of ['koncept', 'stahnout', 'publikovat']) pole(id).disabled = uklada;
}
function zmena() { if (!clanek) return; zmeneno = true; stav(); }
function vyskaNadpisu() { const n = $('nadpis'); n.style.height = 'auto'; n.style.height = `${n.scrollHeight}px`; }

function kresliTagy() {
  const vse = unikatni([...clanky.flatMap((c) => naTagy(c.CLANEK_TAGS)), ...tagy]);
  const ma = new Set(tagy.map((t) => t.toLocaleLowerCase('cs')));
  $('tagy').replaceChildren(...vse.map((t) => {
    const b = document.createElement('button'), k = t.toLocaleLowerCase('cs');
    b.type = 'button'; b.textContent = t; b.setAttribute('aria-pressed', String(ma.has(k)));
    b.onclick = () => { tagy = ma.has(k) ? tagy.filter((x) => x.toLocaleLowerCase('cs') !== k) : [...tagy, t]; kresliTagy(); zmena(); };
    return b;
  }));
}
function pridejTag() {
  const novy = naTagy(pole('tag-novy').value);
  if (!novy.length) return;
  tagy = unikatni([...tagy, ...novy]); pole('tag-novy').value = ''; kresliTagy(); zmena();
}
$('tag-novy').onkeydown = (e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); pridejTag(); } };
$('tag-novy').onblur = pridejTag;

function kresliFotku(box: HTMLElement) {
  const p = box.dataset.pole!, a = fotky[p];
  const tlacitko = (t: string, f: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = f; return b; };
  const vloz = async (f: File) => {
    const pro = clanek;
    try { const adresa = await nahrat(f); if (clanek !== pro) return; fotky[p] = adresa; kresliFotku(box); zmena(); } catch (e) { zprava(text(e), 'chyba'); }
  };
  const vyber = () => vybrat((f) => vloz(f[0]), false);
  if (a) {
    const i = document.createElement('img'); i.alt = ''; ukazat(i, a, p === 'FULL_IMG' ? 'full' : 'intro');
    const r = document.createElement('div'); r.append(tlacitko('Vyměnit', vyber), tlacitko('Odstranit', () => { fotky[p] = null; kresliFotku(box); zmena(); }));
    box.replaceChildren(i, r);
  } else box.replaceChildren(tlacitko('Přetáhni sem fotku, nebo klikni', vyber));
  box.ondragover = (e) => { e.preventDefault(); box.classList.add('nad'); };
  box.ondragleave = () => box.classList.remove('nad');
  box.ondrop = (e) => { e.preventDefault(); box.classList.remove('nad'); const f = obrazky(e.dataTransfer)[0]; if (f) void vloz(f); };
}

// ---- tělo článku: běžný editor, neměnné zobrazení (kód, který by editor zjednodušil), nebo HTML kód ----
type Rezim = 'psani' | 'stary' | 'html';
let rezim: Rezim = 'psani';
let kod = ''; // přesné HTML v režimech stary a html
let predKodem: { rezim: Rezim; kod: string } = { rezim, kod };
function nastavRezim(r: Rezim) { rezim = r; for (const id of ['psani', 'stary', 'html']) $(id).hidden = id !== r; }
/** Ukáže HTML v běžném editoru, a když by z něj editor něco zahodil, jen ho zobrazí beze změny. */
function zobrazTelo(html: string) {
  const co = neumi(html);
  kod = html;
  $('stary-co').textContent = co.join(', ');
  if (co.length) vlozHtml($('stary-text'), html);
  editor.commands.setContent(co.length ? '' : html, { emitUpdate: false });
  nastavRezim(co.length ? 'stary' : 'psani');
}
const teloTextu = () => (!textZmenen ? naHtml(clanek?.CLANEK_BODY ?? '') : rezim !== 'psani' ? opravHtml(kod) : editor.isEmpty ? '' : editor.getHTML());
/** Doplní chybějící a vynechá přebytečné koncové značky, aby chyba v kódu nerozbila celou stránku webu. */
function opravHtml(html: string): string { const t = document.createElement('template'); t.innerHTML = html; return t.innerHTML; }
/** Editor ukládá vše na jeden řádek; pro čtení se každý blok dá na svůj. Kód, který už řádky má, zůstane, jak je. */
function naRadky(html: string): string {
  if (/\n|<pre/i.test(html)) return html;
  const B = 'p|h[1-6]|ul|ol|li|table|thead|tbody|tr|blockquote|div|img|hr';
  return html.replace(new RegExp(`(</(?:${B})>|<(?:img|hr)\\b[^>]*>|<(?:ul|ol|table|tbody|thead|tr)\\b[^>]*>)(?=<(?:(?:${B})\\b|/(?:ul|ol|table|thead|tbody|tr|blockquote|div)>))`, 'gi'), '$1\n');
}
function otevriKod() {
  if (nahrava) { zprava('Počkej, než se nahrají fotky.', 'chyba'); return; }
  const html = naRadky(teloTextu());
  predKodem = { rezim, kod: html };
  kod = html; pole('kod').value = html;
  nastavRezim('html');
  $('kod').style.height = `${Math.min($('kod').scrollHeight + 4, 900)}px`;
  $('kod').focus({ preventScroll: true }); (pole('kod') as HTMLInputElement).setSelectionRange(0, 0);
}
for (const b of document.querySelectorAll<HTMLElement>('[data-kod]')) b.onclick = otevriKod;
$('kod').addEventListener('input', () => { kod = pole('kod').value; textZmenen = true; zmena(); });
$('kod-zpet').onclick = () => {
  if (nahrava) { zprava('Počkej, než se nahrají fotky.', 'chyba'); return; }
  // beze změny kódu se vrátí přesně to, co v editoru bylo
  if (kod === predKodem.kod) nastavRezim(predKodem.rezim); else zobrazTelo(opravHtml(kod));
  nastroje();
};
$('kod').addEventListener('drop', async (e) => {
  const f = obrazky(e.dataTransfer), pro = clanek, t = pole('kod');
  if (!f.length) { e.stopPropagation(); return; } // přetažený text vloží prohlížeč sám
  e.preventDefault();
  for (const x of f) {
    try {
      const src = await nahrat(x);
      if (clanek !== pro) return;
      t.setRangeText(`<img src="${src}" alt="">\n`, t.selectionEnd!, t.selectionEnd!, 'end');
      t.dispatchEvent(new Event('input'));
    } catch (y) { zprava(text(y), 'chyba'); }
  }
});
$('stary-otevrit').onclick = () => {
  // velký nadpis má na webu jen název článku
  editor.commands.setContent(kod.replace(/<(\/?)h1\b/gi, '<$1h2'), { emitUpdate: false });
  nastavRezim('psani'); textZmenen = true; zmena();
};

function otevri(c: Clanek) {
  clanek = null; // nastavování polí se nepočítá jako změna
  pole('nadpis').value = c.CLANEK_NADPIS ?? '';
  pole('datum').value = datumCesky(c.CLANEK_DATUM) ? c.CLANEK_DATUM!.slice(0, 10) : '';
  pole('autor').value = c.CLANEK_AUTOR ?? ''; pole('kategorie').value = c.CLANEK_KATEGORIE ?? ''; pole('popis').value = c.CLANEK_META_DESC ?? '';
  tagy = naTagy(c.CLANEK_TAGS); fotky.FULL_IMG = c.CLANEK_FULL_IMG; fotky.INTRO_IMG = c.CLANEK_INTRO_IMG;
  $('kategorie-vyber').replaceChildren(...unikatni(clanky.map((x) => x.CLANEK_KATEGORIE?.trim() ?? '')).map((k) => new Option(k)));
  zobrazTelo(naHtml(c.CLANEK_BODY ?? ''));
  clanek = c; zmeneno = false; textZmenen = false;
  $('seznam').hidden = true; $('editor').hidden = false; $('odejit').hidden = true; $('n-odkaz').hidden = true;
  kresliTagy(); kresliFotku($('f-full')); kresliFotku($('f-intro')); vyskaNadpisu(); stav(); nastroje();
  scrollTo(0, 0);
}

for (const id of ['nadpis', 'datum', 'autor', 'kategorie', 'popis']) $(id).addEventListener('input', zmena);
$('nadpis').addEventListener('input', vyskaNadpisu);
$('nadpis').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); if (!$('psani').hidden) { editor.view.focus(); editor.commands.focus('start'); } } };
window.addEventListener('beforeunload', (e) => { if (zmeneno) e.preventDefault(); });

// ---- ukládání ----
async function ulozit(flag: 'Y' | 'N') {
  if (!clanek || uklada) return;
  if (nahrava) { zprava('Počkej, než se nahrají fotky.', 'chyba'); return; }
  pridejTag();
  if (!pole('nadpis').value.trim()) { zprava('Vyplň nadpis článku.', 'chyba'); $('nadpis').focus(); return; }
  if (flag === 'Y' && !pole('datum').value) { zprava('Vyplň datum článku.', 'chyba'); $('datum').focus(); return; }
  const c = clanek;
  const nove: Record<string, string | null> = {
    FLAG: flag, NADPIS: pole('nadpis').value, DATUM: pole('datum').value || null, AUTOR: pole('autor').value, KATEGORIE: pole('kategorie').value,
    TAGS: tagy.map((t) => `#${t}`).join(' '), META_DESC: pole('popis').value, INTRO_IMG: fotky.INTRO_IMG, FULL_IMG: fotky.FULL_IMG,
  };
  if (textZmenen) nove.BODY = teloTextu();
  // nezměněné údaje se neposílají, v databázi zůstanou přesně tak, jak jsou
  if (c.CLANEK_ID) {
    if (naTagy(c.CLANEK_TAGS).join('#') === tagy.join('#')) delete nove.TAGS;
    if (!nove.DATUM && !datumCesky(c.CLANEK_DATUM)) delete nove.DATUM;
    for (const k of Object.keys(nove)) if (k !== 'FLAG' && (nove[k]?.trim() || '') === ((c as Record<string, unknown>)[`CLANEK_${k}`] as string | null ?? '').trim()) delete nove[k];
  }
  const bylTextZmenen = textZmenen;
  uklada = true; zmeneno = false; textZmenen = false; stav(); zprava('Ukládám…', 'prace');
  try {
    const r = await poslat(c.CLANEK_ID ? `clanky/${c.CLANEK_ID}` : 'clanky', c.CLANEK_ID ? 'PUT' : 'POST', nove);
    c.CLANEK_ID = r.id;
    for (const [k, v] of Object.entries(nove)) (c as Record<string, unknown>)[`CLANEK_${k}`] = v;
    if (!r.sestaveni) zprava('Koncept je uložený. Na webu zatím vidět není.');
    else if (r.chybaSestaveni) zprava(`Článek je uložený, ale web se sám neaktualizuje: ${r.chybaSestaveni}.`, 'chyba');
    else void pockej(r.cas, flag);
  } catch (e) { zmeneno = true; textZmenen ||= bylTextZmenen; zprava(`Neuloženo. ${text(e)}`, 'chyba'); }
  finally { uklada = false; stav(); }
}
let hlidam = 0;
/** Počká, až se na webu objeví verze postavená po uložení. */
async function pockej(cas: number, flag: 'Y' | 'N') {
  const ja = ++hlidam, konec = Date.now() + 15 * 60000;
  zprava('Uloženo. Web se aktualizuje, trvá to několik minut. Stránku můžeš klidně zavřít.', 'prace');
  while (Date.now() < konec) {
    await new Promise((r) => setTimeout(r, 15000));
    if (ja !== hlidam) return;
    const v = await fetch(`/redakce/stav.json?${Date.now()}`, { cache: 'no-store' }).then((r) => r.json()).catch(() => null);
    if (!(v?.nacteno > cas)) continue;
    zprava(flag === 'Y' ? 'Hotovo, článek je na webu.' : 'Hotovo, článek už na webu není.');
    if (flag === 'Y') { const a = document.createElement('a'); a.href = '/clanky/'; a.target = '_blank'; a.textContent = ' Otevřít články'; $('zprava').append(a); }
    return;
  }
  if (ja === hlidam) zprava('Článek je uložený, ale web se do 15 minut neaktualizoval. Podívej se v Cloudflare, jestli sestavení neskončilo chybou.', 'chyba');
}
$('koncept').onclick = () => ulozit('N');
$('publikovat').onclick = () => ulozit('Y');
$('stahnout').onclick = () => ulozit('N');

// ---- náhled ----
$('nahled').onclick = () => {
  $('n-nadpis').textContent = pole('nadpis').value || 'Bez nadpisu';
  for (const [id, h] of [['n-datum', datumCesky(pole('datum').value)], ['n-autor', pole('autor').value.trim()]]) { $(id).hidden = !h; $(id).querySelector('span')!.textContent = h; }
  const f = $<HTMLImageElement>('n-full'); f.hidden = !fotky.FULL_IMG; if (fotky.FULL_IMG) ukazat(f, fotky.FULL_IMG, 'full');
  vlozHtml($('n-text'), teloTextu());
  $<HTMLDialogElement>('nahled-okno').showModal(); $('nahled-okno').scrollTop = 0;
};
$('nahled-zavrit').onclick = () => $<HTMLDialogElement>('nahled-okno').close();

// ---- seznam ----
function kresliSeznam() {
  const h = pole('hledat').value.trim().toLocaleLowerCase('cs');
  const vyber = clanky.filter((c) => !h || [c.CLANEK_NADPIS, c.CLANEK_KATEGORIE, c.CLANEK_TAGS].join(' ').toLocaleLowerCase('cs').includes(h));
  $('radky').replaceChildren(...vyber.map((c) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'red-radek';
    const s = (t: string, trida: string) => { const x = document.createElement('span'); x.className = trida; x.textContent = t; return x; };
    b.append(s(c.CLANEK_NADPIS ?? 'Bez nadpisu', 'n'), s([datumCesky(c.CLANEK_DATUM), c.CLANEK_KATEGORIE].filter(Boolean).join(' · '), 'i'), s(c.CLANEK_FLAG === 'Y' ? 'Na webu' : 'Koncept', c.CLANEK_FLAG === 'Y' ? 'stitek na-webu' : 'stitek'));
    b.onclick = async () => { try { zprava('Otevírám článek…', 'prace'); const d = await api(`clanky/${c.CLANEK_ID}`); zprava(''); otevri(d.clanek); } catch (e) { zprava(text(e), 'chyba'); } };
    return b;
  }));
  if (!vyber.length) $('radky').textContent = clanky.length ? 'Nic nenalezeno.' : 'Zatím tu není žádný článek.';
}
async function seznam() {
  clanek = null; zmeneno = false;
  $('editor').hidden = true; $('seznam').hidden = false;
  try { clanky = (await api('clanky')).clanky; kresliSeznam(); } catch (e) { zprava(text(e), 'chyba'); }
}
$('hledat').oninput = kresliSeznam;
$('novy').onclick = () => otevri({ CLANEK_ID: null, CLANEK_FLAG: 'N', CLANEK_DATUM: dnes(), CLANEK_AUTOR: clanky.find((c) => c.CLANEK_AUTOR)?.CLANEK_AUTOR ?? null, CLANEK_KATEGORIE: null, CLANEK_NADPIS: null, CLANEK_BODY: null, CLANEK_TAGS: null, CLANEK_INTRO_IMG: null, CLANEK_FULL_IMG: null, CLANEK_META_DESC: null });
$('zpet').onclick = () => { if (zmeneno) $('odejit').hidden = false; else void seznam(); };
$('odejit-ano').onclick = () => void seznam();
$('odejit-ne').onclick = () => { $('odejit').hidden = true; };
$('kontrola').onclick = async () => {
  try {
    zprava('Zkouším připojení…', 'prace');
    const k = await api('kontrola');
    zprava([k.db ?? 'Databáze v pořádku, články jdou číst i ukládat.', k.web ?? 'Aktualizace webu je nastavená.'].join(' '), k.db || k.web ? 'chyba' : 'ok');
  } catch (e) { zprava(text(e), 'chyba'); }
};
$('odhlasit').onclick = async () => {
  if (zmeneno) { $('odejit').hidden = false; return; }
  try { await poslat('odhlaseni', 'POST', {}); location.reload(); } catch (e) { zprava(text(e), 'chyba'); }
};
void seznam();
