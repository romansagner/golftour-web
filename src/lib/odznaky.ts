// Výpočet odznaků hráče za celou kariéru. Co se počítá a hranice: odznakyDruhy.ts a tabulka ccgt_ODZNAK.
import { rokDatumu, type Skorekarta, type Vysledek } from './db';
import { UROVNE, type Druh } from './odznakyDruhy';
import { celeKolo, metry, pocty, vykon } from './vykony';
import { ranyBrutto } from './rany';

const DO_UROVNE = ['', 'bronzu', 'stříbra', 'zlata', 'diamantu'];
export const obrazekOdznaku = (klic: string, uroven: number) => `/img/odznaky/${klic}-${UROVNE[uroven]}.svg`;

export interface Odznak { druh: Druh; uroven: number; hodnota: string; /** co chybí do další úrovně, null = nejvyšší úroveň */ dalsi: string | null; /** podíl cesty k další úrovni v % */ postup: number; }

export const sJednotkou = (n: number, j: Druh['jednotka']) => `${n.toLocaleString('cs-CZ')} ${j[n === 1 ? 0 : n > 1 && n < 5 ? 1 : 2]}`;

export function odznak(druh: Druh, n: number | null): Odznak {
  const { prahy, pod, jednotka } = druh;
  const splneno = (p: number | null) => p != null && n != null && (pod ? n < p : n >= p);
  const uroven = prahy.findLastIndex(splneno) + 1;
  const dalsi = prahy.findIndex((p, i) => i >= uroven && p != null), prah = prahy[dalsi];
  return {
    druh, uroven, hodnota: n ? sJednotkou(n, jednotka) : '–',
    dalsi: prah == null ? null : pod ? `do ${DO_UROVNE[dalsi + 1]}: kolo pod ${prah} ran` : `do ${DO_UROVNE[dalsi + 1]} chybí ${sJednotkou(+(prah - (n ?? 0)).toFixed(1), jednotka)}`,
    postup: prah == null ? 100 : !n ? 0 : Math.min(99, Math.round((pod ? prah / n : n / prah) * 100)),
  };
}

/** Počet různých hřišť; stejné číslo má odznak Cestovatel i statistika na stránce hráče. */
export const pocetHrist = (odehrane: Vysledek[]) => new Set(odehrane.map((v) => v.turnaj.HRISTE_ID).filter(Boolean)).size;

/** Odznaky za celou kariéru: druhy = zapnuté odznaky z databáze, odehrane = jeden (hlavní) výsledek za turnaj, tituly = počet celoročních vítězství v tour. */
export function odznakyHrace(h: { vysledky: Vysledek[]; karty: Skorekarta[] }, odehrane: Vysledek[], tituly: number, druhy: Druh[]): Odznak[] {
  const karty = h.karty.filter((k) => k.rany.some(Boolean));
  const vykony = karty.map((k) => pocty(k.par, k.rany));
  const jamek = (i: number) => vykony.reduce((a, p) => a + p[i], 0);
  // body netto podle výsledků ČGF, bez nich ze skóre karty; týmové výsledky (texas) nemají jamky, proto se nepočítají
  const cgf = new Map<number, number>();
  for (const v of h.vysledky) cgf.set(v.TURNAJ_ID, Math.max(cgf.get(v.TURNAJ_ID) ?? 0, v.KOLO1_STBL_NETTO ?? 0));
  const body = (k: Skorekarta) => cgf.get(k.turnaj.TURNAJ_ID) || k.netto.reduce<number>((a, x) => a + (x ?? 0), 0);
  const rany = karty.filter((k) => celeKolo(k.par, k.rany)).map(ranyBrutto).filter((x): x is number => x != null);
  // nejdelší řada jamek v paru nebo lépe v jednom kole
  const serie = (k: Skorekarta) => k.par.reduce<number[]>((a, p, i) => { const v = vykon(p, k.rany[i]); return [...a, v != null && v <= 3 ? (a.at(-1) ?? 0) + 1 : 0]; }, []);
  // zlepšení HCP: součet snížení v jednotlivých turnajích, zvýšení se neodečítá. Část nad HCP 36 se nepočítá, aby začátečník s HCP 54 neměl diamant za jedno kolo (rozhodnutí Romana 31. 12. 2026).
  const do36 = (x: number) => Math.min(x, 36);
  const snizeni = odehrane.reduce((a, v) => a + (v.HCP != null && v.HCP_PO != null ? Math.max(0, do36(v.HCP) - do36(v.HCP_PO)) : 0), 0);
  const rok = (v: Vysledek) => rokDatumu(v.turnaj.DATUM_OD);
  const tour = new Map<number, Set<string>>();
  for (const v of odehrane) tour.set(rok(v), (tour.get(rok(v)) ?? new Set()).add(v.turnaj.tour.skupina));
  const hodnoty: Record<string, number | null> = {
    ucastnik: odehrane.length,
    verny: tour.size,
    vsestranny: Math.max(0, ...[...tour.values()].map((x) => x.size)),
    cestovatel: pocetHrist(odehrane),
    chodec: Math.floor(karty.reduce((a, k) => a + metry(k.par, k.rany, k.metry), 0) / 1000),
    hio: jamek(0), eagle: jamek(1), birdie: jamek(2), par: jamek(3),
    body40: karty.filter((k) => body(k) >= 40).length,
    skore: rany.length ? Math.min(...rany) : null,
    serie: Math.max(0, ...karty.flatMap(serie)),
    hcp: +snizeni.toFixed(1),
    vitez: odehrane.filter((v) => v.PORADI_SORT === 1).length,
    stupne: odehrane.filter((v) => v.PORADI_SORT != null && v.PORADI_SORT <= 3).length,
    sampion: tituly,
    longest: h.karty.filter((k) => Number(k.radek.LONGEST) > 0).length,
    nearest: h.karty.filter((k) => Number(k.radek.NEAREST) > 0).length,
  };
  return druhy.map((d) => odznak(d, hodnoty[d.klic]));
}
