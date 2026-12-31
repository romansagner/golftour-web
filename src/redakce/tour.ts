// Redakce, sekce Tour (ccgt_TOUR): přehled ročníků a úprava. Server je v tourApi.ts.
import { $, api, bezDiakritiky, pole, pridejSekci, text, zprava } from './spolecne';
import { detail, formular, radekSeznamu, type Blok, type Formular, type Radek } from './formular';
import { poradi } from './poradi';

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
const serad = () => toury.sort((a, b) => Number(b.ROK) - Number(a.ROK) || Number(a.SEQ) - Number(b.SEQ) || a.ID! - b.ID!);
const razeni = poradi('tour', { zaznamy: () => toury, skupina: (t) => S(t.ROK), serad, kresli: kresliSeznam, hlaska: 'tour' });

function kresliSeznam() {
  const h = bezDiakritiky(pole('tour-hledat').value.trim()), rRok = $<HTMLSelectElement>('tour-rok'), rSerie = $<HTMLSelectElement>('tour-serie');
  const roky = [...new Set(toury.map((t) => S(t.ROK)))].sort().reverse(), vybrany = rRok.options.length ? rRok.value : roky[0];
  rRok.replaceChildren(new Option('Všechny', ''), ...roky.map((r) => new Option(r, r)));
  rRok.value = roky.includes(vybrany) ? vybrany : '';
  const serie = [...new Set(toury.map((t) => S(t.GROUP)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'cs')), vybranaSerie = rSerie.value;
  rSerie.replaceChildren(new Option('Všechny', ''), ...serie.map((x) => new Option(x, x)));
  rSerie.value = serie.includes(vybranaSerie) ? vybranaSerie : '';
  razeni.pruh();
  // hledání jde přes všechny roky; posouvat jde, jen když jsou vidět všechny tour roku
  const sipky = !h && !rSerie.value;
  const vyber = toury.filter((t) => (!rSerie.value || S(t.GROUP) === rSerie.value) && (h ? bezDiakritiky(`${S(t.NAZEV)} ${S(t.GROUP)} ${S(t.VITEZ)}`).includes(h) : !rRok.value || S(t.ROK) === rRok.value));
  $('tour-radky').replaceChildren(...vyber.map((t, i) => {
    const radek = radekSeznamu(t, {
    cesta: 'tour', nazev: S(t.NAZEV) || 'Bez názvu', kresli: kresliSeznam,
    info: [Number(t.ROCNIK) ? `${t.ROCNIK}. ročník` : '', /\p{L}/u.test(S(t.VITEZ)) ? `vítěz ${S(t.VITEZ)}` : ''].filter(Boolean).join(' · '),
    stitky: [[S(t.GROUP), S(t.BG_COLOR) || '#1E5A3F', S(t.COLOR) || '#FFFFFF']],
    otevri: () => { if (razeni.vyrizene()) void otevriId(t.ID); }, kopie: () => { if (razeni.vyrizene()) void otevriId(t.ID, dalsiRocnik); },
    poradi: razeni.pro(vyber, i, sipky),
    });
    radek.dataset.id = String(t.ID);
    return radek;
  }));
  if (!vyber.length) $('tour-radky').textContent = 'Nic tu není.';
}
async function seznam() {
  okno.zavri(); $('tour-seznam').hidden = false;
  try { const r = await api('tour'); toury = r.tour; sloupce = r.sloupce; serad(); razeni.zapamatuj(); kresliSeznam(); } catch (e) { zprava(text(e), 'chyba'); }
}
$('tour-hledat').oninput = $('tour-rok').onchange = kresliSeznam;
// série se prohlíží napříč roky
$('tour-serie').onchange = () => { if (pole('tour-serie').value) pole('tour-rok').value = ''; kresliSeznam(); };
$('tour-nova').onclick = () => { if (razeni.vyrizene() && (toury.length || Object.keys(sloupce).length)) otevri({ ID: null, FLAG: 'Y', ROK: S(toury[0]?.ROK), COLOR: 'WHITE', BG_COLOR: '#1E5A3F' }); };
pridejSekci('tour', {
  otevri: () => void seznam(), smiOdejit: (dal) => razeni.vyrizene() && okno.smiOdejit(dal), neulozeno: () => okno.neulozeno() || razeni.neulozeno(), web: ['/tour/', 'Tour na webu'],
  zavri: () => { okno.zavri(); $('tour-seznam').hidden = true; },
});
