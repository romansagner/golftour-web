// Mapy jamek na stránce hřiště: přehled, plánky (birdie book) a podklady pro 3D přelet.
// Data a obrázky jsou vygenerované z leteckého snímku a výškopisu, viz README (Mapy jamek). Nové hřiště = src/data/mapy/{slug}.json a .svg
// a složka public/img/hriste/mapa/{slug}/; tady se nic nepřipisuje.
const DATA = import.meta.glob<MapaDat>('../data/mapy/*.json', { eager: true, import: 'default' });
const PREHLEDY = import.meta.glob<string>('../data/mapy/*.svg', { eager: true, query: '?raw', import: 'default' });

export type Barva = 'black' | 'gold' | 'white' | 'yellow' | 'silver' | 'blue' | 'bronze' | 'red' | 'jade';
export type Bod = [number, number];
/** Výřez terénu: hranice v metrech [západ, východ, jih, sever] a počet výškových bodů v mřížce */
export interface Dlazdice { b: number[]; nx: number; ny: number; }
export interface JamkaMapy { n: number; par: number; index: number; /** jiný index, když se devítka hraje jako druhá */ index2?: number; /** jen barvy, které hřiště má */ delky: Partial<Record<Barva, number>>; /** metry, kladné = green je výš než žluté odpaliště */ prevyseni: number;
  /** hloubka nebo šířka greenu: delší a kratší rozměr v metrech */ green: number[]; bunkery: number; voda: boolean; linie: number[][]; odpaliste: number[]; vlajka: number[]; dlazdice: Dlazdice; }
/** Skupina nejvýš devíti jamek, ve výběru jeden řádek tlačítek */
export interface Devitka { nazev: string; /** číslo první jamky v datech a souborech (jamka-NN) */ od: number; /** písmeno před číslem jamky, když se čísla na hřišti opakují; jamky se pak číslují od 1 */ znacka?: string; /** číslo první jamky za písmenem (10 u druhé devítky osmnáctky), jinak 1 */ cislo?: number; /** jméno osmnáctky v resortu s více hřišti */ hriste?: string;
  /** okruhy, ve kterých se devítka hraje, a číslo její první jamky na skóre kartě; okruh se jmenuje stejně jako ve statistikách hřiště (SCORECARD_PREDEPSANE_KOLO bez roku) */ karty: [okruh: string, prvni: number][]; }
export interface MapaDat { /** HRISTE_ID, u resortu se dvěma řádky v databázi víc čísel */ id: number[]; /** rozměr podkladu přehledu */ sirka: number; vyska: number; okoli: Dlazdice; jamky: JamkaMapy[]; devitky: Devitka[];
  /** odpaliště, ze kterého se měří překážky a letí přelet */ hlavni: Barva; /** přední odpaliště pro součet délek */ predni?: Barva; /** výška v m, od které se počítají výšky v .bin souborech, výchozí 300 */ zaklad?: number; /** země zdroje snímku a výšek, výchozí ČÚZK */ zdroj?: 'sk' | 'at'; }
export interface MapaHriste extends MapaDat { /** složka s obrázky a daty */ cesta: string; prehled: string; }

const MAPY = new Map(Object.entries(DATA).flatMap(([soubor, d]) => {
  const slug = soubor.split('/').pop()!.replace('.json', '');
  const m: MapaHriste = { ...d, cesta: `/img/hriste/mapa/${slug}/`, prehled: PREHLEDY[`../data/mapy/${slug}.svg`] };
  return d.id.map((id) => [id, m] as const);
}));
export const mapaJamek = (hristeId: number): MapaHriste | null => MAPY.get(hristeId) ?? null;
export const soubor = (n: number) => `jamka-${String(n).padStart(2, '0')}`;
export const devitkaJamky = (m: MapaHriste, n: number): Devitka => m.devitky.findLast((d) => n >= d.od)!;
/** Označení jamky pro návštěvníka: číslo, nebo např. F3 */
export const oznaceni = (m: MapaHriste, n: number) => { const d = devitkaJamky(m, n); return d.znacka ? `${d.znacka}${n - d.od + (d.cislo ?? 1)}` : String(n); };
/** Kotva panelu jamky v adrese stránky, bez diakritiky (stejně ji počítá generátor přehledu) */
export const kotva = (oznaceni: string) => `jamka-${oznaceni.normalize('NFD').replace(/[^\w]/g, '').toLowerCase()}`;
