// Pomocné funkce pro články (ccgt_CLANEK)
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { naHtml, slugify, type Clanek } from './db';

/** Klíč kategorie / tagu do adresy a filtru; stejný pro "Golf Tour" i "golf tour" */
export const klic = (s: string) => slugify(s);

/** Článek „Ochrana osobních údajů“ se pozná podle nadpisu. Odkazuje na něj zápatí, mezi novinkami a v přehledu článků není. */
export const jeOchranaUdaju = (c: Clanek) => slugify(c.nadpis) === 'ochrana-osobnich-udaju';

/** Je článek v novinkách na homepage a v přehledu článků? */
export const jeVPrehledu = (c: Clanek) => c.vPrehledu && !jeOchranaUdaju(c);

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

// Tři a více fotek nahraných v redakci (/foto/…) hned za sebou, bez nastavené šířky a obtékání = fotogalerie.
// Popisek pod fotkou i v prohlížeči je její alternativní text (v redakci pole „Popis fotky“). Prohlížeč přes celou obrazovku obsluhuje skript v components/Galerie.astro.
const FOTKA = String.raw`<img\b(?![^>]*\s(?:width|align|style)=)(?=[^>]*\ssrc="\/foto\/)[^>]*>`;
const RADA = new RegExp(String.raw`(?:<p>\s*)?${FOTKA}(?:(?:\s|<br\s*\/?>|<\/?p>)*${FOTKA}){2,}(?:\s*<\/p>)?`, 'gi');
const OKNO = '<dialog class="galerie-okno" aria-label="Fotogalerie"><img alt=""><button type="button" class="galerie-zavrit" aria-label="Zavřít">×</button>'
  + '<button type="button" class="galerie-sipka galerie-zpet" aria-label="Předchozí fotka">‹</button><button type="button" class="galerie-sipka galerie-dal" aria-label="Další fotka">›</button>'
  + '<p class="galerie-pocet" aria-live="polite"></p></dialog>';
const galerie = (rada: string) => `<div class="galerie clanek-galerie"><div class="galerie-mrizka">${rada.match(/<img\b[^>]*>/gi)!.map((f) => {
  const popis = f.match(/\salt="([^"]*)"/i)?.[1].trim();
  return `<figure><a href="${f.match(/\ssrc="([^"]*)"/i)![1]}">${f}</a>${popis ? `<figcaption>${popis}</figcaption>` : ''}</figure>`;
}).join('')}</div>${OKNO}</div>`;

/** Tělo článku pro web: v prostém textu zůstanou konce řádků, široké tabulky se na mobilu posouvají, obrázky se načítají postupně. */
export function teloClanku(v: string | null): string {
  if (!/<[a-z][\s\S]*>/i.test(v ?? '')) return naHtml(v).replace(/\r?\n/g, '<br>');
  return naHtml(v)
    .replace(/(<(?:a|img)\b[^>]*?\s(?:src|href)=")([^"]*)(")/gi, (_, a, x, b) => a + adresaZeStarehoWebu(x) + b)
    .replace(/<table[\s\S]*?<\/table>/gi, '<div class="tabulka">$&</div>')
    .replace(RADA, galerie)
    .replace(/<img(?![^>]*\sloading=)/gi, '<img loading="lazy"');
}
