// Mapy jamek na stránce hřiště: přehled, plánky (birdie book) a podklady pro 3D přelet. Nové hřiště = další položka v MAPY.
// Data a obrázky jsou vygenerované z leteckého snímku a výškopisu ČÚZK, viz README (Mapy jamek).
import kacov from '../data/mapy/kacov.json';
import kacovPrehled from '../data/mapy/kacov.svg?raw';
import pysely from '../data/mapy/pysely.json';
import pyselyPrehled from '../data/mapy/pysely.svg?raw';

export type Barva = 'black' | 'white' | 'yellow' | 'blue' | 'red';
export type Bod = [number, number];
/** Výřez terénu: hranice v metrech [západ, východ, jih, sever] a počet výškových bodů v mřížce */
export interface Dlazdice { b: number[]; nx: number; ny: number; }
export interface JamkaMapy { n: number; par: number; index: number; /** jiný index, když se devítka hraje jako druhá */ index2?: number; /** jen barvy, které hřiště má */ delky: Partial<Record<Barva, number>> & { yellow: number; red: number }; /** metry, kladné = green je výš než žluté odpaliště */ prevyseni: number;
  /** hloubka nebo šířka greenu: delší a kratší rozměr v metrech */ green: number[]; bunkery: number; voda: boolean; linie: number[][]; odpaliste: number[]; vlajka: number[]; dlazdice: Dlazdice; }
/** Devět jamek, které se hrají v různých kombinacích (okruzích) */
export interface Devitka { nazev: string; /** číslo první jamky v datech a souborech (jamka-NN) */ od: number; /** písmeno před číslem jamky, když se čísla na hřišti opakují; jamky se pak číslují od 1 */ znacka?: string;
  /** okruhy, ve kterých se devítka hraje, a číslo její první jamky na skóre kartě; okruh se jmenuje stejně jako ve statistikách hřiště (SCORECARD_PREDEPSANE_KOLO bez roku) */ karty: [okruh: string, prvni: number][]; }
export interface MapaHriste { /** složka s obrázky a daty */ cesta: string; prehled: string; /** rozměr podkladu přehledu */ sirka: number; vyska: number; okoli: Dlazdice; jamky: JamkaMapy[]; devitky: Devitka[]; }

/** Klíč = HRISTE_ID */
const MAPY: Record<number, MapaHriste> = {
  1: { cesta: '/img/hriste/mapa/kacov/', prehled: kacovPrehled, sirka: 2240, vyska: 1590, okoli: kacov.okoli, jamky: kacov.jamky, devitky: [
    { nazev: 'River', od: 1, znacka: 'R', karty: [['River & Meadows', 1], ['River & Forest', 1]] },
    { nazev: 'Meadows', od: 10, znacka: 'M', karty: [['River & Meadows', 10], ['Forest & Meadows', 10]] },
    { nazev: 'Forest', od: 19, znacka: 'F', karty: [['Forest & Meadows', 1], ['River & Forest', 10]] },
  ] },
  5: { cesta: '/img/hriste/mapa/pysely/', prehled: pyselyPrehled, sirka: 1590, vyska: 820, okoli: pysely.okoli, jamky: pysely.jamky, devitky: [
    { nazev: 'První devítka', od: 1, karty: [['Pyšely', 1]] },
    { nazev: 'Druhá devítka', od: 10, karty: [['Pyšely', 10]] },
  ] },
};
export const mapaJamek = (hristeId: number): MapaHriste | null => MAPY[hristeId] ?? null;
export const soubor = (n: number) => `jamka-${String(n).padStart(2, '0')}`;
export const devitkaJamky = (m: MapaHriste, n: number): Devitka => m.devitky.findLast((d) => n >= d.od)!;
/** Označení jamky pro návštěvníka: číslo, nebo např. F3 */
export const oznaceni = (m: MapaHriste, n: number) => { const d = devitkaJamky(m, n); return d.znacka ? `${d.znacka}${n - d.od + 1}` : String(n); };
