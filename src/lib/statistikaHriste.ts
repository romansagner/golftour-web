// Statistiky hřiště ze skóre karet a výsledků: účast, výkony na jamkách, průměr ran po jamkách a rekordy.
// Jedno hřiště v ccgt_HRISTE může být resort s více okruhy (Konopiště: Radecký a d'Este, Kácov: kombinace devítek). Okruh určuje
// SCORECARD_PREDEPSANE_KOLO; průměry po jamkách a rekordy se počítají pro každý okruh zvlášť.
import type { Hriste, Skorekarta, Turnaj, Vysledek } from './db';
import { celeKolo, pocty, VYKONY } from './vykony';

export interface Drzitel { jmeno: string; url: string | null; turnaj: Turnaj; }
/** Rekord a všichni, kdo ho drží, od nejstaršího (kdo ho zahrál první). */
export interface Rekord { nazev: string; hodnota: number; jednotka: string; drzitele: Drzitel[]; }
/** Průměr na jamce; nadPar = průměr rozdílu proti paru. Škrtnuté jamky se nepočítají. */
export interface Jamka { cislo: number; par: number; prumer: number; nadPar: number; }
export interface Okruh { nazev: string; karet: number; jamky: Jamka[]; nejtezsi: Jamka | null; nejlehci: Jamka | null; rekordy: Rekord[]; }
export interface StatistikaHriste {
  /** různí hráči, starty celkem a turnaje s výsledky (z nich je průměr hráčů na turnaj) */
  hracu: number; startu: number; sVysledky: number;
  /** počty podle VYKONY ze všech skóre karet */
  vykony: number[]; karet: number;
  /** od okruhu s nejvíce kartami */
  okruhy: Okruh[]; }

interface Zapis { karta: Skorekarta; gid: number; jmeno: string; url: string | null; }
interface Vstup { vysledky: Vysledek[]; hraci: { GOLFER_ID: number; prijmeniJmeno: string; url: string; karty: Skorekarta[] }[]; }

/** Zástupný záznam pro celou zemi (Golf Turecko, Golf ČR), ne skutečné hřiště: v adrese má jen stát. */
export const jeZastupne = (h: Hriste) => !!h.ADRESA && h.ADRESA.trim() === String(h.STAT ?? '').trim();

const soucet = (x: (number | null)[]) => x.reduce<number>((a, y) => a + (y ?? 0), 0);
const kolo = (k: Skorekarta) => String(k.radek.PREDEPSANE_KOLO ?? '').trim();
/** "Radecký 2016" -> "Radecký", "Cihelny 2013 - par 70" -> "Cihelny", "DD 2010 - Panorama + Jezírka" -> "Panorama + Jezírka" */
const nazevOkruhu = (s: string) => s.replace(/\bpar\s*\d+\b/gi, ' ').replace(/\(?\b(19|20)\d{2}\b(\s*-\s*\d{2}\b)?\)?/g, ' ').replace(/^DD\b/, ' ')
  .replace(/\s+-\s+/g, ' ').replace(/^[\s-]+|[\s-]+$/g, '').replace(/\s+/g, ' ').replace(/^dEste$/i, "d'Este");
const nejcastejsi = <T>(x: T[]): T => { const m = new Map<T, number>(); for (const y of x) m.set(y, (m.get(y) ?? 0) + 1); return [...m].sort((a, b) => b[1] - a[1])[0][0]; };

/** Rozdělí celá kola na okruhy. K sobě patří karty se stejným předepsaným kolem, se stejnými pary, a se stejným názvem bez roku,
 *  když se pary liší nejvýš na 2 jamkách (přeparovaná jamka po úpravě hřiště). */
function naOkruhy(zapisy: Zapis[]): Zapis[][] {
  const kola = new Map<string, Zapis[]>();
  for (const z of zapisy) { const k = kolo(z.karta); if (!kola.has(k)) kola.set(k, []); kola.get(k)!.push(z); }
  const okruhy: { pary: string[]; nazvy: Set<string>; zapisy: Zapis[] }[] = [];
  for (const [k, list] of [...kola].sort((a, b) => b[1].length - a[1].length)) {
    const par = nejcastejsi(list.map((z) => z.karta.par.join(''))), nazev = nazevOkruhu(k);
    const rozdil = (p: string) => [...p].filter((x, i) => x !== par[i]).length;
    const patri = okruhy.find((o) => o.pary.includes(par)) ?? okruhy.find((o) => o.nazvy.has(nazev) && o.pary.some((p) => rozdil(p) <= 2));
    if (patri) { patri.pary.push(par); patri.nazvy.add(nazev); patri.zapisy.push(...list); }
    else okruhy.push({ pary: [par], nazvy: new Set([nazev]), zapisy: [...list] });
  }
  return okruhy.map((o) => o.zapisy).sort((a, b) => b.length - a.length);
}

function rekord(nazev: string, jednotka: string, zapisy: Zapis[], hodnota: (z: Zapis) => number | null, nejmene = false): Rekord[] {
  const h = zapisy.map((z) => ({ z, v: hodnota(z) })).filter((x): x is { z: Zapis; v: number } => x.v != null);
  if (!h.length) return [];
  const top = h.reduce((a, x) => (nejmene ? Math.min(a, x.v) : Math.max(a, x.v)), h[0].v);
  const drzitele = h.filter((x) => x.v === top).map(({ z }) => ({ jmeno: z.jmeno, url: z.url, turnaj: z.karta.turnaj })).sort((a, b) => a.turnaj.DATUM_OD.localeCompare(b.turnaj.DATUM_OD));
  return [{ nazev, jednotka, hodnota: top, drzitele }];
}

/** Statistiky všech hřišť (klíč HRISTE_ID); počítají se jednou za sestavení webu. */
export function statistikyHrist(hriste: Hriste[], { vysledky, hraci }: Vstup): Map<number, StatistikaHriste> {
  const zapisy = new Map<number, Zapis[]>();
  const kolaHrist = new Map<string, Map<number, number>>(); // předepsané kolo -> kolik karet je u kterého hřiště
  const nenastoupil = new Set<string>(), sKartami = new Set<number>();
  for (const h of hraci) for (const k of h.karty) {
    const id = k.turnaj.HRISTE_ID;
    // prázdná karta = hráč nenastoupil (texas má jen výsledek týmu, jamky v něm nejsou nikdy)
    if (!k.rany.some(Boolean)) { if (!/texas/i.test(k.TYP_HRY ?? '')) nenastoupil.add(`${k.turnaj.TURNAJ_ID}|${h.GOLFER_ID}`); continue; }
    sKartami.add(k.turnaj.TURNAJ_ID);
    if (!id) continue;
    if (!zapisy.has(id)) zapisy.set(id, []);
    zapisy.get(id)!.push({ karta: k, gid: h.GOLFER_ID, jmeno: h.prijmeniJmeno, url: h.url });
    if (!kolaHrist.has(kolo(k))) kolaHrist.set(kolo(k), new Map());
    const m = kolaHrist.get(kolo(k))!;
    m.set(id, (m.get(id) ?? 0) + 1);
  }
  const domov = new Map([...kolaHrist].map(([k, m]) => [k, [...m].sort((a, b) => b[1] - a[1])[0][0]]));

  const starty = new Map<number, { hraci: Set<string>; starty: Set<string>; turnaje: Set<number> }>();
  // rány netto podle výsledků ČGF
  const nettoCgf = new Map<string, number>();
  for (const v of vysledky) {
    const id = v.turnaj.HRISTE_ID, klic = `${v.TURNAJ_ID}|${v.GOLFER_ID}`;
    if (v.GOLFER_ID && v.HRACI_SYSTEM !== 'Stableford' && v.HRA_S_HCP === 'Y' && v.SKORE) nettoCgf.set(klic, v.SKORE);
    if (!id || (nenastoupil.has(klic) && sKartami.has(v.TURNAJ_ID))) continue;
    if (!starty.has(id)) starty.set(id, { hraci: new Set(), starty: new Set(), turnaje: new Set() });
    const s = starty.get(id)!, hrac = v.GOLFER_ID ? String(v.GOLFER_ID) : v.JMENO;
    s.hraci.add(hrac); s.starty.add(`${v.TURNAJ_ID}|${hrac}`); s.turnaje.add(v.TURNAJ_ID);
  }

  const out = new Map<number, StatistikaHriste>();
  for (const h of hriste) {
    const u = starty.get(h.HRISTE_ID);
    // zástupné „hřiště“ za celou zemi (Golf Itálie…; adresa = stát) je víc hřišť dohromady: jen účast
    const vsechny = jeZastupne(h) ? [] : zapisy.get(h.HRISTE_ID) ?? [];
    // karty z kola, které patří jinému hřišti = výsledky přiřazené k nesprávnému turnaji; do jamek a rekordů nesmí
    const karty = vsechny.filter((z) => domov.get(kolo(z.karta)) === h.HRISTE_ID);
    if (karty.length < vsechny.length) console.warn(`[hřiště] ${h.NAZEV}: ${vsechny.length - karty.length} skóre karet je z jiného hřiště, turnaje ${[...new Set(vsechny.filter((z) => !karty.includes(z)).map((z) => z.karta.turnaj.TURNAJ_ID))].join(', ')}`);
    const vykony = karty.map((z) => pocty(z.karta.par, z.karta.rany)).reduce((a, b) => a.map((x, i) => x + b[i]), VYKONY.map(() => 0));

    const skupiny = naOkruhy(karty.filter((z) => celeKolo(z.karta.par, z.karta.rany)));
    const nazvy = skupiny.map((s) => nazevOkruhu(nejcastejsi(s.map((z) => kolo(z.karta)))));
    const okruhy = skupiny.map((s, i): Okruh => {
      // stejný název po přestavbě hřiště: rozliší se roky
      const roky = s.map((z) => z.karta.turnaj.DATUM_OD.slice(0, 4)).sort();
      const obdobi = roky[0] === roky.at(-1) ? roky[0] : `${roky[0]}–${roky.at(-1)}`;
      const nazev = nazvy.filter((x) => x === nazvy[i]).length > 1 ? `${nazvy[i]} (${obdobi})` : nazvy[i];
      const jamky = Array.from({ length: 18 }, (_, j): Jamka | null => {
        const x = s.filter((z) => z.karta.rany[j]);
        if (!x.length) return null;
        return { cislo: j + 1, par: nejcastejsi(x.map((z) => z.karta.par[j]!)), prumer: soucet(x.map((z) => z.karta.rany[j])) / x.length, nadPar: soucet(x.map((z) => z.karta.rany[j]! - z.karta.par[j]!)) / x.length };
      }).filter((x) => x != null);
      const poradi = [...jamky].sort((a, b) => b.nadPar - a.nadPar);
      const brutto = (z: Zapis) => (z.karta.rany.every(Boolean) ? soucet(z.karta.rany) : null);
      // bez výsledku ČGF: rány − hrací HCP; turnajový HCP je 0, když se hrálo brutto, pak platí plný
      const netto = (z: Zapis) => {
        const b = brutto(z), hcp = z.karta.HRACI_HCP_TURNAJOVY || z.karta.HRACI_HCP_PLNY;
        return b == null ? null : nettoCgf.get(`${z.karta.turnaj.TURNAJ_ID}|${z.gid}`) ?? (hcp == null ? null : b - hcp);
      };
      return {
        nazev, karet: s.length, jamky, nejtezsi: poradi[0] ?? null, nejlehci: poradi.at(-1) ?? null,
        rekordy: [
          ...rekord('Nejméně ran brutto', 'ran', s, brutto, true),
          ...rekord('Nejméně ran netto', 'ran', s, netto, true),
          ...rekord('Nejvíce stableford bodů brutto', 'bodů', s, (z) => soucet(z.karta.brutto)),
          ...rekord('Nejvíce stableford bodů netto', 'bodů', s, (z) => soucet(z.karta.netto)),
          ...rekord('Nejvíce jamek v paru a lépe za kolo', 'z 18', s, (z) => pocty(z.karta.par, z.karta.rany).slice(0, 4).reduce((a, b) => a + b, 0)),
        ],
      };
    });
    out.set(h.HRISTE_ID, { hracu: u?.hraci.size ?? 0, startu: u?.starty.size ?? 0, sVysledky: u?.turnaje.size ?? 0, vykony, karet: karty.length, okruhy });
  }
  return out;
}
