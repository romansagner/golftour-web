// Srozumitelný popis výpočtu bodů ze vzorce SOUTEZ_FUNKCE pro stránku soutěže
import type { Soutez } from './db';
import type { Zebricek } from './soutez';

const NAZVY: Record<string, string> = {
  SCORECARD_STBL_CELKEM: 'netto stableford', SCORECARD_BSTBL_CELKEM: 'brutto stableford', TURNAJ_KOEFICIENT: 'koeficient turnaje', SCORECARD_ZOLIK: 'žolík',
  SCORECARD_HIO: 'hole in one', SCORECARD_EAGLE: 'eagle', SCORECARD_BIRDIE: 'birdie', SCORECARD_PARY: 'par', SCORECARD_NEAREST: 'nearest to the pin', SCORECARD_LONGEST: 'longest drive',
  SCORECARD_SKORE_CELKEM: 'počet ran', SCORECARD_ABS_VITEZ: 'absolutní vítěz', VYSLEDKY_PORADI: 'pořadí v turnaji',
};
const BONUS = /\+\s*KDYŽ\s*\(\s*\(\s*VYSLEDKY_PORADI\s*=\s*(\d+)\s*\)\s*A\s*\(\s*TOUR_GROUP\s*(=|<>)\s*\(?([^();]+)\)?\s*\)\s*;\s*(\d+)\s*;\s*0\s*\)/g;

// KDYŽ(SCORECARD_ABS_VITEZ=1; pevné body podle tour; běžný vzorec)
const ABSOLUTNI = /^\s*KDYŽ\s*\(\s*\(?\s*SCORECARD_ABS_VITEZ\s*=\s*1\s*\)?\s*;((?:\s*KDYŽ\s*\(\s*\(?\s*TOUR_GROUP\s*=\s*[^();]+\)?\s*;\s*\d+\s*;)*\s*\d+[\s)]*);([\s\S]*)\)\s*$/;

export interface PopisBodu { uvod: string; absolutni: { tour: string; body: number }[]; levely: number[]; vzorec: string | null; mista: number[]; bonusy: { tour: string; body: Map<number, number> }[]; }

export function popisBodu(s: Soutez, typ: Zebricek['typ']): PopisBodu {
  if (typ === 'JAMKY') return { absolutni: [], levely: [], uvod: 'Na každé z 18 jamek se bere nejlepší výsledek hráče vůči paru ze všech turnajů v roce. Celkem je součet těchto 18 jamek.', vzorec: null, mista: [], bonusy: [] };
  if (typ === 'HRISTE') {
    const sloupec = s.FUNKCE?.match(/SCORECARD_[A-Z_]+/)?.[0] ?? '';
    return { absolutni: [], levely: [], uvod: `Z každého hřiště se bere jen nejlepší výsledek hráče (${NAZVY[sloupec] ?? sloupec}). Do žebříčku se sčítá ${s.TOP_N} nejlepších výsledků z ${s.TOP_N} různých hřišť. Týmové turnaje (texas) se nepočítají.`, vzorec: null, mista: [], bonusy: [] };
  }
  const skupiny = new Map<string, Map<number, number>>();
  const abs = (s.FUNKCE ?? '').match(ABSOLUTNI);
  const absolutni = abs ? [
    ...[...abs[1].matchAll(/TOUR_GROUP\s*=\s*([^();]+?)\s*\)?\s*;\s*(\d+)/g)].map((m) => ({ tour: m[1], body: Number(m[2]) })),
    { tour: 'ostatní', body: Number(abs[1].match(/(\d+)[\s)]*$/)![1]) },
  ] : [];
  // KDYŽ(SCORECARD_ABS_VITEZ=1; TURNAJ_LEVEL; běžný vzorec): body vítěze jsou u každého turnaje v databázi
  const podleLevelu = (s.FUNKCE ?? '').match(/^\s*KDYŽ\s*\(\s*\(?\s*SCORECARD_ABS_VITEZ\s*=\s*1\s*\)?\s*;\s*\(?\s*TURNAJ_LEVEL\s*\)?\s*;([\s\S]*)\)\s*$/);
  const levely = podleLevelu ? [...new Set(s.turnaje.map((t) => Number((t as any).LEVEL)).filter((x) => x > 0))].sort((a, b) => a - b) : [];
  const zbytek = (abs?.[2] ?? podleLevelu?.[1] ?? s.FUNKCE ?? '').replace(BONUS, (_, misto, op, tour, body) => {
    const seznam = tour.split(',').map((x: string) => x.trim());
    const klic = op === '=' ? seznam.join(', ') : 'ostatní';
    if (!skupiny.has(klic)) skupiny.set(klic, new Map());
    skupiny.get(klic)!.set(Number(misto), Number(body));
    return '';
  });
  const vzorec = zbytek
    .replace(/KDYŽ\s*\(\s*([A-Z_]+)\s*>\s*0\s*;\s*1\s*;\s*0\s*\)/g, '$1')
    .replace(/[A-Z]+_[A-Z_]+/g, (x) => NAZVY[x] ?? x)
    .replace(/\(\s*([^()+*/-]+?)\s*\)/g, '$1').replace(/\s*\*\s*/g, ' × ').replace(/\s*\+\s*/g, ' + ').replace(/\s+/g, ' ').replace(/\s+\)/g, ')').replace(/\(\s+/g, '(').trim();
  const mista = [...new Set([...skupiny.values()].flatMap((m) => [...m.keys()]))].sort((a, b) => a - b);
  return {
    absolutni, levely,
    uvod: `Body za jeden turnaj se počítají ze skóre karty a zaokrouhlují na celé číslo. ${s.TOP_N ? `Do žebříčku se sčítá ${s.TOP_N} nejlepších výsledků hráče.`.replace(/sčítá ([2-4]) nejlepších výsledků/, 'sčítají $1 nejlepší výsledky').replace('1 nejlepších výsledků', '1 nejlepší výsledek') : 'Do žebříčku se sčítají všechny turnaje.'}`,
    vzorec: vzorec || null, mista, bonusy: [...skupiny].map(([tour, body]) => ({ tour, body })),
  };
}
