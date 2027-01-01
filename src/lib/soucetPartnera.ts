// Průběžný součet ceny v registraci partnera (bez DPH), počítá se v prohlížeči
import type { Cenik } from './cenik';
import { slugify } from './nazvy';

export interface Volba { karty: { tour: string; druh: string; pocet: number; jina: string }[]; flexi: string | null; typ: string; }
export interface Radek { popis: string; castka: number | null; od: boolean; }
export interface Soucet { radky: Radek[]; celkem: number; od: boolean; naMiru: boolean; poznamky: string[]; }

export const kc = (n: number) => `${Math.round(n).toLocaleString('cs-CZ')} Kč`;

/** hlavni = tour nabízené ve formuláři, z nich se skládá volba VŠE */
export function spocti(c: Cenik, hlavni: string[], v: Volba): Soucet {
  const radky: Radek[] = [], poznamky: string[] = [];
  const karta = (tour: string) => c.karty[slugify(tour)] ?? null;
  for (const k of v.karty) {
    const ks = Math.max(0, Math.floor(k.pocet) || 0);
    if (!ks) continue;
    const ceny = k.druh === 'vse' ? hlavni.map(karta) : [karta(k.druh === 'jine' ? k.jina : k.tour)];
    const zname = ceny.every((x) => x !== null);
    radky.push({
      popis: `${k.druh === 'vse' ? `Hrací karty ${hlavni.join(', ')}` : `Hrací karta ${k.druh === 'jine' ? k.jina.trim() || 'na jinou tour' : k.tour}`} × ${ks}`,
      castka: zname ? ceny.reduce((s, x) => s + x!.castka, 0) * ks : null, od: ceny.some((x) => x?.od),
    });
  }
  const typ = v.typ ? c.partnerstvi[slugify(v.typ)] : null;
  if (v.typ && v.typ !== 'Chci poradit s výběrem') radky.push({ popis: v.typ, castka: typ?.castka ?? null, od: !!typ?.od });
  if (v.flexi !== null) {
    const cislo = /^[\d\s.]+(,-+)?\s*(kč)?$/i.test(v.flexi.trim()) ? Number(v.flexi.replace(/\D/g, '')) : 0;
    if (cislo) radky.push({ popis: 'Flexi Kredit', castka: cislo, od: false });
    else radky.push({ popis: 'Flexi Kredit', castka: v.flexi.trim() ? null : c.flexiOd, od: true });
    if (cislo && c.flexiOd && cislo < c.flexiOd) poznamky.push(`Nejnižší Flexi Kredit je ${kc(c.flexiOd)}.`);
  }
  if (typ?.kredit) poznamky.push(`V ceně partnerství je už Flexi Kredit ${typ.kredit.od ? 'od ' : ''}${kc(typ.kredit.castka)}.${v.flexi !== null ? ' Kredit vybraný nahoře je navíc.' : ''}`);
  return { radky, poznamky, celkem: radky.reduce((s, r) => s + (r.castka ?? 0), 0), od: radky.some((r) => r.castka !== null && r.od), naMiru: radky.some((r) => r.castka === null) };
}
