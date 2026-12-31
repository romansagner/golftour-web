// Redakce: formulář podle popisu polí a obsluha detailu (uložení, neuložené změny). Používají ho sekce Tour, Turnaje, Soutěže, Rekordy a Odznaky.
import { $, bezDiakritiky, nacti, nahratSoubor, nahravaSe, pole as vstupId, poslat, poUlozeni, text, vybrat, zprava } from './spolecne';
import { naMenu, naSeznam, zeSeznamu, zMenu } from './texty';

export type Radek = Record<string, unknown> & { ID: number | null };
type Volba = [hodnota: string, nazev: string];
export type Skupina = [nazev: string, volby: Volba[]];
/** seznam a menu = v databázi HTML, v redakci řádky; radky = v databázi prostý text; hrac = jméno a číslo hráče (sloupec k + _GOLFER_ID), volby = zaškrtávátka, v databázi hodnoty za sebou oddělené podle oddel */
type Typ = 'text' | 'cislo' | 'datum' | 'stav' | 'radky' | 'seznam' | 'menu' | 'barva' | 'vyber' | 'volby' | 'hrac' | 'obrazek' | 'soubor';
export interface Pole { k: string; n: string; typ: Typ; tip?: string; siroke?: boolean; radku?: number; volby?: () => Skupina[]; prazdna?: string; oddel?: string; strana?: number; /** nabídka dříve použitých hodnot */ drive?: () => string[] }
export interface Blok { nadpis: string; tip?: string; pole: (Pole | HTMLElement)[]; }
interface Prvek { cti(): string; nastav(v: string): void; proDb?(v: string): string; }
export interface Formular { napln(r: Radek): void; cti(k: string): string; nastav(k: string, v: string): void; zmeny(vse: boolean): Record<string, string | null>; }

const el = <K extends keyof HTMLElementTagNameMap>(z: K, trida = '', t = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(z); if (trida) e.className = trida; if (t) e.textContent = t; return e; };
const tlacitko = (t: string, f: () => void) => { const b = el('button', '', t); b.type = 'button'; b.onclick = f; return b; };
export { el, tlacitko };

let hraci: Promise<[string, string, string][]> | null = null;
const nactiHrace = () => (hraci ??= fetch('/redakce/odkazy.json').then(async (r) => { if (!r.ok) throw new Error(); return (await r.json()).hraci; }));

export function formular(koren: HTMLElement, id: string, bloky: Blok[], sloupce: Record<string, number>, o: { kam: 'tour' | 'turnaj' | 'soutez'; zmena: (k: string) => void; adresy: (k: string, v: string) => string[] }): Formular {
  const prvky = new Map<string, Prvek>(), pocatek = new Map<string, string>();
  let plni = false;
  const zmena = (k: string) => { if (!plni) o.zmena(k); };

  const vyrob = (p: Pole, fid: string): { uzel: HTMLElement; prvek: Prvek } => {
    if (p.typ === 'stav') {
      const obal = el('label', 'red-prepinac'), e = el('input'); e.type = 'checkbox'; e.id = fid;
      e.onchange = () => zmena(p.k); obal.append(e, p.n);
      return { uzel: obal, prvek: { cti: () => (e.checked ? 'Y' : 'N'), nastav: (v) => { e.checked = v === 'Y'; } } };
    }
    if (p.typ === 'vyber') {
      const e = el('select'); e.id = fid; e.onchange = () => zmena(p.k);
      return { uzel: e, prvek: { cti: () => e.value, nastav: (v) => {
        if (v === '0') v = ''; // 0 = nevyplněno
        const skupiny = p.volby!(), zna = skupiny.some(([, x]) => x.some(([h]) => h === v));
        e.replaceChildren(...(p.prazdna !== undefined || !v ? [new Option(p.prazdna ?? 'Vyber…', '')] : []), ...(v && !zna ? [new Option(`Č. ${v}`, v)] : []),
          ...skupiny.flatMap(([g, x]) => { const volby = x.map(([h, n]) => new Option(n, h)); if (!g) return volby; const og = el('optgroup'); og.label = g; og.append(...volby); return [og]; }));
        e.value = v;
      } } };
    }
    if (p.typ === 'volby') {
      const obal = el('div', 'red-volby red-vedle');
      let v: string[] = [];
      // hodnota se drží i v průběhu kreslení, nabídka se podle ní může řídit
      const cti = () => v.join(p.oddel);
      return { uzel: obal, prvek: { cti, nastav: (x) => {
        v = x.split(p.oddel!.trim()).map((h) => h.trim()).filter(Boolean);
        const volby = p.volby!().flatMap(([, y]) => y);
        v = volby.map(([h]) => h).filter((h) => v.includes(h));
        obal.replaceChildren(...volby.map(([h, n]) => {
          const l = el('label'), e = el('input'); e.type = 'checkbox'; e.checked = v.includes(h);
          e.onchange = () => { v = volby.map(([y]) => y).filter((y) => (y === h ? e.checked : v.includes(y))); zmena(p.k); };
          l.append(e, n); return l;
        }), ...(volby.length ? [] : [el('small', '', 'V tomto roce žádná není.')]));
      } } };
    }
    if (p.typ === 'radky' || p.typ === 'seznam' || p.typ === 'menu') {
      const obal = el('div'), e = el('textarea'), pozn = el('small', '', 'Text má vlastní formátování, upravuje se proto jako HTML kód.');
      let html = false;
      e.id = fid; e.rows = p.radku ?? 6; e.oninput = () => zmena(p.k); pozn.hidden = true; obal.append(e, pozn);
      const z = p.typ === 'seznam' ? zeSeznamu : p.typ === 'menu' ? zMenu : null, na = p.typ === 'seznam' ? naSeznam : naMenu;
      return { uzel: obal, prvek: {
        cti: () => e.value,
        nastav: (v) => { const t = z ? z(v) : v; html = t === null || (!z && /<[a-z][\s\S]*>/i.test(v)); e.value = t ?? v; pozn.hidden = !html; },
        proDb: (v) => (z && !html ? na(v) : v),
      } };
    }
    if (p.typ === 'barva') {
      const obal = el('div', 'red-barvy'), e = el('input'), b = el('input');
      const hex = (v: string) => /^#[0-9a-f]{6}$/i.test(v);
      e.type = 'text'; e.id = fid; e.maxLength = 10; e.autocomplete = 'off'; b.type = 'color'; b.setAttribute('aria-label', `${p.n}: vybrat barvu`);
      e.oninput = () => { if (hex(e.value.trim())) b.value = e.value.trim(); zmena(p.k); };
      b.oninput = () => { e.value = b.value.toUpperCase(); zmena(p.k); };
      obal.append(b, e);
      return { uzel: obal, prvek: { cti: () => e.value.trim(), nastav: (v) => { e.value = v; b.value = hex(v) ? v : '#888888'; } } };
    }
    if (p.typ === 'obrazek' || p.typ === 'soubor') {
      const box = el('div', 'red-foto red-soubor'), pdf = p.typ === 'soubor';
      let v = '';
      const vloz = async (f: File) => {
        const pro = generace;
        try {
          const a = await nahratSoubor(f, o.kam, p.strana ?? 1600, pdf);
          if (pro !== generace) return; // mezitím byl otevřený jiný záznam
          v = a; kresli(); zmena(p.k);
        } catch (e) { zprava(text(e), 'chyba'); }
      };
      const vyber = () => vybrat((f) => void vloz(f[0]), false, pdf ? 'image/*,application/pdf,.pdf' : 'image/*');
      const kresli = () => {
        if (!v) { box.replaceChildren(tlacitko(pdf ? 'Přetáhni sem PDF nebo obrázek, nebo klikni' : 'Přetáhni sem obrázek, nebo klikni', vyber)); return; }
        const akce = el('div'), jmeno = v.split(/[\\/]/).pop()!, kde = o.adresy(p.k, v);
        akce.append(tlacitko('Vyměnit', vyber), tlacitko('Odstranit', () => { v = ''; kresli(); zmena(p.k); }));
        const odkaz = () => { const a = el('a', 'jmeno', jmeno); a.href = kde[0]; a.target = '_blank'; a.rel = 'noopener'; return a; };
        if (/\.pdf$/i.test(v)) { box.replaceChildren(odkaz(), akce); return; }
        const i = el('img'); i.alt = '';
        box.replaceChildren(i, akce);
        nacti(i, kde, () => i.replaceWith(el('span', 'jmeno', jmeno)));
      };
      box.ondragover = (e) => { e.preventDefault(); box.classList.add('nad'); };
      box.ondragleave = () => box.classList.remove('nad');
      box.ondrop = (e) => { e.preventDefault(); box.classList.remove('nad'); const f = e.dataTransfer?.files[0]; if (f) void vloz(f); };
      return { uzel: box, prvek: { cti: () => v, nastav: (x) => { v = x; kresli(); } } };
    }
    if (p.typ === 'hrac') {
      const obal = el('div'), e = el('input'), nalezene = el('div', 'red-nalezene'), info = el('small');
      let cislo = '';
      const popis = () => { info.textContent = cislo ? `Propojeno s profilem hráče č. ${cislo}.` : 'Začni psát příjmení a vyber hráče ze seznamu, ukáže se u něj fotka a profil.'; };
      e.type = 'text'; e.id = fid; e.autocomplete = 'off'; e.maxLength = sloupce[p.k] || 100; nalezene.hidden = true;
      e.oninput = async () => {
        cislo = ''; popis(); zmena(p.k);
        const hledane = e.value, slova = bezDiakritiky(hledane).split(/\s+/).filter(Boolean);
        if (hledane.trim().length < 2) { nalezene.hidden = true; return; }
        let vse: [string, string, string][];
        try { vse = await nactiHrace(); } catch { hraci = null; return; } // jméno jde zapsat i ručně
        if (e.value !== hledane) return;
        const n = vse.filter(([j]) => { const casti = bezDiakritiky(j).split(/\s+/); return slova.every((s) => casti.some((c) => c.startsWith(s))); }).slice(0, 12);
        nalezene.hidden = !n.length;
        nalezene.replaceChildren(...n.map(([j, url, klub]) => { const b = tlacitko(j, () => { e.value = j; cislo = url.match(/^\/hrac\/(\d+)/)?.[1] ?? ''; nalezene.hidden = true; popis(); zmena(p.k); e.focus(); }); b.append(el('small', '', klub)); return b; }));
      };
      obal.append(e, nalezene, info);
      // číslo hráče je samostatný sloupec, ukládá se spolu se jménem
      const ck = `${p.k}_GOLFER_ID`;
      if (ck in sloupce) prvky.set(ck, { cti: () => cislo, nastav: (v) => { cislo = Number(v) > 0 ? v : ''; popis(); } });
      return { uzel: obal, prvek: { cti: () => e.value.trim(), nastav: (v) => { e.value = /^[-–—?.\s]*$/.test(v) ? '' : v; nalezene.hidden = true; } } };
    }
    const e = el('input'); e.id = fid; e.autocomplete = 'off'; e.type = p.typ === 'datum' ? 'date' : 'text';
    if (p.typ === 'cislo') e.inputMode = 'decimal';
    if (p.typ === 'text' && sloupce[p.k]) e.maxLength = sloupce[p.k];
    e.oninput = () => zmena(p.k);
    let uzel: HTMLElement = e, seznam: HTMLDataListElement | null = null;
    if (p.drive) { uzel = el('div'); seznam = el('datalist'); seznam.id = `${fid}-drive`; e.setAttribute('list', seznam.id); uzel.append(e, seznam); }
    return { uzel, prvek: { cti: () => e.value.trim(), nastav: (v) => { e.value = v; seznam?.replaceChildren(...p.drive!().map((x) => new Option(x))); } } };
  };

  let generace = 0;
  koren.replaceChildren(...bloky.flatMap((b, i) => {
    const mrizka = el('div', 'red-mrizka');
    for (const p of b.pole) {
      if (p instanceof HTMLElement) { mrizka.append(p); continue; }
      if (!(p.k in sloupce)) continue; // sloupec v databázi není
      const fid = `${id}-f-${p.k.toLowerCase()}`, { uzel, prvek } = vyrob(p, fid), obal = el('div', `red-pole${p.siroke ? ' siroke' : ''}`);
      prvky.set(p.k, prvek);
      if (p.typ === 'stav') obal.append(uzel);
      else if (p.typ === 'obrazek' || p.typ === 'soubor' || p.typ === 'volby') { uzel.setAttribute('role', 'group'); uzel.setAttribute('aria-label', p.n); obal.append(el('span', '', p.n), uzel); }
      else { const l = el('label', '', p.n); l.htmlFor = fid; obal.append(l, uzel); }
      if (p.tip) obal.append(el('small', '', p.tip));
      mrizka.append(obal);
    }
    if (!mrizka.children.length) return [];
    const s = el('section', 'red-blok'), h = el('h2', '', b.nadpis); h.id = `${id}-blok${i}`; s.setAttribute('aria-labelledby', h.id);
    s.append(h, ...(b.tip ? [el('p', 'red-tip', b.tip)] : []), mrizka);
    return [s];
  }));

  return {
    napln(r) {
      generace++; plni = true;
      for (const [k, p] of prvky) { const v = r[k]; p.nastav(v === null || v === undefined ? '' : String(v)); pocatek.set(k, p.cti()); }
      plni = false;
    },
    cti: (k) => prvky.get(k)?.cti() ?? '',
    nastav(k, v) { plni = true; prvky.get(k)?.nastav(v); plni = false; },
    // nezměněné údaje se neposílají, v databázi zůstanou přesně tak, jak jsou
    zmeny(vse) {
      const z: Record<string, string | null> = {};
      for (const [k, p] of prvky) { const v = p.cti(); if (vse ? v !== '' : v !== pocatek.get(k)) z[k] = (p.proDb ? p.proDb(v) : v) || null; }
      return z;
    },
  };
}

/** Obsluha obrazovky s formulářem: tlačítka {id}-zpet, -ulozit, -odejit-ano, -odejit-ne a hlášení {id}-stav. */
export function detail(id: string, o: { cesta: string; novy: string; seznam: () => Promise<void>; formular: () => Formular; dalsi?: (r: Radek) => Record<string, unknown>; kontrola?: () => string | null }) {
  let radek: Radek | null = null, zmeneno = false, uklada = false, poZahozeni: () => void = () => void o.seznam();
  const stav = () => {
    $(`${id}-stav`).textContent = `${!radek?.ID ? o.novy : `${radek.FLAG === 'Y' ? 'Na webu' : 'Vypnuto'} · ID ${radek.ID}`}${zmeneno ? ', neuložené změny' : ''}`;
    vstupId(`${id}-ulozit`).disabled = uklada;
  };
  const smiOdejit = (dal: () => void): boolean => {
    if (!radek) return true;
    if (uklada || nahravaSe()) { zprava('Počkej, než se dokončí ukládání.', 'chyba'); return false; }
    if (!zmeneno) return true;
    poZahozeni = dal; $(`${id}-odejit`).hidden = false; scrollTo(0, 0);
    return false;
  };
  const zavri = () => { radek = null; zmeneno = false; $(`${id}-detail`).hidden = true; };
  $(`${id}-zpet`).onclick = () => { if (smiOdejit(() => void o.seznam())) void o.seznam(); };
  $(`${id}-odejit-ano`).onclick = () => { zmeneno = false; poZahozeni(); };
  $(`${id}-odejit-ne`).onclick = () => { $(`${id}-odejit`).hidden = true; };
  $(`${id}-ulozit`).onclick = async () => {
    if (!radek || uklada) return;
    if (nahravaSe()) { zprava('Počkej, než se nahraje soubor.', 'chyba'); return; }
    const chyba = o.kontrola?.();
    if (chyba) { zprava(chyba, 'chyba'); return; }
    const nove = { ...o.formular().zmeny(!radek.ID), ...o.dalsi?.(radek) };
    if (!Object.keys(nove).length) { zmeneno = false; stav(); zprava('Nic se nezměnilo.'); return; }
    uklada = true; stav(); zprava('Ukládám…', 'prace');
    $(`${id}-detail`).inert = true; // co by se dopsalo během ukládání, by se po návratu do seznamu ztratilo
    try {
      const r = await poslat(radek.ID ? `${o.cesta}/${radek.ID}` : o.cesta, radek.ID ? 'PUT' : 'POST', nove);
      zmeneno = false;
      await o.seznam();
      poUlozeni(r, 'Uloženo. Na webu není vidět, protože je vypnuté zobrazení.');
    } catch (e) { zprava(`Neuloženo. ${text(e)}`, 'chyba'); }
    finally { uklada = false; $(`${id}-detail`).inert = false; stav(); }
  };
  window.addEventListener('beforeunload', (e) => { if (zmeneno) e.preventDefault(); });
  return {
    otevri(r: Radek) {
      radek = r; zmeneno = false;
      $(`${id}-seznam`).hidden = true; $(`${id}-detail`).hidden = false; $(`${id}-odejit`).hidden = true;
      o.formular().napln(r); stav(); scrollTo(0, 0);
    },
    zmena() { if (radek) { zmeneno = true; stav(); } },
    zavri, smiOdejit, neulozeno: () => zmeneno,
  };
}

const IKONA_KOPIE = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3"/></svg>';
/** Řádek seznamu: název s doplňkem, barevné štítky, stav Na webu / Vypnuto a tlačítko pro kopii. */
export function radekSeznamu(r: Radek, o: { cesta: string; nazev: string; info: string; stitky: [string, string, string][]; otevri: () => void; /** bez ní řádek tlačítko pro kopii nemá */ kopie?: () => void; kresli: () => void; /** pořadí v přehledu a šipky k posunutí; šipka bez funkce je vypnutá */ poradi?: { cislo: string; vys?: () => void; niz?: () => void; sipky: boolean } }): HTMLElement {
  const radek = el('div', `red-radek red-radek-zaznam${r.FLAG === 'Y' ? '' : ' vypnuty'}`), n = el('button', 'n', o.nazev), s = el('select'), st = el('span', 'stitky');
  n.type = 'button'; n.append(el('small', '', o.info)); n.onclick = o.otevri;
  st.append(...o.stitky.map(([t, bg, fg]) => { const x = el('span', 'stitek', t); x.style.background = bg; x.style.color = fg; return x; }));
  s.append(new Option('Na webu', 'Y'), new Option('Vypnuto', 'N')); s.value = r.FLAG === 'Y' ? 'Y' : 'N'; s.dataset.stav = s.value === 'Y' ? 'web' : 'koncept';
  s.setAttribute('aria-label', `Stav: ${o.nazev}`);
  s.onchange = async () => {
    s.disabled = true; zprava('Ukládám…', 'prace');
    try { const v = await poslat(`${o.cesta}/${r.ID}`, 'PUT', { FLAG: s.value }); r.FLAG = s.value; poUlozeni(v, 'Uloženo.'); }
    catch (e) { zprava(`Stav se nezměnil. ${text(e)}`, 'chyba'); }
    o.kresli();
  };
  const k = o.kopie && tlacitko('', o.kopie);
  if (k) { k.className = 'kopie'; k.innerHTML = IKONA_KOPIE; k.title = 'Založit nový jako kopii'; k.setAttribute('aria-label', `Založit nový jako kopii: ${o.nazev}`); }
  if (o.poradi) {
    const p = el('span', 'poradi'), c = el('span', 'cislo', o.poradi.cislo);
    c.title = 'Pořadí v přehledu'; p.append(c);
    if (o.poradi.sipky) for (const [znak, popis, f] of [['↑', 'výš', o.poradi.vys], ['↓', 'níž', o.poradi.niz]] as const) {
      const b = tlacitko(znak, () => f?.()); b.disabled = !f; b.title = `Posunout ${popis}`; b.setAttribute('aria-label', `Posunout ${popis}: ${o.nazev}`); p.append(b);
    }
    radek.classList.add('s-poradim'); radek.append(p);
  }
  radek.append(n, st, s, ...(k ? [k] : []));
  return radek;
}
