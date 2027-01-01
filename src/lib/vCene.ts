// Co je v ceně turnaje: green fee, organizace a služby podle tour (src/data/sluzby.json, podle tabulky Romana z 1. 1. 2027).
// Tour, která v tabulce není (WORLD, Legendy a finále pod GOLF TOUR), seznam nemá. U turnaje ve více tour platí hlavní tour.
import data from '../data/sluzby.json';

export const sluzby = data.sluzby as { nazev: string; /** název v seznamu u turnaje, když je v tabulce text místo ano */ vSeznamu?: string; tour: Record<string, true | string | undefined> }[];
/** Skupina tour jako klíč tabulky: „BARCELÓ“ i „BARCELO“ -> BARCELO */
export const klicTour = (skupina: string) => skupina.trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function vCene(tour: { skupina: string; ROK: number }): string[] | null {
  const k = klicTour(tour.skupina), jeho = tour.ROK === data.rok ? sluzby.filter((s) => s.tour[k]) : [];
  if (!jeho.length) return null;
  return [...data.vzdy, ...jeho.map((s) => (s.tour[k] === true ? s.nazev : `${s.vSeznamu ?? s.nazev}: ${s.tour[k]}`))];
}
