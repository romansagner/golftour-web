// Podklady stránky Rekordy ze skóre karet (při sestavení webu). Co se počítá, říká text ccgt_REKORD.REK_FUNKCE; pozná se podle
// sloupců, které jmenuje, takže nový rekord stejného druhu stačí přidat do tabulky:
//   hodnota = SCORECARD_…_CELKEM          hodnota jednoho kola (STBL, BSTBL, SKORE = rány brutto, HCP_RANY = rány netto, …)
//   SCORECARD_RELRAN_1 … 18 <= 0          jamky v paru a lépe v jednom kole, zobrazí se součet proti paru a počet
//   průměr za hřiště SCORECARD_RELRAN_1   průměrný výsledek jamky proti paru
//   SUM(SCORECARD_BIRDIE > 0)             součet hráče (HIO, EAGLE, BIRDIE, PARY, BOG, DBOG, TBOG)
//   SCORECARD_HIO > 0                     seznam hole in one
import { data, nazevTurnaje, type Rekord, type Skorekarta } from './db';
import { nettoZVysledku, ranyBrutto, ranyNetto } from './rany';
import { statistikyHrist } from './statistikaHriste';
import { celeKolo, pocty, vykon } from './vykony';
import { PARY, PARY_SUMA, type DataRekordu, type KlicFiltru, type RekordDef } from './rekordy';

// sloupec počtu výkonů -> pořadí ve VYKONY; počítá se z jamek, protože SCORECARD_EAGLE obsahuje i hole in one (web je uvádí zvlášť)
const POCTY: Record<string, number> = { HIO: 0, EAGLE: 1, BIRDIE: 2, PARY: 3, BOG: 4, DBOG: 5, TBOG: 6 };
const NADPISY: Record<string, string> = { STBL_CELKEM: 'Body', BSTBL_CELKEM: 'Body', SKORE_CELKEM: 'Rány', HCP_RANY_CELKEM: 'Rány', [PARY]: 'Součet (počet)' };
const FILTRY: [RegExp, KlicFiltru][] = [[/^rok$/i, 'rok'], [/^h[rř]i[sš]t[eě]$/i, 'hriste'], [/^tour(_group)?$/i, 'tour']];

function definice(r: Rekord): RekordDef | null {
  const f = r.FUNKCE;
  const druh = ((): Pick<RekordDef, 'typ' | 'klic' | 'sloupec'> | null => {
    if (/průměr/i.test(f) && /SCORECARD_RELRAN/i.test(f)) return { typ: 'jamka', klic: '', sloupec: 'Průměr k paru' };
    if (/SCORECARD_RELRAN[^\n]*<=\s*0/i.test(f)) return { typ: 'karta', klic: PARY, sloupec: NADPISY[PARY] };
    const suma = f.match(/SUM\s*\(\s*SCORECARD_([A-Z]+)/i)?.[1].toUpperCase();
    if (suma) return suma in POCTY ? { typ: 'hrac', klic: `N_${suma}`, sloupec: 'Počet' } : null;
    if (/SCORECARD_HIO\s*>\s*0/i.test(f)) return { typ: 'hio', klic: '', sloupec: 'Jamka' };
    const celkem = f.match(/SCORECARD_([A-Z_]+_CELKEM)/i)?.[1].toUpperCase();
    return celkem ? { typ: 'karta', klic: celkem, sloupec: NADPISY[celkem] ?? 'Hodnota' } : null;
  })();
  if (!druh) { console.warn(`[rekord ${r.REK_ID}] nezobrazí se, REK_FUNKCE nerozumím: ${f.replace(/\s+/g, ' ')}`); return null; }
  const filtry = r.FILTR.split(/[;,]/).map((x) => x.trim()).filter(Boolean).flatMap((x) => {
    const k = FILTRY.find(([vzor]) => vzor.test(x))?.[1];
    if (!k) console.warn(`[rekord ${r.REK_ID}] neznámý filtr v REK_FILTR: ${x}`);
    return k ?? [];
  });
  return { id: r.REK_ID, nazev: r.NAZEV, popis: r.POPIS, ...druh, asc: /^\s*ASC/i.test(r.ORDER), dleData: /dat/i.test(r.ORDER), filtry: [...new Set(filtry)] };
}

let cache: Promise<DataRekordu> | undefined;
export const dataRekordu = () => (cache ??= sestav());

async function sestav(): Promise<DataRekordu> {
  const { rekordy: zdroj, hraci, hriste, vysledky, turnaje } = await data();
  const rekordy = zdroj.flatMap((r) => definice(r) ?? []);
  // týmové výsledky (texas) a karty bez jediného skóre (hráč nenastoupil) mezi rekordy hráčů nepatří
  const kola = !rekordy.length ? [] : hraci.flatMap((h) => h.karty.filter((k) => k.rany.some(Boolean) && !/texas|scramble/i.test(k.TYP_HRY ?? '')).map((k) => ({ h, k })))
    .sort((a, b) => a.k.turnaj.DATUM_OD.localeCompare(b.k.turnaj.DATUM_OD) || a.k.turnaj.TURNAJ_ID - b.k.turnaj.TURNAJ_ID);
  const pouzite = new Set(kola.map(({ k }) => k.turnaj)), hrajici = [...new Set(kola.map(({ h }) => h))];
  const seznam = turnaje.filter((t) => pouzite.has(t)); // vzestupně podle data
  const iTurnaje = new Map(seznam.map((t, i) => [t.TURNAJ_ID, i])), iHrace = new Map(hrajici.map((h, i) => [h, i]));

  const nettoCgf = nettoZVysledku(vysledky);
  const vykony = new Map<Skorekarta, number[]>(kola.map(({ k }) => [k, pocty(k.par, k.rany)]));
  const hodnota = (klic: string, gid: number, k: Skorekarta): number | null => {
    if (klic === PARY) return vykony.get(k)!.slice(0, 4).reduce((a, b) => a + b, 0);
    if (klic === PARY_SUMA) return k.par.reduce<number>((a, p, i) => a + (p && k.rany[i] ? Math.min(0, k.rany[i]! - p) : 0), 0);
    if (klic.startsWith('N_')) return vykony.get(k)![POCTY[klic.slice(2)]];
    // rány jen za dohraných 18 jamek; SCORECARD_HCP_RANY_CELKEM je v databázi prázdný, netto se proto počítá
    if (klic === 'SKORE_CELKEM') return celeKolo(k.par, k.rany) ? ranyBrutto(k) : null;
    if (klic === 'HCP_RANY_CELKEM') return celeKolo(k.par, k.rany) ? ranyNetto(k, gid, nettoCgf) : null;
    const x = k.radek[klic];
    return x == null || x === '' || !Number.isFinite(Number(x)) ? null : Number(x);
  };
  const klice = new Set(rekordy.filter((r) => r.klic).flatMap((r) => (r.klic === PARY ? [PARY, PARY_SUMA] : [r.klic])));

  // jamky: stejná pravidla jako statistiky na stránce hřiště (celá kola, bez škrtnutých jamek, okruhy resortu zvlášť)
  const jamky: DataRekordu['jamky'] = [];
  if (rekordy.some((r) => r.typ === 'jamka')) {
    const statistiky = statistikyHrist(hriste, { vysledky, hraci });
    for (const h of hriste) {
      const okruhy = statistiky.get(h.HRISTE_ID)!.okruhy;
      for (const o of okruhy) for (const j of o.jamky) jamky.push({
        nazev: okruhy.length > 1 ? `${h.kratce} (${o.nazev})` : h.kratce, url: `/hriste/${h.slug}/`, jamka: j.cislo, par: j.par,
        t: [...o.poTurnajich].filter(([, x]) => x.kol[j.cislo - 1]).map(([id, x]) => [iTurnaje.get(id)!, x.nadPar[j.cislo - 1], x.kol[j.cislo - 1]]),
      });
    }
  }
  return {
    rekordy,
    turnaje: seznam.map((t) => ({ nazev: nazevTurnaje(t), url: t.url, datum: t.DATUM_OD, rok: t.DATUM_OD.slice(0, 4), hriste: t.hriste?.NAZEV ?? '', tour: [...new Set(t.toury.map((x) => x.skupina))] })),
    hraci: hrajici.map((h) => [h.prijmeniJmeno, h.url]),
    karty: { t: kola.map(({ k }) => iTurnaje.get(k.turnaj.TURNAJ_ID)!), h: kola.map(({ h }) => iHrace.get(h)!) },
    hodnoty: Object.fromEntries([...klice].map((klic) => [klic, kola.map(({ h, k }) => hodnota(klic, h.GOLFER_ID, k))])),
    hio: kola.flatMap(({ h, k }) => k.par.flatMap((p, i) => (vykon(p, k.rany[i]) === 0 ? [{ t: iTurnaje.get(k.turnaj.TURNAJ_ID)!, h: iHrace.get(h)!, jamka: i + 1, metry: k.metry[i] }] : []))),
    jamky,
  };
}
