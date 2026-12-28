// Výpočty pro homepage (při sestavení webu)
import { rokDatumu, type Fotka, type Galerie, type Hrac, type Soutez, type Tour, type Turnaj } from './db';
import type { IKONY } from './ikony';
import { zebricek, type RadekZebricku } from './soutez';
import { jeZastupne } from './statistikaHriste';
import { pocty } from './vykony';

export type Cislo = [popis: string, hodnota: number, ikona?: keyof typeof IKONY];
const jeSerie = (skupina: string, serie: string) => skupina.trim().toUpperCase() === serie;

/** Tour hlavních sérií v dané sezóně, v pořadí sérií (rozbalené menu). */
export const tourSerie = (tours: Tour[], serie: string[], rok: number): Tour[] =>
  serie.flatMap((s) => tours.find((t) => t.ROK === rok && jeSerie(t.skupina, s)) ?? []);

/** Příští turnaje každé série podle hlavní tour (turnaj ve dvou sériích je jen v hlavní). Víc turnajů dopředu,
 *  protože web je statický a odehraný turnaj skryje až prohlížeč. Série jsou seřazené podle nejbližšího turnaje. */
export const nejblizsiSerie = (turnaje: Turnaj[], serie: string[], dnes: string): Turnaj[][] =>
  serie.map((s) => turnaje.filter((t) => jeSerie(t.tour.skupina, s) && (t.DATUM_DO ?? t.DATUM_OD) >= dnes).slice(0, 8))
    .filter((x) => x.length).sort((a, b) => a[0].DATUM_OD.localeCompare(b[0].DATUM_OD));

/** Fotka do karty turnaje: hlavní fotka hřiště, jinak úvodní fotka nejnovější galerie z téhož hřiště. */
export const fotkaTurnaje = (t: Turnaj, galerie: Galerie[]): Fotka | null =>
  t.hriste?.foto ?? galerie.find((g) => g.hriste && g.hriste === t.hriste)?.cover ?? null;

/** Poslední fotogalerie každé série v daném roce, od nejnovější (galerie z db.ts jsou už seřazené od nejnovější). */
export const posledniGalerie = (galerie: Galerie[], serie: string[], rok: number): Galerie[] =>
  serie.flatMap((s) => galerie.find((g) => g.rok === rok && jeSerie(g.tour.skupina, s)) ?? []).sort((a, b) => b.datum.localeCompare(a.datum));

/** Top 5 celoročních soutěží jednotlivých sérií; organizátoři jsou mimo pořadí, proto v Top 5 nejsou. */
export function leaderboardy(souteze: Soutez[], hraci: Hrac[], serie: string[], rok: number) {
  return serie.flatMap((s): { soutez: Soutez; serie: string; radky: RadekZebricku[] }[] => {
    const soutez = souteze.find((x) => x.ROK === rok && x.toury.length === 1 && jeSerie(x.toury[0].skupina, s));
    const radky = soutez && zebricek(soutez, hraci)?.radky.filter((r) => r.poradi != null).slice(0, 5);
    return soutez && radky?.length ? [{ soutez, serie: soutez.toury[0].kod, radky }] : [];
  });
}

// kolo = skóre karta aspoň s jedním skóre (texas má jen součet týmu)
const odehrana = (k: Hrac['karty'][number]) => k.rany.some(Boolean) || Number(k.radek.SKORE_CELKEM) > 0;
const probehle = (turnaje: Turnaj[], dnes: string) => turnaje.filter((t) => (t.DATUM_DO ?? t.DATUM_OD) < dnes);

export function statistikyCelkem(turnaje: Turnaj[], hraci: Hrac[], dnes: string, sezon: number): Cislo[] {
  return [
    ['sezón', sezon],
    ['odehraných turnajů', probehle(turnaje, dnes).length],
    // zástupné záznamy zemí (Golf Turecko, Golf ČR) nejsou konkrétní hřiště, proto se nepočítají
    ['navštívených hřišť', new Set(probehle(turnaje, dnes).flatMap((t) => (t.hriste && !jeZastupne(t.hriste) ? t.hriste.HRISTE_ID : []))).size],
    ['hráčů', hraci.length],
    ['odehraných kol', hraci.reduce((a, h) => a + h.karty.filter(odehrana).length, 0)],
  ];
}

/** Dva řádky statistik jednoho roku. */
export function statistikyRoku({ turnaje, hraci, souteze }: { turnaje: Turnaj[]; hraci: Hrac[]; souteze: Soutez[] }, rok: number, dnes: string): Cislo[][] {
  const vRoce = (t: Turnaj) => rokDatumu(t.DATUM_OD) === rok;
  const zRoku = turnaje.filter(vRoce);
  const karty = hraci.flatMap((h) => h.karty.filter((k) => vRoce(k.turnaj) && odehrana(k)));
  const soucty = (nazev: RegExp) => { const s = souteze.find((x) => x.ROK === rok && nazev.test(x.NAZEV)); return ((s && zebricek(s, hraci)?.radky) ?? []).map((r) => r.celkem); };
  const secti = (x: number[]) => x.reduce((a, b) => a + b, 0);
  const v = [0, 0, 0, 0, 0, 0];
  for (const k of karty) pocty(k.par, k.rany).slice(0, 6).forEach((n, i) => { v[i] += n; });
  return [
    [
      ['odehraných turnajů', probehle(zRoku, dnes).length, 'jamka'],
      ['odehraných her', karty.length, 'golfista'],
      ['hráčů', hraci.filter((h) => h.vysledky.some((x) => vRoce(x.turnaj))).length, 'hraci'],
      ['GolfCoinů', secti(soucty(/golfcoin|order of merit/i)), 'mince'],
      // míčky = součet záporných výsledků eklektiku s opačným znaménkem
      ['Eklektik míčků', -secti(soucty(/eklektik/i).filter((n) => n < 0)), 'micek'],
      ['Kollinger housek', secti(zRoku.map((t) => Number(t.HOUSKY) || 0)), 'pecivo'],
    ],
    [['Hole in One', v[0]], ['Eagle', v[1]], ['Birdie', v[2]], ['Parů', v[3]], ['Bogey', v[4]], ['Double bogey', v[5]]],
  ];
}
