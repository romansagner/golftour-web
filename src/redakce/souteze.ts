// Redakce, sekce Soutěže (ccgt_SOUTEZ): žebříčky soutěží podle ročníků a jejich úprava. Server je v soutezApi.ts.
import { rozdelFunkci, typZebricku, vzorec, vzorecSouteze } from '../lib/vzorec';
import { $, api, bezDiakritiky, pole, pridejSekci, text, zprava } from './spolecne';
import { detail, formular, radekSeznamu, type Blok, type Formular, type Radek } from './formular';

const S = (v: unknown) => String(v ?? '').trim();
let souteze: Radek[] = [], tour: Radek[] = [], sloupce: Record<string, number> | null = null, proVzorec: Record<string, string[]> = {};
let f: Formular | null = null;

const PODOBY: Record<ReturnType<typeof typZebricku>, [hodnota: string, nazev: string]> = {
  TURNAJE: ['TURNAJE', 'Body za každý turnaj'],
  TOP: ['TOP VÝSLEDKY', 'Nejlepší výsledky'],
  HRISTE: ['TOP VÝSLEDKY, logo hřiště a výsledek hráče', 'Nejlepší výsledky, z každého hřiště jen jeden'],
  SUMA: ['SUMA', 'Jen součet bodů'],
  JAMKY: ['JAMKY', 'Eklektik, nejlepší výsledek na každé jamce'],
};
// barvy jsou v databázi v jednom sloupci: "hlavní; doplňková; text na hlavní"
const BARVY = ['BARVA_1', 'BARVA_2', 'BARVA_3'];
const platno = document.createElement('canvas').getContext('2d')!;
/** Barva z databáze ("#fff", "gold", "navyblue") jako #RRGGBB; prázdná nebo neznámá = "" */
function naHex(v: string): string {
  const b = v.trim().toLowerCase().replace(/^navyblue$/, 'navy').replace(/^(?=([0-9a-f]{3}){1,2}$)/, '#');
  if (!b) return '';
  platno.fillStyle = '#010203'; platno.fillStyle = b;
  const h = String(platno.fillStyle);
  return h === '#010203' || !h.startsWith('#') ? '' : h.toUpperCase();
}
const barvy = (r: Radek) => S(r.COLORS).split(';').map(naHex);
const idTour = (v: unknown) => S(v).split(/[,;\s]+/).map(Number).filter(Boolean);
const tourId = (id: number) => tour.find((t) => t.ID === id);

const BLOKY: Blok[] = [
  { nadpis: 'Základní údaje', pole: [
    { k: 'FLAG', n: 'Zobrazit na webu', typ: 'stav', siroke: true },
    { k: 'NAZEV', n: 'Název', typ: 'text' },
    { k: 'NAZEV_2', n: 'Druhý řádek názvu (nepovinný)', typ: 'text' },
    { k: 'ROK', n: 'Rok', typ: 'cislo', tip: 'Podle roku se nabízejí tour, ze kterých se soutěž počítá.' },
    { k: 'TOUR_IDS', n: 'Počítají se turnaje z těchto tour', typ: 'volby', oddel: ', ', siroke: true, volby: () => {
      const rok = f?.cti('ROK') ?? '', ma = idTour(f?.cti('TOUR_IDS'));
      return [['', tour.filter((t) => ma.includes(t.ID!) || (S(t.ROK) === rok && t.FLAG === 'Y')).map((t) => [String(t.ID), S(t.NAZEV)])]];
    } },
    { k: 'POPIS', n: 'Popis', typ: 'radky', radku: 4, siroke: true },
  ] },
  { nadpis: 'Žebříček', tip: 'Změna přepočítá celý žebříček. Slovo Ladies v názvu znamená, že se počítají jen ženy, slovo Senior jen hráči z kategorie Senior Men.', pole: [
    { k: 'SLOUPCE', n: 'Podoba žebříčku', typ: 'vyber', volby: () => [['', Object.values(PODOBY)]] },
    { k: 'SORT', n: 'Kdo vyhrává', typ: 'vyber', volby: () => [['', [['DESC', 'Nejvyšší součet'], ['ASC', 'Nejnižší součet']]]] },
    { k: 'TOP_N', n: 'Kolik nejlepších výsledků se sčítá', typ: 'cislo', tip: '0 = všechny.' },
    { k: 'POCET_CEN', n: 'Počet oceněných nebo postupujících', typ: 'cislo', tip: '0 = neukáže se.' },
    { k: 'FUNKCE', n: 'Výpočet bodů za turnaj', typ: 'radky', radku: 5, siroke: true, tip: 'Vzorec jako dosud v Excelu, např. (2*SCORECARD_STBL_CELKEM + SCORECARD_BSTBL_CELKEM)*TURNAJ_KOEFICIENT. Před uložením se zkontroluje. U eklektiku je to jen poznámka.' },
  ] },
  { nadpis: 'Ceny a vítěz', pole: [
    { k: 'CENA', n: 'Ceny', typ: 'radky', radku: 4, siroke: true, tip: 'Každý řádek je na webu jedna odrážka.' },
    { k: 'VITEZ', n: 'Vítěz soutěže', typ: 'hrac', siroke: true },
  ] },
  { nadpis: 'Vzhled', pole: [
    { k: 'BARVA_1', n: 'Hlavní barva', typ: 'barva' },
    { k: 'BARVA_2', n: 'Doplňková barva', typ: 'barva' },
    { k: 'BARVA_3', n: 'Barva textu na hlavní barvě', typ: 'barva' },
    { k: 'LOGO', n: 'Obrázek na kartě soutěže', typ: 'obrazek', strana: 1200 },
    { k: 'SLIDER', n: 'Obrázek v záhlaví stránky', typ: 'obrazek', strana: 1920 },
  ] },
];
const adresy = (_k: string, v: string): string[] => { const a = v.replace(/\\/g, '/'); return [/^(\/|https?:)/i.test(a) ? a : `/img/${a}`]; };

/** Chyba ve výpočtu bodů, nebo null. Web by soutěž s chybným vzorcem ukázal bez žebříčku a neznámý údaj by počítal jako nulu. */
function chybaVypoctu(): string | null {
  const typ = typZebricku({ SLOUPCE: f!.cti('SLOUPCE') }), [funkce, shoda = ''] = rozdelFunkci(f!.cti('FUNKCE'));
  if (typ === 'JAMKY') return null;
  if (!funkce.trim()) return 'Vyplň výpočet bodů za turnaj.';
  if (shoda && !/hcp|handicap/i.test(shoda)) return 'Při shodě bodů umí web rozhodnout jen podle hcp. Napiš např.: v případě shody bodů, řaď dle hcp hráčů vzestupně.';
  try {
    // slovní popis web u nejlepších výsledků přijme, z nedopsaného vzorce by ale tiše vzal jen jediný sloupec
    const nezname = (/[*+/]/.test(funkce) ? vzorec(funkce) : vzorecSouteze(funkce, typ)).sloupce.filter((x) => { const t = proVzorec[x.split('_')[0]]; return t && !t.includes(x); });
    return nezname.length ? `Výpočet bodů: údaj ${nezname.join(', ')} v databázi není.` : null;
  } catch (e) { return `Výpočet bodů obsahuje chybu: ${text(e)}.`; }
}
const okno = detail('souteze', {
  cesta: 'souteze', novy: 'Nová soutěž', seznam,
  formular: () => ({ ...f!, zmeny: (vse) => {
    const z = f!.zmeny(vse), zmenene = BARVY.some((k) => k in z);
    for (const k of BARVY) delete z[k];
    if (zmenene) z.COLORS = BARVY.map((k) => f!.cti(k)).join('; ').replace(/[;\s]+$/, '') || null;
    return z;
  } }),
  kontrola: () => {
    const c = (k: string) => f!.cti(k);
    if (!c('NAZEV')) return 'Vyplň název soutěže.';
    if (!/^20\d\d$/.test(c('ROK'))) return 'Vyplň rok, např. 2027.';
    if (!c('TOUR_IDS')) return 'Vyber aspoň jednu tour, ze které se soutěž počítá.';
    if (!c('SLOUPCE')) return 'Vyber podobu žebříčku.';
    if (BARVY.some((k) => c(k) && !/^#[0-9a-f]{6}$/i.test(c(k)))) return 'Barvu zapiš jako # a šest znaků, např. #1E5A3F, nebo ji vyber čtverečkem vlevo.';
    if (!c('BARVA_1') && (c('BARVA_2') || c('BARVA_3'))) return 'Vyber i hlavní barvu.';
    // dosavadní vzorec se nekontroluje, aby kvůli němu nezůstala neuložená jiná změna
    const z = f!.zmeny(false);
    return nova || 'FUNKCE' in z || 'SLOUPCE' in z ? chybaVypoctu() : null;
  },
});
/** Tour jiného roku ze stejných sérií; série, která v tom roce není, se vynechá. */
const tourVRoce = (ids: number[], rok: string) => ids.flatMap((id) => { const s = S(tourId(id)?.GROUP).toUpperCase(); return tour.find((t) => S(t.ROK) === rok && t.FLAG === 'Y' && S(t.GROUP).toUpperCase() === s)?.ID ?? []; }).join(', ');
function zmena(k: string) {
  if (k === 'ROK' && /^20\d\d$/.test(f!.cti('ROK'))) {
    const nove = tourVRoce(vybraneTour, f!.cti('ROK'));
    f!.nastav('TOUR_IDS', nove);
  }
  if (k === 'TOUR_IDS') vybraneTour = idTour(f!.cti('TOUR_IDS'));
  okno.zmena();
}
/** Naposledy ručně vybrané tour; při psaní roku se podle nich hledají stejné série. */
let vybraneTour: number[] = [], nova = false;
function otevri(r: Radek) {
  f ??= formular($('souteze-pole'), 'souteze', BLOKY, { ...sloupce!, ...('COLORS' in sloupce! && Object.fromEntries(BARVY.map((k) => [k, 7]))) }, { kam: 'soutez', zmena, adresy });
  const b = barvy(r), ids = idTour(r.TOUR_IDS);
  vybraneTour = ids; nova = !r.ID;
  okno.otevri({ ...r, TOUR_IDS: ids.join(', '), SLOUPCE: PODOBY[typZebricku(r)][0], SORT: S(r.SORT).toUpperCase() || (typZebricku(r) === 'JAMKY' ? 'ASC' : 'DESC'), BARVA_1: b[0], BARVA_2: b[1], BARVA_3: b[2] });
}
/** Další ročník: stejná pravidla a vzhled, tour stejných sérií v dalším roce, bez vítěze. */
function dalsiRocnik(r: Radek): Radek {
  const rok = Number(r.ROK), dal = (v: unknown) => S(v).replaceAll(String(rok), String(rok + 1));
  return { ...r, ID: null, FLAG: 'Y', ROK: rok + 1, NAZEV: dal(r.NAZEV), NAZEV_2: dal(r.NAZEV_2), POPIS: dal(r.POPIS), TOUR_IDS: tourVRoce(idTour(r.TOUR_IDS), String(rok + 1)), VITEZ: null, VITEZ_GOLFER_ID: null };
}

function kresliSeznam() {
  const h = bezDiakritiky(pole('souteze-hledat').value.trim()), rRok = $<HTMLSelectElement>('souteze-rok');
  const roky = [...new Set(souteze.map((s) => S(s.ROK)))].sort().reverse(), vybrany = rRok.options.length ? rRok.value : roky[0];
  rRok.replaceChildren(new Option('Všechny', ''), ...roky.map((r) => new Option(r, r)));
  rRok.value = roky.includes(vybrany) ? vybrany : '';
  const vyber = souteze.filter((s) => (h ? bezDiakritiky(`${S(s.NAZEV)} ${S(s.NAZEV_2)} ${S(s.VITEZ)}`).includes(h) : !rRok.value || S(s.ROK) === rRok.value));
  $('souteze-radky').replaceChildren(...vyber.map((s) => {
    const b = barvy(s), ids = idTour(s.TOUR_IDS), t = ids.length === 1 ? tourId(ids[0]) : null;
    return radekSeznamu(s, {
      cesta: 'souteze', nazev: [S(s.NAZEV), S(s.NAZEV_2)].filter(Boolean).join(' ') || 'Bez názvu', kresli: kresliSeznam,
      info: [S(s.ROK), PODOBY[typZebricku(s)][1], /\p{L}/u.test(S(s.VITEZ)) ? `vítěz ${S(s.VITEZ)}` : ''].filter(Boolean).join(' · '),
      stitky: [[t ? S(t.GROUP) : `${ids.length} tour`, b[0] || S(t?.BG_COLOR) || '#1E5A3F', b[2] || '#FFFFFF']],
      otevri: () => otevri(s), kopie: () => otevri(dalsiRocnik(s)),
    });
  }));
  if (!vyber.length) $('souteze-radky').textContent = 'Nic tu není.';
}
async function seznam() {
  okno.zavri(); $('souteze-seznam').hidden = false;
  try { ({ souteze, sloupce, tour, proVzorec } = await api('souteze')); kresliSeznam(); } catch (e) { zprava(text(e), 'chyba'); }
}
$('souteze-hledat').oninput = $('souteze-rok').onchange = kresliSeznam;
$('souteze-nova').onclick = () => { if (sloupce) otevri({ ID: null, FLAG: 'Y', ROK: S(tour.find((t) => t.FLAG === 'Y')?.ROK), SLOUPCE: PODOBY.TURNAJE[0], SORT: 'DESC', TOP_N: 0, POCET_CEN: 0, FUNKCE: '(2*SCORECARD_STBL_CELKEM + SCORECARD_BSTBL_CELKEM)*(TURNAJ_KOEFICIENT + SCORECARD_ZOLIK)', COLORS: '#1E5A3F; #0E2A1F; #FFFFFF' }); };
pridejSekci('souteze', {
  otevri: () => void seznam(), smiOdejit: okno.smiOdejit, neulozeno: okno.neulozeno, web: ['/soutez/', 'Soutěže na webu'],
  zavri: () => { okno.zavri(); $('souteze-seznam').hidden = true; },
});
