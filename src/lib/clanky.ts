// Pomocné funkce pro články (ccgt_CLANEK)
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { naHtml, slugify, type Clanek } from './db';

/** Klíč kategorie / tagu do adresy a filtru; stejný pro "Golf Tour" i "golf tour" */
export const klic = (s: string) => slugify(s);

/** Článek „Ochrana osobních údajů“ se pozná podle nadpisu. Odkazuje na něj zápatí, mezi novinkami a v přehledu článků není. */
export const jeOchranaUdaju = (c: Clanek) => slugify(c.nadpis) === 'ochrana-osobnich-udaju';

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

// Obrázky a odkazy převzaté ze starého webu mají relativní adresu ("images/aaa/…", "index.php/…"), proto se doplní jeho doména.
// Soubor "images/aaa/articles/{cesta}" zkopírovaný do public/img/article/{cesta} má přednost.
const STARY_WEB = 'https://www.golftour.cz/';
function adresaZeStarehoWebu(x: string): string {
  if (/^([a-z][a-z\d+.-]*:|\/\/|\/(?!images\/)|#)/i.test(x)) return x;
  const cesta = x.replace(/^\/+/, '');
  const f = cesta.match(/^images\/aaa\/articles?\/([^?#]+)/i)?.[1];
  if (f && !f.includes('..') && existsSync(join(process.cwd(), 'public/img/article', decodeURI(f)))) return `/img/article/${f}`;
  return STARY_WEB + cesta;
}

/** Tělo článku pro web: v prostém textu zůstanou konce řádků, široké tabulky se na mobilu posouvají, obrázky se načítají postupně. */
export function teloClanku(v: string | null): string {
  if (!/<[a-z][\s\S]*>/i.test(v ?? '')) return naHtml(v).replace(/\r?\n/g, '<br>');
  return naHtml(v)
    .replace(/(<(?:a|img)\b[^>]*?\s(?:src|href)=")([^"]*)(")/gi, (_, a, x, b) => a + adresaZeStarehoWebu(x) + b)
    .replace(/<table[\s\S]*?<\/table>/gi, '<div class="tabulka">$&</div>')
    .replace(/<img(?![^>]*\sloading=)/gi, '<img loading="lazy"');
}
