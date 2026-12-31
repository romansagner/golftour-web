// Redakce, sekce Odznaky (ccgt_ODZNAK): název, popis, hranice úrovní, pořadí a zapnutí odznaků na stránce hráče. Server je v soutezApi.ts.
import { DRUHY, chybaHranic } from '../lib/odznakyDruhy';
import { $, api, pridejSekci, text, zprava } from './spolecne';
import { detail, formular, radekSeznamu, type Blok, type Formular, type Radek } from './formular';
import { poradi } from './poradi';

const S = (v: unknown) => String(v ?? '').trim();
const HRANICE: [string, string][] = [['BRONZ', 'Bronz'], ['STRIBRO', 'Stříbro'], ['ZLATO', 'Zlato'], ['DIAMANT', 'Diamant']];
let odznaky: Radek[] = [], sloupce: Record<string, number> | null = null;
let f: Formular | null = null, otevreny: Radek | null = null;
const druh = (r: Radek) => DRUHY.find((d) => d.klic === S(r.KOD));

const BLOKY: Blok[] = [
  { nadpis: 'Základní údaje', pole: [
    { k: 'FLAG', n: 'Zobrazit na webu', typ: 'stav', siroke: true },
    { k: 'NAZEV', n: 'Název', typ: 'text', siroke: true },
    { k: 'POPIS', n: 'Popis', typ: 'text', siroke: true, tip: 'Za co se odznak uděluje, ukazuje se v pravidlech na stránce hráče.' },
  ] },
  { nadpis: 'Hranice úrovní', tip: 'Od jaké hodnoty hráč úroveň získá. Prázdné pole = odznak tuto úroveň nemá. U odznaku Skóre je hranice počet ran, pod který se hráč musí dostat.', pole: HRANICE.map(([k, n]) => ({ k, n: `${n} od`, typ: 'cislo' as const })) },
];
const okno = detail('odznaky', {
  cesta: 'odznaky', novy: '', seznam, formular: () => f!,
  kontrola: () => {
    if (!f!.cti('NAZEV')) return 'Vyplň název odznaku.';
    return chybaHranic(HRANICE.map(([k]) => { const v = f!.cti(k); return v ? (/^\d+$/.test(v) ? Number(v) : NaN) : null; }), druh(otevreny!)?.pod);
  },
});
function otevri(r: Radek) {
  otevreny = r;
  f ??= formular($('odznaky-pole'), 'odznaky', BLOKY, sloupce!, { kam: 'tour', zmena: () => okno.zmena(), adresy: () => [] });
  okno.otevri(r);
}
const serad = () => odznaky.sort((a, b) => Number(a.SEQ) - Number(b.SEQ) || a.ID! - b.ID!);
const razeni = poradi('odznaky', { zaznamy: () => odznaky, skupina: () => '', serad, kresli: kresliSeznam, hlaska: 'odznaků' });
function kresliSeznam() {
  razeni.pruh();
  $('odznaky-radky').replaceChildren(...odznaky.map((r, i) => {
    const pod = druh(r)?.pod ? 'pod' : 'od';
    const radek = radekSeznamu(r, {
      cesta: 'odznaky', nazev: S(r.NAZEV) || 'Bez názvu', kresli: kresliSeznam, stitky: [],
      info: druh(r) ? HRANICE.filter(([k]) => r[k] != null).map(([k, n]) => `${n} ${pod} ${r[k]}`).join(' · ') : 'Na webu se neukáže, kód odznaku web nezná',
      otevri: () => { if (razeni.vyrizene()) otevri(r); }, poradi: razeni.pro(odznaky, i, true),
    });
    radek.dataset.id = String(r.ID);
    return radek;
  }));
  if (!odznaky.length) $('odznaky-radky').textContent = 'Nic tu není.';
}
async function seznam() {
  okno.zavri(); $('odznaky-seznam').hidden = false;
  try { const r = await api('odznaky'); odznaky = r.odznaky; sloupce = r.sloupce; serad(); razeni.zapamatuj(); kresliSeznam(); } catch (e) { zprava(text(e), 'chyba'); }
}
pridejSekci('odznaky', {
  otevri: () => void seznam(), smiOdejit: (dal) => razeni.vyrizene() && okno.smiOdejit(dal), neulozeno: () => okno.neulozeno() || razeni.neulozeno(), web: ['/hrac/', 'Hráči na webu'],
  zavri: () => { okno.zavri(); $('odznaky-seznam').hidden = true; },
});
