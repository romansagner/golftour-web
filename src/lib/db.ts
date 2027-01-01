// Načtení dat z MySQL (tabulky ccgt_) při sestavení webu.
// Připojení se bere z proměnných prostředí DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME
// (lokálně ze souboru .env, na Cloudflare z nastavení buildu).
import mysql from 'mysql2/promise';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { imageMetadata } from 'astro/assets/utils';
import { ceka, ceskyCas } from './cas';
import { kratkyNazev, slugify } from './nazvy';
import { DRUHY, chybaHranic, type Druh } from './odznakyDruhy';
import { rozdelFunkci } from './vzorec';
import fotkyGalerii from '../data/galerie.json';

export interface Hriste { HRISTE_ID: number; FLAG: 'Y' | 'N'; NAZEV: string; JAMEK: number; ADRESA: string | null; GPS: string | null; STAT?: string | null; COUNTRY?: string | null; stat: string; POPIS: string | null; LOGO_FILE?: string | null; WWW?: string | null; RECEPCE_EMAIL?: string | null; RECEPCE_TEL?: string | null; NADM_VYSKA?: number | null; ROK_OTEVRENI?: number | null; MESTO?: string | null; slug: string; lat: number | null; lng: number | null; logo: string | null; kratce: string;
  /** fotky ze složky HRISTE_GALLERY (public/img/hriste/gallery/{složka}/), prázdné = hřiště galerii nemá */
  galerie: Fotka[];
  /** hlavní fotka (záhlaví stránky hřiště, karty fotogalerií), null = hřiště nemá dost velkou fotku */
  foto: Fotka | null;
  /** infografika hřiště, u resortu pro každý okruh jedna (první = hlavní okruh); prázdné = hřiště ji nemá */
  infografiky: Infografika[]; }
/** Fotka galerie: src = velká (max. 1920 px), nahled = zmenšenina ze složky nahled/ */
export interface Fotka { src: string; nahled: string; }
/** Infografika; okruh = popisek u resortu s více okruhy, jinak null */
export interface Infografika extends Fotka { okruh: string | null; }
export interface Obrazek { src: string; width: number; height: number; }
export interface Tour { TOUR_ID: number; FLAG: 'Y' | 'N'; NAZEV: string; ROK: number; POPIS: string | null; SEQ: number; LOGO_FILE: string | null; LETAK: string | null; VITEZ: string | null; PARTNER_IDS: string | null; BG_COLOR?: string | null; COLOR?: string | null; GROUP?: string | null; ROCNIK?: number | null; PROPOZICE?: string | null; PROP_TOUR?: string | null; PROP_SYSTEM?: string | null; PROP_DALSI?: string | null; FINALISTE?: number | string | null; VITEZ_GOLFER_ID?: number | null; VITEZ_FOTO?: string | null; vitez: Vitez | null; kod: string; cover: string | null; /** obrázky na stránce tour ze sloupců TOUR_SLIDER_1 a _2 */ slider1: Obrazek | null; slider2: Obrazek | null; /** infografika tour: velký obrázek a náhled */ infografika: Fotka | null; slug: string; url: string; bg: string; fg: string; skupina: string; }
export interface Turnaj { TURNAJ_ID: number; FLAG: 'Y' | 'N'; NAZEV: string; TOUR_ID: number; HRISTE_ID: number | null; DATUM_OD: string; DATUM_DO: string | null; CAS: string | null; START: string | null; LOGO_FILE: string | null; INTRO_POPIS: string | null; POPIS: string | null; CGF_LINK: string | null; STARTOVKA_FILE: string | null; GALLERY_ID: number | null; /** infografika turnaje: velký obrázek a náhled */ infografika: Fotka | null; VITEZ: string | null; PRICE_FULL: number | null; PRICE_START: number | null; PRICE_KREDIT: number | null; /** N = turnaj se v registraci partnera nenabízí; bez sloupce v databázi chybí */ PARTNER_NABIDKA?: 'Y' | 'N'; OBED_TXT: string | null; OBED_IMG?: string | null; STARTOVKA_IMG?: string | null; PROGRAM?: string | null; PROPOZICE?: string | null; OTHER?: string | null; url: string; tour: Tour; hriste: Hriste | null;
  /** všechny tour turnaje: hlavní (TOUR_ID) první, ostatní podle priority MAXX > MASTERS > EPIC > BARCELO > ostatní */
  toury: Tour[]; tourIds: number[];
  /** tour, do jejichž celoročních soutěží se turnaj počítá: tourIds a navíc vazby s TURNAJ_TOUR_KALENDAR = N */
  soutezTourIds: number[];
  VITEZ_BODY?: number | null; VITEZ_GOLFER_ID?: number | null; VITEZ_FOTO?: string | null; HOUSKY?: number | null; KOLACKY?: number | null;
  /** pořadové číslo turnaje v rámci skupiny tour od prvního ročníku (ccgt_TURNAJ_TOUR.GLOBAL_SEQ hlavní tour) */
  cislo: number | null; vitez: Vitez | null;
  /** true = vítěz je absolutní vítěz turnaje (ne vítězná dvojice v texasu ani starý záznam bez bodů) */
  vitezAbsolutni: boolean;
  /** vítězové Longest Drive (muži, ženy) a Nearest to Pin (cm od jamky) ze skóre karet; bez údaje prázdné */
  longest: VitezSouteze[]; nearest: VitezSouteze[]; }
/** Vítěz vedlejší soutěže turnaje; cm jen u Nearest to Pin. */
export interface VitezSouteze { jmeno: string; foto: string; url: string | null; pohlavi: string | null; cm: number | null; }
/** Vítěz turnaje / tour: jméno z DB, kruhová fotka (public/img/hrac/) a odkaz na profil hráče, pokud ho najdeme ve výsledcích. */
export interface Vitez { jmeno: string; foto: string; url: string | null; }

/** Výsledek hráče v jedné kategorii turnaje (ccgt_VYSLEDKY, z výsledkové listiny ČGF). */
export interface Vysledek { VYSLEDKY_ID: number; CGF_ID: number; TURNAJ_ID: number; KATEGORIE_ID: number; KATEGORIE_SEQ: number | null; KATEGORIE_NAZEV: string; HRACI_SYSTEM: string | null; HRA_S_HCP: 'Y' | 'N' | null; S_UPRAVOU_HCP: 'Y' | 'N' | null; PORADI: string; PORADI_SORT: number | null; JMENO: string; GOLFER_ID: number | null; KLUB: string | null; CLENSKE_CISLO: string | null; HCP: number | null; KOLO1: string | null; KOLO1_STBL_NETTO: number | null; KOLO2: string | null; KOLO3: string | null; SKORE: number | null; HCP_PO: number | null; CGF_LINK: string | null; hracUrl: string | null; turnaj: Turnaj; }
/** Hráč poskládaný z výsledků (klíč = GOLFER_ID z ČGF). */
export interface Hrac { GOLFER_ID: number; jmeno: string;
  /** jméno pro přehled hráčů: "SÁGNER Roman" -> "Ságner Roman" */
  prijmeniJmeno: string;
  /** fotka z ccgt_HRAC (soubor v public/img/hrac/), null = hráč vlastní fotku nemá (default.jpg) */
  foto: string | null; klub: string | null; clenske: string | null; hcp: number | null; url: string; vysledky: Vysledek[];
  /** skóre karty od nejnovější */
  karty: Skorekarta[]; }
/** Skóre karta hráče z jednoho turnaje (ccgt_SCORECARD), hodnoty po jamkách jsou pole o 18 prvcích. */
export interface Skorekarta { turnaj: Turnaj; ODPALISTE: string | null; HCP_PRED: number | null; HCP_PO: number | null; HRACI_HCP_PLNY: number | null; HRACI_HCP_TURNAJOVY: number | null; TYP_HRY: string | null; par: (number | null)[]; index: (number | null)[]; metry: (number | null)[]; rany: (number | null)[]; netto: (number | null)[]; brutto: (number | null)[];
  /** celý řádek ccgt_SCORECARD bez předpony (pro vzorce soutěží) */
  radek: Record<string, unknown>; }
/** Soutěž (celoroční žebříček) nad jednou nebo více tour, ccgt_SOUTEZ. Výpočet žebříčku je v soutez.ts. */
export interface Soutez { SOUTEZ_ID: number;
  /** celý název = SOUTEZ_NAZEV + SOUTEZ_NAZEV_2; na kartě v přehledu jsou obě části zvlášť */
  NAZEV: string; nazev1: string; nazev2: string | null; ROK: number; POPIS: string | null; FUNKCE: string | null;
  /** pravidlo pro shodu bodů z konce SOUTEZ_FUNKCE („…v případě shody bodů, řaď dle hcp hráčů vzestupně“): nižší / vyšší HCP první; null = lepší nejlepší výsledek */
  shodaHcp: 'ASC' | 'DESC' | null; SORT: string | null; SLOUPCE: string | null; TOP_N: number; POCET_CEN: number; CENA: string | null; slug: string; url: string;
  /** obrázky z SOUTEZ_LOGO a SOUTEZ_SLIDER ve složce public/img/ */
  cover: string | null; slider: string | null;
  /** SOUTEZ_COLORS: hlavní barva; doplňková; text na hlavní */
  bg: string; bg2: string; fg: string; toury: Tour[]; turnaje: Turnaj[]; vitez: Vitez | null; }

/** Slide hlavního slideru na homepage (ccgt_SLIDER). Bez buttonu je odkazem celý slide. U videa je obrazek statický snímek (stejný název, .jpg). */
export interface Slide { SLIDER_ID: number; nadpis1: string | null; nadpis2: string | null; obrazek: string | null; video: string | null; link: string | null; button: string | null; }

/** Sledovaný rekord (ccgt_REKORD, jen FLAG = Y, podle SEQ). Co se počítá, určuje text FUNKCE, viz rekordyData.ts. */
export interface Rekord { REK_ID: number; NAZEV: string; POPIS: string | null; FUNKCE: string; ORDER: string; FILTR: string; }

/** Partner tour (ccgt_PARTNER). Seznam je seřazený podle typu a uvnitř typu podle KREDIT sestupně; samotný KREDIT je interní a na web se nepředává. */
export interface Partner { PART_ID: number; nazev: string; typ: number; tourIds: number[]; logo: string | null; web: string | null; }

/** Článek (ccgt_CLANEK, jen FLAG = Y s datem a časem do okamžiku sestavení, od nejnovějšího). datum = "2026-12-29 12:05:00", český čas. body = HTML z DB beze změny, úpravy pro web dělá clanky.ts. */
export interface Clanek { CLANEK_ID: number; datum: string | null; autor: string | null; kategorie: string | null; nadpis: string; body: string | null; tagy: string[]; intro: string | null; full: string | null; metaDesc: string | null; keywords: string | null; url: string;
  /** false = není v novinkách na homepage ani v přehledu článků, stránka článku existuje dál (FEATURED = N) */
  vPrehledu: boolean;
  /** co z údajů se na stránce článku ukáže (sloupce SHOW_…) */
  ukaz: Record<'datum' | 'autor' | 'fb' | 'odkaz' | 'kategorie' | 'tagy', boolean>; }

/** Fotogalerie z turnaje (ccgt_GALLERY, jen FLAG = Y a složka s fotkami). */
export interface Galerie { GAL_ID: number; nadpis: string; datum: string; rok: number; tour: Tour; turnaj: Turnaj | null; url: string;
  /** název a hřiště do karty a záhlaví (z turnaje, bez turnaje nadpis galerie) */
  nazev: string; hriste: Hriste | null;
  fotky: Fotka[];
  /** úvodní fotka karty: hlavní fotka hřiště, jinak vybraná fotka z galerie (uvodni v galerie.json), jinak první */
  cover: Fotka;
  /** počet fotek v původní složce; větší než fotky.length = na webu je jen výběr */
  celkem: number;
  /** ccgt_LOOKUP, LU_TYPE = foto, LU_NUM1 = GAL_FOTO_ID; null = fotograf není vyplněný */
  fotograf: Fotograf | null; }
/** jmeno = LU_TXT1, udaje = LU_TXT2, LU_TXT3 a LU_TEXT1 (info, kontakt; text nebo HTML odkaz) */
export interface Fotograf { jmeno: string | null; udaje: string[]; }

export { slugify };

function parseGps(gps: string | null): [number | null, number | null] {
  const m = gps?.match(/(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)/);
  return m ? [Number(m[1]), Number(m[2])] : [null, null];
}

// Barva z DB: přijme "#0E2A1F", "0E2A1F" i "#fff"; jinak null (použije se výchozí).
function barva(v: unknown): string | null {
  const x = String(v ?? '').trim();
  if (/^#?[0-9a-f]{3}([0-9a-f]{3})?$/i.test(x)) return x.startsWith('#') ? x : `#${x}`;
  if (/^(rgb|hsl)a?\(/i.test(x)) return x;
  if (/^[a-z]{3,20}$/i.test(x)) return x.toLowerCase() === 'navyblue' ? 'navy' : x.toLowerCase(); // pojmenovaná CSS barva: WHITE, black, … (navyblue v CSS není)
  return null;
}

// Text na barvě pozadí, když ho databáze neurčuje: bílý, na světlém pozadí (yellow, gold, pink) černý.
const SVETLE = new Set(['white', 'yellow', 'gold', 'pink', 'lime', 'cyan', 'aqua', 'khaki', 'beige', 'ivory', 'silver', 'lightblue', 'lightgreen', 'lightpink', 'lightyellow', 'lightgray', 'lightgrey']);
function textNa(pozadi: string): string {
  const x = pozadi.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)?.[1];
  if (!x) return SVETLE.has(pozadi) ? '#000000' : '#FFFFFF';
  const [r, g, b] = (x.length === 3 ? [...x].map((c) => c + c) : x.match(/../g)!).map((c) => { const v = parseInt(c, 16) / 255; return v <= 0.04 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) >= 2 ? '#FFFFFF' : '#000000';
}

// Logo hřiště: LOGO_FILE může být "konopiste.jpg", "konopiste" i cesta; soubor musí být v public/img/hriste/
function logoHriste(v: unknown): string | null {
  let f = String(v ?? '').trim().split(/[\\/]/).pop() ?? '';
  if (!f) return null;
  if (!/\.[a-z0-9]{3,4}$/i.test(f)) f += '.jpg';
  for (const x of [f, f.toLowerCase()]) if (existsSync(join(process.cwd(), 'public/img/hriste', x))) return `/img/hriste/${x}`;
  console.warn(`[hřiště] logo nenalezeno: ${v}`);
  return null;
}

// Fotogalerie hřiště: HRISTE_GALLERY = název složky v public/img/hriste/gallery/ (velikost písmen nerozhoduje).
// Fotky jsou v přirozeném pořadí podle čísla v názvu (kacov-2 před kacov-11).
const GALERIE = join(process.cwd(), 'public/img/hriste/gallery');
function galerieHriste(v: unknown): Fotka[] {
  const chce = String(v ?? '').trim().split(/[\\/]/).filter(Boolean).pop()?.toLowerCase();
  if (!chce) return [];
  const slozka = existsSync(GALERIE) ? readdirSync(GALERIE).find((d) => d.toLowerCase() === chce) : undefined;
  if (!slozka) { console.warn(`[hřiště] galerie nenalezena: ${v}`); return []; }
  const url = `/img/hriste/gallery/${encodeURIComponent(slozka)}`;
  return readdirSync(join(GALERIE, slozka)).filter((f) => /\.(webp|jpe?g|png)$/i.test(f))
    .sort((a, b) => a.localeCompare(b, 'cs', { numeric: true }))
    .map((f) => ({ src: `${url}/${encodeURIComponent(f)}`, nahled: `${url}/${existsSync(join(GALERIE, slozka, 'nahled', f)) ? 'nahled/' : ''}${encodeURIComponent(f)}` }));
}

// Hlavní fotka hřiště = první fotka galerie; příliš malá (pod 700 px) by byla přes celou šířku rozmazaná, pak první dost velká
async function hlavniFotka(galerie: Fotka[]): Promise<Fotka | null> {
  for (const f of galerie) {
    const m = await imageMetadata(readFileSync(join(process.cwd(), 'public', decodeURIComponent(f.src))), f.src);
    if (m.width >= 700) return f;
  }
  return null;
}

// Fotogalerie turnaje: GAL_ADRESAR je cesta v počítači ("_aaa\\gallery\\turnaje\\2026\\AK\\26.05.18_PODEBRADY"), na webu
// /foto/turnaje/2026/AK/… z úložiště R2 (src/worker.ts). Seznam fotek je v src/data/galerie.json (klíč = cesta za "gallery/").
const slozkyGalerii = new Map(Object.entries(fotkyGalerii as Record<string, { celkem: number; fotky: string[]; uvodni?: string }>).map(([k, v]) => [k.toLowerCase(), { slozka: k, ...v }]));
function galerieTurnaje(v: unknown): { fotky: Fotka[]; celkem: number; uvodni: Fotka } | null {
  const cesta = String(v ?? '').trim().replace(/[\\/]+/g, '/').replace(/^.*?gallery\//i, '').replace(/^\/|\/$/g, '');
  const g = slozkyGalerii.get(cesta.toLowerCase());
  if (!g?.fotky.length) return null;
  const url = `/foto/${g.slozka.split('/').map(encodeURIComponent).join('/')}`;
  const fotka = (f: string): Fotka => ({ src: `${url}/${encodeURIComponent(f)}`, nahled: `${url}/nahled/${encodeURIComponent(f)}` });
  return { celkem: g.celkem, fotky: g.fotky.map(fotka), uvodni: fotka(g.uvodni ?? g.fotky[0]) };
}

/** Obrázek tour, turnaje nebo soutěže nahraný v redakci (úložiště R2) */
const jeZRedakce = (v: unknown) => /^\/foto\/(tour|turnaj|soutez)\/[\w.-]+$/.test(String(v ?? '').trim());

// Cover fotka tour: LOGO_FILE z DB, jinak podle názvu "{ROK}_{kód tour}.jpg" (např. 2026_maxx.jpg, 2026_barcelo.jpg);
// soubory jsou v public/img/tour/
function coverTour(v: unknown, rok: number, kod: string): string | null {
  if (jeZRedakce(v)) return String(v).trim();
  const kandidati: string[] = [];
  let f = String(v ?? '').trim().split(/[\\/]/).pop() ?? '';
  if (f) kandidati.push(/\.[a-z0-9]{3,4}$/i.test(f) ? f : `${f}.jpg`);
  kandidati.push(`${rok}_${slugify(kod).replace(/-/g, '_')}.jpg`);
  for (const k of kandidati) for (const x of [k, k.toLowerCase()]) if (existsSync(join(process.cwd(), 'public/img/tour', x))) return `/img/tour/${x}`;
  console.warn(`[tour] cover fotka nenalezena: ${kandidati.join(' / ')}`);
  return null;
}

// Obrázek podle cesty v DB od složky public/img/, např. "soutez/2026/logo/maxx.jpg"
function obrazek(v: unknown): string | null {
  if (jeZRedakce(v)) return String(v).trim();
  const f = String(v ?? '').trim().replace(/\\/g, '/').replace(/^\/+/, '');
  if (!f || f.includes('..')) return null;
  if (existsSync(join(process.cwd(), 'public/img', f))) return `/img/${f.split('/').map(encodeURIComponent).join('/')}`;
  console.warn(`[obrázek] nenalezen: public/img/${f}`);
  return null;
}

// Obrázek na stránce tour (TOUR_SLIDER_1, TOUR_SLIDER_2): cesta od _aaa, na webu stejná podsložka v public/img/.
// Rozměry se čtou ze souboru, aby stránka při načítání neposkakovala; prázdný sloupec nebo chybějící soubor = nic.
async function sliderTour(v: unknown): Promise<Obrazek | null> {
  // obrázek z redakce má rozměr v názvu souboru ("…-1920x300-1a2b3c4d.webp")
  const rozmer = jeZRedakce(v) && String(v).match(/-(\d{2,5})x(\d{2,5})-[0-9a-f]{8}\.\w+\s*$/);
  if (rozmer) return { src: String(v).trim(), width: Number(rozmer[1]), height: Number(rozmer[2]) };
  const src = obrazek(String(v ?? '').trim().replace(/\\/g, '/').replace(/^\/*_aaa\//i, ''));
  if (!src) return null;
  try {
    const { width, height } = await imageMetadata(readFileSync(join(process.cwd(), 'public', decodeURIComponent(src))), src);
    return { src, width, height };
  } catch { console.warn(`[tour] obrázek nejde přečíst: ${src}`); return null; }
}

// Obrázky článků: soubory z _aaa\article\intro a _aaa\article\full jsou ve stejných podsložkách v public/img/article/.
// V DB může být cesta od složky intro / full ("2026/x.jpg"), od _aaa nebo jen název souboru; velikost písmen nerozhoduje.
const CLANEK_DIR = join(process.cwd(), 'public/img/article');
const obrazkyClanku = existsSync(CLANEK_DIR) ? (readdirSync(CLANEK_DIR, { recursive: true }) as string[]).map((f) => f.replace(/\\/g, '/')) : [];
function obrazekClanku(v: unknown, slozka: 'intro' | 'full'): string | null {
  const x = String(v ?? '').trim().replace(/\\/g, '/');
  if (!x) return null;
  if (/^(https?:\/\/|\/foto\/)/i.test(x)) return x; // /foto/… = fotka nahraná v redakci (R2)
  const f = x.replace(/^.*article\//i, '').replace(/^\/+/, '').toLowerCase();
  const nazev = f.split('/').pop()!;
  const najdi = (cesta: string) => obrazkyClanku.find((y) => y.toLowerCase() === cesta);
  const y = najdi(f) ?? najdi(`${slozka}/${f}`) ?? obrazkyClanku.find((z) => z.toLowerCase().startsWith(`${slozka}/`) && z.toLowerCase().endsWith(`/${nazev}`));
  if (!y) { console.warn(`[článek] obrázek nenalezen: ${x} (public/img/article/${slozka}/)`); return null; }
  return `/img/article/${y.split('/').map(encodeURIComponent).join('/')}`;
}

// Infografiky: TURNAJ_INFOGRAFIKA, HRISTE_INFOGRAFIKA a TOUR_INFOGRAFIKA = název souboru (i s cestou) z _aaa\\infografika\\{turnaj|hriste|tour}\\{rok},
// na webu WebP ve stejné podsložce public/img/infografika/. Rozhoduje název bez cesty, přípony a velikosti písmen; náhled je v nahled/.
const klicInfografiky = (f: string) => f.split(/[\\/]/).pop()!.replace(/\.(webp|jpe?g|png)$/i, '').toLowerCase();
function infografiky(druh: 'turnaj' | 'hriste' | 'tour') {
  const dir = join(process.cwd(), 'public/img/infografika', druh);
  const vse = existsSync(dir) ? (readdirSync(dir, { recursive: true }) as string[]).map((f) => f.replace(/\\/g, '/')).filter((f) => /\.(webp|jpe?g|png)$/i.test(f)) : [];
  const jeNahled = (f: string) => /(^|\/)nahled\//i.test(f);
  const url = (f: string) => `/img/infografika/${druh}/${f.split('/').map(encodeURIComponent).join('/')}`;
  const velke = vse.filter((f) => !jeNahled(f)).sort();
  const fotka = (f: string): Fotka => ({ src: url(f), nahled: url(vse.find((x) => jeNahled(x) && klicInfografiky(x) === klicInfografiky(f)) ?? f) });
  return { klice: velke.map(klicInfografiky), najdi(v: unknown): Fotka | null {
    if (jeZRedakce(v)) { const src = String(v).trim(); return { src, nahled: src }; }
    const chce = klicInfografiky(String(v ?? '').trim());
    if (!chce) return null;
    const f = velke.find((x) => klicInfografiky(x) === chce);
    if (!f) console.warn(`[${druh}] infografika nenalezena: ${v}`);
    return f ? fotka(f) : null;
  } };
}
const infografikyTurnaju = infografiky('turnaj'), infografikyHrist = infografiky('hriste'), infografikyTour = infografiky('tour');

// Názvy okruhů v popisku infografiky (v názvu souboru jsou bez diakritiky); neznámý okruh se ukáže tak, jak je v názvu souboru
const OKRUHY: Record<string, string> = { radecky: 'Radecký', deste: 'd’Este', river_meadows: 'River & Meadows', river_forest: 'River & Forest', forest_meadows: 'Forest & Meadows', a_b: 'A + B', b_c: 'B + C',
  zd: 'ZD', zk: 'ZK', svata_anna_jezirka: 'Svatá Anna + Jezírka', panorama_jezirka: 'Panorama + Jezírka' };
const nazevOkruhu = (k: string) => OKRUHY[k] ?? k.split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
/** Infografiky hřiště: první je z databáze. Resort má pro každý okruh soubor infgr_{datum}_{HŘIŠTĚ}_{OKRUH}, ostatní okruhy
 *  stejného data se přidají samy. */
function infografikyHriste(v: unknown, nazev: string): Infografika[] {
  const hlavni = infografikyHrist.najdi(v);
  if (!hlavni) return [];
  const klic = klicInfografiky(String(v)), zacatek = `${klic.match(/^infgr_[\d.]+_/)?.[0] ?? ''}${slugify(nazev).replace(/-/g, '_')}_`;
  if (!klic.startsWith(zacatek)) return [{ ...hlavni, okruh: null }];
  const dalsi = infografikyHrist.klice.filter((k) => k !== klic && k.startsWith(zacatek));
  return [klic, ...dalsi].map((k) => ({ ...infografikyHrist.najdi(k)!, okruh: nazevOkruhu(k.slice(zacatek.length)) }));
}

// Odkaz z DB: plná URL, adresa bez protokolu ("www.golftour.cz/…") nebo stránka tohoto webu ("/tour/2027/maxx/")
function odkaz(v: unknown): string | null {
  // vývojová adresa webu se zkrátí na cestu, aby odkaz fungoval i po přechodu na doménu golftour.cz
  const x = String(v ?? '').trim().replace(/^https?:\/\/golftour-web\.roman-sagner\.workers\.dev(?=[/?#]|$)\/?/i, '/');
  if (!x) return null;
  if (/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(x)) return x;
  if (/^[a-z][a-z\d+.-]*:(?!\d)/i.test(x)) { console.warn(`[odkaz] nepodporovaný odkaz: ${x}`); return null; }
  return /^[^/\s]+\.[a-z]{2,}([/:?#]|$)/i.test(x) ? `https://${x}` : `/${x}`;
}

// Stát hřiště: STAT (dříve COUNTRY) může být kód (CZ) i název (Česko)
const STATY: Record<string, string> = { CZ: 'Česko', SK: 'Slovensko', AT: 'Rakousko', DE: 'Německo', PL: 'Polsko', HU: 'Maďarsko', IT: 'Itálie', ES: 'Španělsko', PT: 'Portugalsko', HR: 'Chorvatsko', SI: 'Slovinsko', TR: 'Turecko', GR: 'Řecko', FR: 'Francie', GB: 'Velká Británie', IE: 'Irsko', CY: 'Kypr', MT: 'Malta', AE: 'SAE', MA: 'Maroko' };
function nazevStatu(v: unknown): string {
  const x = String(v ?? '').trim();
  if (!x) return 'Česko';
  return STATY[x.toUpperCase()] ?? (/^česk/i.test(x) ? 'Česko' : /^slovensk/i.test(x) ? 'Slovensko' : x);
}

// Sloupce tabulek ccgt_ mohou mít prefix podle tabulky (ccgt_TOUR: TOUR_NAZEV, ccgt_TURNAJ: TURNAJ_DATUM_OD, …).
// Web pracuje s krátkými názvy (NAZEV, DATUM_OD), proto se prefix při načtení odstraní; vlastní ID ({prefix}_ID)
// zůstává, cizí klíče (TURNAJ_TOUR_ID -> TOUR_ID) se zkrátí. Funguje i se starými názvy bez prefixu.
// SQL dotazy proto nepoužívají názvy sloupců: filtr FLAG a řazení se dělají až v kódu.
const PREJMENOVAT: Record<string, string> = { LETAK_FILE: 'LETAK' };
function bezPrefixu(prefix: string) {
  return (r: Record<string, unknown>): any => {
    const o: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(r)) {
      if (k === `${prefix}_ID` || !k.startsWith(`${prefix}_`)) { if (!(k in o)) o[k] = v; continue; }
      const kr = k.slice(prefix.length + 1);
      o[PREJMENOVAT[kr] ?? kr] = v;
    }
    return o;
  };
}
const jeY = (r: any) => String(r.FLAG ?? 'Y').trim().toUpperCase() === 'Y';
// Datum z DB jako "YYYY-MM-DD"; prázdné a nulové datum ("0000-00-00", staré turnaje bez DATUM_DO) = null
const datum = (v: unknown): string | null => {
  const x = v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? '').trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(x) && !x.startsWith('0000') && !x.endsWith('-00') ? x : null;
};
// Vícedenní akce mají často konec jen v názvu: "Valdobbiadene (Golf Itálie / 15.10.2027 - 21.10.2027)"
const konecZNazvu = (nazev: unknown): string | null => {
  const m = String(nazev ?? '').match(/\d{1,2}\.\s*\d{1,2}\.\s*\d{4}\s*[-–]\s*(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/);
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null;
};
// Cena 0 = neuvedena
const cena = (v: unknown) => { const n = Number(v); return v != null && v !== '' && Number.isFinite(n) && n > 0 ? n : null; };
// CAS je v DB text, např. "9:00 - 18:00" (časové okno) nebo "8:30"; START = první čas jako "09:00" (odpočet)
const casText = (v: unknown) => String(v ?? '').trim().replace(/\s*[-–]\s*/g, '–') || null;
const casStart = (v: unknown) => { const m = String(v ?? '').match(/(\d{1,2})[:.](\d{2})/); return m ? `${m[1].padStart(2, '0')}:${m[2]}` : null; };
// Soubor turnaje (startovka, obrázek obědu): v DB je cesta ze starého webu ("files/startovka/2026/A/x.pdf",
// "aaa/turnaj/obed/x.jpg") nebo jen název souboru. Na novém webu se hledá podle názvu souboru ve složce public/{slozka}/
// (soubory se kopírují z _aaa). Plná URL nebo cesta od kořene webu ("/…") se použije beze změny.
function soubor(v: unknown, slozka: string): string | null {
  const x = String(v ?? '').trim();
  if (!x) return null;
  if (/^(https?:\/\/|\/)/i.test(x)) return x;
  const f = x.split(/[\\/]/).pop()!;
  for (const y of [f, f.toLowerCase()]) if (existsSync(join(process.cwd(), 'public', slozka, y))) return `/${slozka}/${encodeURIComponent(y)}`;
  chybiSoubory.push(`${slozka}/${f}`);
  return null;
}
const chybiSoubory: string[] = [];
/** Text z DB jako odrážky (záložky turnaje): každý neprázdný řádek = jedna odrážka. Řádky z HTML se dělí i podle <br>,
 *  <p> a <li>; úvodní "-", "•" nebo "*" se odstraní. Tučné/odkazy uvnitř řádku zůstanou. */
export const naOdrazky = (v: unknown) => {
  const x = String(v ?? '').trim();
  if (!x) return '';
  const html = /<[a-z][\s\S]*>/i.test(x);
  const esc = (t: string) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
  const radky = (html ? x.replace(/<\/?(ul|ol)[^>]*>/gi, '').replace(/<br\s*\/?>|<\/p>|<\/li>|<\/div>/gi, '\n').replace(/<(p|li|div)(\s[^>]*)?>/gi, '') : esc(x))
    .split(/\r?\n/).map((r) => r.replace(/^\s*(?:[-–•*·]|&nbsp;)\s*/, '').trim()).filter((r) => r && r !== '&nbsp;');
  // řádek tvořený jen tučným textem (např. <strong>Polévka:</strong>) je mezinadpis, ne odrážka
  const nadpis = /^<(strong|b)>[\s\S]*<\/\1>\s*:?$/i;
  let out = '', ul = false;
  for (const r of radky) {
    if (nadpis.test(r)) { if (ul) { out += '</ul>'; ul = false; } out += `<p class="odrazky-nadpis">${r}</p>`; }
    else { if (!ul) { out += '<ul class="odrazky">'; ul = true; } out += `<li>${r}</li>`; }
  }
  return ul ? out + '</ul>' : out;
};
/** Text z DB jako HTML: HTML se použije beze změny, prostý text se rozdělí na odstavce podle prázdných řádků. */
export const naHtml = (v: unknown) => {
  const x = String(v ?? '').trim();
  if (!x) return '';
  if (/<[a-z][\s\S]*>/i.test(x)) return x;
  const esc = (t: string) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
  return x.split(/\r?\n\s*\r?\n/).map((p) => `<p>${esc(p.trim())}</p>`).join('');
};

/** Hlavní kategorie turnaje (EPIC A, MASTERS B, …). Vedlejší jsou BRUTTO STABLE, NETTO RÁNY, SENIOR MEN, LADIES a jejich varianty
 *  (starší ročníky: "STBL brutto", "0-54 brutto", "rány netto", "Na rány Netto"), hraje se v nich souběžně s hlavní kategorií.
 *  "Birdie A Netto" nebo "SUMMER A ( hcp < 15 ) - netto stable" jsou hlavní. */
export const jeHlavniKategorie = (nazev: string) => !/^[^\p{L}]*(netto|senior|ladies|na rány)|brutto|rány\s+netto/iu.test(nazev);
/** Jeden výsledek hráče za turnaj: z hlavní kategorie. Když je jich víc, má přednost kategorie s písmenem (Masters A před
 *  Epic Golf Tour), pak užší rozsah HCP před společnou kategorií 0–54. Turnaj bez hlavní kategorie: netto stableford, jinak první. */
export function hlavniVysledek(list: Vysledek[]): Vysledek {
  const hlavni = list.filter((v) => jeHlavniKategorie(v.KATEGORIE_NAZEV));
  const pismeno = (v: Vysledek) => /(^|[^\p{L}])[A-D](?![\p{L}\d])/u.test(v.KATEGORIE_NAZEV);
  const spolecna = (v: Vysledek) => /^\s*0\s*[-–]\s*54\s*$/.test(v.KATEGORIE_NAZEV);
  return hlavni.find(pismeno) ?? hlavni.find((v) => !spolecna(v)) ?? hlavni[0]
    ?? list.find((v) => /netto\s+(stbl|stable)/i.test(v.KATEGORIE_NAZEV)) ?? list[0];
}

/** Skóre k zobrazení: 0 na rány nebo bez pořadí (WD, DQ…) znamená nedohrané kolo */
export const skoreText = (v: Vysledek) => (v.SKORE == null || (!v.SKORE && (v.HRACI_SYSTEM !== 'Stableford' || !v.PORADI)) ? '–' : String(v.SKORE).replace('.', ','));
/** Pořadí k zobrazení: bez pořadí = hráč nedohrál (WD, DQ…), důvod je v KOLO1 */
export const poradiText = (v: Vysledek) => v.PORADI || v.KOLO1 || '–';

// Fotky hráčů: soubory v public/img/hrac/, který patří komu, říká ccgt_HRAC (HRAC_GOLFER_ID -> HRAC_FOTO); bez fotky default.jpg.
// Dokud tabulka ccgt_HRAC není nebo je prázdná, hledá se soubor podle názvu "{GOLFER_ID}-{jmeno}.jpg" (např. 5602-sagner-roman.jpg).
const HRAC_DIR = join(process.cwd(), 'public/img/hrac');
const fotkyHracu = existsSync(HRAC_DIR) ? readdirSync(HRAC_DIR).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)) : [];
const FOTO_DEFAULT = '/img/hrac/default.jpg';
function fotoSoubor(v: unknown): string | null {
  const f = String(v ?? '').trim().split(/[\\/]/).pop() ?? '';
  if (!f) return null;
  const x = fotkyHracu.find((y) => y === f) ?? fotkyHracu.find((y) => y.toLowerCase() === f.toLowerCase());
  if (!x) console.warn(`[hráč] fotka nenalezena: ${f}`);
  return x ? `/img/hrac/${encodeURIComponent(x)}` : null;
}
const fotoPodleNazvu = (id: number) => { const x = fotkyHracu.find((y) => y.startsWith(`${id}-`) || y.replace(/\.[^.]+$/, '') === String(id)); return x ? `/img/hrac/${encodeURIComponent(x)}` : null; };
// Jméno bez ohledu na pořadí, velikost písmen a diakritiku: "Roman Ságner" = "SÁGNER Roman"
const klicJmena = (s: string) => slugify(s).split('-').filter(Boolean).sort().join(' ');
// Příjmení je ve výsledcích verzálkami; iniciály ("J.") a zbytek jména zůstanou beze změny
export const bezVerzalek = (s: string) => s.replace(/\p{Lu}{2,}/gu, (w) => w[0] + w.slice(1).toLocaleLowerCase('cs'));
const prazdnyVitez = (s: unknown) => /^[-–—?.\s]*$/.test(String(s ?? ''));
const kladne = (v: unknown) => { const n = Number(v); return v != null && v !== '' && Number.isFinite(n) && n > 0 ? n : null; };

/** Kdy se začala číst databáze; redakce podle toho pozná, že je článek už na webu. */
export let nacteno = 0;
let cache: Promise<{ hriste: Hriste[]; tours: Tour[]; turnaje: Turnaj[]; vysledky: Vysledek[]; hraci: Hrac[]; souteze: Soutez[]; slidy: Slide[]; galerie: Galerie[]; partneri: Partner[]; rekordy: Rekord[]; odznaky: Druh[]; clanky: Clanek[] }> | undefined;

export function data() {
  return (cache ??= load());
}

async function load() {
  nacteno = Date.now();
  const env = import.meta.env;
  const conn = await mysql.createConnection({
    host: env.DB_HOST ?? process.env.DB_HOST,
    port: Number(env.DB_PORT ?? process.env.DB_PORT ?? 3306),
    user: env.DB_USER ?? process.env.DB_USER,
    password: env.DB_PASSWORD ?? process.env.DB_PASSWORD,
    database: env.DB_NAME ?? process.env.DB_NAME,
    charset: 'utf8mb4',
    dateStrings: true,
  });
  try {
    const [h0] = await conn.query('SELECT * FROM ccgt_HRISTE');
    const h = (h0 as any[]).map(bezPrefixu('HRISTE')).sort((a, b) => String(a.NAZEV ?? '').localeCompare(String(b.NAZEV ?? ''), 'cs'));
    // ccgt_TOUR: sloupce mají od 20.12.2026 prefix TOUR_ (TOUR_NAZEV, TOUR_ROK, …); filtr a řazení až po sjednocení názvů
    const [t] = await conn.query('SELECT * FROM ccgt_TOUR');
    const [z0] = await conn.query('SELECT * FROM ccgt_TURNAJ');
    // ccgt_TURNAJ_TOUR: vazba M:N turnaj–tour (turnaj může patřit do více tour); bez tabulky jen hlavní tour
    let vazby: any[] = [];
    try { const [v0] = await conn.query('SELECT * FROM ccgt_TURNAJ_TOUR'); vazby = (v0 as any[]).map(bezPrefixu('TURNAJ_TOUR')); }
    catch (e) { console.warn('[turnaj] tabulka ccgt_TURNAJ_TOUR není k dispozici, turnaje mají jen hlavní tour'); }
    const z = (z0 as any[]).map(bezPrefixu('TURNAJ')).filter(jeY)
      .map((r) => {
        const od = datum(r.DATUM_OD);
        const doo = datum(r.DATUM_DO) ?? konecZNazvu(r.NAZEV);
        return {
          ...r, DATUM_OD: od, DATUM_DO: doo && od && doo > od ? doo : null,
          TOUR_ID: Number(r.TOUR_ID) || null, HRISTE_ID: Number(r.HRISTE_ID) || null,
          CAS: casText(r.CAS), START: casStart(r.CAS),
          PRICE_FULL: cena(r.PRICE_FULL), PRICE_START: cena(r.PRICE_START), PRICE_KREDIT: cena(r.PRICE_KREDIT),
          STARTOVKA_FILE: soubor(r.STARTOVKA_FILE, 'turnaj/startovka'), STARTOVKA_IMG: soubor(r.STARTOVKA_IMG, 'turnaj/startovka'),
          OBED_IMG: soubor(r.OBED_IMG, 'turnaj/obed'),
          infografika: infografikyTurnaju.najdi(r.INFOGRAFIKA),
        };
      })
      .filter((r) => r.DATUM_OD)
      .sort((a, b) => String(a.DATUM_OD).localeCompare(String(b.DATUM_OD)));

    const hriste = await Promise.all((h as any[]).map(async (r): Promise<Hriste> => {
      const [lat, lng] = parseGps(r.GPS);
      const galerie = galerieHriste(r.GALLERY);
      return { ...r, slug: slugify(r.NAZEV), lat, lng, logo: logoHriste(r.LOGO_FILE ?? r.LOGO), galerie, foto: await hlavniFotka(galerie), infografiky: infografikyHriste(r.INFOGRAFIKA, r.NAZEV), stat: nazevStatu(r.STAT ?? r.COUNTRY), kratce: kratkyNazev(r.NAZEV) };
    }));
    const tours = await Promise.all((t as any[]).map(bezPrefixu('TOUR')).filter(jeY)
      .sort((a, b) => Number(b.ROK) - Number(a.ROK) || Number(a.SEQ ?? 0) - Number(b.SEQ ?? 0))
      .map(async (r): Promise<Tour> => {
      // kód tour z názvu ("MAXX Golf Tour 2026" -> "MAXX"); když název začíná "Golf Tour" (kód by byl prázdný),
      // použije se celý název bez roku, aby URL /tour/{rok}/{slug}/ nikdy neměla prázdný slug
      const nazev = String(r.NAZEV ?? '').trim();
      const bezRoku = nazev.replace(/\s*\b(19|20)\d{2}\b\s*/g, ' ').trim();
      const kod = nazev.replace(/\s*Golf Tour.*$/i, '').trim().replace(/\s*\b(19|20)\d{2}\b\s*/g, ' ').trim() || bezRoku || `Tour ${r.TOUR_ID}`;
      const slug = slugify(kod) || `tour-${r.TOUR_ID}`;
      const bg = barva(r.BG_COLOR) ?? BARVY[slug] ?? '#1E5A3F';
      const fg = barva(r.COLOR) ?? '#FFFFFF';
      // vítěz "---" / "-" / "?" = zatím neznámý
      const vitez = String(r.VITEZ ?? '').trim();
      return { ...r, LETAK: r.LETAK || r.LETAK_FILE || null, VITEZ: prazdnyVitez(vitez) ? null : vitez, vitez: null, kod, slug, url: `/tour/${r.ROK}/${slug}/`, bg, fg, skupina: (r.GROUP ?? '').trim() || kod, cover: coverTour(r.LOGO_FILE, r.ROK, kod), slider1: await sliderTour(r.SLIDER_1), slider2: await sliderTour(r.SLIDER_2), infografika: infografikyTour.najdi(r.INFOGRAFIKA) };
    }));
    const hById = new Map(hriste.map((x) => [x.HRISTE_ID, x]));
    const tById = new Map(tours.map((x) => [x.TOUR_ID, x]));
    // další tour turnaje z vazební tabulky (pořadí: hlavní, pak priorita skupin)
    const PRIORITA = ['MAXX', 'MASTERS', 'EPIC', 'BARCELO'];
    const prio = (x: Tour) => { const i = PRIORITA.indexOf(x.skupina.toUpperCase()); return i < 0 ? PRIORITA.length : i; };
    const dalsi = new Map<number, Set<number>>();
    // vazba s KALENDAR = N: turnaj se počítá do soutěží tour, ale není v jejím kalendáři ani na její stránce
    const jenSoutez = new Map<number, number[]>();
    for (const v of vazby) {
      const zid = Number(v.TURNAJ_ID), tid = Number(v.TOUR_ID);
      if (!zid || !tid) continue;
      if (String(v.KALENDAR ?? '').toUpperCase() === 'N') { jenSoutez.set(zid, [...(jenSoutez.get(zid) ?? []), tid]); continue; }
      if (!dalsi.has(zid)) dalsi.set(zid, new Set());
      dalsi.get(zid)!.add(tid);
    }
    const turnaje = (z as any[])
      .filter((r) => { if (!tById.has(r.TOUR_ID)) console.warn(`[turnaj ${r.TURNAJ_ID}] tour ${r.TOUR_ID} chybí nebo má FLAG N – turnaj se nezobrazí`); return tById.has(r.TOUR_ID); })
      .map((r): Turnaj => {
        const tour = tById.get(r.TOUR_ID)!;
        const hr = r.HRISTE_ID ? hById.get(r.HRISTE_ID) ?? null : null;
        if (r.HRISTE_ID && !hr) console.warn(`[turnaj ${r.TURNAJ_ID}] hřiště ${r.HRISTE_ID} není v ccgt_HRISTE`);
        const ostatni = [...(dalsi.get(r.TURNAJ_ID) ?? [])].filter((id) => id !== tour.TOUR_ID && tById.has(id)).map((id) => tById.get(id)!)
          .sort((a, b) => prio(a) - prio(b) || Number(a.SEQ ?? 0) - Number(b.SEQ ?? 0));
        const toury = [tour, ...ostatni];
        // číslo turnaje: GLOBAL_SEQ z vazby na hlavní tour (jinak z řádku HLAVNI = Y)
        const vz = vazby.filter((v) => Number(v.TURNAJ_ID) === r.TURNAJ_ID);
        const seq = kladne((vz.find((v) => Number(v.TOUR_ID) === tour.TOUR_ID) ?? vz.find((v) => String(v.HLAVNI).toUpperCase() === 'Y'))?.GLOBAL_SEQ);
        const vitez = String(r.VITEZ ?? '').trim();
        return { ...r, VITEZ: prazdnyVitez(vitez) ? null : vitez, VITEZ_BODY: kladne(r.VITEZ_BODY), HOUSKY: kladne(r.HOUSKY), KOLACKY: kladne(r.KOLACKY), cislo: seq, vitez: null, vitezAbsolutni: false, longest: [], nearest: [],
          tour, toury, tourIds: toury.map((x) => x.TOUR_ID), soutezTourIds: [...toury.map((x) => x.TOUR_ID), ...(jenSoutez.get(r.TURNAJ_ID) ?? [])], hriste: hr, url: `/turnaj/${r.TURNAJ_ID}-${slugify(`${tour.kod} ${hr?.NAZEV ?? ''} ${r.DATUM_OD}`)}/` };
      });
    if (chybiSoubory.length) console.warn(`[turnaj] ${chybiSoubory.length} souborů (startovky, obědy) není v public/, např. ${chybiSoubory.slice(0, 3).join(', ')}`);
    // výsledky turnajů (ccgt_VYSLEDKY); bez tabulky web funguje dál bez výsledků
    let v0: any[] = [];
    try { const [x] = await conn.query('SELECT * FROM ccgt_VYSLEDKY'); v0 = x as any[]; }
    catch { console.warn('[výsledky] tabulka ccgt_VYSLEDKY není k dispozici'); }
    const zById = new Map(turnaje.map((x) => [x.TURNAJ_ID, x]));
    const txt = (x: unknown) => { const y = String(x ?? '').trim(); return y || null; };
    const num = (x: unknown) => (x === null || x === undefined || String(x).trim() === '' ? null : Number(x));
    const radky = v0.map(bezPrefixu('VYSLEDKY'));
    // ručně doplněné výsledky nemají GOLFER_ID: doplní se z ostatních výsledků podle členského čísla, když sedí i jméno
    // (samotné číslo nestačí, např. "123" má víc hráčů)
    const klicClena = (r: any) => (txt(r.CLENSKE_CISLO) && txt(r.JMENO) ? `${txt(r.CLENSKE_CISLO)}|${klicJmena(String(r.JMENO))}` : null);
    const podleClena = new Map<string, Set<number>>();
    for (const r of radky) { const k = klicClena(r), id = Number(r.GOLFER_ID); if (k && id) { if (!podleClena.has(k)) podleClena.set(k, new Set()); podleClena.get(k)!.add(id); } }
    const golferId = (r: any): number | null => {
      if (Number(r.GOLFER_ID)) return Number(r.GOLFER_ID);
      const ids = podleClena.get(klicClena(r) ?? '');
      return ids?.size === 1 ? [...ids][0] : null;
    };
    const vysledky: Vysledek[] = radky
      .filter((r) => zById.has(Number(r.TURNAJ_ID)))
      .map((r) => {
        const gid = golferId(r);
        const jmeno = String(r.JMENO ?? '').trim();
        return {
          ...r, TURNAJ_ID: Number(r.TURNAJ_ID), KATEGORIE_ID: Number(r.KATEGORIE_ID), KATEGORIE_SEQ: num(r.KATEGORIE_SEQ), KATEGORIE_NAZEV: String(r.KATEGORIE_NAZEV ?? '').trim(),
          HRACI_SYSTEM: txt(r.HRACI_SYSTEM), HRA_S_HCP: txt(r.HRA_S_HCP), S_UPRAVOU_HCP: txt(r.S_UPRAVOU_HCP),
          PORADI: String(r.PORADI ?? '').trim(), PORADI_SORT: num(r.PORADI_SORT), JMENO: jmeno, GOLFER_ID: gid, KLUB: txt(r.KLUB), CLENSKE_CISLO: txt(r.CLENSKE_CISLO),
          HCP: num(r.HCP), KOLO1: txt(r.KOLO1), KOLO1_STBL_NETTO: num(r.KOLO1_STBL_NETTO), KOLO2: txt(r.KOLO2), KOLO3: txt(r.KOLO3), SKORE: num(r.SKORE), HCP_PO: num(r.HCP_PO), CGF_LINK: txt(r.CGF_LINK),
          hracUrl: gid ? `/hrac/${gid}-${slugify(jmeno) || 'hrac'}/` : null, turnaj: zById.get(Number(r.TURNAJ_ID))!,
        } as Vysledek;
      })
      .sort((a, b) => a.TURNAJ_ID - b.TURNAJ_ID || (a.KATEGORIE_SEQ ?? 0) - (b.KATEGORIE_SEQ ?? 0) || (a.PORADI_SORT ?? 9999) - (b.PORADI_SORT ?? 9999));
    // skóre karty (ccgt_SCORECARD); počty výkonů (birdie, bogey, …) se počítají z jamek, viz vykony.ts
    let k0: any[] = [];
    try { const [x] = await conn.query('SELECT * FROM ccgt_SCORECARD'); k0 = x as any[]; }
    catch { console.warn('[skóre karty] tabulka ccgt_SCORECARD není k dispozici'); }
    const karty = new Map<number, Skorekarta[]>();
    // vítězové turnaje ze skóre karet: ABS_VITEZ = 1, LONGEST = 1, NEAREST = vzdálenost od jamky v cm (0 = nevyhrál)
    const oceneni: { turnaj: Turnaj; r: any }[] = [];
    for (const r of k0.map(bezPrefixu('SCORECARD'))) {
      const turnaj = zById.get(Number(r.TURNAJ_ID)), gid = Number(r.GOLFER_ID);
      if (turnaj && (Number(r.ABS_VITEZ) === 1 || kladne(r.LONGEST) || kladne(r.NEAREST))) oceneni.push({ turnaj, r });
      if (!turnaj || !gid) continue;
      const jamky = (sada: string) => Array.from({ length: 18 }, (_, i) => num(r[`${sada}_${i + 1}`]));
      if (!karty.has(gid)) karty.set(gid, []);
      karty.get(gid)!.push({
        turnaj, ODPALISTE: txt(r.ODPALISTE), HCP_PRED: num(r.HCP_PRED), HCP_PO: num(r.HCP_PO), HRACI_HCP_PLNY: num(r.HRACI_HCP_PLNY), HRACI_HCP_TURNAJOVY: num(r.HRACI_HCP_TURNAJOVY), TYP_HRY: txt(r.TYP_HRY),
        par: jamky('PAR'), index: jamky('INDEX'), metry: jamky('DELKA'), rany: jamky('SKORE').map((x) => (x && x > 0 ? x : null)), // −1 = jamka bez výsledku
        netto: jamky('STBL'), brutto: jamky('BSTBL'), radek: r,
      });
    }
    for (const x of karty.values()) x.sort((a, b) => b.turnaj.DATUM_OD.localeCompare(a.turnaj.DATUM_OD));
    // hráči: údaje (klub, členské číslo, HCP po) z nejnovějšího turnaje
    const hm = new Map<number, Vysledek[]>();
    for (const v of vysledky) if (v.GOLFER_ID) { if (!hm.has(v.GOLFER_ID)) hm.set(v.GOLFER_ID, []); hm.get(v.GOLFER_ID)!.push(v); }
    // fotky hráčů (ccgt_HRAC); default.jpg = hráč vlastní fotku nemá
    let fotky: Map<number, string | null> | null = null;
    try {
      const [x] = await conn.query('SELECT HRAC_GOLFER_ID, HRAC_FOTO FROM ccgt_HRAC');
      if ((x as any[]).length) fotky = new Map((x as any[]).map((r) => { const f = fotoSoubor(r.HRAC_FOTO); return [Number(r.HRAC_GOLFER_ID), f === FOTO_DEFAULT ? null : f]; }));
    } catch { console.warn('[hráč] tabulka ccgt_HRAC není k dispozici, fotky se hledají podle názvu souboru'); }
    const fotoHrace = (id: number) => (fotky ? fotky.get(id) ?? null : fotoPodleNazvu(id));
    const hraci: Hrac[] = [...hm].map(([id, list]) => {
      list.sort((a, b) => b.turnaj.DATUM_OD.localeCompare(a.turnaj.DATUM_OD) || (a.KATEGORIE_SEQ ?? 0) - (b.KATEGORIE_SEQ ?? 0));
      const p = list[0];
      return { GOLFER_ID: id, jmeno: p.JMENO, prijmeniJmeno: bezVerzalek(p.JMENO), foto: fotoHrace(id), klub: p.KLUB, clenske: p.CLENSKE_CISLO, hcp: p.HCP_PO ?? p.HCP, url: p.hracUrl!, vysledky: list, karty: karty.get(id) ?? [] };
    });
    // vítězové turnajů, tour a soutěží: hráč podle VITEZ_GOLFER_ID. Když není vyplněné, hledá se podle jména (pořadí jména nehraje roli),
    // přednostně z výsledků daného turnaje / tour. Fotka je z ccgt_HRAC, jinak default.jpg.
    // VITEZ_FOTO je starý sloupec určený ke smazání: do té doby číslo na jeho začátku rozlišuje jmenovce a určuje fotku vítěze mimo výsledky.
    const hById2 = new Map(hraci.map((x) => [x.GOLFER_ID, x]));
    const podleJmena = new Map<string, Hrac[]>();
    for (const x of hraci) { const k = klicJmena(x.jmeno); if (!podleJmena.has(k)) podleJmena.set(k, []); podleJmena.get(k)!.push(x); }
    const najdiVitez = (jmeno: string | null, golferId: unknown, fotoDb: unknown, hraliTu: (x: Hrac) => boolean, hraliRok?: (x: Hrac) => boolean): Vitez | null => {
      if (!jmeno) return null;
      const id = kladne(golferId);
      if (id) return { jmeno, url: hById2.get(id)?.url ?? null, foto: fotoHrace(id) ?? FOTO_DEFAULT };
      const idZFotky = Number(String(fotoDb ?? '').match(/^\s*(\d+)-/)?.[1]) || 0;
      const kandidati = podleJmena.get(klicJmena(jmeno)) ?? [];
      let tu = kandidati.filter(hraliTu);
      // jmenovci a žádný nemá výsledek přímo v této tour: rozhodne, kdo z nich hrál v jejím ročníku
      if (!tu.length && kandidati.length > 1 && hraliRok) tu = kandidati.filter(hraliRok);
      const hrac = hById2.get(idZFotky) ?? (tu.length === 1 ? tu[0] : tu.length === 0 && kandidati.length === 1 ? kandidati[0] : null);
      return { jmeno, url: hrac?.url ?? null, foto: (hrac && fotky ? fotoHrace(hrac.GOLFER_ID) : fotoSoubor(fotoDb) ?? (hrac ? fotoHrace(hrac.GOLFER_ID) : null)) ?? FOTO_DEFAULT };
    };
    // absolutní vítěz: TURNAJ_VITEZ, a když chybí, hráč s ABS_VITEZ = 1 na skóre kartě
    const absolutni = new Map<number, string>();
    for (const { turnaj, r } of oceneni) {
      const jmeno = bezVerzalek(String(r.JMENO ?? '').trim());
      if (!jmeno) continue;
      const v = { jmeno, foto: fotoHrace(Number(r.GOLFER_ID)) ?? FOTO_DEFAULT, url: hById2.get(Number(r.GOLFER_ID))?.url ?? null, pohlavi: txt(r.POHLAVI) };
      if (Number(r.ABS_VITEZ) === 1) absolutni.set(turnaj.TURNAJ_ID, jmeno);
      if (kladne(r.LONGEST)) turnaj.longest.push({ ...v, cm: null });
      if (kladne(r.NEAREST)) turnaj.nearest.push({ ...v, cm: kladne(r.NEAREST) });
    }
    for (const z of turnaje) {
      z.longest.sort((a, b) => (a.pohlavi ?? '').localeCompare(b.pohlavi ?? '', 'cs'));
      z.nearest.sort((a, b) => a.cm! - b.cm!);
      const abs = absolutni.get(z.TURNAJ_ID);
      if (abs && z.VITEZ && klicJmena(abs) !== klicJmena(z.VITEZ)) console.warn(`[turnaj ${z.TURNAJ_ID}] TURNAJ_VITEZ (${z.VITEZ}) nesouhlasí s absolutním vítězem na skóre kartě (${abs})`);
      z.VITEZ ??= abs ?? null;
      z.vitezAbsolutni = !!z.VITEZ && !z.VITEZ.includes(',') && (!!abs || !!z.VITEZ_BODY);
    }
    for (const z of turnaje) z.vitez = najdiVitez(z.VITEZ, z.VITEZ_GOLFER_ID, z.VITEZ_FOTO, (x) => x.vysledky.some((v) => v.TURNAJ_ID === z.TURNAJ_ID));
    for (const t of tours) t.vitez = najdiVitez(t.VITEZ, t.VITEZ_GOLFER_ID, t.VITEZ_FOTO, (x) => x.vysledky.some((v) => v.turnaj.tourIds.includes(t.TOUR_ID)), (x) => x.vysledky.some((v) => rokDatumu(v.turnaj.DATUM_OD) === Number(t.ROK)));
    // soutěže (ccgt_SOUTEZ); bez tabulky web funguje dál bez soutěží
    let s0: any[] = [];
    try { const [x] = await conn.query('SELECT * FROM ccgt_SOUTEZ'); s0 = x as any[]; }
    catch { console.warn('[soutěž] tabulka ccgt_SOUTEZ není k dispozici'); }
    const souteze = s0.map(bezPrefixu('SOUTEZ')).filter(jeY).sort((a, b) => Number(b.ROK) - Number(a.ROK) || Number(a.SOUTEZ_ID) - Number(b.SOUTEZ_ID)).map((r): Soutez => {
      const ids = String(r.TOUR_IDS ?? '').split(/[,;\s]+/).map(Number).filter(Boolean);
      const toury = ids.flatMap((id) => tById.get(id) ?? []);
      const nazev1 = String(r.NAZEV ?? '').trim() || `Soutěž ${r.SOUTEZ_ID}`, nazev2 = txt(r.NAZEV_2);
      const nazev = [nazev1, nazev2].filter(Boolean).join(' ');
      const [bg, bg2, fg] = String(r.COLORS ?? '').split(';').map(barva);
      const hlavni = bg ?? toury[0]?.bg ?? '#1E5A3F';
      // za vzorcem může být slovy pravidlo pro shodu bodů
      const [funkce, shoda = ''] = rozdelFunkci(r.FUNKCE);
      if (shoda && !/hcp|handicap/i.test(shoda)) console.warn(`[soutěž ${r.SOUTEZ_ID}] pravidlo pro shodu bodů neznám: ${shoda}`);
      // vítěz jen s GOLFER_ID (bez jména) dostane jméno ze seznamu hráčů
      const vitez = prazdnyVitez(r.VITEZ) ? hById2.get(Number(r.VITEZ_GOLFER_ID))?.prijmeniJmeno ?? '' : String(r.VITEZ).trim();
      const slug = slugify(nazev.replace(/\b(19|20)\d{2}\b/g, ' ')) || `soutez-${r.SOUTEZ_ID}`;
      const rok = Number(r.ROK) || toury[0]?.ROK || 0;
      return {
        SOUTEZ_ID: Number(r.SOUTEZ_ID), NAZEV: nazev, nazev1, nazev2, ROK: rok, POPIS: txt(r.POPIS), FUNKCE: txt(funkce), shodaHcp: /hcp|handicap/i.test(shoda) ? (/sestup/i.test(shoda) ? 'DESC' : 'ASC') : null, SORT: txt(r.SORT), SLOUPCE: txt(r.SLOUPCE), TOP_N: kladne(r.TOP_N) ?? 0, POCET_CEN: kladne(r.POCET_CEN) ?? 0, CENA: txt(r.CENA),
        slug, url: `/soutez/${rok}/${slug}/`, cover: obrazek(r.LOGO) ?? toury[0]?.cover ?? null, slider: obrazek(r.SLIDER), bg: hlavni, bg2: bg2 ?? hlavni, fg: fg ?? textNa(hlavni),
        toury, turnaje: turnaje.filter((t) => t.soutezTourIds.some((id) => ids.includes(id))),
        vitez: prazdnyVitez(vitez) ? null : najdiVitez(vitez, r.VITEZ_GOLFER_ID, r.VITEZ_FOTO, (x) => x.vysledky.some((v) => v.turnaj.soutezTourIds.some((id) => ids.includes(id)))),
      };
    });
    // dvě soutěže se stejným názvem v roce: druhá dostane do adresy ID
    const adresy = new Set<string>();
    for (const x of souteze) { if (adresy.has(x.url)) { x.slug += `-${x.SOUTEZ_ID}`; x.url = `/soutez/${x.ROK}/${x.slug}/`; } adresy.add(x.url); }
    // slider na homepage (ccgt_SLIDER): jen FLAG = Y, vzestupně podle SEQ; bez tabulky má homepage původní záhlaví
    let sl0: any[] = [];
    try { const [x] = await conn.query('SELECT * FROM ccgt_SLIDER'); sl0 = x as any[]; }
    catch { console.warn('[slider] tabulka ccgt_SLIDER není k dispozici'); }
    const slidy = sl0.map(bezPrefixu('SLIDER')).filter(jeY).sort((a, b) => Number(a.SEQ) - Number(b.SEQ) || Number(a.SLIDER_ID) - Number(b.SLIDER_ID)).flatMap((r): Slide[] => {
      let soubor = String(r.FILE ?? '').trim().replace(/\\/g, '/');
      const jeVideo = /\.mp4$/i.test(soubor);
      const texty = { SLIDER_ID: Number(r.SLIDER_ID), nadpis1: txt(r.NADPIS_1), nadpis2: txt(r.NADPIS_2), link: odkaz(r.LINK), button: txt(r.BUTTON) };
      // soubor nahraný v redakci (R2); snímek videa se nahrává vždy spolu s ním
      if (/^\/foto\/slider\/[\w.-]+$/.test(soubor)) return [{ ...texty, obrazek: jeVideo ? soubor.replace(/\.mp4$/i, '.jpg') : soubor, video: jeVideo ? soubor : null }];
      // videa leží v podsložce video/, v tabulce ale někdy chybí (slider/2027/x.mp4 -> slider/2027/video/x.mp4)
      const vPodslozce = soubor.replace(/([^/]+)$/, 'video/$1');
      if (jeVideo && !existsSync(join(process.cwd(), 'public/img', soubor)) && existsSync(join(process.cwd(), 'public/img', vPodslozce))) soubor = vPodslozce;
      const video = jeVideo ? obrazek(soubor) : null;
      const obr = obrazek(jeVideo ? soubor.replace(/\.mp4$/i, '.jpg') : soubor);
      return video || (obr && !jeVideo) ? [{ ...texty, obrazek: obr, video }] : [];
    });
    // partneři tour (ccgt_PARTNER): jen FLAG = Y; bez tabulky web funguje dál bez partnerů
    let pa0: any[] = [];
    try { const [x] = await conn.query('SELECT * FROM ccgt_PARTNER'); pa0 = x as any[]; }
    catch { console.warn('[partner] tabulka ccgt_PARTNER není k dispozici'); }
    const partneri = pa0.map(bezPrefixu('PART')).filter((r) => jeY(r) && txt(r.NAZEV))
      .sort((a, b) => Number(a.TYP) - Number(b.TYP) || Number(b.KREDIT ?? 0) - Number(a.KREDIT ?? 0) || Number(a.PART_ID) - Number(b.PART_ID))
      .map((r): Partner => {
        const soubor = txt(r.LOGO_FILE)?.split(/[\\/]/).pop();
        return { PART_ID: Number(r.PART_ID), nazev: txt(r.NAZEV)!, typ: Number(r.TYP), tourIds: (String(r.TOUR_IDS ?? '').match(/\d+/g) ?? []).map(Number), logo: soubor ? obrazek(`partner/logo/${soubor}`) : null, web: odkaz(r.WEB) };
      });
    // sledované rekordy (ccgt_REKORD); bez tabulky web funguje dál, stránka Rekordy jen není v menu
    let r0: any[] = [];
    try { const [x] = await conn.query('SELECT * FROM ccgt_REKORD'); r0 = x as any[]; }
    catch { console.warn('[rekordy] tabulka ccgt_REKORD není k dispozici'); }
    const rekordy = r0.map(bezPrefixu('REK')).filter((r) => jeY(r) && txt(r.NAZEV)).sort((a, b) => Number(a.SEQ) - Number(b.SEQ) || Number(a.REK_ID) - Number(b.REK_ID))
      .map((r): Rekord => ({ REK_ID: Number(r.REK_ID), NAZEV: txt(r.NAZEV)!, POPIS: txt(r.POPIS), FUNKCE: txt(r.FUNKCE) ?? '', ORDER: txt(r.ORDER) ?? '', FILTR: txt(r.FILTR) ?? '' }));
    // odznaky hráčů (ccgt_ODZNAK); bez tabulky platí výchozí hranice z odznakyDruhy.ts. Neznámé ID nebo chybné hranice = odznak se vynechá
    let odznaky = DRUHY;
    try {
      const [x] = await conn.query('SELECT * FROM ccgt_ODZNAK');
      odznaky = (x as any[]).map(bezPrefixu('ODZ')).filter(jeY).sort((a, b) => Number(a.SEQ) - Number(b.SEQ) || Number(a.ODZ_ID) - Number(b.ODZ_ID)).flatMap((r): Druh[] => {
        const zna = DRUHY.find((d) => d.id === Number(r.ODZ_ID)), prahy = [r.BRONZ, r.STRIBRO, r.GOLD, r.DIAMANT].map(num);
        const chyba = zna ? chybaHranic(prahy, zna.pod) : 'web ho neumí spočítat';
        if (!zna || chyba) { console.warn(`[odznak ${r.ODZ_ID}] nezobrazí se: ${chyba}`); return []; }
        return [{ ...zna, nazev: txt(r.NAZEV) ?? zna.nazev, popis: txt(r.POPIS) ?? '', prahy }];
      });
    } catch { console.warn('[odznaky] tabulka ccgt_ODZNAK není k dispozici, platí výchozí hranice'); }
    // články (ccgt_CLANEK): jen FLAG = Y, od nejnovějšího; článek s datem v budoucnu čeká, web pro něj znovu sestaví Worker (src/redakce/api.ts, naplanovane); bez tabulky nejsou v menu ani na homepage
    let c0: any[] = [];
    try { const [x] = await conn.query('SELECT * FROM ccgt_CLANEK'); c0 = x as any[]; }
    catch { console.warn('[článek] tabulka ccgt_CLANEK není k dispozici'); }
    const ted = ceskyCas(nacteno);
    const clanky = c0.map(bezPrefixu('CLANEK')).filter((r) => jeY(r) && txt(r.NADPIS) && !ceka(datum(r.DATUM) && String(r.DATUM), ted)).map((r): Clanek => ({
      CLANEK_ID: Number(r.CLANEK_ID), datum: datum(r.DATUM) && String(r.DATUM), autor: txt(r.AUTOR), kategorie: txt(r.KATEGORIE), nadpis: txt(r.NADPIS)!, body: txt(r.BODY),
      // "#MAXX #MASTERS" i "maxx, masters"
      tagy: String(r.TAGS ?? '').split(/[#,;|\n]+/).map((x) => x.trim()).filter(Boolean),
      intro: obrazekClanku(r.INTRO_IMG, 'intro'), full: obrazekClanku(r.FULL_IMG, 'full'), metaDesc: txt(r.META_DESC), keywords: txt(r.KEYWORDS),
      // bez sloupců ze skriptu db/61_clanek_zobrazeni.sql se ukazuje vše
      vPrehledu: r.FEATURED !== 'N', ukaz: { datum: r.SHOW_DATUM !== 'N', autor: r.SHOW_AUTOR !== 'N', fb: r.SHOW_FB !== 'N', odkaz: r.SHOW_ODKAZ !== 'N', kategorie: r.SHOW_KATEGORIE !== 'N', tagy: r.SHOW_TAGS !== 'N' },
      url: `/clanky/${`${r.CLANEK_ID}-${slugify(txt(r.NADPIS)!).slice(0, 80)}`.replace(/-+$/, '')}/`,
    })).sort((a, b) => (b.datum ?? '').localeCompare(a.datum ?? '') || b.CLANEK_ID - a.CLANEK_ID);
    // fotogalerie turnajů (ccgt_GALLERY) a fotografové (ccgt_LOOKUP); bez tabulek web funguje dál bez galerií
    let g0: any[] = [], l0: any[] = [];
    try { const [x] = await conn.query('SELECT * FROM ccgt_GALLERY'); g0 = x as any[]; }
    catch { console.warn('[galerie] tabulka ccgt_GALLERY není k dispozici'); }
    try { const [x] = await conn.query('SELECT * FROM ccgt_LOOKUP'); l0 = x as any[]; }
    catch { console.warn('[galerie] tabulka ccgt_LOOKUP není k dispozici'); }
    const chybiFotograf = new Set<number>();
    const fotografove = new Map<number, Fotograf>();
    for (const r of l0.map(bezPrefixu('LU')).filter(jeY)) {
      if (String(r.TYPE ?? '').trim().toLowerCase() !== 'foto' || !kladne(r.NUM1)) continue;
      // "-" = nevyplněno
      const pole = (v: unknown) => (/^[-–—\s]*$/.test(String(v ?? '')) ? null : txt(v));
      const f = { jmeno: pole(r.TXT1), udaje: [r.TXT2, r.TXT3, r.TEXT1].map(pole).filter((x) => x !== null) };
      if (f.jmeno || f.udaje.length) fotografove.set(Number(r.NUM1), f);
    }
    const galerie = g0.map(bezPrefixu('GAL')).filter(jeY).flatMap((r): Galerie[] => {
      const turnaj = zById.get(Number(r.TURNAJ_ID)) ?? null;
      const tour = tById.get(Number(r.TOUR_ID)) ?? turnaj?.tour;
      const den = datum(r.DATUM) ?? turnaj?.DATUM_OD;
      const f = galerieTurnaje(r.ADRESAR);
      if (!tour || !den || !f) { console.warn(`[galerie ${r.GAL_ID}] nezobrazí se: ${!tour ? `tour ${r.TOUR_ID} není k dispozici` : !den ? 'chybí datum' : `složka bez fotek (${r.ADRESAR})`}`); return []; }
      const nadpis = txt(r.NADPIS) ?? 'Fotogalerie';
      const nazev = turnaj ? nazevTurnaje(turnaj) : nadpis;
      const fotograf = fotografove.get(Number(r.FOTO_ID)) ?? null;
      if (kladne(r.FOTO_ID) && !fotograf) chybiFotograf.add(Number(r.FOTO_ID));
      return [{ GAL_ID: Number(r.GAL_ID), nadpis, datum: den, rok: rokDatumu(den), tour, turnaj, nazev, hriste: turnaj?.hriste ?? null, fotky: f.fotky, celkem: f.celkem, cover: turnaj?.hriste?.foto ?? f.uvodni, fotograf,
        url: `/galerie/${r.GAL_ID}-${slugify(`${tour.kod} ${turnaj?.hriste?.NAZEV ?? ''} ${den}`)}/` }];
    }).sort((a, b) => b.datum.localeCompare(a.datum) || b.GAL_ID - a.GAL_ID);
    if (chybiFotograf.size) console.warn(`[galerie] fotograf není v ccgt_LOOKUP (LU_TYPE = foto): LU_NUM1 = ${[...chybiFotograf].join(', ')}`);
    return { hriste, tours, turnaje, vysledky, hraci, souteze, slidy, galerie, partneri, rekordy, odznaky, clanky };
  } finally {
    await conn.end();
  }
}

// ---------- formátování ----------
const MES = ['ledna', 'února', 'března', 'dubna', 'května', 'června', 'července', 'srpna', 'září', 'října', 'listopadu', 'prosince'];
const MES_KRATKE = ['LED', 'ÚNO', 'BŘE', 'DUB', 'KVĚ', 'ČER', 'ČVC', 'SRP', 'ZÁŘ', 'ŘÍJ', 'LIS', 'PRO'];
const DNY = ['neděle', 'pondělí', 'úterý', 'středa', 'čtvrtek', 'pátek', 'sobota'];
const d = (s: string) => new Date(`${s}T12:00:00Z`);

export const datumDlouhe = (s: string) => { const x = d(s); return `${DNY[x.getUTCDay()]} ${x.getUTCDate()}. ${MES[x.getUTCMonth()]} ${x.getUTCFullYear()}`; };
export const datumKratke = (s: string) => { const x = d(s); return `${x.getUTCDate()}. ${x.getUTCMonth() + 1}. ${x.getUTCFullYear()}`; };
/** Termín s rokem: "15. 5. 2027", "6.–7. 8. 2027", "29. 1.–5. 2. 2027", přes rok "30. 12. 2026–2. 1. 2027" */
export const terminTurnaje = (t: Turnaj) => {
  if (!t.DATUM_DO) return datumKratke(t.DATUM_OD);
  const a = d(t.DATUM_OD), b = d(t.DATUM_DO);
  if (a.getUTCFullYear() !== b.getUTCFullYear()) return `${datumKratke(t.DATUM_OD)}–${datumKratke(t.DATUM_DO)}`;
  if (a.getUTCMonth() !== b.getUTCMonth()) return `${a.getUTCDate()}. ${a.getUTCMonth() + 1}.–${datumKratke(t.DATUM_DO)}`;
  return `${a.getUTCDate()}.–${datumKratke(t.DATUM_DO)}`;
};
const DNY_KRATKE = ['ne', 'po', 'út', 'st', 'čt', 'pá', 'so'];
/** Den v týdnu: "čtvrtek" (kratce: "čt"), vícedenní turnaj "ne–po". */
export const denTurnaje = (t: Turnaj, kratce = false) => {
  const a = d(t.DATUM_OD).getUTCDay();
  if (t.DATUM_DO) return `${DNY_KRATKE[a]}–${DNY_KRATKE[d(t.DATUM_DO).getUTCDay()]}`;
  return (kratce ? DNY_KRATKE : DNY)[a];
};
export const den = (s: string) => d(s).getUTCDate();
export const mesicZkratka = (s: string) => MES_KRATKE[d(s).getUTCMonth()];
export const denMesic = (s: string) => { const x = d(s); return `${x.getUTCDate()}.${x.getUTCMonth() + 1}.`; };
/** Termín bez roku: "6.8.", vícedenní "6.–7.8." nebo "30.8.–1.9." */
export const terminBezRoku = (od: string, doo: string | null) => {
  if (!doo || doo === od) return denMesic(od);
  return d(od).getUTCMonth() === d(doo).getUTCMonth() ? `${den(od)}.–${denMesic(doo)}` : `${denMesic(od)}–${denMesic(doo)}`;
};
export const rokDatumu = (s: string) => d(s).getUTCFullYear();
export const mesicKratky = (s: string) => `${MES_KRATKE[d(s).getUTCMonth()]} ${d(s).getUTCFullYear()}`;
export const mesicRok = (s: string) => { const x = d(s); return `${['Leden', 'Únor', 'Březen', 'Duben', 'Květen', 'Červen', 'Červenec', 'Srpen', 'Září', 'Říjen', 'Listopad', 'Prosinec'][x.getUTCMonth()]} ${x.getUTCFullYear()}`; };
/** 1 fotka, 2 fotky, 5 fotek */
export const pocetFotek = (n: number) => `${n} ${n === 1 ? 'fotka' : n >= 2 && n <= 4 ? 'fotky' : 'fotek'}`;
/** Čas turnaje k zobrazení: "start 8:30" nebo časové okno "9:00–18:00". */
export const casTurnaje = (t: Turnaj) => (!t.CAS ? null : t.CAS.includes('–') ? t.CAS : `start ${t.CAS}`);
/** Prostý text z HTML (popisky, meta description). */
export const bezHtml = (s: string | null) => (s ? s.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim() || null : null);
export const kc = (n: number | null) => (n == null ? null : `${n.toLocaleString('cs-CZ')} Kč`);
export const dnes = () => (process.env.GT_TODAY ?? new Date().toISOString().slice(0, 10));

const BARVY: Record<string, string> = { maxx: '#0E2A1F', masters: '#1F4E8C', epic: '#6B2E83', barcelo: '#D9692B' };
export const barvaTour = (t: Tour) => t.bg;
/** Název turnaje k zobrazení: NAZEV z DB, jinak "MAXX Golf Tour 2026 (Konopiště / 15.4.2026)". */
export const nazevTurnaje = (t: Turnaj) => t.NAZEV?.trim() || `${t.tour.NAZEV} (${t.hriste?.kratce ?? ''} / ${datumBezMezer(t.DATUM_OD)})`;
export const datumBezMezer = (s: string) => { const x = d(s); return `${x.getUTCDate()}.${x.getUTCMonth() + 1}.${x.getUTCFullYear()}`; };
