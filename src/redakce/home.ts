// Redakce, úvodní stránka: kolik čeho je na webu ve vybraném roce a celkem. Čísla počítá soutezApi.ts (prehledApi).
import { IKONY } from '../lib/ikony';
import { $, api, pridejSekci, text, zprava } from './spolecne';
import { el } from './formular';

type Tvary = [jeden: string, dva: string, pet: string];
/** co se počítá, slovo podle počtu, barva boxu, ikona a kam vede: "#…" = sekce redakce, "/…" = stránka webu */
const BOXY: [klic: string, tvary: Tvary, barva: string, ikona: keyof typeof IKONY, kam: string][] = [
  ['clanky', ['článek', 'články', 'článků'], '#1F5FBF', 'noviny', '#clanky'],
  ['tour', ['tour', 'tour', 'tour'], '#1E5A3F', 'golfista', '#tour'],
  ['turnaje', ['turnaj', 'turnaje', 'turnajů'], '#B34700', 'kalendar', '#turnaje'],
  ['souteze', ['soutěž', 'soutěže', 'soutěží'], '#7A3DB8', 'pohar', '#souteze'],
  ['hriste', ['hřiště', 'hřiště', 'hřišť'], '#0B7A75', 'jamka', '/hriste/'],
  ['hraci', ['hráč', 'hráči', 'hráčů'], '#B3261E', 'hraci', '/hrac/'],
  ['kola', ['skóre karta', 'skóre karty', 'skóre karet'], '#7E5D00', 'listina', '/rekordy/'],
  ['galerie', ['fotogalerie', 'fotogalerie', 'fotogalerií'], '#8A2A63', 'fotak', '/galerie/'],
];
interface Prehled { rok: number; pocty: Record<string, { celkem: number; roky: Record<string, number> }>; }
let d: Prehled | null = null;

function boxy(kam: HTMLElement, kolik: (klic: string) => number) {
  kam.replaceChildren(...BOXY.filter(([k]) => d!.pocty[k]).map(([k, tvary, barva, ikona, adresa]) => {
    const n = kolik(k), a = el('a', 'red-box');
    a.style.background = barva; a.href = adresa;
    a.innerHTML = IKONY[ikona];
    a.append(el('strong', '', n.toLocaleString('cs-CZ')), el('span', '', tvary[n === 1 ? 0 : n >= 2 && n <= 4 ? 1 : 2]));
    if (adresa.startsWith('/')) { a.target = '_blank'; a.rel = 'noopener'; }
    // sekce redakce otevírá menu, které se umí zeptat na neuložené změny
    else a.onclick = (e) => { e.preventDefault(); document.querySelector<HTMLElement>(`.red-menu [data-sekce="${adresa.slice(1)}"]`)!.click(); };
    return a;
  }));
}
const rok = $<HTMLSelectElement>('home-rok');
const kresliRok = () => boxy($('home-boxy-rok'), (k) => d!.pocty[k].roky[rok.value] ?? 0);
rok.onchange = kresliRok;
async function ukaz() {
  $('home').hidden = false;
  try {
    d = await api('prehled') as Prehled;
    const roky = new Set([d.rok, ...Object.values(d.pocty).flatMap((x) => Object.keys(x.roky).map(Number))]), vybrany = rok.value || String(d.rok);
    rok.replaceChildren(...[...roky].sort((a, b) => b - a).map((r) => new Option(String(r))));
    rok.value = vybrany;
    kresliRok(); boxy($('home-boxy-vse'), (k) => d!.pocty[k].celkem);
    $('home-prehled').hidden = false;
  } catch (e) { zprava(text(e), 'chyba'); }
}
pridejSekci('home', { otevri: () => void ukaz(), zavri: () => { $('home').hidden = true; }, smiOdejit: () => true, neulozeno: () => false, web: ['/', 'Web GolfTour.cz'] });
