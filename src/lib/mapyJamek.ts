// Mapy jamek na stránce hřiště: přehled, plánky (birdie book) a podklady pro 3D přelet. Nové hřiště = další položka v MAPY.
// Data a obrázky jsou vygenerované z leteckého snímku a výškopisu ČÚZK, viz README (Mapy jamek).
import kacov from '../data/mapy/kacov-river-meadows.json';
import kacovPrehled from '../data/mapy/kacov-river-meadows.svg?raw';

export type Barva = 'black' | 'white' | 'yellow' | 'blue' | 'red';
export type Bod = [number, number];
/** Výřez terénu: hranice v metrech [západ, východ, jih, sever] a počet výškových bodů v mřížce */
export interface Dlazdice { b: number[]; nx: number; ny: number; }
export interface JamkaMapy { n: number; par: number; index: number; delky: Record<Barva, number>; /** metry, kladné = green je výš než žluté odpaliště */ prevyseni: number;
  /** hloubka nebo šířka greenu: delší a kratší rozměr v metrech */ green: number[]; bunkery: number; voda: boolean; linie: number[][]; odpaliste: number[]; vlajka: number[]; dlazdice: Dlazdice; }
export interface MapaHriste { okruh: string; /** složka s obrázky a daty */ cesta: string; prehled: string; okoli: Dlazdice; jamky: JamkaMapy[]; }

/** Klíč = HRISTE_ID; okruh se musí jmenovat stejně jako ve statistikách hřiště (SCORECARD_PREDEPSANE_KOLO bez roku) */
const MAPY: Record<number, MapaHriste> = {
  1: { okruh: 'River & Meadows', cesta: '/img/hriste/mapa/kacov/river-meadows/', prehled: kacovPrehled, okoli: kacov.okoli, jamky: kacov.jamky },
};
export const mapaJamek = (hristeId: number): MapaHriste | null => MAPY[hristeId] ?? null;
export const soubor = (n: number) => `jamka-${String(n).padStart(2, '0')}`;
