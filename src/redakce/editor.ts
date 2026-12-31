// Redakce v prohlížeči: seznam článků, editor textu (Tiptap), fotky a publikování. Server je v api.ts.
import { Editor, Node } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import { TableKit } from '@tiptap/extension-table';
import TextAlign from '@tiptap/extension-text-align';
import { Color, TextStyle } from '@tiptap/extension-text-style';
import { ceka, ceskyCas, datumCas } from '../lib/cas';

/** Zaškrtávátka: ve formuláři data-priznak, v databázi Y/N; chybějící sloupec znamená Y */
const PRIZNAKY = ['SHOW_DATUM', 'SHOW_AUTOR', 'SHOW_FB', 'SHOW_ODKAZ', 'SHOW_KATEGORIE', 'SHOW_TAGS', 'FEATURED'] as const;
type Priznak = (typeof PRIZNAKY)[number];
type Clanek = { CLANEK_ID: number | null } & Partial<Record<`CLANEK_${Priznak}`, string | null>> & Record<`CLANEK_${'FLAG' | 'DATUM' | 'AUTOR' | 'KATEGORIE' | 'NADPIS' | 'BODY' | 'TAGS' | 'INTRO_IMG' | 'FULL_IMG' | 'META_DESC' | 'KEYWORDS'}`, string | null>;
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
const priznak = (p: Priznak) => document.querySelector<HTMLInputElement>(`[data-priznak=${p}]`)!;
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
const TLACITKO = 'btn btn-lime';
const bezpecna = (a: string) => /^(https?:|mailto:|tel:|\/|#)/i.test(a);
// ---- mapa nebo video (iframe) ----
const HTTPS = /^(https:)?\/\//i;
/** Vložený iframe se ukládá se všemi atributy, jak byly v kódu; v editoru se na něj kliká jako na fotku. */
const Vlozene = Node.create({
  name: 'vlozene', group: 'block', atom: true, draggable: true,
  addAttributes: () => ({
    at: {
      default: {},
      parseHTML: (e: HTMLElement) => Object.fromEntries([...e.attributes].filter((a) => !/^(on|srcdoc)/i.test(a.name)).map((a) => [a.name, a.value])),
      renderHTML: (a: Record<string, any>) => a.at,
    },
  }),
  parseHTML: () => [{ tag: 'iframe[src]', getAttrs: (e) => (HTTPS.test(e.getAttribute('src')!) ? null : false) }],
  renderHTML: ({ HTMLAttributes }) => ['iframe', HTMLAttributes],
  addNodeView: () => ({ node }) => {
    const dom = document.createElement('div'), f = document.createElement('iframe');
    dom.className = 'red-vlozene';
    for (const [k, v] of Object.entries(node.attrs.at as Record<string, string>)) f.setAttribute(k, v);
    f.tabIndex = -1;
    dom.append(f);
    return { dom, ignoreMutation: () => true };
  },
});
// ---- tlačítko s odkazem, stejné jako „Zapojit se“ v menu ----
const Tlacitko = Node.create({
  name: 'tlacitko', group: 'inline', inline: true, atom: true, draggable: true,
  addAttributes: () => ({
    text: { default: '', parseHTML: (e: HTMLElement) => e.textContent!.trim(), rendered: false },
    href: { default: '' }, target: { default: null }, rel: { default: null },
  }),
  // přednost před obyčejným odkazem
  parseHTML: () => [{ tag: 'a.btn[href]', priority: 100, getAttrs: (e) => (bezpecna(e.getAttribute('href')!) ? null : false) }],
  renderHTML: ({ node, HTMLAttributes }) => ['a', { class: TLACITKO, ...HTMLAttributes }, node.attrs.text],
  renderText: ({ node }) => node.attrs.text,
});
/** Zkopírovaný kód mapy či videa, nebo odkaz na YouTube, na atributy iframe. Vyhodí srozumitelnou chybu. */
function vlozeneZKodu(zadani: string): Record<string, string> {
  const v = zadani.trim(), yt = v.match(/^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:\S*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})(?![\w-])\S*$/i)?.[1];
  const f = new DOMParser().parseFromString(v, 'text/html').querySelector('iframe');
  if (!f && !yt) throw new Error(/^\S*(google\.\w+\/maps|maps\.app\.goo\.gl|goo\.gl\/maps)/i.test(v) ? 'Tohle je jen odkaz na mapu. V Mapách Google dej Sdílet, Vložit mapu a Kopírovat HTML.' : 'V textu není kód mapy ani videa. Má začínat <iframe.');
  const src = yt ? `https://www.youtube.com/embed/${yt}` : f!.getAttribute('src')?.trim() ?? '';
  if (!HTTPS.test(src)) throw new Error('Adresa v kódu musí začínat https://, jinak by ji prohlížeč na webu nezobrazil.');
  const video = /youtu\.?be|vimeo/i.test(src), z = (n: string) => f?.getAttribute(n);
  const at: Record<string, string> = {
    src, width: '100%', height: /^\d+$/.test(z('height') ?? '') ? z('height')! : '450', title: z('title') || (video ? 'Video' : /google\.[a-z.]+\/maps|maps\.google/i.test(src) ? 'Mapa' : 'Vložený obsah'),
    style: 'border:0', loading: 'lazy', referrerpolicy: z('referrerpolicy') || 'strict-origin-when-cross-origin', allowfullscreen: '',
  };
  const allow = z('allow') || (yt ? 'accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share' : '');
  if (allow) at.allow = allow;
  return at;
}
function vlozMapu(zadani: string): boolean {
  try {
    editor.chain().focus().insertContent({ type: 'vlozene', attrs: { at: vlozeneZKodu(zadani) } }).run();
    // kurzor za mapu; zůstala by vybraná a další psaní by ji přepsalo
    if (editor.isActive('vlozene')) {
      const za = editor.state.selection.to;
      if (!editor.state.doc.nodeAt(za)?.isTextblock) editor.commands.insertContentAt(za, { type: 'paragraph' });
      editor.chain().focus().setTextSelection(za + 1).run();
    }
    zprava(''); return true;
  } catch (e) { zprava(text(e), 'chyba'); return false; }
}
const editor = new Editor({
  element: $('text'),
  extensions: [
    StarterKit.configure({ heading: { levels: [2, 3, 4] }, link: { openOnClick: false, defaultProtocol: 'https', HTMLAttributes: { target: null, rel: null } } }),
    TextStyle, Color, TextAlign.configure({ types: ['heading', 'paragraph'] }),
    Fotka, Vlozene, Tlacitko, TableKit.configure({ table: { resizable: false } }), Placeholder.configure({ placeholder: 'Začni psát…' }),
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
    // z cizích stránek se rámy (reklamy apod.) nepřebírají, jen při přesunu uvnitř editoru
    transformPastedHTML: (h) => (/data-pm-slice/.test(h) ? h : h.replace(/<iframe\b[\s\S]*?(<\/iframe>|$)/gi, '')),
    handlePaste: (_v, e) => {
      // zkopírovaný kód mapy nebo videa vložený rovnou do textu
      const kodRamu = e.clipboardData?.getData('text/plain').trim() ?? '';
      if (/^<iframe\b[^>]*>[^<]*<\/iframe>$/i.test(kodRamu)) { vlozMapu(kodRamu); return true; }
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

// klik na tlačítko v textu ho jen vybere, neotevře jeho odkaz
$('text').addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('a')) e.preventDefault(); });
const externi = (a: string) => /^https?:/i.test(a) && new URL(a).host !== location.host;
let noveTlacitko = false; // otevřený řádek pro nové tlačítko
function nastroje() {
  if (!$('nastroje')) return;
  for (const b of document.querySelectorAll<HTMLButtonElement>('#nastroje [data-a]')) {
    const a = b.dataset.a!;
    if (['bold', 'italic', 'underline', 'bulletList', 'orderedList', 'link'].includes(a)) b.setAttribute('aria-pressed', String(editor.isActive(a)));
  }
  $<HTMLSelectElement>('styl').value = editor.isActive('heading', { level: 2 }) ? '2' : editor.isActive('heading') ? '3' : '0';
  $('n-vybrane').hidden = !editor.isActive('vlozene');
  const tl = editor.isActive('tlacitko');
  if (tl) noveTlacitko = false;
  $('n-tlacitko').hidden = !tl && !noveTlacitko;
  $('tlacitko-ok').textContent = tl ? 'Uložit' : 'Vložit tlačítko';
  $('tlacitko-smazat').hidden = !tl;
  if (tl && !$('n-tlacitko').contains(document.activeElement)) { const at = editor.getAttributes('tlacitko'); pole('tlacitko-text').value = at.text; pole('tlacitko-adresa').value = at.href; }
  const foto = editor.isActive('image');
  $('n-foto').hidden = !foto;
  if (foto) {
    const at = editor.getAttributes('image');
    if (document.activeElement !== $('foto-alt')) pole('foto-alt').value = at.alt ?? '';
    const s = $<HTMLSelectElement>('foto-sirka'), w = String(at.width ?? '');
    // jiná šířka zapsaná v HTML kódu má v roletě vlastní řádek
    s.querySelector('[data-vlastni]')?.remove();
    if (![...s.options].some((o) => o.value === w)) { const o = new Option(`Vlastní (${/%$/.test(w) ? w : `${w} px`})`, w); o.dataset.vlastni = ''; s.add(o); }
    s.value = w;
    $<HTMLSelectElement>('foto-align').value = at.align ?? '';
  }
  $('n-tabulka').hidden = !editor.isActive('table');
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-zarovnat]')) b.setAttribute('aria-pressed', String(editor.isActive({ textAlign: b.dataset.zarovnat })));
  const barva: string = editor.getAttributes('textStyle').color ?? '';
  $('barva-ukazka').style.setProperty('--b', barva || 'currentColor');
  for (const b of document.querySelectorAll<HTMLButtonElement>('#n-barva [data-barva]')) b.setAttribute('aria-pressed', String(barva.toLowerCase() === b.dataset.barva!.toLowerCase()));
}
// kliknutí na tlačítko nesmí vzít kurzor z textu
for (const n of document.querySelectorAll('.red-nastroje')) n.addEventListener('mousedown', (e) => { if ((e.target as HTMLElement).closest('button')) e.preventDefault(); });
$('nastroje').addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).closest<HTMLElement>('[data-a]')?.dataset.a;
  const zarovnat = (e.target as HTMLElement).closest<HTMLElement>('[data-zarovnat]')?.dataset.zarovnat;
  const c = editor.chain().focus();
  // vlevo je výchozí, do kódu se nezapisuje
  if (zarovnat) { if (zarovnat === 'left') c.unsetTextAlign().run(); else c.setTextAlign(zarovnat).run(); }
  else if (a === 'barva') { const n = $('n-barva'); n.hidden = !n.hidden; document.querySelector('[data-a=barva]')!.setAttribute('aria-expanded', String(!n.hidden)); }
  else if (a === 'bold') c.toggleBold().run();
  else if (a === 'italic') c.toggleItalic().run();
  else if (a === 'underline') c.toggleUnderline().run();
  else if (a === 'hr') c.setHorizontalRule().run();
  else if (a === 'bulletList') c.toggleBulletList().run();
  else if (a === 'orderedList') c.toggleOrderedList().run();
  else if (a === 'table') c.insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
  else if (a === 'undo') c.undo().run();
  else if (a === 'redo') c.redo().run();
  else if (a === 'foto') vybrat((f) => doTextu(f), true);
  else if (a === 'vlozit') { const n = $('n-vlozit'); n.hidden = !n.hidden; pole('vlozit-kod').value = ''; if (!n.hidden) $('vlozit-kod').focus(); }
  else if (a === 'tlacitko') {
    if (editor.isActive('tlacitko')) { $('tlacitko-text').focus(); return; }
    noveTlacitko = !noveTlacitko;
    const { from, to } = editor.state.selection;
    pole('tlacitko-text').value = editor.state.doc.textBetween(from, to, ' ').trim(); pole('tlacitko-adresa').value = editor.getAttributes('link').href ?? '';
    nastroje();
    if (noveTlacitko) $(pole('tlacitko-text').value ? 'tlacitko-adresa' : 'tlacitko-text').focus();
  }
  else if (a === 'link') { $('n-odkaz').hidden = !$('n-odkaz').hidden; pole('odkaz-adresa').value = editor.getAttributes('link').href ?? ''; if (!$('n-odkaz').hidden) $('odkaz-adresa').focus(); }
});
$('styl').addEventListener('change', () => {
  const u = Number($<HTMLSelectElement>('styl').value);
  if (u) editor.chain().focus().setHeading({ level: u as 2 | 3 }).run(); else editor.chain().focus().setParagraph().run();
  editor.view.focus();
});
/** Zapsaná adresa na atributy odkazu; null, když není správně. */
function odkazNa(zadani: string) {
  let a = zadani.trim();
  if (/^[^\s@/:]+@[^\s@/]+\.\w+$/.test(a)) a = `mailto:${a}`;
  else if (!/^([a-z][a-z\d+.-]*:|\/|#)/i.test(a)) a = `https://${a}`;
  try { const vne = externi(a); return { href: a, target: vne ? '_blank' : null, rel: vne ? 'noopener' : null }; } catch { zprava('Adresa odkazu není správně.', 'chyba'); return null; }
}
function vlozOdkaz() {
  if (!pole('odkaz-adresa').value.trim()) return;
  const at = odkazNa(pole('odkaz-adresa').value), a = at?.href;
  if (!at || !a) return;
  if (editor.state.selection.empty && !editor.isActive('link')) editor.chain().focus().insertContent({ type: 'text', text: a.replace(/^(https?:\/\/|mailto:)/, ''), marks: [{ type: 'link', attrs: at }] }).run();
  else editor.chain().focus().extendMarkRange('link').setLink(at).run();
  $('n-odkaz').hidden = true;
  editor.view.focus();
}
$('odkaz-ok').onclick = vlozOdkaz;
$('odkaz-adresa').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); vlozOdkaz(); } };
/** Nové tlačítko dostane vlastní řádek zarovnaný na střed; vedle jiného tlačítka se jen přidá. */
function vlozTlacitko(attrs: Record<string, unknown>) {
  editor.commands.command(({ tr, state }) => {
    // označený text se stal textem tlačítka; vybraná fotka nebo mapa zůstane
    if (tr.selection instanceof TextSelection && !tr.selection.empty) tr.deleteSelection();
    const { paragraph, tlacitko } = state.schema.nodes, { $from, to } = tr.selection, radek = $from.parent, novy = tlacitko.create(attrs);
    let jenTlacitka = radek.isTextblock && radek.childCount > 0;
    radek.forEach((n) => { if (n.type !== tlacitko && n.text?.trim() !== '') jenTlacitka = false; });
    if (jenTlacitka) { tr.insert(to, novy).setSelection(TextSelection.create(tr.doc, to + 1)); return true; }
    const p = paragraph.create({ textAlign: 'center' }, novy), prazdny = radek.isTextblock && !radek.content.size;
    const kam = prazdny ? $from.before() : radek.isTextblock ? $from.after() : to;
    tr.replaceWith(kam, prazdny ? $from.after() : kam, p);
    // psaní pokračuje na dalším řádku, který už vycentrovaný není
    const za = kam + p.nodeSize;
    if (!tr.doc.nodeAt(za)?.isTextblock) tr.insert(za, paragraph.create());
    tr.setSelection(TextSelection.create(tr.doc, za + 1)).scrollIntoView();
    return true;
  });
}
function ulozTlacitko() {
  const napis = pole('tlacitko-text').value.trim(), adresa = pole('tlacitko-adresa').value.trim();
  if (!napis || !adresa) { zprava(napis ? 'Doplň adresu, kam má tlačítko vést.' : 'Doplň text tlačítka.', 'chyba'); $(napis ? 'tlacitko-adresa' : 'tlacitko-text').focus(); return; }
  const at = odkazNa(adresa);
  if (!at) return;
  if (!bezpecna(at.href)) { zprava('Adresa odkazu není správně.', 'chyba'); return; }
  zprava(''); noveTlacitko = false;
  if (editor.isActive('tlacitko')) {
    editor.commands.updateAttributes('tlacitko', { text: napis, ...at });
    // kurzor za tlačítko, aby ho další psaní nepřepsalo
    editor.commands.setTextSelection(editor.state.selection.to);
  } else vlozTlacitko({ text: napis, ...at });
  editor.view.focus();
}
$('tlacitko-ok').onclick = ulozTlacitko;
$('n-tlacitko').addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') { e.preventDefault(); ulozTlacitko(); } });
$('tlacitko-smazat').onclick = () => editor.chain().focus().deleteSelection().run();
const vlozZPole = () => { if (pole('vlozit-kod').value.trim() && vlozMapu(pole('vlozit-kod').value)) { $('n-vlozit').hidden = true; editor.view.focus(); } };
$('vlozit-ok').onclick = vlozZPole;
$('vlozit-kod').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); vlozZPole(); } };
$('vybrane-smazat').onclick = () => editor.chain().focus().deleteSelection().run();
$('odkaz-pryc').onclick = () => { editor.chain().focus().extendMarkRange('link').unsetLink().run(); $('n-odkaz').hidden = true; };
$('n-barva').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).dataset.barva;
  if (b) editor.chain().focus().setColor(b).run(); else if (b === '') editor.chain().focus().unsetColor().run();
});
$('n-foto').addEventListener('change', (e) => {
  const s = e.target as HTMLSelectElement, at = editor.getAttributes('image');
  const sirka = s.id === 'foto-sirka' ? s.value : undefined, align = s.id === 'foto-align' ? s.value : undefined;
  const obteka = (a: unknown) => a === 'left' || a === 'right';
  // velká fotka přes celou šířku nemá vedle sebe místo na text: volba obtékání ji zmenší, volba Velká obtékání zruší
  if (sirka !== undefined) editor.chain().focus().updateAttributes('image', { width: sirka || null, ...(!sirka && obteka(at.align) ? { align: null } : {}) }).run();
  else if (align !== undefined) editor.chain().focus().updateAttributes('image', { align: align || null, ...(obteka(align) && !at.width ? { width: '35%' } : {}) }).run();
});
$('foto-alt').oninput = () => editor.commands.updateAttributes('image', { alt: pole('foto-alt').value || null });
$('foto-smazat').onclick = () => editor.chain().focus().deleteSelection().run();
$('n-tabulka').addEventListener('click', (e) => { const t = (e.target as HTMLElement).dataset.t as 'addRowAfter' | undefined; if (t) editor.chain().focus()[t]().run(); });

// ---- odkazy na obsah webu: nabídky s hledáním ----
type Odkaz = [nazev: string, url: string, info: string, text?: string];
const NABIDKA = 100;
let odkazy: Promise<Record<string, Odkaz[]>> | null = null;
let odkazyDruh = '';
const bezDiakritiky = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function zavriOdkazy() {
  odkazyDruh = ''; $('odkazy-okno').hidden = true;
  for (const b of document.querySelectorAll('[data-odkazy]')) b.setAttribute('aria-expanded', 'false');
}
function vlozOdkazNa([nazev, url, , t]: Odkaz) {
  zavriOdkazy();
  // rozepsané tlačítko si z nabídky vezme adresu
  if (!$('n-tlacitko').hidden) { pole('tlacitko-adresa').value = url; pole('tlacitko-text').value ||= t ?? nazev; $('tlacitko-text').focus(); return; }
  const { empty, $from } = editor.state.selection, c = editor.chain().focus();
  const mark = { type: 'link', attrs: { href: url, target: null, rel: null } };
  // označený text se na odkaz jen změní, jinak se vloží název; od předchozího slova ho oddělí mezera
  if (!empty && editor.state.doc.textBetween(editor.state.selection.from, editor.state.selection.to).trim()) c.setLink(mark.attrs).setTextSelection(editor.state.selection.to).unsetMark('link').run();
  else {
    const pred = $from.parent.textBetween(0, $from.parentOffset, undefined, ' ').slice(-1);
    c.insertContent([...(/[\p{L}\p{N},.;:!?)"“]/u.test(pred) ? [{ type: 'text', text: ' ' }] : []), { type: 'text', text: t ?? nazev, marks: [mark] }]).unsetMark('link').run();
  }
  editor.view.focus();
}
async function kresliOdkazy() {
  const druh = odkazyDruh, s = $('odkazy-seznam');
  let vse: Odkaz[];
  try {
    odkazy ??= fetch('/redakce/odkazy.json').then((r) => { if (!r.ok) throw new Error(); return r.json(); });
    vse = (await odkazy)[druh] ?? [];
  } catch { odkazy = null; if (druh === odkazyDruh) s.textContent = 'Nabídku se nepodařilo načíst. Zkus to znovu.'; return; }
  if (druh !== odkazyDruh) return; // mezitím byla otevřená jiná nabídka
  const slova = bezDiakritiky(pole('odkazy-hledat').value).split(/\s+/).filter(Boolean);
  const nalezene = vse.filter(([n, , i]) => { const h = bezDiakritiky(`${n} ${i}`); return slova.every((x) => h.includes(x)); });
  s.replaceChildren(...nalezene.slice(0, NABIDKA).map((o) => {
    const b = document.createElement('button'), i = document.createElement('small');
    b.type = 'button'; b.textContent = o[0]; i.textContent = o[2]; b.append(i);
    b.onclick = () => vlozOdkazNa(o);
    return b;
  }));
  if (nalezene.length > NABIDKA) { const p = document.createElement('p'); p.textContent = `Zobrazeno prvních ${NABIDKA} z ${nalezene.length}, zbytek najdeš hledáním.`; s.append(p); }
  if (!nalezene.length) s.textContent = 'Nic takového tu není.';
  s.scrollTop = 0;
}
for (const b of document.querySelectorAll<HTMLElement>('[data-odkazy]')) b.onclick = () => {
  const druh = b.dataset.odkazy!, zavrit = odkazyDruh === druh;
  zavriOdkazy();
  if (zavrit) { editor.view.focus(); return; }
  odkazyDruh = druh; b.setAttribute('aria-expanded', 'true');
  const okno = $('odkazy-okno'), h = pole('odkazy-hledat');
  okno.hidden = false;
  okno.style.left = `${Math.max(0, Math.min(b.offsetLeft, $('n-odkazy').clientWidth - okno.offsetWidth))}px`;
  okno.style.top = `${b.offsetTop + b.offsetHeight + 4}px`;
  h.value = ''; h.placeholder = druh === 'hraci' ? 'Hledat podle jména nebo klubu' : 'Hledat';
  $('odkazy-seznam').textContent = 'Načítám…';
  h.focus({ preventScroll: true });
  void kresliOdkazy();
};
$('odkazy-hledat').oninput = () => void kresliOdkazy();
$('odkazy-okno').onkeydown = (e) => {
  const polozky = [...$('odkazy-seznam').querySelectorAll('button')], i = polozky.indexOf(document.activeElement as HTMLButtonElement);
  if (e.key === 'Escape') { zavriOdkazy(); editor.view.focus(); }
  else if (e.key === 'ArrowDown') polozky[Math.min(i + 1, polozky.length - 1)]?.focus();
  else if (e.key === 'ArrowUp') (i > 0 ? polozky[i - 1] : $('odkazy-hledat')).focus();
  else if (e.key === 'Enter' && i < 0) polozky[0]?.click();
  else return;
  e.preventDefault();
};
document.addEventListener('mousedown', (e) => { if (odkazyDruh && !(e.target as HTMLElement).closest('#odkazy-okno,[data-odkazy]')) zavriOdkazy(); });

function vybrat(kam: (f: File[]) => void, vic: boolean) {
  const s = pole('soubor');
  s.multiple = vic; s.value = '';
  s.onchange = () => { if (s.files?.length) kam([...s.files]); };
  s.click();
}

// ---- co by editor ze starého článku zahodil ----
const ZNA = new Set('P H2 H3 H4 STRONG B EM I U S STRIKE DEL A UL OL LI BR IMG TABLE THEAD TBODY TFOOT TR TH TD BLOCKQUOTE HR COLGROUP COL CODE PRE SPAN IFRAME'.split(' '));
function neumi(html: string): string[] {
  const d = new DOMParser().parseFromString(html, 'text/html').body, co = new Set<string>();
  for (const e of d.querySelectorAll('*')) {
    // rám se v editoru uloží celý i se styly; bez bezpečné adresy ho editor nezná
    if (e.tagName === 'IFRAME' && HTTPS.test(e.getAttribute('src') ?? '')) continue;
    if (e.tagName === 'A' && e.className === TLACITKO && !e.children.length && !e.getAttribute('style') && bezpecna(e.getAttribute('href') ?? '')) continue;
    if (['IFRAME', 'VIDEO', 'OBJECT', 'EMBED'].includes(e.tagName)) co.add('vložené video nebo mapa');
    else if (e.tagName === 'H1') co.add('velký nadpis');
    else if (!ZNA.has(e.tagName)) co.add('rozvržení stránky');
    // editor zná: obtékání fotky (align, float), její šířku a okraje, zarovnání odstavce a barvu textu
    const fotka = e.tagName === 'IMG', smi = fotka ? /^(float|width|margin(-\w+)?)$/ : /^(P|H[2-4])$/.test(e.tagName) ? /^text-align$/ : e.tagName === 'SPAN' ? /^color$/ : null;
    const styl = e.getAttribute('style') && (!smi || [...(e as HTMLElement).style].some((x) => !smi.test(x)));
    if (styl || e.getAttribute('class') || (e.getAttribute('align') && !(fotka && zarovnani(e as HTMLElement))) || e.getAttribute('bgcolor')) co.add('vlastní styly');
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
/** Stav článku: databáze zná Y, N a K (koš); Y s datem v budoucnu čeká na svůj čas. */
type Stav = 'web' | 'ceka' | 'koncept' | 'kos';
const STAVY: Record<Stav, string> = { web: 'Na webu', ceka: 'Čeká', koncept: 'Koncept', kos: 'Koš' };
const stavClanku = (c: Clanek): Stav => (c.CLANEK_FLAG === 'Y' ? (ceka(c.CLANEK_DATUM) ? 'ceka' : 'web') : c.CLANEK_FLAG === 'K' ? 'kos' : 'koncept');
/** Datum a čas z formuláře ve tvaru databáze, prázdné datum = null */
const datumZPoli = () => (pole('datum').value ? `${pole('datum').value} ${pole('cas').value || '00:00'}` : null);

function stav() {
  if (!clanek) return;
  const s = stavClanku(clanek), naWebu = clanek.CLANEK_FLAG === 'Y', plan = ceka(datumZPoli());
  $('stav').textContent = `${STAVY[s]}${s === 'ceka' ? ` na ${datumCas(clanek.CLANEK_DATUM)}` : ''}${zmeneno ? ', neuložené změny' : ''}`;
  $('stahnout').textContent = s === 'ceka' ? 'Zrušit plán' : 'Stáhnout z webu';
  $('koncept').hidden = naWebu; $('stahnout').hidden = !naWebu;
  $('publikovat').textContent = plan ? (s === 'ceka' ? 'Uložit změny' : 'Naplánovat') : s === 'web' ? 'Uložit změny na web' : 'Publikovat';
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
/** Rám samotný v odstavci se z něj vyndá, jinak by po něm v editoru zůstaly prázdné řádky. */
function bezObalu(html: string): string {
  if (!/<iframe/i.test(html)) return html;
  const d = new DOMParser().parseFromString(html, 'text/html').body;
  for (const f of d.querySelectorAll('p > iframe:only-child')) if (!f.parentElement!.textContent!.replace(f.textContent ?? '', '').trim()) f.parentElement!.replaceWith(f);
  return d.innerHTML;
}
/** Ukáže HTML v běžném editoru, a když by z něj editor něco zahodil, jen ho zobrazí beze změny. */
function zobrazTelo(html: string) {
  const co = neumi(html);
  kod = html;
  $('stary-co').textContent = co.join(', ');
  if (co.length) vlozHtml($('stary-text'), html);
  editor.commands.setContent(co.length ? '' : bezObalu(html), { emitUpdate: false });
  nastavRezim(co.length ? 'stary' : 'psani');
}
const teloTextu = () => (!textZmenen ? naHtml(clanek?.CLANEK_BODY ?? '') : rezim !== 'psani' ? opravHtml(kod) : editor.isEmpty ? '' : barvyHex(editor.getHTML()));
/** Prohlížeč zapisuje barvy jako rgb(…); v kódu se lépe upravuje #RRGGBB. */
function barvyHex(html: string): string { return html.replace(/(style="color: )rgb\((\d+), (\d+), (\d+)\)/g, (_, z, ...c) => `${z}#${c.slice(0, 3).map((x: string) => Number(x).toString(16).padStart(2, '0')).join('')}`); }
/** Doplní chybějící a vynechá přebytečné koncové značky, aby chyba v kódu nerozbila celou stránku webu. */
function opravHtml(html: string): string { const t = document.createElement('template'); t.innerHTML = html; return t.innerHTML; }
/** Editor ukládá vše na jeden řádek; pro čtení se každý blok dá na svůj. Kód, který už řádky má, zůstane, jak je. */
function naRadky(html: string): string {
  if (/\n|<pre/i.test(html)) return html;
  const B = 'p|h[1-6]|ul|ol|li|table|thead|tbody|tr|blockquote|div|img|hr|iframe';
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
  const maDatum = !!datumCas(c.CLANEK_DATUM);
  pole('datum').value = maDatum ? c.CLANEK_DATUM!.slice(0, 10) : ''; pole('cas').value = maDatum ? c.CLANEK_DATUM!.slice(11, 16) || '00:00' : '';
  pole('autor').value = c.CLANEK_AUTOR ?? ''; pole('kategorie').value = c.CLANEK_KATEGORIE ?? ''; pole('popis').value = c.CLANEK_META_DESC ?? ''; pole('klicova').value = c.CLANEK_KEYWORDS ?? '';
  for (const p of PRIZNAKY) priznak(p).checked = c[`CLANEK_${p}`] !== 'N';
  tagy = naTagy(c.CLANEK_TAGS); fotky.FULL_IMG = c.CLANEK_FULL_IMG; fotky.INTRO_IMG = c.CLANEK_INTRO_IMG;
  $('kategorie-vyber').replaceChildren(...unikatni(clanky.map((x) => x.CLANEK_KATEGORIE?.trim() ?? '')).map((k) => new Option(k)));
  zobrazTelo(naHtml(c.CLANEK_BODY ?? ''));
  clanek = c; zmeneno = false; textZmenen = false;
  $('seznam').hidden = true; $('editor').hidden = false; $('odejit').hidden = true; $('n-odkaz').hidden = true; $('n-vlozit').hidden = true; noveTlacitko = false; zavriOdkazy();
  kresliTagy(); kresliFotku($('f-full')); kresliFotku($('f-intro')); vyskaNadpisu(); stav(); nastroje();
  scrollTo(0, 0);
}

for (const id of ['nadpis', 'datum', 'cas', 'autor', 'kategorie', 'popis', 'klicova']) $(id).addEventListener('input', zmena);
for (const p of PRIZNAKY) priznak(p).addEventListener('change', zmena);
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
    FLAG: flag, NADPIS: pole('nadpis').value, DATUM: datumZPoli(), AUTOR: pole('autor').value, KATEGORIE: pole('kategorie').value,
    TAGS: tagy.map((t) => `#${t}`).join(' '), META_DESC: pole('popis').value, KEYWORDS: pole('klicova').value, INTRO_IMG: fotky.INTRO_IMG, FULL_IMG: fotky.FULL_IMG,
  };
  for (const p of PRIZNAKY) { const v = priznak(p).checked ? 'Y' : 'N'; if (v !== (c[`CLANEK_${p}`] ?? 'Y')) nove[p] = v; }
  if (textZmenen) nove.BODY = teloTextu();
  // nezměněné údaje se neposílají, v databázi zůstanou přesně tak, jak jsou
  if (c.CLANEK_ID) {
    if (naTagy(c.CLANEK_TAGS).join('#') === tagy.join('#')) delete nove.TAGS;
    if (nove.DATUM ? nove.DATUM === `${c.CLANEK_DATUM?.slice(0, 10)} ${c.CLANEK_DATUM?.slice(11, 16) || '00:00'}` : !datumCas(c.CLANEK_DATUM)) delete nove.DATUM;
    for (const k of Object.keys(nove)) if (k !== 'FLAG' && (nove[k]?.trim() || '') === ((c as Record<string, unknown>)[`CLANEK_${k}`] as string | null ?? '').trim()) delete nove[k];
  }
  const bylTextZmenen = textZmenen;
  uklada = true; zmeneno = false; textZmenen = false; stav(); zprava('Ukládám…', 'prace');
  try {
    const r = await poslat(c.CLANEK_ID ? `clanky/${c.CLANEK_ID}` : 'clanky', c.CLANEK_ID ? 'PUT' : 'POST', nove);
    c.CLANEK_ID = r.id;
    for (const [k, v] of Object.entries(nove)) (c as Record<string, unknown>)[`CLANEK_${k}`] = v;
    poUlozeni(r, c);
  } catch (e) { zmeneno = true; textZmenen ||= bylTextZmenen; zprava(`Neuloženo. ${text(e)}`, 'chyba'); }
  finally { uklada = false; stav(); }
}
let hlidam = 0;
function poUlozeni(r: { cas: number; naWebu: boolean; sestaveni: boolean; chybaSestaveni: string | null }, c: Clanek) {
  const s = stavClanku(c);
  hlidam++; // starší čekání na aktualizaci už nemá co hlásit
  if (r.chybaSestaveni) zprava(`Článek je uložený, ale web se sám neaktualizuje: ${r.chybaSestaveni}.`, 'chyba');
  else if (r.sestaveni) void pockej(r.cas, r.naWebu);
  else zprava(s === 'ceka' ? `Naplánováno. Článek se na webu objeví ${datumCas(c.CLANEK_DATUM)}, nejpozději asi 10 minut poté.` : s === 'kos' ? 'Článek je v koši.' : 'Koncept je uložený. Na webu není vidět.');
}
/** Počká, až se na webu objeví verze postavená po uložení. */
async function pockej(cas: number, naWebu: boolean) {
  const ja = ++hlidam, konec = Date.now() + 15 * 60000;
  zprava('Uloženo. Web se aktualizuje, trvá to několik minut. Stránku můžeš klidně zavřít.', 'prace');
  while (Date.now() < konec) {
    await new Promise((r) => setTimeout(r, 15000));
    if (ja !== hlidam) return;
    const v = await fetch(`/redakce/stav.json?${Date.now()}`, { cache: 'no-store' }).then((r) => r.json()).catch(() => null);
    if (!(v?.nacteno > cas)) continue;
    zprava(naWebu ? 'Hotovo, článek je na webu.' : 'Hotovo, článek už na webu není.');
    if (naWebu) { const a = document.createElement('a'); a.href = '/clanky/'; a.target = '_blank'; a.textContent = ' Otevřít články'; $('zprava').append(a); }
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
  const ukaz = (p: Priznak) => priznak(p).checked;
  for (const [id, h] of [['n-datum', ukaz('SHOW_DATUM') ? datumCas(datumZPoli()) : ''], ['n-autor', ukaz('SHOW_AUTOR') ? pole('autor').value.trim() : '']]) { $(id).hidden = !h; $(id).querySelector('span')!.textContent = h; }
  $('n-fb').hidden = !ukaz('SHOW_FB'); $('n-kopirovat').hidden = !ukaz('SHOW_ODKAZ');
  const kat = ukaz('SHOW_KATEGORIE') ? pole('kategorie').value.trim() : '', stitky = $('n-stitky'), videt = ukaz('SHOW_TAGS') ? tagy : [];
  const odkaz = (t: string, trida = '') => { const a = document.createElement('a'); a.textContent = t; a.className = trida; return a; };
  stitky.replaceChildren(); stitky.hidden = !kat && !videt.length;
  if (kat) { const s = document.createElement('span'); s.append('Kategorie: ', odkaz(kat)); stitky.append(s); }
  stitky.append(...videt.map((t) => odkaz(`#${t}`, 'tag')));
  const f = $<HTMLImageElement>('n-full'); f.hidden = !fotky.FULL_IMG; if (fotky.FULL_IMG) ukazat(f, fotky.FULL_IMG, 'full');
  vlozHtml($('n-text'), teloTextu());
  $<HTMLDialogElement>('nahled-okno').showModal(); $('nahled-okno').scrollTop = 0;
};
$('nahled-zavrit').onclick = () => $<HTMLDialogElement>('nahled-okno').close();

// ---- seznam ----
type FiltrStavu = Stav | 'vse';
const kategorieClanku = (c: Clanek) => (c.CLANEK_KATEGORIE ?? '').trim();
/** V novinkách na homepage a v sekci Články; chybějící sloupec znamená Y */
const jeFeatured = (c: Clanek) => c.CLANEK_FEATURED !== 'N';
/** Volba „Bez kategorie“ v roletě; prázdná hodnota znamená všechny. */
const BEZ_KATEGORIE = '\0';
/** Změna stavu z rolety v seznamu; ostatní údaje článku se nemění. */
async function zmenStav(c: Clanek, flag: 'Y' | 'N' | 'K') {
  try {
    zprava('Ukládám…', 'prace');
    const r = await poslat(`clanky/${c.CLANEK_ID}`, 'PUT', { FLAG: flag });
    c.CLANEK_FLAG = flag;
    poUlozeni(r, c);
  } catch (e) { zprava(`Stav se nezměnil. ${text(e)}`, 'chyba'); }
  kresliSeznam();
}
const NA_STRANU = 10;
let strana = 1;
let kopiruje = false, novaKopie: number | null = null;
const IKONA_KOPIE = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3"/></svg>';
/** Založí stejný článek jako koncept s aktuálním datem a časem. */
async function zduplikuj(c: Clanek) {
  if (kopiruje) return;
  kopiruje = true;
  try {
    zprava('Kopíruji článek…', 'prace');
    const d: Clanek = (await api(`clanky/${c.CLANEK_ID}`)).clanek;
    const nadpis = [...`[COPY] ${d.CLANEK_NADPIS ?? 'Bez nadpisu'}`].slice(0, 255).join('');
    const { id } = await poslat('clanky', 'POST', {
      FLAG: 'N', DATUM: ceskyCas(), NADPIS: nadpis, AUTOR: d.CLANEK_AUTOR, KATEGORIE: d.CLANEK_KATEGORIE, BODY: d.CLANEK_BODY,
      TAGS: d.CLANEK_TAGS, INTRO_IMG: d.CLANEK_INTRO_IMG, FULL_IMG: d.CLANEK_FULL_IMG, META_DESC: d.CLANEK_META_DESC, KEYWORDS: d.CLANEK_KEYWORDS,
      ...Object.fromEntries(PRIZNAKY.filter((p) => d[`CLANEK_${p}`] === 'N').map((p) => [p, 'N'])),
    });
    novaKopie = id;
    clanky = (await api('clanky')).clanky;
    // kopie je koncept, filtr jiného stavu by ji schoval
    const f = $<HTMLSelectElement>('f-stav');
    if (f.value !== 'koncept') f.value = 'vse';
    kresliSeznam();
    zprava(`Kopie je uložená jako koncept: ${nadpis}`);
  } catch (e) { zprava(`Kopírování se nedokončilo. ${text(e)}`, 'chyba'); }
  finally { kopiruje = false; }
}
function kresliStranky(stran: number) {
  const s = $('stranky');
  s.hidden = stran < 2;
  const tl = (t: string, n: number, popis: string) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-label', popis);
    b.disabled = n < 1 || n > stran;
    if (t === String(strana)) b.setAttribute('aria-current', 'page');
    b.onclick = () => { strana = n; kresliSeznam(); $('seznam').scrollIntoView(); };
    return b;
  };
  const cisla: (HTMLElement | string)[] = [];
  let pred = 0;
  for (let n = 1; n <= stran; n++) {
    if (n > 1 && n < stran && Math.abs(n - strana) > 1) continue;
    if (n - pred > 1) cisla.push('…');
    cisla.push(tl(String(n), n, `Strana ${n}`)); pred = n;
  }
  s.replaceChildren(tl('‹', strana - 1, 'Předchozí strana'), ...cisla, tl('›', strana + 1, 'Další strana'));
}
function kresliSeznam() {
  const h = pole('hledat').value.trim().toLocaleLowerCase('cs');
  const jenF = pole('f-featured').checked;
  const nalezene = clanky.filter((c) => (!jenF || jeFeatured(c)) && (!h || [c.CLANEK_NADPIS, c.CLANEK_KATEGORIE, c.CLANEK_TAGS].join(' ').toLocaleLowerCase('cs').includes(h)));
  // koš je vidět jen pod vlastním filtrem
  const veStavu = (c: Clanek, f: FiltrStavu) => (f === 'vse' ? stavClanku(c) !== 'kos' : stavClanku(c) === f);
  const vKategorii = (c: Clanek, k: string) => !k || kategorieClanku(c) === (k === BEZ_KATEGORIE ? '' : k);
  const rStav = $<HTMLSelectElement>('f-stav'), rKat = $<HTMLSelectElement>('f-kategorie');
  const stav = (rStav.value || 'vse') as FiltrStavu;
  const nazvy = [...new Set(clanky.map(kategorieClanku))].sort((x, y) => x.localeCompare(y, 'cs'));
  const volby = ['', ...nazvy.filter(Boolean), ...(nazvy.includes('') ? [BEZ_KATEGORIE] : [])];
  // kategorie, která mezitím zmizela, se vrátí na Všechny
  const kat = volby.includes(rKat.value) ? rKat.value : '';
  // počet u volby platí při současném nastavení druhé rolety, hledání a „Jen Featured“
  const pocet = (f: FiltrStavu, k: string) => nalezene.filter((c) => veStavu(c, f) && vKategorii(c, k)).length;
  rStav.replaceChildren(...(['vse', 'web', 'ceka', 'koncept', 'kos'] as const).map((f) => new Option(`${f === 'vse' ? 'Všechny' : STAVY[f]} (${pocet(f, kat)})`, f)));
  rStav.value = stav;
  rKat.replaceChildren(...volby.map((k) => new Option(`${k === '' ? 'Všechny' : k === BEZ_KATEGORIE ? 'Bez kategorie' : k} (${pocet(stav, k)})`, k)));
  rKat.value = kat;
  const vyber = nalezene.filter((c) => veStavu(c, stav) && vKategorii(c, kat));
  // nová kopie se ukáže i s její stranou
  const kde = vyber.findIndex((c) => c.CLANEK_ID === novaKopie);
  if (kde >= 0) strana = Math.floor(kde / NA_STRANU) + 1;
  const stran = Math.max(1, Math.ceil(vyber.length / NA_STRANU));
  strana = Math.min(strana, stran);
  kresliStranky(stran);
  $('radky').replaceChildren(...vyber.slice((strana - 1) * NA_STRANU, strana * NA_STRANU).map((c) => {
    const radek = document.createElement('div'), n = document.createElement('button'), i = document.createElement('span'), s = document.createElement('select');
    const st = stavClanku(c);
    radek.className = 'red-radek'; n.type = 'button'; n.className = 'n'; i.className = 'i';
    n.textContent = c.CLANEK_NADPIS || 'Bez nadpisu';
    n.onclick = async () => { try { zprava('Otevírám článek…', 'prace'); const d = await api(`clanky/${c.CLANEK_ID}`); zprava(''); otevri(d.clanek); } catch (e) { zprava(text(e), 'chyba'); } };
    i.textContent = [datumCas(c.CLANEK_DATUM), c.CLANEK_KATEGORIE].filter(Boolean).join(' · ');
    // publikovaný článek s datem v budoucnu je "Čeká", stejná volba po uplynutí času znamená "Na webu"
    s.append(new Option(ceka(c.CLANEK_DATUM) ? STAVY.ceka : STAVY.web, 'Y'), new Option(STAVY.koncept, 'N'), new Option(STAVY.kos, 'K'));
    s.value = st === 'kos' ? 'K' : st === 'koncept' ? 'N' : 'Y'; s.dataset.stav = st;
    s.setAttribute('aria-label', `Stav článku ${n.textContent}`);
    s.onchange = () => { s.disabled = true; void zmenStav(c, s.value as 'Y' | 'N' | 'K'); };
    const k = document.createElement('button');
    k.type = 'button'; k.className = 'kopie'; k.innerHTML = IKONA_KOPIE; k.title = 'Zduplikovat článek'; k.setAttribute('aria-label', `Zduplikovat článek ${n.textContent}`);
    k.onclick = () => void zduplikuj(c);
    if (c.CLANEK_ID === novaKopie) radek.classList.add('nova');
    const f = document.createElement('span');
    if (jeFeatured(c)) { f.className = 'featured'; f.textContent = 'F'; f.title = 'Featured: v novinkách na homepage a v sekci Články'; f.setAttribute('role', 'img'); f.setAttribute('aria-label', 'Featured'); }
    radek.append(n, i, s, f, k);
    return radek;
  }));
  novaKopie = null;
  if (!vyber.length) $('radky').textContent = clanky.length ? 'Nic tu není.' : 'Zatím tu není žádný článek.';
}
async function seznam() {
  clanek = null; zmeneno = false;
  $('editor').hidden = true; $('seznam').hidden = false;
  try { clanky = (await api('clanky')).clanky; kresliSeznam(); } catch (e) { zprava(text(e), 'chyba'); }
}
$('hledat').oninput = $('f-stav').onchange = $('f-kategorie').onchange = $('f-featured').onchange = () => { strana = 1; kresliSeznam(); };
$('novy').onclick = () => otevri({ CLANEK_ID: null, CLANEK_FLAG: 'N', CLANEK_DATUM: ceskyCas(), CLANEK_AUTOR: clanky.find((c) => c.CLANEK_AUTOR)?.CLANEK_AUTOR ?? null, CLANEK_KATEGORIE: null, CLANEK_NADPIS: null, CLANEK_BODY: null, CLANEK_TAGS: null, CLANEK_INTRO_IMG: null, CLANEK_FULL_IMG: null, CLANEK_META_DESC: null, CLANEK_KEYWORDS: null });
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
