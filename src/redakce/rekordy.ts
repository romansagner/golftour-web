// Redakce, sekce Rekordy (ccgt_REKORD): pořadí, zapnutí a úprava rekordů na stránce /rekordy/. Server je v soutezApi.ts.
import { druhRekordu } from '../lib/rekordy';
import { $, api, pridejSekci, text, zprava } from './spolecne';
import { detail, formular, radekSeznamu, type Blok, type Formular, type Radek } from './formular';
import { poradi } from './poradi';

const S = (v: unknown) => String(v ?? '').trim();
let rekordy: Radek[] = [], sloupce: Record<string, number> | null = null;
let f: Formular | null = null;

/** Druhy rekordů, které web umí spočítat: klíč podle druhRekordu(), název v nabídce a text do REK_FUNKCE. */
const tabulka = (popis: string, hodnota: string) => `Tabulka obsahuje řádky:\npopis = ${popis}\nhodnota = ${hodnota}`;
const kolo = (sloupec: string) => tabulka('název turnaje', `SCORECARD_${sloupec}_CELKEM`), soucet = (sloupec: string) => tabulka('jméno hráče', `SUM(SCORECARD_${sloupec} > 0)`);
const DRUHY: [skupina: string, druhy: [klic: string, nazev: string, funkce: string][]][] = [
  ['Výkon hráče v jednom turnaji', [
    ['karta|STBL_CELKEM', 'Stablefordové body netto', kolo('STBL')], ['karta|BSTBL_CELKEM', 'Stablefordové body brutto', kolo('BSTBL')],
    ['karta|HCP_RANY_CELKEM', 'Rány netto', kolo('HCP_RANY')], ['karta|SKORE_CELKEM', 'Rány brutto', kolo('SKORE')],
    ['karta|PARY', 'Jamky zahrané v paru nebo lépe', `počet a suma SCORECARD_RELRAN_1 … 18 <= 0\n${tabulka('název turnaje', 'suma (počet)')}`],
  ]],
  ['Součet hráče za všechny turnaje', [['HIO', 'Hole in one'], ['EAGLE', 'Eagle'], ['BIRDIE', 'Birdie'], ['PARY', 'Pary'], ['BOG', 'Bogey'], ['DBOG', 'Double bogey'], ['TBOG', 'Triple bogey a horší']].map(([k, n]) => [`hrac|N_${k}`, `${n}, počet`, soucet(k)])],
  ['Ostatní', [
    ['jamka|', 'Průměrný výkon na jamkách hřišť', `(průměr za hřiště SCORECARD_RELRAN_1) … 18\n${tabulka('hřiště a číslo jamky', 'průměrný výkon')}`],
    ['hio|', 'Seznam všech hole in one', `SCORECARD_HIO > 0\n${tabulka('hráč a turnaj', 'jamka')}`],
  ]],
];
const klicDruhu = (funkce: unknown) => { const d = druhRekordu(S(funkce)); return d ? `${d.typ}|${d.klic}` : ''; };
const nazevDruhu = (klic: string) => DRUHY.flatMap(([, x]) => x).find(([k]) => k === klic)?.[1];
const FILTRY: [string, string][] = [['ROK', 'Rok'], ['HŘIŠTĚ', 'Hřiště'], ['TOUR_GROUP', 'Tour']];

const BLOKY: Blok[] = [
  { nadpis: 'Základní údaje', pole: [
    { k: 'FLAG', n: 'Zobrazit na webu', typ: 'stav', siroke: true },
    { k: 'NAZEV', n: 'Název', typ: 'text', siroke: true, tip: 'Podle něj se rekord vybírá na stránce Rekordy.' },
    { k: 'POPIS', n: 'Popis', typ: 'text', siroke: true },
  ] },
  { nadpis: 'Výpočet', pole: [
    { k: 'FUNKCE', n: 'Co se počítá', typ: 'vyber', volby: () => DRUHY.map(([g, x]) => [g, x.map(([k, n]) => [k, n])]) },
    { k: 'ORDER', n: 'Řazení', typ: 'vyber', volby: () => [['', [['DESC', 'Od nejvyšší hodnoty'], ['ASC', 'Od nejnižší hodnoty'], ['DESC dle datumu turnaje', 'Od nejnovějšího turnaje'], ['ASC dle datumu turnaje', 'Od nejstaršího turnaje']]]] },
    { k: 'FILTR', n: 'Filtry u rekordu', typ: 'volby', oddel: '; ', siroke: true, volby: () => [['', FILTRY]] },
  ] },
];
const okno = detail('rekordy', {
  cesta: 'rekordy', novy: 'Nový rekord', seznam,
  // v databázi je co se počítá textem, ve formuláři druhem z nabídky
  formular: () => ({ ...f!, zmeny: (vse) => { const z = f!.zmeny(vse); if (z.FUNKCE) z.FUNKCE = DRUHY.flatMap(([, x]) => x).find(([k]) => k === z.FUNKCE)?.[2] ?? null; return z; } }),
  kontrola: () => (!f!.cti('NAZEV') ? 'Vyplň název rekordu.' : !f!.cti('FUNKCE') ? 'Vyber, co se počítá.' : !f!.cti('ORDER') ? 'Vyber řazení.'
    : /dat/.test(f!.cti('ORDER')) && !/^(karta|hio)/.test(f!.cti('FUNKCE')) ? 'Podle data turnaje jde řadit jen výkony v jednom turnaji a seznam hole in one.' : null),
  // nový rekord se zařadí na konec
  dalsi: (r): Record<string, unknown> => (r.ID ? {} : { SEQ: String(Math.max(0, ...rekordy.map((x) => Number(x.SEQ) || 0)) + 10) }),
});
function otevri(r: Radek) {
  f ??= formular($('rekordy-pole'), 'rekordy', BLOKY, sloupce!, { kam: 'tour', zmena: () => okno.zmena(), adresy: () => [] });
  const razeni = S(r.ORDER), filtry = S(r.FILTR).toLocaleUpperCase('cs').split(/[;,]/).map((x) => x.trim().replace(/^TOUR$/, 'TOUR_GROUP'));
  okno.otevri({ ...r, FUNKCE: klicDruhu(r.FUNKCE), ORDER: `${/^ASC/i.test(razeni) ? 'ASC' : 'DESC'}${/dat/i.test(razeni) ? ' dle datumu turnaje' : ''}`, FILTR: filtry.join('; ') });
}
const serad = () => rekordy.sort((a, b) => Number(a.SEQ) - Number(b.SEQ) || a.ID! - b.ID!);
const razeni = poradi('rekordy', { zaznamy: () => rekordy, skupina: () => '', serad, kresli: kresliSeznam, hlaska: 'rekordů' });
function kresliSeznam() {
  razeni.pruh();
  const prvni = rekordy.find((r) => r.FLAG === 'Y');
  $('rekordy-radky').replaceChildren(...rekordy.map((r, i) => {
    const radek = radekSeznamu(r, {
      cesta: 'rekordy', nazev: S(r.NAZEV) || 'Bez názvu', kresli: kresliSeznam, stitky: r === prvni ? [['předvolený', '#1E5A3F', '#FFFFFF']] : [],
      info: nazevDruhu(klicDruhu(r.FUNKCE)) ?? 'Na webu se neukáže, vyber, co se počítá',
      otevri: () => { if (razeni.vyrizene()) otevri(r); }, kopie: () => { if (razeni.vyrizene()) otevri({ ...r, ID: null, FLAG: 'Y' }); },
      poradi: razeni.pro(rekordy, i, true),
    });
    radek.dataset.id = String(r.ID);
    return radek;
  }));
  if (!rekordy.length) $('rekordy-radky').textContent = 'Nic tu není.';
}
async function seznam() {
  okno.zavri(); $('rekordy-seznam').hidden = false;
  try { const r = await api('rekordy'); rekordy = r.rekordy; sloupce = r.sloupce; serad(); razeni.zapamatuj(); kresliSeznam(); } catch (e) { zprava(text(e), 'chyba'); }
}
$('rekordy-novy').onclick = () => { if (sloupce && razeni.vyrizene()) otevri({ ID: null, FLAG: 'Y', ORDER: 'DESC', FILTR: FILTRY.map(([k]) => k).join('; ') }); };
pridejSekci('rekordy', {
  otevri: () => void seznam(), smiOdejit: (dal) => razeni.vyrizene() && okno.smiOdejit(dal), neulozeno: () => okno.neulozeno() || razeni.neulozeno(), web: ['/rekordy/', 'Rekordy na webu'],
  zavri: () => { okno.zavri(); $('rekordy-seznam').hidden = true; },
});
