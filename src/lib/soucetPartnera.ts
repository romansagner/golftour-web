// Průběžný součet ceny v registraci partnera (bez DPH), počítá se v prohlížeči
import { kc, sKreditem, type Cenik } from './cenik';
import { slugify } from './nazvy';

export interface Volba { karty: { tour: string; pocet: number }[]; turnaje: { nazev: string; cena: number | null; mist: number }[]; flexi: string | null; typ: string; }
/** castka null = cena na míru */
export interface Radek { popis: string; castka: number | null; }
export interface Soucet { radky: Radek[]; celkem: number; naMiru: boolean; poznamky: string[]; }

const kusu = (n: number) => Math.max(0, Math.floor(n) || 0);

/**
 * Karty, turnaje, partnerství a Flexi Kredit se sčítají. Kredit, který je v ceně partnerství, hradí vybrané karty a turnaje, nejvýš do své výše.
 * Flexi Kredit koupený zvlášť je na turnaje, které si partner vybere později, a nic ve formuláři nehradí (Roman 2027-01-01).
 */
export function spocti(c: Cenik, v: Volba): Soucet {
  const radky: Radek[] = [], poznamky: string[] = [];
  let hrani = 0, navic = 0; // vybrané karty a turnaje; kredit koupený zvlášť
  for (const k of v.karty) {
    const ks = kusu(k.pocet), cena = c.karty[slugify(k.tour)];
    if (!ks) continue;
    radky.push({ popis: `Hrací karta ${k.tour} × ${ks}`, castka: cena ? cena * ks : null });
    hrani += (cena ?? 0) * ks;
  }
  const typ = v.typ ? c.partnerstvi[slugify(v.typ)] : null, vCene = typ?.kredit ?? 0;
  if (v.typ && v.typ !== 'Chci poradit s výběrem') radky.push({ popis: sKreditem(v.typ, vCene), castka: typ?.cena ?? null });
  if (v.flexi !== null) {
    const cislo = /^[\d\s.]+(,-+)?\s*(kč)?$/i.test(v.flexi.trim()) ? Number(v.flexi.replace(/\D/g, '')) : 0;
    const castka = cislo || (v.flexi.trim() ? null : c.flexiOd);
    radky.push({ popis: vCene ? 'Flexi Kredit navíc' : 'Flexi Kredit', castka });
    if (cislo && c.flexiOd && cislo < c.flexiOd) poznamky.push(`Nejnižší Flexi Kredit je ${kc(c.flexiOd)}.`);
    navic = castka ?? 0;
  }
  for (const t of v.turnaje) {
    const mist = kusu(t.mist);
    if (!mist) continue;
    radky.push({ popis: `${t.nazev} × ${mist}`, castka: t.cena === null ? null : t.cena * mist });
    hrani += (t.cena ?? 0) * mist;
  }
  const zKreditu = Math.min(hrani, vCene);
  if (zKreditu) radky.push({ popis: 'Hrazeno z Flexi Kreditu v partnerství', castka: -zKreditu });
  if (vCene) poznamky.push(vCene - zKreditu + navic ? `Flexi Kredit, který vám zbývá k čerpání na další turnaje: ${kc(vCene - zKreditu + navic)}.` : 'Flexi Kredit z partnerství je celý využitý na vybrané karty a turnaje.');
  return { radky, poznamky, celkem: radky.reduce((s, r) => s + (r.castka ?? 0), 0), naMiru: radky.some((r) => r.castka === null) };
}
