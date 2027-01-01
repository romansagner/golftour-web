// Průběžný součet ceny v registraci partnera (bez DPH), počítá se v prohlížeči
import { kc, sKreditem, type Cenik } from './cenik';
import { slugify } from './nazvy';

export interface Volba { karty: { tour: string; pocet: number }[]; turnaje: { nazev: string; cena: number | null; mist: number }[]; flexi: string | null; typ: string; }
/** castka null = cena na míru */
export interface Radek { popis: string; castka: number | null; }
export interface Soucet { radky: Radek[]; celkem: number; naMiru: boolean; poznamky: string[]; }

const kusu = (n: number) => Math.max(0, Math.floor(n) || 0);

/** Karty, turnaje a Flexi Kredit se jen sčítají: kredit je na turnaje, které si partner vybere později (Roman 2027-01-01). */
export function spocti(c: Cenik, v: Volba): Soucet {
  const radky: Radek[] = [], poznamky: string[] = [];
  for (const k of v.karty) {
    const ks = kusu(k.pocet), cena = c.karty[slugify(k.tour)];
    if (ks) radky.push({ popis: `Hrací karta ${k.tour} × ${ks}`, castka: cena ? cena * ks : null });
  }
  const typ = v.typ ? c.partnerstvi[slugify(v.typ)] : null, vCene = typ?.kredit ?? 0;
  if (v.typ && v.typ !== 'Chci poradit s výběrem') radky.push({ popis: sKreditem(v.typ, vCene), castka: typ?.cena ?? null });
  if (v.flexi !== null) {
    const cislo = /^[\d\s.]+(,-+)?\s*(kč)?$/i.test(v.flexi.trim()) ? Number(v.flexi.replace(/\D/g, '')) : 0;
    const castka = cislo || (v.flexi.trim() ? null : c.flexiOd);
    radky.push({ popis: vCene ? 'Flexi Kredit navíc' : 'Flexi Kredit', castka });
    if (cislo && c.flexiOd && cislo < c.flexiOd) poznamky.push(`Nejnižší Flexi Kredit je ${kc(c.flexiOd)}.`);
    if (vCene && castka) poznamky.push(`Flexi Kredit k čerpání na turnajích celkem: ${kc(vCene + castka)}.`);
  }
  for (const t of v.turnaje) {
    const mist = kusu(t.mist);
    if (mist) radky.push({ popis: `${t.nazev} × ${mist}`, castka: t.cena === null ? null : t.cena * mist });
  }
  return { radky, poznamky, celkem: radky.reduce((s, r) => s + (r.castka ?? 0), 0), naMiru: radky.some((r) => r.castka === null) };
}
