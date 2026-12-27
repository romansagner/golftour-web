// Články z src/data/novinky.json (homepage a stránka /novinky/), od nejnovějšího
import novinky from '../data/novinky.json';
export type Clanek = (typeof novinky.clanky)[number];
export const clanky: Clanek[] = [...novinky.clanky].sort((a, b) => b.datum.localeCompare(a.datum));
