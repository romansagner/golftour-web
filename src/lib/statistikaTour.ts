// Statistiky odehraných turnajů jedné tour (tabulka na detailu tour): hráči z výsledků, výkony na jamkách a žolíci ze skóre karet.
import type { Skorekarta, Tour, Turnaj, Vysledek } from './db';
import { ucastnici } from './ucast';
import { pocty, VYKONY } from './vykony';
import { maZolika } from './zolik';

/** null = údaj není: turnaj nemá výsledky nebo skóre karty s jamkami (texas), žolíci se v tour nesledovali */
export interface Souhrn { hracu: number | null; eagle: number | null; birdie: number | null; par: number | null; bogey: number | null; zoliku: number | null; }
export interface StatistikaTour {
  radky: (Souhrn & { turnaj: Turnaj })[]; celkem: Souhrn;
  /** různí hráči za celou tour (součet v tabulce počítá hráče za každý turnaj znovu) */
  ruznych: number;
  /** hole in one, v tabulce započítané mezi eagle */
  hio: number; }

const secti = (x: (number | null)[]) => (x.some((y) => y != null) ? x.reduce<number>((a, y) => a + (y ?? 0), 0) : null);

/** Statistiky všech tour (klíč TOUR_ID), turnaje podle data; dnes = "YYYY-MM-DD", turnaj je odehraný den po svém konci. */
export function statistikyTour(tours: Tour[], turnaje: Turnaj[], vysledky: Vysledek[], hraci: { GOLFER_ID: number; karty: Skorekarta[] }[], dnes: string): Map<number, StatistikaTour> {
  const ucast = ucastnici(vysledky, hraci);
  const karty = new Map<number, Skorekarta[]>();
  for (const h of hraci) for (const k of h.karty) {
    if (!karty.has(k.turnaj.TURNAJ_ID)) karty.set(k.turnaj.TURNAJ_ID, []);
    karty.get(k.turnaj.TURNAJ_ID)!.push(k);
  }
  const vykony = new Map([...karty].map(([id, list]) => {
    const hrane = list.filter((k) => k.rany.some(Boolean));
    return [id, hrane.length ? hrane.map((k) => pocty(k.par, k.rany)).reduce((a, b) => a.map((x, i) => x + b[i]), VYKONY.map(() => 0)) : null];
  }));
  return new Map(tours.map((tour) => {
    const odehrane = turnaje.filter((t) => t.tourIds.includes(tour.TOUR_ID) && (t.DATUM_DO ?? t.DATUM_OD) < dnes);
    const zolici = new Map(odehrane.map((t) => [t.TURNAJ_ID, (karty.get(t.TURNAJ_ID) ?? []).filter((k) => maZolika(k, [tour])).length]));
    const sledovani = [...zolici.values()].some(Boolean);
    const radky = odehrane.map((turnaj) => {
      const id = turnaj.TURNAJ_ID, v = vykony.get(id);
      return {
        turnaj, hracu: ucast.get(id)?.size ?? null,
        eagle: v ? v[0] + v[1] : null, birdie: v?.[2] ?? null, par: v?.[3] ?? null, bogey: v?.[4] ?? null,
        zoliku: sledovani && karty.has(id) ? zolici.get(id)! : null,
      };
    });
    const sloupec = (k: keyof Souhrn) => secti(radky.map((r) => r[k]));
    return [tour.TOUR_ID, {
      radky, celkem: { hracu: sloupec('hracu'), eagle: sloupec('eagle'), birdie: sloupec('birdie'), par: sloupec('par'), bogey: sloupec('bogey'), zoliku: sloupec('zoliku') },
      ruznych: new Set(odehrane.flatMap((t) => [...(ucast.get(t.TURNAJ_ID) ?? [])])).size,
      hio: odehrane.reduce((a, t) => a + (vykony.get(t.TURNAJ_ID)?.[0] ?? 0), 0),
    }];
  }));
}
