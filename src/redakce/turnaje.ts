// Redakce, sekce Turnaje (ccgt_TURNAJ, zařazení do tour v ccgt_TURNAJ_TOUR): přehled podle roku a úprava. Server je v tourApi.ts.
import { kratkyNazev } from '../lib/nazvy';
import { $, api, bezDiakritiky, pole, pridejSekci, text, zprava } from './spolecne';
import { detail, el, formular, radekSeznamu, type Blok, type Formular, type Radek, type Skupina } from './formular';

type Vazba = { tour: number; kalendar: boolean };
interface Nabidky { sloupce: Record<string, number>; jenSoutez: boolean; tour: Radek[]; hriste: Radek[]; galerie: Radek[]; }
const S = (v: unknown) => String(v ?? '').trim();
let nabidky: Nabidky, turnaje: Radek[] = [], vTour = new Map<number, number[]>();
let f: Formular | null = null;
const tourId = (id: unknown) => nabidky.tour.find((t) => t.ID === Number(id));
const hristeId = (id: unknown) => nabidky.hriste.find((h) => h.ID === Number(id));

// ---- termín a název ----
const cz = (d: string) => d.split('-').reverse().map(Number).join('.');
const termin = (od: string, konec: string) => `${cz(od)}${konec > od ? ` - ${cz(konec)}` : ''}`;
const TERMIN = /(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})(?:\s*[-–]\s*(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4}))?/;
/** Konec vícedenní akce bývá jen v názvu ("… / 15.10.2027 - 21.10.2027"). */
function konecZNazvu(nazev: string): string {
  const m = nazev.match(TERMIN);
  return m?.[6] ? `${m[6]}-${m[5].padStart(2, '0')}-${m[4].padStart(2, '0')}` : '';
}
const nazevTour = (id: unknown) => S(tourId(id)?.NAZEV).replace('GOLF TOUR', 'Golf Tour');
const nazevHriste = (id: unknown) => kratkyNazev(S(hristeId(id)?.NAZEV));
/** Počet dní do konce vícedenní akce; při posunu začátku se konec posune s ním. */
let trvani = 0;
const den = (d: string) => Date.parse(`${d}T00:00:00Z`) / 864e5;
const zmerTrvani = () => { const n = den(f!.cti('DATUM_DO')) - den(f!.cti('DATUM_OD')); trvani = n > 0 ? n : 0; };
/** Z čeho je název složený; při změně tour, hřiště nebo data se v něm vymění jen odpovídající část. */
let casti = { tour: '', hriste: '', termin: '' };
const novyCasti = () => ({ tour: nazevTour(f!.cti('TOUR_ID')), hriste: nazevHriste(f!.cti('HRISTE_ID')), termin: f!.cti('DATUM_OD') ? termin(f!.cti('DATUM_OD'), f!.cti('DATUM_DO')) : '' });
function upravNazev() {
  const nove = novyCasti();
  let n = f!.cti('NAZEV');
  if (!n) n = nove.tour && nove.termin ? `${nove.tour} (${[nove.hriste, nove.termin].filter(Boolean).join(' / ')})` : '';
  else {
    const vymen = (stare: string, za: string) => { const i = stare && za ? n.toLocaleLowerCase('cs').indexOf(stare.toLocaleLowerCase('cs')) : -1; if (i >= 0) n = n.slice(0, i) + za + n.slice(i + stare.length); };
    if (nove.tour !== casti.tour) vymen(casti.tour, nove.tour);
    if (nove.hriste !== casti.hriste) vymen(casti.hriste, nove.hriste);
    if (nove.termin && nove.termin !== casti.termin) n = n.replace(TERMIN, nove.termin);
  }
  casti = { tour: nove.tour || casti.tour, hriste: nove.hriste || casti.hriste, termin: nove.termin || casti.termin };
  if (n !== f!.cti('NAZEV')) f!.nastav('NAZEV', n);
}

// ---- další tour turnaje ----
let vazby: Vazba[] = [], puvodniVazby = '';
const dalsiTour = el('fieldset', 'red-pole red-volby siroke');
const hlavniTour = () => Number(f!.cti('TOUR_ID'));
/** Hlavní tour se ukládá zvlášť, v seznamu dalších tour není. */
const otisk = () => vazby.filter((v) => v.tour !== hlavniTour()).map((v) => `${v.tour}${v.kalendar}`).sort().join();
function kresliVazby() {
  const hlavni = hlavniTour(), rok = tourId(hlavni)?.ROK;
  const vyber = nabidky.tour.filter((t) => t.ID !== hlavni && ((rok && t.ROK === rok && t.FLAG === 'Y') || vazby.some((v) => v.tour === t.ID)));
  const popis = el('legend', '', 'Turnaj patří i do dalších tour'), tip = el('small', '', nabidky.jenSoutez ? 'Volba „jen do soutěží“ turnaj započítá do žebříčků, ale v kalendáři té tour nebude.' : '');
  dalsiTour.replaceChildren(popis, ...vyber.map((t) => {
    const radek = el('div', 'red-dalsi-tour'), l = el('label'), e = el('input'), v = vazby.find((x) => x.tour === t.ID);
    e.type = 'checkbox'; e.checked = !!v; l.append(e, S(t.NAZEV));
    e.onchange = () => { vazby = e.checked ? [...vazby, { tour: t.ID!, kalendar: true }] : vazby.filter((x) => x.tour !== t.ID); okno.zmena(); kresliVazby(); [...dalsiTour.querySelectorAll('input')][vyber.indexOf(t)]?.focus(); };
    radek.append(l);
    if (v && nabidky.jenSoutez) {
      const s = el('select'); s.append(new Option('v kalendáři i soutěžích', 'Y'), new Option('jen do soutěží', 'N')); s.value = v.kalendar ? 'Y' : 'N'; s.setAttribute('aria-label', `Zařazení do ${S(t.NAZEV)}`);
      s.onchange = () => { v.kalendar = s.value === 'Y'; okno.zmena(); };
      radek.append(s);
    }
    return radek;
  }), ...(vyber.length ? [tip] : [el('small', '', hlavni ? 'V tomto roce žádná další tour není.' : 'Nejdřív vyber hlavní tour.')]));
}

// ---- formulář ----
const podleRoku = (): Skupina[] => {
  const s = new Map<string, [string, string][]>();
  for (const t of nabidky.tour) { const r = S(t.ROK); if (!s.has(r)) s.set(r, []); s.get(r)!.push([String(t.ID), `${S(t.NAZEV)}${t.FLAG === 'Y' ? '' : ' (vypnutá)'}`]); }
  return [...s];
};
const BLOKY: Blok[] = [
  { nadpis: 'Základní údaje', pole: [
    { k: 'FLAG', n: 'Zobrazit na webu', typ: 'stav', siroke: true },
    { k: 'TOUR_ID', n: 'Hlavní tour', typ: 'vyber', volby: podleRoku },
    { k: 'HRISTE_ID', n: 'Hřiště', typ: 'vyber', prazdna: 'Zatím neurčené', volby: () => [['', nabidky.hriste.filter((h) => h.FLAG === 'Y').sort((a, b) => S(a.NAZEV).localeCompare(S(b.NAZEV), 'cs')).map((h) => [String(h.ID), S(h.NAZEV)])]] },
    { k: 'DATUM_OD', n: 'Datum', typ: 'datum' },
    { k: 'DATUM_DO', n: 'Konec (jen u vícedenních)', typ: 'datum' },
    { k: 'CAS', n: 'Čas', typ: 'text', tip: 'Např. 10:00 - 17:00. Podle začátku běží na webu odpočet.' },
    { k: 'NAZEV', n: 'Název', typ: 'text', siroke: true, tip: 'Nový název se složí sám. Při změně tour, hřiště nebo data se v něm opraví příslušná část.' },
    dalsiTour,
  ] },
  { nadpis: 'Registrace a cena', pole: [
    { k: 'CGF_LINK', n: 'Odkaz na turnaj na ČGF', typ: 'text', siroke: true },
    { k: 'PRICE_KREDIT', n: 'Poplatek za turnaj (Kč)', typ: 'cislo', tip: 'Cena pro hráče včetně DPH. Je na detailu, v kalendáři a na kartách turnaje, dokud se neodehraje.' },
    { k: 'PRICE_START', n: 'Cena od (Kč)', typ: 'cislo', tip: 'Ukáže se nahoře na stránce, jen když je vyplněná i plná cena.' },
    { k: 'PRICE_FULL', n: 'Plná cena (Kč)', typ: 'cislo', tip: 'V kalendáři a na kartách jen u odehraných turnajů nebo bez poplatku. 0 = neukáže se.' },
    { k: 'PARTNER_NABIDKA', n: 'Nabízet partnerům', typ: 'stav', siroke: true, tip: 'Turnaj je v roletě „Jednotlivé turnaje“ v registraci partnera.' },
  ] },
  { nadpis: 'Program a propozice', tip: 'Každý řádek je na webu jedna odrážka.', pole: [
    { k: 'PROGRAM', n: 'Program', typ: 'radky', siroke: true },
    { k: 'PROPOZICE', n: 'Propozice', typ: 'radky', siroke: true, radku: 9 },
    { k: 'OTHER', n: 'Další informace', typ: 'radky', siroke: true },
  ] },
  { nadpis: 'O turnaji', pole: [
    { k: 'INTRO_POPIS', n: 'Krátký popis (nepovinný)', typ: 'radky', siroke: true, radku: 2, tip: 'Je i na kartě turnaje a ve vyhledávačích.' },
    { k: 'POPIS', n: 'Delší popis (nepovinný)', typ: 'radky', siroke: true, radku: 4 },
  ] },
  { nadpis: 'Startovka, menu a infografika', pole: [
    { k: 'STARTOVKA_FILE', n: 'Startovka ke stažení', typ: 'soubor', strana: 1920 },
    { k: 'STARTOVKA_IMG', n: 'Obrázek startovky', typ: 'obrazek', strana: 1920 },
    { k: 'OBED_TXT', n: 'Menu', typ: 'menu', siroke: true, radku: 7, tip: 'Co řádek, to jídlo. Řádek zakončený dvojtečkou je nadpis, např. Polévka:' },
    { k: 'OBED_IMG', n: 'Obrázek menu', typ: 'obrazek', strana: 1600 },
    { k: 'INFOGRAFIKA', n: 'Infografika', typ: 'obrazek', strana: 1600 },
  ] },
  { nadpis: 'Po turnaji', pole: [
    { k: 'VITEZ', n: 'Vítěz', typ: 'hrac', siroke: true },
    { k: 'VITEZ_BODY', n: 'Body vítěze', typ: 'cislo' },
    { k: 'HOUSKY', n: 'Snězené housky', typ: 'cislo' },
    { k: 'KOLACKY', n: 'Snězené koláčky', typ: 'cislo' },
    { k: 'GALLERY_ID', n: 'Fotogalerie', typ: 'vyber', prazdna: 'Bez fotogalerie', siroke: true, volby: () => [['', nabidky.galerie.map((g) => [String(g.ID), [g.DATUM ? cz(S(g.DATUM).slice(0, 10)) : '', S(g.NADPIS) || `Galerie ${g.ID}`].filter(Boolean).join(' · ')])]] },
  ] },
  { nadpis: 'Body do soutěží', tip: 'Změna přepočítá žebříčky.', pole: [
    { k: 'LEVEL', n: 'Body za absolutní vítězství', typ: 'cislo', tip: 'Např. 500, 1000 nebo 1500.' },
    { k: 'KOEFICIENT', n: 'Koeficient turnaje', typ: 'cislo', tip: 'Běžně 1.' },
  ] },
];
/** Kde na webu leží soubor z databáze; "/foto/…" je nahraný z redakce, starší jsou v public/ pod svým názvem. */
function adresy(k: string, v: string): string[] {
  const a = v.replace(/\\/g, '/');
  if (/^(\/|https?:)/i.test(a)) return [a];
  const jmeno = a.split('/').pop()!;
  if (k === 'INFOGRAFIKA') return [`/img/infografika/turnaj/${f?.cti('DATUM_OD').slice(0, 4)}/${jmeno}`, `/img/infografika/turnaj/${jmeno}`];
  return [`/turnaj/${k === 'OBED_IMG' ? 'obed' : 'startovka'}/${jmeno}`];
}
const okno = detail('turnaje', {
  cesta: 'turnaje', novy: 'Nový turnaj', seznam, formular: () => f!,
  kontrola: () => {
    const c = (k: string) => f!.cti(k);
    if (!c('TOUR_ID')) return 'Vyber hlavní tour.';
    if (!c('DATUM_OD')) return 'Vyplň datum turnaje.';
    if (c('DATUM_DO') && c('DATUM_DO') < c('DATUM_OD')) return 'Konec turnaje je dřív než jeho začátek.';
    if (S(tourId(c('TOUR_ID'))?.ROK) !== c('DATUM_OD').slice(0, 4)) return `Turnaj je v roce ${c('DATUM_OD').slice(0, 4)}, ale vybraná tour je pro rok ${S(tourId(c('TOUR_ID'))?.ROK)}.`;
    return c('NAZEV') ? null : 'Vyplň název turnaje.';
  },
  dalsi: (r) => {
    const z: Record<string, unknown> = {}, odkaz = f!.cti('CGF_LINK');
    // číslo turnaje na ČGF je součástí odkazu
    if (odkaz !== S(r.CGF_LINK) && 'CGF_ID' in nabidky.sloupce) z.CGF_ID = odkaz.match(/[?&]id=(\d{1,9}|1\d{9}|20\d{8})(?!\d)/)?.[1] ?? '0';
    if (!r.ID || Number(r.TOUR_ID) !== hlavniTour() || otisk() !== puvodniVazby) z.TOURY = vazby.filter((v) => v.tour !== hlavniTour());
    return z;
  },
});
function zmena(k: string) {
  if (k === 'DATUM_DO') zmerTrvani();
  if (k === 'DATUM_OD' && trvani && f!.cti(k)) f!.nastav('DATUM_DO', new Date((den(f!.cti(k)) + trvani) * 864e5).toISOString().slice(0, 10));
  if (['TOUR_ID', 'HRISTE_ID', 'DATUM_OD', 'DATUM_DO'].includes(k)) upravNazev();
  if (k === 'TOUR_ID') {
    // zařazení z jiného roku k nové hlavní tour nepatří
    const rok = tourId(hlavniTour())?.ROK;
    vazby = vazby.filter((v) => tourId(v.tour)?.ROK === rok && v.tour !== hlavniTour());
    kresliVazby();
  }
  okno.zmena();
}
function otevri(r: Radek, v: Vazba[]) {
  f ??= formular($('turnaje-pole'), 'turnaje', BLOKY, nabidky.sloupce, { kam: 'turnaj', zmena, adresy });
  vazby = v.map((x) => ({ ...x }));
  okno.otevri({ ...r, DATUM_DO: r.DATUM_DO || konecZNazvu(S(r.NAZEV)) || null });
  casti = novyCasti(); zmerTrvani(); puvodniVazby = otisk();
  kresliVazby();
}
async function otevriId(id: number | null, uprav: (r: Radek) => Radek = (r) => r) {
  try { zprava('Otevírám turnaj…', 'prace'); const r = await api(`turnaje/${id}`); zprava(''); if (!$('turnaje-seznam').hidden) otevri(uprav(r.radek), r.vazby); } catch (e) { zprava(text(e), 'chyba'); }
}
/** Nový turnaj podle jiného: stejná tour, hřiště, texty a cena; datum, odkaz na ČGF, soubory a výsledek jsou prázdné. */
const jakoKopie = (r: Radek): Radek => ({
  ...r, ID: null, FLAG: 'Y', ...Object.fromEntries(['DATUM_OD', 'DATUM_DO', 'CGF_ID', 'CGF_LINK', 'STARTOVKA_FILE', 'STARTOVKA_IMG', 'OBED_TXT', 'OBED_IMG', 'INFOGRAFIKA', 'GALLERY_ID', 'VITEZ', 'VITEZ_GOLFER_ID', 'VITEZ_BODY', 'HOUSKY', 'KOLACKY'].map((k) => [k, null])),
  NAZEV: S(r.NAZEV).replace(TERMIN, (t) => t.split(/\s*[-–]\s*/)[0]),
});

// ---- seznam ----
function kresliSeznam() {
  const h = bezDiakritiky(pole('turnaje-hledat').value.trim()), rTour = $<HTMLSelectElement>('turnaje-tour'), rStav = $<HTMLSelectElement>('turnaje-stav-filtr');
  const nazev = (t: Radek) => S(t.NAZEV) || nazevTour(t.TOUR_ID) || 'Bez názvu';
  const nalezene = turnaje.filter((t) => !h || bezDiakritiky(`${nazev(t)} ${S(hristeId(t.HRISTE_ID)?.NAZEV)} ${S(t.VITEZ)}`).includes(h));
  const maTour = (t: Radek, id: string) => !id || t.TOUR_ID === Number(id) || !!vTour.get(t.ID!)?.includes(Number(id));
  const ids = new Set(turnaje.flatMap((t) => [Number(t.TOUR_ID), ...(vTour.get(t.ID!) ?? [])]));
  const toury = nabidky.tour.filter((t) => ids.has(t.ID!)), tour = toury.some((t) => String(t.ID) === rTour.value) ? rTour.value : '', stav = rStav.value;
  rTour.replaceChildren(new Option('Všechny', ''), ...toury.map((t) => new Option(`${S(t.NAZEV)} (${nalezene.filter((x) => maTour(x, String(t.ID)) && (!stav || x.FLAG === stav)).length})`, String(t.ID)))); rTour.value = tour;
  const vyber = nalezene.filter((t) => maTour(t, tour) && (!stav || t.FLAG === stav));
  $('turnaje-radky').replaceChildren(...vyber.map((t) => radekSeznamu(t, {
    cesta: 'turnaje', nazev: nazev(t), kresli: kresliSeznam,
    info: [termin(S(t.DATUM_OD), S(t.DATUM_DO)), S(hristeId(t.HRISTE_ID)?.NAZEV), S(t.VITEZ) ? `vítěz ${S(t.VITEZ)}` : ''].filter(Boolean).join(' · '),
    stitky: [...new Set([Number(t.TOUR_ID), ...(vTour.get(t.ID!) ?? [])])].map(tourId).filter((x) => !!x).map((x) => [S(x.GROUP), S(x.BG_COLOR) || '#1E5A3F', S(x.COLOR) || '#FFFFFF'] as [string, string, string]),
    otevri: () => void otevriId(t.ID), kopie: () => void otevriId(t.ID, jakoKopie),
  })));
  if (!vyber.length) $('turnaje-radky').textContent = 'Nic tu není.';
}
async function nactiRok() {
  const r = await api(`turnaje?rok=${pole('turnaje-rok').value}`), rRok = $<HTMLSelectElement>('turnaje-rok');
  turnaje = r.turnaje; vTour = new Map();
  for (const v of r.vazby as { turnaj: number; tour: number }[]) vTour.set(v.turnaj, [...(vTour.get(v.turnaj) ?? []), v.tour]);
  rRok.replaceChildren(...r.roky.map((x: number) => new Option(String(x)))); rRok.value = String(r.rok);
}
async function seznam() {
  okno.zavri(); $('turnaje-seznam').hidden = false;
  // nabídky se načtou pokaždé, mezitím mohla přibýt tour
  try { [nabidky] = await Promise.all([api('turnaje/nabidky'), nactiRok()]); kresliSeznam(); } catch (e) { zprava(text(e), 'chyba'); }
}
$('turnaje-rok').onchange = async () => { try { await nactiRok(); kresliSeznam(); } catch (e) { zprava(text(e), 'chyba'); } };
$('turnaje-hledat').oninput = $('turnaje-tour').onchange = $('turnaje-stav-filtr').onchange = () => { if (nabidky) kresliSeznam(); };
$('turnaje-novy').onclick = () => { if (nabidky) otevri({ ID: null, FLAG: 'Y', TOUR_ID: $<HTMLSelectElement>('turnaje-tour').value || null, KOEFICIENT: 1, PARTNER_NABIDKA: 'Y' }, []); };
pridejSekci('turnaje', {
  otevri: () => void seznam(), smiOdejit: okno.smiOdejit, neulozeno: okno.neulozeno, web: ['/kalendar/', 'Kalendář na webu'],
  zavri: () => { okno.zavri(); $('turnaje-seznam').hidden = true; },
});
