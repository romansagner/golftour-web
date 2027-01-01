// Ceny hracích karet a partnerství se čtou z tabulek článku „Ceník Golf Tour {rok}“ (upravuje se v redakci), jinde na webu zapsané nejsou.
// Tabulku s kartami pozná podle sloupce „1 hráč“, tabulku partnerství podle „Cena celkem“, sazbu a nejnižší kredit podle textu článku.
import { slugify } from './nazvy';

export interface Cenik { /** Kč za hráče */ karty: Record<string, number>; partnerstvi: Record<string, { cena: number; /** Flexi Kredit, který je v ceně */ kredit: number | null }>; flexiOd: number | null; dph: number; }

const prosty = (s: string) => s.replace(/<[^>]*>/g, ' ').replace(/&nbsp;|\u00a0/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
/** „od 60 000 Kč“ v článku = 60 000; „od“ se ve formuláři nepíše (Roman 2027-01-01) */
const cena = (s: string | undefined): number | null => {
  const m = prosty(s ?? '').match(/^(?:od )?(\d[\d ]*) Kč$/i);
  return m ? Number(m[1].replace(/ /g, '')) : null;
};
export const kc = (n: number) => `${n < 0 ? '−' : ''}${Math.round(Math.abs(n)).toLocaleString('cs-CZ')} Kč`;
/** Dovětek za názvem partnerství, aby bylo jasné, kolik kreditu na hraní je už v ceně. */
export const sKreditem = (nazev: string, kredit: number | null | undefined) => (kredit ? `${nazev} (včetně Flexi Kreditu: ${kc(kredit)})` : nazev);

/** null = článek chybí nebo v něm nejsou ceny karet; formulář je pak bez cen. */
export function cenik(body: string | null | undefined): Cenik | null {
  if (!body) return null;
  const vysledek: Cenik = { karty: {}, partnerstvi: {}, flexiOd: null, dph: 21 };
  for (const [tabulka] of body.matchAll(/<table[\s\S]*?<\/table>/gi)) {
    const [hlava, ...radky] = [...tabulka.matchAll(/<tr[\s\S]*?<\/tr>/gi)].map(([r]) => [...r.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((b) => b[1]));
    const sloupec = (nazev: string) => (hlava ?? []).findIndex((b) => slugify(prosty(b)) === slugify(nazev));
    const hrac = sloupec('1 hráč'), celkem = sloupec('Cena celkem'), kredit = sloupec('Z toho Flexi Kredit');
    for (const r of radky) {
      // název je první řádek buňky, pod ním může být popis
      const nazev = slugify(prosty((r[0] ?? '').split(/<br\s*\/?>|<\/p>/i)[0]));
      const c = cena(r[hrac >= 0 ? hrac : celkem]);
      if (!nazev || !c) continue;
      if (hrac >= 0) vysledek.karty[nazev] = c;
      else if (celkem >= 0) vysledek.partnerstvi[nazev] = { cena: c, kredit: cena(r[kredit]) };
    }
  }
  const text = prosty(body);
  vysledek.flexiOd = Number(text.match(/Flexi Kredit od (\d[\d ]*) Kč/i)?.[1].replace(/ /g, '')) || null;
  vysledek.dph = Number(text.match(/DPH (\d+) ?%/i)?.[1]) || 21;
  return Object.keys(vysledek.karty).length ? vysledek : null;
}
