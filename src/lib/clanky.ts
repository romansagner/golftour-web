// Pomocné funkce pro články (ccgt_CLANEK)
import { naHtml, slugify } from './db';

/** Klíč kategorie / tagu do adresy a filtru; stejný pro "Golf Tour" i "golf tour" */
export const klic = (s: string) => slugify(s);

/** Unikátní hodnoty podle klíče s počtem článků, podle abecedy (zobrazí se první nalezený zápis) */
export function unikatni(hodnoty: string[]): { klic: string; nazev: string; pocet: number }[] {
  const m = new Map<string, { klic: string; nazev: string; pocet: number }>();
  for (const h of hodnoty) {
    const k = klic(h);
    if (!k) continue;
    const x = m.get(k);
    if (x) x.pocet++; else m.set(k, { klic: k, nazev: h, pocet: 1 });
  }
  return [...m.values()].sort((a, b) => a.nazev.localeCompare(b.nazev, 'cs'));
}

/** Tělo článku pro web: široké tabulky se na mobilu posouvají, obrázky se načítají postupně. */
export const teloClanku = (v: string | null) => naHtml(v)
  .replace(/<table[\s\S]*?<\/table>/gi, '<div class="tabulka">$&</div>')
  .replace(/<img(?![^>]*\sloading=)/gi, '<img loading="lazy"');
