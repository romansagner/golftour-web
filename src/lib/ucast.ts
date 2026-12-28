// Kdo na turnaji opravdu hrál: hráči z výsledkové listiny bez těch, kteří mají prázdnou skóre kartu (nenastoupili).
import type { Skorekarta, Vysledek } from './db';

/** Hráči turnajů (klíč TURNAJ_ID), každý jednou, i když je ve více kategoriích. Hráč = GOLFER_ID, bez něj jméno. */
export function ucastnici(vysledky: Vysledek[], hraci: { GOLFER_ID: number; karty: Skorekarta[] }[]): Map<number, Set<string>> {
  const nenastoupil = new Set<string>(), sKartami = new Set<number>();
  for (const h of hraci) for (const k of h.karty) {
    if (k.rany.some(Boolean)) sKartami.add(k.turnaj.TURNAJ_ID);
    // texas má jen výsledek týmu, jamky v něm nejsou nikdy
    else if (!/texas/i.test(k.TYP_HRY ?? '')) nenastoupil.add(`${k.turnaj.TURNAJ_ID}|${h.GOLFER_ID}`);
  }
  const out = new Map<number, Set<string>>();
  for (const v of vysledky) {
    if (nenastoupil.has(`${v.TURNAJ_ID}|${v.GOLFER_ID}`) && sKartami.has(v.TURNAJ_ID)) continue;
    if (!out.has(v.TURNAJ_ID)) out.set(v.TURNAJ_ID, new Set());
    out.get(v.TURNAJ_ID)!.add(v.GOLFER_ID ? String(v.GOLFER_ID) : v.JMENO);
  }
  return out;
}
