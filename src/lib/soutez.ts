// Žebříčky soutěží (ccgt_SOUTEZ). Počítají se při sestavení webu ze skóre karet turnajů, které patří do tour z SOUTEZ_TOUR_IDS.
//   SOUTEZ_FUNKCE   body hráče za jeden turnaj (viz vzorec.ts); u typu JAMKY jen slovní popis
//   SOUTEZ_TOP_N    kolik nejlepších výsledků se sčítá (0 = všechny)
//   SOUTEZ_SORT     DESC = vyhrává nejvyšší CELKEM, ASC = nejnižší
//   SOUTEZ_SLOUPCE  TURNAJE = sloupec za každý turnaj, TOP VÝSLEDKY = sloupce Top 1…N, SUMA = jen součet, JAMKY = 18 jamek;
//                   „TOP VÝSLEDKY, logo hřiště…“ = Top N, ale z každého hřiště jen nejlepší výsledek (typ HRISTE)
import { vzorec, type Vzorec } from './vzorec';
import { hlavniVysledek, type Hrac, type Skorekarta, type Soutez, type Turnaj, type Vysledek } from './db';

/** posledni = N-tý (poslední započítaný) výsledek z Top N, zolik = hráč na turnaj použil žolíka */
export type Bunka = { h: number; zapocteno: boolean; posledni?: boolean; zolik?: boolean; turnaj?: Turnaj } | null;
export interface RadekZebricku { hrac: Hrac; hcp: number | null; odehrano: number; bunky: Bunka[]; celkem: number;
  /** null = organizátor, je v tabulce podle bodů, ale mimo pořadí */
  poradi: number | null; zolik: boolean; }
export interface Zebricek { typ: 'TURNAJE' | 'TOP' | 'HRISTE' | 'SUMA' | 'JAMKY'; sloupce: { nadpis: string; popis?: string; turnaj?: Turnaj }[]; zkratky: [string, string][]; radky: RadekZebricku[]; }

// Organizátoři (GOLFER_ID) se o celoroční vítězství neucházejí: v žebříčcích zůstávají se svými body, ale bez pořadí,
// a číslování je přeskočí (rozhodnutí Romana 26. 12. 2026): Ságner Roman, Kratochvíl Matyáš, Kratochvíl Martin
const ORGANIZATORI = new Set([5602, 128444, 60030]);

/** Neodehraná jamka v eklektiku: stejná hodnota jako ve sloupcích SCORECARD_RELRAN_x */
export const NEODEHRANO = 9;

// Zkratky hřišť do záhlaví: první tři písmena (Pyšely -> PYŠ), výjimky ručně
const ZKRATKY: Record<string, string> = { 'Karlovy Vary': 'KVA', 'Mladá Boleslav': 'MLB', 'Česká Lípa': 'ČLÍ', 'Mariánské Lázně': 'MLÁ', 'Františkovy Lázně': 'FLÁ' };
/** Zkratka každého hřiště v tabulce; když by dvě hřiště měla stejnou, druhé vezme místo třetího písmene další v pořadí. */
function zkratkyHrist(nazvy: string[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const n of new Set(nazvy)) {
    const p = [...n.replace(/[^\p{L}\d]/gu, '').toLocaleUpperCase('cs')];
    const moznosti = [ZKRATKY[n] ?? p.slice(0, 3).join(''), ...p.slice(3).map((x) => p[0] + p[1] + x)];
    const obsazene = new Set(out.values());
    out.set(n, moznosti.find((x) => !obsazene.has(x)) ?? moznosti[0]);
  }
  return out;
}

/** Výsledek vůči paru: +3, −2, 0 */
export const relText = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

const typSloupcu = (s: Soutez): Zebricek['typ'] => {
  const x = String(s.SLOUPCE ?? '').trim().toUpperCase();
  if (x.startsWith('JAMK') || (!x && /jamk/i.test(s.FUNKCE ?? ''))) return 'JAMKY';
  if (x.startsWith('TOP') && x.includes('HŘIŠT')) return 'HRISTE';
  if (x.startsWith('TOP')) return 'TOP';
  if (x.startsWith('TURNAJ')) return 'TURNAJE';
  if (x.startsWith('SUM')) return 'SUMA';
  return s.TOP_N ? 'TOP' : 'SUMA';
};

// Kdo v soutěži hraje: v databázi pro to není sloupec, pozná se z názvu soutěže. Ladies = ženy podle skóre karty,
// Senior Men = muži, kteří mají v daném roce výsledek v kategorii SENIOR MEN (věk v datech není).
function smiHrat(s: Soutez, hraci: Hrac[]): (h: Hrac, k: Skorekarta) => boolean {
  if (/ladies|ženy/i.test(s.NAZEV)) return (_h, k) => /^žen/i.test(String(k.radek.POHLAVI ?? ''));
  if (/senior/i.test(s.NAZEV)) {
    const seniori = new Set(hraci.filter((h) => h.vysledky.some((v) => /senior/i.test(v.KATEGORIE_NAZEV) && v.turnaj.DATUM_OD.startsWith(String(s.ROK)))).map((h) => h.GOLFER_ID));
    return (h) => seniori.has(h.GOLFER_ID);
  }
  return () => true;
}

// Hodnota sloupce z databáze: číslo, text, nebo 0 pro prázdné; pořadí "1 - 2" (dělené místo) = 1
const hodnota = (v: unknown): number | string => {
  const x = String(v ?? '').trim();
  if (!x) return 0;
  const n = Number(x.replace(/^(\d+)\s*-\s*\d+$/, '$1').replace(',', '.'));
  return Number.isFinite(n) ? n : x;
};

export function zebricek(s: Soutez, hraci: Hrac[]): Zebricek | null {
  const typ = typSloupcu(s);
  const asc = String(s.SORT ?? '').trim().toUpperCase() === 'ASC' || (!s.SORT && typ === 'JAMKY');
  const smer = asc ? 1 : -1;
  const idTurnaju = new Set(s.turnaje.map((t) => t.TURNAJ_ID));
  const smi = smiHrat(s, hraci);
  // karty bez jediného skóre (hráč nenastoupil) se nepočítají; texas má na kartě hráče body týmu bez jamek:
  // počítá se do soutěží tour a do Order of Merit, ne do eklektiku, Ladies a Senior Men (rozhodnutí Romana 23. 12. 2026),
  // stejně tak ne do soutěže na různých hřištích
  const jenJednotlivci = typ === 'JAMKY' || typ === 'HRISTE' || /ladies|ženy|senior/i.test(s.NAZEV);
  const tymova = (k: Skorekarta) => /texas|scramble/i.test(String(k.radek.TYP_HRY ?? '')) || !k.rany.some(Boolean);
  const maSkore = (k: Skorekarta) => (k.rany.some(Boolean) || Number(k.radek.SKORE_CELKEM) > 0) && !(jenJednotlivci && tymova(k));
  const kartyHrace = (h: Hrac) => h.karty.filter((k) => idTurnaju.has(k.turnaj.TURNAJ_ID) && maSkore(k) && smi(h, k));

  let f: Vzorec | null = null;
  if (typ !== 'JAMKY') {
    // FUNKCE popsaná slovy (např. „5 nejvyšších SCORECARD_STBL_CELKEM“): body jsou sloupec skóre karty, který v textu jmenuje
    const sloupce = [...new Set(s.FUNKCE?.match(/SCORECARD_[A-Z_]+/g))];
    try { f = vzorec(s.FUNKCE ?? ''); }
    catch (e) {
      if ((typ !== 'HRISTE' && typ !== 'TOP') || sloupce.length !== 1) { console.warn(`[soutěž ${s.SOUTEZ_ID}] vzorec SOUTEZ_FUNKCE nejde spočítat: ${(e as Error).message}`); return null; }
      f = vzorec(sloupce[0]);
    }
  }
  // Žolík platí jen pro tour, na kterou ho hráč nahlásil: SCORECARD_ZOLIK_TOUR_IDS = TOUR_ID oddělené středníkem (73;76),
  // starší SCORECARD_ZOLIK_TOUR = skupiny tour (EPIC,BARCELO); obojí prázdné = všechny
  const seznam = (x: unknown) => String(x ?? '').toUpperCase().split(/[,;]/).map((y) => y.trim()).filter(Boolean);
  const skupiny = s.toury.map((t) => t.skupina.toUpperCase());
  const zolikPlati = (k: Skorekarta) => {
    const ids = seznam(k.radek.ZOLIK_TOUR_IDS);
    if (ids.length) return s.toury.some((t) => ids.includes(String(t.TOUR_ID)));
    const pro = seznam(k.radek.ZOLIK_TOUR);
    return !pro.length || pro.some((x) => skupiny.includes(x));
  };
  // žolík se ukazuje jen v soutěžích, které s ním ve vzorci počítají
  const maZolika = (k: Skorekarta) => !!f?.sloupce.includes('SCORECARD_ZOLIK') && Number(k.radek.ZOLIK) > 0 && zolikPlati(k);
  const chybi = new Set<string>();
  const body = (k: Skorekarta, v: Vysledek | null): number => f!.spocti((nazev) => {
    const [, tabulka, sloupec] = nazev.match(/^([A-Z]+)_(.+)$/)!;
    const radek: any = tabulka === 'SCORECARD' ? k.radek : tabulka === 'VYSLEDKY' ? v : tabulka === 'TURNAJ' ? k.turnaj : k.turnaj.tour;
    if (radek && !(sloupec in radek)) chybi.add(nazev);
    if (nazev === 'SCORECARD_ZOLIK') return maZolika(k) ? hodnota(k.radek.ZOLIK) : 0;
    return hodnota(radek?.[sloupec]);
  });

  const odehrane = s.turnaje.filter((t) => hraci.some((h) => h.karty.some((k) => k.turnaj.TURNAJ_ID === t.TURNAJ_ID)));
  const radky: (RadekZebricku & { serazene: number[] })[] = [];
  let pocetTop = s.TOP_N;
  try {
    for (const hrac of hraci) {
      const karty = kartyHrace(hrac);
      if (!karty.length) continue;
      const hcp = karty[0].HCP_PO ?? karty[0].HCP_PRED; // karty jsou od nejnovější
      const spolecne = { hrac, hcp, odehrano: karty.length, poradi: null, zolik: karty.some(maZolika) };
      if (typ === 'JAMKY') {
        const bunky = Array.from({ length: 18 }, (_, i): Bunka => {
          const rel = karty.flatMap((k) => (k.par[i] && k.rany[i] ? [k.rany[i]! - k.par[i]!] : []));
          return rel.length ? { h: Math.min(...rel), zapocteno: true } : null;
        });
        radky.push({ ...spolecne, bunky, celkem: bunky.reduce((a, b) => a + (b?.h ?? NEODEHRANO), 0), serazene: [] });
        continue;
      }
      // body za turnaj na celá čísla (0,5 nahoru), součet se počítá ze zaokrouhlených
      const vsechny = karty.map((k) => {
        const v = hrac.vysledky.filter((x) => x.TURNAJ_ID === k.turnaj.TURNAJ_ID);
        return { id: k.turnaj.TURNAJ_ID, turnaj: k.turnaj, h: Math.round(body(k, v.length ? hlavniVysledek(v) : null)), zolik: maZolika(k) };
      }).sort((a, b) => smer * (a.h - b.h));
      const hriste = new Set<number>();
      const vysl = typ !== 'HRISTE' ? vsechny : vsechny.filter(({ turnaj: { HRISTE_ID: id } }) => id != null && !hriste.has(id) && hriste.add(id));
      if (!vysl.length) continue;
      const top = s.TOP_N ? vysl.slice(0, s.TOP_N) : vysl;
      const bunka = (x: (typeof vysl)[number]): Bunka => ({ h: x.h, zapocteno: top.includes(x), posledni: !!s.TOP_N && vysl.indexOf(x) === s.TOP_N - 1, zolik: x.zolik, turnaj: x.turnaj });
      const celkem = top.reduce((a, x) => a + x.h, 0);
      const bunky: Bunka[] = typ === 'TURNAJE'
        ? odehrane.map((t) => { const x = vysl.find((y) => y.id === t.TURNAJ_ID); return x ? bunka(x) : null; })
        : typ === 'TOP' || typ === 'HRISTE' ? top.map(bunka) : [];
      if ((typ === 'TOP' || typ === 'HRISTE') && !s.TOP_N) pocetTop = Math.max(pocetTop, top.length);
      radky.push({ ...spolecne, bunky, celkem, serazene: top.map((x) => x.h) });
    }
  } catch (e) { console.warn(`[soutěž ${s.SOUTEZ_ID}] vzorec SOUTEZ_FUNKCE nejde spočítat: ${(e as Error).message}`); return null; }
  if (chybi.size) console.warn(`[soutěž ${s.SOUTEZ_ID}] sloupce ze vzorce chybí v databázi, počítá se s 0: ${[...chybi].join(', ')}`);
  if (!radky.length) return null;

  // při shodě součtu rozhoduje HCP, pokud to říká pravidlo soutěže, jinak lepší nejlepší výsledek, pak druhý nejlepší…; úplná shoda = stejné pořadí
  const porovnej = (a: (typeof radky)[number], b: (typeof radky)[number]) => {
    if (a.celkem !== b.celkem) return smer * (a.celkem - b.celkem);
    if (s.shodaHcp && a.hcp !== b.hcp) return a.hcp == null ? 1 : b.hcp == null ? -1 : (s.shodaHcp === 'ASC' ? 1 : -1) * (a.hcp - b.hcp);
    for (let i = 0; i < Math.max(a.serazene.length, b.serazene.length); i++) {
      const x = a.serazene[i], y = b.serazene[i];
      if (x === y) continue;
      return x == null ? 1 : y == null ? -1 : smer * (x - y);
    }
    return 0;
  };
  radky.sort((a, b) => porovnej(a, b) || a.hrac.prijmeniJmeno.localeCompare(b.hrac.prijmeniJmeno, 'cs'));
  const poradove = radky.filter((r) => !ORGANIZATORI.has(r.hrac.GOLFER_ID));
  poradove.forEach((r, i) => { r.poradi = i && porovnej(poradove[i - 1], r) === 0 ? poradove[i - 1].poradi : i + 1; });

  const misto = (t: Turnaj) => t.hriste?.kratce ?? t.NAZEV;
  const zkratky = zkratkyHrist(typ === 'TURNAJE' ? odehrane.map(misto) : []);
  const sloupce: Zebricek['sloupce'] = typ === 'TURNAJE' ? odehrane.map((t) => ({ nadpis: zkratky.get(misto(t))!, turnaj: t }))
    : typ === 'JAMKY' ? Array.from({ length: 18 }, (_, i) => ({ nadpis: String(i + 1), popis: `Jamka ${i + 1}` }))
    : typ === 'TOP' || typ === 'HRISTE' ? Array.from({ length: pocetTop }, (_, i) => ({ nadpis: `Top ${i + 1}`, popis: `${i + 1}. nejlepší výsledek` })) : [];
  return { typ, sloupce, radky, zkratky: [...zkratky] };
}

/** Umístění jednoho hráče v celoroční soutěži; hracu = počet hráčů s pořadím, poradi null = organizátor mimo pořadí. */
export interface UmisteniVSoutezi { soutez: Soutez; poradi: number | null; hracu: number; odehrano: number; celkem: string;
  /** jen soutěž na různých hřištích: započítané výsledky od nejlepšího, null = hřiště ještě chybí */
  hriste: Bunka[] | null; }
/** Umístění všech hráčů ve všech soutěžích podle GOLFER_ID, v pořadí soutěží z databáze. */
export function umisteniVSoutezich(souteze: Soutez[], hraci: Hrac[]): Map<number, UmisteniVSoutezi[]> {
  const out = new Map<number, UmisteniVSoutezi[]>();
  for (const soutez of souteze) {
    const z = zebricek(soutez, hraci);
    const hracu = z?.radky.filter((r) => r.poradi != null).length ?? 0;
    for (const r of z?.radky ?? []) {
      const id = r.hrac.GOLFER_ID;
      if (!out.has(id)) out.set(id, []);
      out.get(id)!.push({ soutez, poradi: r.poradi, hracu, odehrano: r.odehrano, hriste: z!.typ === 'HRISTE' ? z!.sloupce.map((_, i) => r.bunky[i] ?? null) : null, celkem: z!.typ === 'JAMKY' ? relText(r.celkem) : r.celkem.toLocaleString('cs-CZ') });
    }
  }
  return out;
}
