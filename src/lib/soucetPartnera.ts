// Průběžný součet ceny v registraci partnera (bez DPH), počítá se v prohlížeči
import type { Cenik } from './cenik';
import { slugify } from './nazvy';

export interface Volba { karty: { tour: string; pocet: number }[]; turnaje: { nazev: string; cena: number | null; mist: number }[]; flexi: string | null; typ: string; }
/** castka null = cena na míru */
export interface Radek { popis: string; castka: number | null; od: boolean; }
export interface Soucet { radky: Radek[]; celkem: number; od: boolean; naMiru: boolean; poznamky: string[]; }

export const kc = (n: number) => `${Math.round(n).toLocaleString('cs-CZ')} Kč`;
const kusu = (n: number) => Math.max(0, Math.floor(n) || 0);

export function spocti(c: Cenik, v: Volba): Soucet {
  const radky: Radek[] = [], poznamky: string[] = [];
  for (const k of v.karty) {
    const ks = kusu(k.pocet), cena = c.karty[slugify(k.tour)];
    if (ks) radky.push({ popis: `Hrací karta ${k.tour} × ${ks}`, castka: cena ? cena.castka * ks : null, od: !!cena?.od });
  }
  const typ = v.typ ? c.partnerstvi[slugify(v.typ)] : null;
  if (v.typ && v.typ !== 'Chci poradit s výběrem') radky.push({ popis: v.typ, castka: typ?.castka ?? null, od: !!typ?.od });
  let kredit = typ?.kredit?.castka ?? 0;
  if (v.flexi !== null) {
    const cislo = /^[\d\s.]+(,-+)?\s*(kč)?$/i.test(v.flexi.trim()) ? Number(v.flexi.replace(/\D/g, '')) : 0;
    const castka = cislo || (v.flexi.trim() ? null : c.flexiOd);
    radky.push({ popis: 'Flexi Kredit', castka, od: !cislo });
    kredit += castka ?? 0;
    if (cislo && c.flexiOd && cislo < c.flexiOd) poznamky.push(`Nejnižší Flexi Kredit je ${kc(c.flexiOd)}.`);
  }
  if (typ?.kredit) poznamky.push(`V ceně partnerství je už Flexi Kredit ${typ.kredit.od ? 'od ' : ''}${kc(typ.kredit.castka)}.${v.flexi !== null ? ' Kredit vybraný nahoře je navíc.' : ''}`);
  // jednotlivé turnaje se hradí z Flexi Kreditu (vybraného i toho v partnerství), do součtu jde jen to, na co kredit nestačí
  let turnaje = 0;
  for (const t of v.turnaje) {
    const mist = kusu(t.mist);
    if (!mist) continue;
    radky.push({ popis: `${t.nazev} × ${mist}`, castka: t.cena === null ? null : t.cena * mist, od: false });
    turnaje += (t.cena ?? 0) * mist;
  }
  const zKreditu = Math.min(turnaje, kredit);
  if (zKreditu) radky.push({ popis: 'Turnaje hrazené z Flexi Kreditu', castka: -zKreditu, od: false });
  return { radky, poznamky, celkem: radky.reduce((s, r) => s + (r.castka ?? 0), 0), od: radky.some((r) => r.castka !== null && r.od), naMiru: radky.some((r) => r.castka === null) };
}
