// Redakce, sekce Tour (ccgt_TOUR): přehled ročníků a úprava. Server je v tourApi.ts.
import { $, api, bezDiakritiky, pole, poslat, poUlozeni, pridejSekci, text, zprava } from './spolecne';
import { detail, formular, radekSeznamu, type Blok, type Formular, type Radek } from './formular';

const S = (v: unknown) => String(v ?? '').trim();
let toury: Radek[] = [], sloupce: Record<string, number> = {};
let f: Formular | null = null;

const BLOKY: Blok[] = [
  { nadpis: 'Základní údaje', pole: [
    { k: 'FLAG', n: 'Zobrazit na webu', typ: 'stav', siroke: true },
    { k: 'NAZEV', n: 'Název', typ: 'text', siroke: true, tip: 'První slovo názvu je i v adrese stránky, např. /tour/2027/maxx/.' },
    { k: 'ROK', n: 'Rok', typ: 'cislo' },
    { k: 'GROUP', n: 'Série', typ: 'text', drive: () => [...new Set(toury.map((t) => S(t.GROUP)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'cs')), tip: 'Spojuje ročníky stejné tour, např. MAXX. Musí být ve všech letech stejně.' },
    { k: 'ROCNIK', n: 'Kolikátý ročník', typ: 'cislo' },
    { k: 'SEQ', n: 'Pořadí v přehledu', typ: 'cislo', tip: 'Menší číslo je výš.' },
    { k: 'BG_COLOR', n: 'Barva tour', typ: 'barva' },
    { k: 'COLOR', n: 'Barva textu na ní', typ: 'vyber', prazdna: 'Výchozí (bílá)', volby: () => [['', [['WHITE', 'Bílá'], ['BLACK', 'Černá']]]] },
    { k: 'FINALISTE', n: 'Počet finalistů', typ: 'cislo', tip: 'Kolik nejlepších hráčů postupuje do finále. 0 = neukáže se.' },
    { k: 'POPIS', n: 'Popis', typ: 'radky', radku: 3, siroke: true },
  ] },
  { nadpis: 'Vítěz', pole: [{ k: 'VITEZ', n: 'Vítěz tour', typ: 'hrac', siroke: true }] },
  { nadpis: 'Propozice', tip: 'Každý řádek je na webu jedna odrážka.', pole: [
    { k: 'PROP_TOUR', n: 'Tour', typ: 'seznam', siroke: true },
    { k: 'PROP_SYSTEM', n: 'Systém', typ: 'seznam', siroke: true, radku: 8 },
    { k: 'PROP_DALSI', n: 'Další', typ: 'seznam', siroke: true, radku: 8 },
  ] },
  { nadpis: 'Obrázky a leták', pole: [
    { k: 'LOGO_FILE', n: 'Úvodní fotka na kartě tour', typ: 'obrazek', strana: 1200 },
    { k: 'INFOGRAFIKA', n: 'Infografika', typ: 'obrazek', strana: 1600 },
    { k: 'SLIDER_1', n: 'Obrázek pod propozicemi', typ: 'obrazek', strana: 1920 },
    { k: 'SLIDER_2', n: 'Obrázek pod mapou hřišť', typ: 'obrazek', strana: 1920 },
    { k: 'LETAK_FILE', n: 'Leták', typ: 'soubor', strana: 1920 },
    { k: 'LETAK', n: 'Leták', typ: 'soubor', strana: 1920 },
  ] },
];
/** Kde na webu leží soubor z databáze; "/foto/…" je nahraný z redakce, starší jsou v public/. */
function adresy(k: string, v: string): string[] {
  const a = v.replace(/\\/g, '/');
  if (/^(\/|https?:)/i.test(a)) return [a];
  const jmeno = a.split('/').pop()!;
  if (k === 'LOGO_FILE') return [`/img/tour/${jmeno}`];
  if (k.startsWith('LETAK')) return [`/img/tour/letak/${jmeno}`];
  if (k === 'INFOGRAFIKA') return [`/img/infografika/tour/${f?.cti('ROK')}/${jmeno}`, `/img/infografika/tour/${jmeno}`];
  return [`/img/${a.replace(/^\/*_aaa\//i, '')}`];
}
const okno = detail('tour', {
  cesta: 'tour', novy: 'Nová tour', seznam, formular: () => f!,
  kontrola: () => (!f!.cti('NAZEV') ? 'Vyplň název tour.' : !/^20\d\d$/.test(f!.cti('ROK')) ? 'Vyplň rok, např. 2027.' : !f!.cti('GROUP') ? 'Vyplň sérii, např. MAXX.' : null),
});
function otevri(r: Radek) {
  f ??= formular($('tour-pole'), 'tour', BLOKY, sloupce, { kam: 'tour', zmena: () => okno.zmena(), adresy });
  okno.otevri({ ...r, COLOR: S(r.COLOR).toUpperCase() });
}
const nacti = async (id: number | null): Promise<Radek> => (await api(`tour/${id}`)).radek;
async function otevriId(id: number | null, uprav: (r: Radek) => Radek = (r) => r) {
  try { zprava('Otevírám tour…', 'prace'); const r = await nacti(id); zprava(''); if (!$('tour-seznam').hidden) otevri(uprav(r)); } catch (e) { zprava(text(e), 'chyba'); }
}
/** Další ročník: stejné údaje, rok a ročník o jedna vyšší, bez vítěze a letošních obrázků. */
function dalsiRocnik(r: Radek): Radek {
  const rok = Number(r.ROK), cislo = Number(r.ROCNIK);
  return { ...r, ID: null, FLAG: 'Y', ROK: rok + 1, ROCNIK: cislo ? cislo + 1 : null, NAZEV: S(r.NAZEV).replace(String(rok), String(rok + 1)), VITEZ: null, VITEZ_GOLFER_ID: null, INFOGRAFIKA: null, SLIDER_1: null, SLIDER_2: null, LETAK: null, LETAK_FILE: null };
}

// ---- pořadí v přehledu (TOUR_SEQ), platí uvnitř jednoho roku ----
let ulozenePoradi = new Map<number, number>();
const zmenenePoradi = () => toury.filter((t) => Number(t.SEQ) !== ulozenePoradi.get(t.ID!)).map((t) => [t.ID, Number(t.SEQ)]);
const serad = () => toury.sort((a, b) => Number(b.ROK) - Number(a.ROK) || Number(a.SEQ) - Number(b.SEQ) || a.ID! - b.ID!);
/** Neuložené pořadí by se při odchodu ze seznamu ztratilo. */
function poradiVyrizene(): boolean {
  if (!zmenenePoradi().length) return true;
  zprava('Nejdřív ulož změněné pořadí tour, nebo ho vrať zpět.', 'chyba');
  return false;
}
/** Prohodí tour se sousední; když rok nemá pořadí vyplněné nebo se opakuje, očísluje se napřed od jedničky. */
function posun(t: Radek, krok: -1 | 1) {
  const rok = toury.filter((x) => S(x.ROK) === S(t.ROK)), cisla = rok.map((x) => Number(x.SEQ));
  if (new Set(cisla).size !== rok.length || cisla.some((c) => !(c > 0))) rok.forEach((x, i) => { x.SEQ = i + 1; });
  const soused = rok[rok.indexOf(t) + krok];
  [t.SEQ, soused.SEQ] = [soused.SEQ, t.SEQ];
  serad(); kresliSeznam();
  // klávesnice zůstane u posunuté tour; na kraji je tlačítko tím směrem vypnuté
  const b = [...$('tour-radky').querySelectorAll<HTMLButtonElement>(`[data-id="${t.ID}"] .poradi button`)], prvni = krok < 0 ? 0 : 1;
  (b[prvni].disabled ? b[1 - prvni] : b[prvni]).focus();
}
$('tour-poradi-zpet').onclick = () => { for (const t of toury) t.SEQ = ulozenePoradi.get(t.ID!); serad(); zprava(''); kresliSeznam(); };
$('tour-poradi-ulozit').onclick = async () => {
  const b = pole('tour-poradi-ulozit'), nove = zmenenePoradi();
  b.disabled = true; $('tour-radky').inert = true; zprava('Ukládám…', 'prace');
  try {
    const r = await poslat('tour/poradi', 'PUT', { poradi: nove });
    ulozenePoradi = new Map(toury.map((t) => [t.ID!, Number(t.SEQ)]));
    kresliSeznam(); poUlozeni(r, 'Uloženo.');
  } catch (e) { zprava(`Pořadí se neuložilo. ${text(e)}`, 'chyba'); }
  finally { b.disabled = false; $('tour-radky').inert = false; }
};

function kresliSeznam() {
  const h = bezDiakritiky(pole('tour-hledat').value.trim()), rRok = $<HTMLSelectElement>('tour-rok'), rSerie = $<HTMLSelectElement>('tour-serie');
  const roky = [...new Set(toury.map((t) => S(t.ROK)))].sort().reverse(), vybrany = rRok.options.length ? rRok.value : roky[0];
  rRok.replaceChildren(new Option('Všechny', ''), ...roky.map((r) => new Option(r, r)));
  rRok.value = roky.includes(vybrany) ? vybrany : '';
  const serie = [...new Set(toury.map((t) => S(t.GROUP)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'cs')), vybranaSerie = rSerie.value;
  rSerie.replaceChildren(new Option('Všechny', ''), ...serie.map((x) => new Option(x, x)));
  rSerie.value = serie.includes(vybranaSerie) ? vybranaSerie : '';
  $('tour-poradi').hidden = !zmenenePoradi().length;
  // hledání jde přes všechny roky; posouvat jde, jen když jsou vidět všechny tour roku
  const sipky = !h && !rSerie.value;
  const vyber = toury.filter((t) => (!rSerie.value || S(t.GROUP) === rSerie.value) && (h ? bezDiakritiky(`${S(t.NAZEV)} ${S(t.GROUP)} ${S(t.VITEZ)}`).includes(h) : !rRok.value || S(t.ROK) === rRok.value));
  $('tour-radky').replaceChildren(...vyber.map((t, i) => {
    const vedle = (krok: -1 | 1) => (S(vyber[i + krok]?.ROK) === S(t.ROK) ? () => posun(t, krok) : undefined);
    const radek = radekSeznamu(t, {
    cesta: 'tour', nazev: S(t.NAZEV) || 'Bez názvu', kresli: kresliSeznam,
    info: [Number(t.ROCNIK) ? `${t.ROCNIK}. ročník` : '', /\p{L}/u.test(S(t.VITEZ)) ? `vítěz ${S(t.VITEZ)}` : ''].filter(Boolean).join(' · '),
    stitky: [[S(t.GROUP), S(t.BG_COLOR) || '#1E5A3F', S(t.COLOR) || '#FFFFFF']],
    otevri: () => { if (poradiVyrizene()) void otevriId(t.ID); }, kopie: () => { if (poradiVyrizene()) void otevriId(t.ID, dalsiRocnik); },
    poradi: { cislo: S(t.SEQ) || '–', sipky, vys: vedle(-1), niz: vedle(1) },
    });
    radek.dataset.id = String(t.ID);
    return radek;
  }));
  if (!vyber.length) $('tour-radky').textContent = 'Nic tu není.';
}
async function seznam() {
  okno.zavri(); $('tour-seznam').hidden = false;
  try { const r = await api('tour'); toury = r.tour; sloupce = r.sloupce; ulozenePoradi = new Map(toury.map((t) => [t.ID!, Number(t.SEQ)])); serad(); kresliSeznam(); } catch (e) { zprava(text(e), 'chyba'); }
}
$('tour-hledat').oninput = $('tour-rok').onchange = kresliSeznam;
// série se prohlíží napříč roky
$('tour-serie').onchange = () => { if (pole('tour-serie').value) pole('tour-rok').value = ''; kresliSeznam(); };
$('tour-nova').onclick = () => { if (poradiVyrizene() && (toury.length || Object.keys(sloupce).length)) otevri({ ID: null, FLAG: 'Y', ROK: S(toury[0]?.ROK), COLOR: 'WHITE', BG_COLOR: '#1E5A3F' }); };
pridejSekci('tour', {
  otevri: () => void seznam(), smiOdejit: (dal) => poradiVyrizene() && okno.smiOdejit(dal), neulozeno: () => okno.neulozeno() || zmenenePoradi().length > 0, web: ['/tour/', 'Tour na webu'],
  zavri: () => { okno.zavri(); $('tour-seznam').hidden = true; },
});
window.addEventListener('beforeunload', (e) => { if (zmenenePoradi().length) e.preventDefault(); });
