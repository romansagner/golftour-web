// Tabulka stránky Rekordy: filtrování, řazení a HTML řádků. Bez závislosti na databázi: při sestavení vykreslí první stránku
// předvoleného rekordu, v prohlížeči všechno ostatní. Data připravuje rekordyData.ts (/rekordy/data.json).

/** karta = hodnota jednoho kola hráče, hrac = součet hráče za všechna kola, jamka = průměr jamky hřiště, hio = seznam es */
export type TypRekordu = 'karta' | 'hrac' | 'jamka' | 'hio';
export type KlicFiltru = 'rok' | 'hriste' | 'tour';
export interface RekordDef { id: number; nazev: string; popis: string | null; typ: TypRekordu;
  /** klíč do DataRekordu.hodnoty (typ karta a hrac) */
  klic: string; asc: boolean;
  /** řadit podle data turnaje, ne podle hodnoty */
  dleData: boolean; filtry: KlicFiltru[]; sloupec: string; }
export interface TurnajR { nazev: string; url: string; datum: string; rok: string; hriste: string; tour: string[]; }
export interface DataRekordu { rekordy: RekordDef[];
  /** od nejstaršího */
  turnaje: TurnajR[]; hraci: [jmeno: string, url: string][];
  /** kola od nejstaršího: index turnaje a index hráče; hodnoty mají stejné pořadí */
  karty: { t: number[]; h: number[] }; hodnoty: Record<string, (number | null)[]>;
  hio: { t: number; h: number; jamka: number; metry: number | null }[];
  /** t = [index turnaje, součet rozdílů proti paru, počet kol] */
  jamky: { nazev: string; url: string; jamka: number; par: number; t: [number, number, number][] }[]; }
export type Filtry = Partial<Record<KlicFiltru, string>>;
export interface Radek { popis: string; hodnota: string; }

export const NA_STRANKU = 10;
/** Klíč součtu ran proti paru k hodnotě PARY („suma (počet)“) */
export const PARY = 'PARY', PARY_SUMA = 'PARY_SUMA';

// sloupec počtu výkonů -> pořadí ve VYKONY; počítá se z jamek, protože SCORECARD_EAGLE obsahuje i hole in one (web je uvádí zvlášť)
export const POCTY: Record<string, number> = { HIO: 0, EAGLE: 1, BIRDIE: 2, PARY: 3, BOG: 4, DBOG: 5, TBOG: 6 };
const NADPISY: Record<string, string> = { STBL_CELKEM: 'Body', BSTBL_CELKEM: 'Body', SKORE_CELKEM: 'Rány', HCP_RANY_CELKEM: 'Rány', [PARY]: 'Součet (počet)' };
/** Co rekord počítá, podle textu REK_FUNKCE (přehled zápisů je v rekordyData.ts); null = textu nerozumím */
export function druhRekordu(f: string): Pick<RekordDef, 'typ' | 'klic' | 'sloupec'> | null {
  if (/průměr/i.test(f) && /SCORECARD_RELRAN/i.test(f)) return { typ: 'jamka', klic: '', sloupec: 'Průměr k paru' };
  if (/SCORECARD_RELRAN[^\n]*<=\s*0/i.test(f)) return { typ: 'karta', klic: PARY, sloupec: NADPISY[PARY] };
  const suma = f.match(/SUM\s*\(\s*SCORECARD_([A-Z]+)/i)?.[1].toUpperCase();
  if (suma) return suma in POCTY ? { typ: 'hrac', klic: `N_${suma}`, sloupec: 'Počet' } : null;
  if (/SCORECARD_HIO\s*>\s*0/i.test(f)) return { typ: 'hio', klic: '', sloupec: 'Jamka' };
  const celkem = f.match(/SCORECARD_([A-Z_]+_CELKEM)/i)?.[1].toUpperCase();
  return celkem ? { typ: 'karta', klic: celkem, sloupec: NADPISY[celkem] ?? 'Hodnota' } : null;
}

const esc = (x: string) => x.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const odkaz = (url: string, text: string) => `<a href="${esc(url)}">${esc(text)}</a>`;
const des = (n: number) => n.toLocaleString('cs-CZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const relace = (n: number, text: string) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${text}`;
const tvar = (n: number, a: string, b: string, c: string) => `${n.toLocaleString('cs-CZ')} ${n === 1 ? a : n >= 2 && n <= 4 ? b : c}`;
const popis = (hlavni: string, vedlejsi: string) => `<strong>${hlavni}</strong><span class="muted">${vedlejsi}</span>`;

const vyhovuje = (t: TurnajR, f: Filtry, krome?: KlicFiltru) =>
  (krome === 'rok' || !f.rok || t.rok === f.rok) && (krome === 'hriste' || !f.hriste || t.hriste === f.hriste) && (krome === 'tour' || !f.tour || t.tour.includes(f.tour));

/** Indexy turnajů, ze kterých má rekord aspoň jednu hodnotu */
function turnajeRekordu(d: DataRekordu, r: RekordDef): Set<number> {
  if (r.typ === 'hio') return new Set(d.hio.map((x) => x.t));
  if (r.typ === 'jamka') return new Set(d.jamky.flatMap((j) => j.t.map((x) => x[0])));
  const h = d.hodnoty[r.klic];
  return new Set(d.karty.t.filter((_, i) => h[i] != null && (r.typ === 'karta' || h[i]! > 0)));
}
/** Nabídka filtrů: jen hodnoty, které s ostatními zvolenými filtry něco najdou */
export function nabidka(d: DataRekordu, r: RekordDef, f: Filtry): Record<KlicFiltru, Set<string>> {
  const out: Record<KlicFiltru, Set<string>> = { rok: new Set(), hriste: new Set(), tour: new Set() };
  for (const i of turnajeRekordu(d, r)) {
    const t = d.turnaje[i];
    if (vyhovuje(t, f, 'rok')) out.rok.add(t.rok);
    if (t.hriste && vyhovuje(t, f, 'hriste')) out.hriste.add(t.hriste);
    if (vyhovuje(t, f, 'tour')) t.tour.forEach((x) => out.tour.add(x));
  }
  return out;
}

/** Seřazené řádky rekordu; HTML řádku se skládá, až když se má zobrazit. Při shodě hodnot je první starší výkon, pak abeceda. */
export function radkyRekordu(d: DataRekordu, r: RekordDef, f: Filtry): { pocet: number; radek: (i: number) => Radek } {
  const plati = d.turnaje.map((t) => vyhovuje(t, f));
  const smer = r.asc ? 1 : -1;
  const hrac = (h: number) => odkaz(...([d.hraci[h][1], d.hraci[h][0]] as [string, string]));
  const turnaj = (t: number) => odkaz(d.turnaje[t].url, d.turnaje[t].nazev);

  if (r.typ === 'hio') {
    const x = d.hio.filter((y) => plati[y.t]).sort((a, b) => (r.dleData ? smer * d.turnaje[a.t].datum.localeCompare(d.turnaje[b.t].datum) : smer * (a.jamka - b.jamka)));
    return { pocet: x.length, radek: (i) => ({ popis: popis(hrac(x[i].h), turnaj(x[i].t)), hodnota: `<strong>č. ${x[i].jamka}</strong>${x[i].metry ? ` <span class="muted">(${x[i].metry} m)</span>` : ''}` }) };
  }
  if (r.typ === 'jamka') {
    const x = d.jamky.flatMap((j) => {
      let suma = 0, kol = 0;
      for (const [t, s, n] of j.t) if (plati[t]) { suma += s; kol += n; }
      return kol ? [{ j, prumer: suma / kol, kol }] : [];
    }).sort((a, b) => smer * (a.prumer - b.prumer) || b.kol - a.kol);
    return { pocet: x.length, radek: (i) => {
      const { j, prumer, kol } = x[i], text = des(Math.abs(prumer));
      return { popis: popis(`${odkaz(j.url, j.nazev)}, jamka ${j.jamka}`, `par ${j.par}, průměr z ${tvar(kol, 'kola', 'kol', 'kol')}`), hodnota: `<strong>${relace(text === '0,00' ? 0 : prumer, text)}</strong>` };
    } };
  }
  const h = d.hodnoty[r.klic], { t: kt, h: kh } = d.karty;
  if (r.typ === 'hrac') {
    const hraci = new Map<number, { h: number; suma: number; t: [number, number][] }>();
    kt.forEach((t, i) => {
      const n = h[i];
      if (!n || !plati[t]) return;
      const x = hraci.get(kh[i]) ?? { h: kh[i], suma: 0, t: [] };
      x.suma += n; x.t.push([t, n]); hraci.set(kh[i], x);
    });
    const x = [...hraci.values()].sort((a, b) => smer * (a.suma - b.suma) || d.hraci[a.h][0].localeCompare(d.hraci[b.h][0], 'cs'));
    return { pocet: x.length, radek: (i) => {
      const { h: kdo, suma, t } = x[i];
      const nejnovejsi = [...t].reverse(); // karty jdou od nejstarší
      const seznam = t.length === 1 ? turnaj(t[0][0])
        : `<details><summary>${tvar(t.length, 'turnaj', 'turnaje', 'turnajů')}</summary><ul>${nejnovejsi.map(([id, n]) => `<li>${turnaj(id)}${n > 1 ? ` (${n}×)` : ''}</li>`).join('')}</ul></details>`;
      return { popis: popis(hrac(kdo), seznam), hodnota: `<strong>${suma.toLocaleString('cs-CZ')}</strong>` };
    } };
  }
  const pary = r.klic === PARY ? d.hodnoty[PARY_SUMA] : null;
  const x: number[] = [];
  kt.forEach((t, i) => { if (h[i] != null && plati[t]) x.push(i); });
  // u parů a lépe je při stejném počtu lepší nižší součet proti paru
  x.sort((a, b) => (r.dleData ? smer * d.turnaje[kt[a]].datum.localeCompare(d.turnaje[kt[b]].datum) : smer * (h[a]! - h[b]!)) || (pary ? pary[a]! - pary[b]! : 0) || a - b);
  return { pocet: x.length, radek: (i) => {
    const k = x[i], n = h[k]!;
    return { popis: popis(hrac(kh[k]), turnaj(kt[k])), hodnota: pary ? `${relace(pary[k]!, String(Math.abs(pary[k]!)))} <strong>(${n})</strong>` : `<strong>${n.toLocaleString('cs-CZ')}</strong>` };
  } };
}
/** <tr> tabulky; i = pořadí od 0 */
export const radekHtml = (i: number, r: Radek) => `<tr><td class="poradi">${i + 1}.</td><td class="rek-popis">${r.popis}</td><td class="r">${r.hodnota}</td></tr>`;
