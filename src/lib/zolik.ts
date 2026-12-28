// Žolík na skóre kartě: platí jen pro tour, na kterou ho hráč nahlásil. SCORECARD_ZOLIK_TOUR_IDS = TOUR_ID oddělené
// středníkem (73;76), starší SCORECARD_ZOLIK_TOUR = skupiny tour (EPIC,BARCELO); obojí prázdné = všechny.
import type { Skorekarta, Tour } from './db';

const seznam = (x: unknown) => String(x ?? '').toUpperCase().split(/[,;]/).map((y) => y.trim()).filter(Boolean);

/** Použil hráč na turnaj žolíka, který platí aspoň pro jednu z uvedených tour? */
export function maZolika(k: Skorekarta, toury: Tour[]): boolean {
  if (!(Number(k.radek.ZOLIK) > 0)) return false;
  const ids = seznam(k.radek.ZOLIK_TOUR_IDS);
  if (ids.length) return toury.some((t) => ids.includes(String(t.TOUR_ID)));
  const pro = seznam(k.radek.ZOLIK_TOUR);
  return !pro.length || toury.some((t) => pro.includes(t.skupina.toUpperCase()));
}
