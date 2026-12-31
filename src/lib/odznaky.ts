// Odznaky hráče: za co jsou, hranice úrovní a výpočet za celou kariéru. Hranice se mění jen tady.
import { rokDatumu, type Skorekarta, type Vysledek } from './db';
import { celeKolo, metry, pocty, vykon } from './vykony';
import { ranyBrutto } from './rany';

export const UROVNE = ['zadna', 'zelena', 'bronz', 'stribro', 'zlato', 'diamant'] as const;
export const UROVNE_NAZVY = ['Zatím nezískáno', 'Zelená', 'Bronz', 'Stříbro', 'Zlato', 'Diamant'];
const DO_UROVNE = ['', 'zelené', 'bronzu', 'stříbra', 'zlata', 'diamantu'];

interface Druh { klic: string; nazev: string; popis: string;
  /** hranice úrovní zelená, bronz, stříbro, zlato, diamant; null = úroveň odznak nemá */
  prahy: (number | null)[];
  /** 1, 2–4, 5 a více */
  jednotka: [string, string, string];
  /** hranice je počet ran, pod který se hráč musí dostat (čím méně, tím lépe) */
  pod?: boolean; }
export const DRUHY: Druh[] = [
  { klic: 'ucastnik', nazev: 'Účastník', popis: 'odehrané turnaje', prahy: [1, 3, 10, 25, 60], jednotka: ['turnaj', 'turnaje', 'turnajů'] },
  { klic: 'verny', nazev: 'Věrný hráč', popis: 'odehrané sezóny', prahy: [1, 3, 5, 8, 12], jednotka: ['sezóna', 'sezóny', 'sezón'] },
  { klic: 'cestovatel', nazev: 'Cestovatel', popis: 'různá hřiště', prahy: [1, 4, 8, 15, 25], jednotka: ['hřiště', 'hřiště', 'hřišť'] },
  { klic: 'vsestranny', nazev: 'Všestranný', popis: 'nejvíc různých tour v jedné sezóně', prahy: [1, 2, 3, 4, 5], jednotka: ['tour', 'tour', 'tour'] },
  { klic: 'chodec', nazev: 'Chodec', popis: 'kilometry nachozené na hřišti', prahy: [5, 25, 100, 250, 500], jednotka: ['km', 'km', 'km'] },
  { klic: 'par', nazev: 'Par', popis: 'jamky zahrané v paru', prahy: [1, 15, 50, 150, 400], jednotka: ['par', 'pary', 'parů'] },
  { klic: 'birdie', nazev: 'Birdie', popis: 'jamky zahrané v birdie', prahy: [1, 3, 10, 25, 50], jednotka: ['birdie', 'birdie', 'birdie'] },
  { klic: 'eagle', nazev: 'Eagle', popis: 'jamky zahrané v eaglu', prahy: [null, null, 1, 2, 3], jednotka: ['eagle', 'eagly', 'eaglů'] },
  { klic: 'hio', nazev: 'Hole in One', popis: 'jamka zahraná jednou ranou', prahy: [null, null, null, null, 1], jednotka: ['hole in one', 'hole in one', 'hole in one'] },
  { klic: 'serie', nazev: 'Série parů', popis: 'nejvíc jamek v řadě v paru nebo lépe', prahy: [2, 3, 5, 7, 9], jednotka: ['jamka', 'jamky', 'jamek'] },
  { klic: 'body40', nazev: 'Stableford 40+', popis: 'kola se 40 a více body netto', prahy: [1, 2, 3, 5, 8], jednotka: ['kolo', 'kola', 'kol'] },
  { klic: 'skore', nazev: 'Skóre', popis: 'nejméně ran brutto na 18 jamek', prahy: [110, 100, 90, 80, 75], jednotka: ['rána', 'rány', 'ran'], pod: true },
  { klic: 'hcp', nazev: 'Zlepšení HCP', popis: 'o kolik hráč snížil handicap', prahy: [1, 5, 10, 20, 30], jednotka: ['HCP', 'HCP', 'HCP'] },
  { klic: 'vitez', nazev: 'Vítěz', popis: 'výhry v kategorii', prahy: [1, 2, 3, 5, 10], jednotka: ['výhra', 'výhry', 'výher'] },
  { klic: 'stupne', nazev: 'Stupně vítězů', popis: 'umístění do 3. místa v kategorii', prahy: [1, 3, 5, 10, 20], jednotka: ['umístění', 'umístění', 'umístění'] },
  { klic: 'sampion', nazev: 'Šampion', popis: 'celoroční vítězství v tour', prahy: [null, null, 1, 2, 3], jednotka: ['titul', 'tituly', 'titulů'] },
  { klic: 'longest', nazev: 'Longest Drive', popis: 'vyhrané soutěže od roku 2024', prahy: [1, 2, 3, 4, 6], jednotka: ['výhra', 'výhry', 'výher'] },
  { klic: 'nearest', nazev: 'Nearest to Pin', popis: 'vyhrané soutěže od roku 2024', prahy: [1, 2, 3, 4, 6], jednotka: ['výhra', 'výhry', 'výher'] },
];
export const obrazekOdznaku = (klic: string, uroven: number) => `/img/odznaky/${klic}-${UROVNE[uroven]}.svg`;

export interface Odznak { druh: Druh; uroven: number; hodnota: string; /** co chybí do další úrovně, null = nejvyšší úroveň */ dalsi: string | null; /** podíl cesty k další úrovni v % */ postup: number; }

const sJednotkou = (n: number, j: Druh['jednotka']) => `${n.toLocaleString('cs-CZ')} ${j[n === 1 ? 0 : n > 1 && n < 5 ? 1 : 2]}`;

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

/** Odznaky za celou kariéru: odehrane = jeden (hlavní) výsledek za turnaj, tituly = počet celoročních vítězství v tour. */
export function odznakyHrace(h: { vysledky: Vysledek[]; karty: Skorekarta[] }, odehrane: Vysledek[], tituly: number): Odznak[] {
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
  // zlepšení HCP: z prvního známého HCP na nejnižší HCP po turnaji (odehrane jsou od nejnovějšího)
  const prvniHcp = odehrane.findLast((v) => v.HCP != null)?.HCP, hcpPo = odehrane.map((v) => v.HCP_PO).filter((x): x is number => x != null);
  const rok = (v: Vysledek) => rokDatumu(v.turnaj.DATUM_OD);
  const tour = new Map<number, Set<string>>();
  for (const v of odehrane) tour.set(rok(v), (tour.get(rok(v)) ?? new Set()).add(v.turnaj.tour.skupina));
  const hodnoty: Record<string, number | null> = {
    ucastnik: odehrane.length,
    verny: tour.size,
    vsestranny: Math.max(0, ...[...tour.values()].map((x) => x.size)),
    cestovatel: new Set(odehrane.map((v) => v.turnaj.HRISTE_ID).filter(Boolean)).size,
    chodec: Math.floor(karty.reduce((a, k) => a + metry(k.par, k.rany, k.metry), 0) / 1000),
    hio: jamek(0), eagle: jamek(1), birdie: jamek(2), par: jamek(3),
    body40: karty.filter((k) => body(k) >= 40).length,
    skore: rany.length ? Math.min(...rany) : null,
    serie: Math.max(0, ...karty.flatMap(serie)),
    hcp: prvniHcp != null && hcpPo.length ? Math.max(0, +(prvniHcp - Math.min(...hcpPo)).toFixed(1)) : 0,
    vitez: odehrane.filter((v) => v.PORADI_SORT === 1).length,
    stupne: odehrane.filter((v) => v.PORADI_SORT != null && v.PORADI_SORT <= 3).length,
    sampion: tituly,
    longest: h.karty.filter((k) => Number(k.radek.LONGEST) > 0).length,
    nearest: h.karty.filter((k) => Number(k.radek.NEAREST) > 0).length,
  };
  return DRUHY.map((d) => odznak(d, hodnoty[d.klic]));
}
