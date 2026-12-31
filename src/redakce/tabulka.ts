// Redakce: obecné ukládání řádku do tabulky ccgt_…. Délky textů, povolené hodnoty a prázdné hodnoty se řídí skutečnou
// podobou sloupců v databázi (SHOW COLUMNS), sloupec, který v ní chybí, se ve formuláři ani neukáže.
import type mysql from 'mysql2/promise';
import { Chyba, sDb, telo, ulozeno, type RedakceEnv } from './zaklad';

export type Hodnota = string | number | null;
export interface Popis {
  tabulka: string; prefix: string;
  /** sloupce (bez předpony), které jdou v redakci měnit, a jejich název pro hlášení chyb */
  pole: Record<string, string>;
  povinne: string[];
  /** sloupce se souborem nahraným v redakci do R2 */
  soubory?: string[]; barvy?: string[]; odkazy?: string[];
}
interface Sloupec { Field: string; Type: string; Null: 'YES' | 'NO'; Default: string | null; Extra: string; }
export type Sloupce = Map<string, Sloupec>;

export async function sloupceTabulky(c: mysql.Connection, p: Pick<Popis, 'tabulka' | 'prefix'>): Promise<Sloupce> {
  const [r] = await c.query(`SHOW COLUMNS FROM ${p.tabulka}`);
  return new Map((r as Sloupec[]).map((s) => [s.Field.startsWith(p.prefix) ? s.Field.slice(p.prefix.length) : s.Field, s]));
}
const delka = (s: Sloupec) => Number(s.Type.match(/^(?:var)?char\((\d+)\)/i)?.[1] ?? 0);
const jeText = (s: Sloupec) => /char|text|enum/i.test(s.Type);
const jeDatum = (s: Sloupec) => /^date/i.test(s.Type);
/** Sloupce pro formulář: název a nejvyšší délka textu (0 = bez omezení). */
export const proFormular = (p: Popis, s: Sloupce): Record<string, number> => Object.fromEntries(Object.keys(p.pole).filter((k) => s.has(k)).map((k) => [k, delka(s.get(k)!)]));
/** Řádek z databáze bez předpon v názvech sloupců; nulové datum = null. */
export const bezPredpon = (r: Record<string, unknown>, prefix: string): Record<string, unknown> =>
  Object.fromEntries(Object.entries(r).map(([k, v]) => [k.startsWith(prefix) ? k.slice(prefix.length) : k, typeof v === 'string' && v.startsWith('0000-00-00') ? null : v]));
/** Prázdná hodnota; sloupec, který NULL nedovolí, dostane prázdný text, nulu nebo nulové datum. */
const prazdna = (s: Sloupec): Hodnota => (s.Null === 'YES' ? null : jeDatum(s) ? '0000-00-00' : jeText(s) ? '' : 0);
export const platneDatum = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(`${d}T00:00:00Z`).toJSON()?.slice(0, 10) === d;

/** Ověří a převede hodnoty k uložení; co v požadavku není, se v databázi nemění. */
export function overRadek(p: Popis, sl: Sloupce, vstup: Record<string, unknown>): Record<string, Hodnota> {
  const s: Record<string, Hodnota> = {};
  for (const [k, nazev] of Object.entries(p.pole)) {
    if (!(k in vstup)) continue;
    const def = sl.get(k), v = vstup[k];
    if (v !== null && typeof v !== 'string') throw new Chyba(400, `${nazev}: neplatná hodnota.`);
    const t = v?.trim() ?? '';
    if (!def) throw new Chyba(400, `${nazev}: v databázi pro tento údaj chybí sloupec ${p.prefix}${k}.`);
    if (!t) {
      if (p.povinne.includes(k)) throw new Chyba(400, `Vyplň pole ${nazev}.`);
      s[k] = prazdna(def);
      continue;
    }
    const max = delka(def), vyber = def.Type.match(/^enum\((.*)\)/i)?.[1];
    if (max && [...t].length > max) throw new Chyba(400, `${nazev}: nejvýš ${max} znaků.`);
    if (/^text/i.test(def.Type) && new TextEncoder().encode(t).length > 65535) throw new Chyba(400, `${nazev}: text je příliš dlouhý.`);
    if (vyber && !vyber.split(',').includes(`'${t}'`)) throw new Chyba(400, `${nazev}: neplatná hodnota.`);
    if (jeDatum(def) && !platneDatum(t)) throw new Chyba(400, `${nazev}: neplatné datum.`);
    if (p.barvy?.includes(k) && !/^(#[0-9a-f]{6}|white|black)$/i.test(t)) throw new Chyba(400, `${nazev}: neplatná barva.`);
    if (p.odkazy?.includes(k) && !/^https?:\/\/\S+$/i.test(t)) throw new Chyba(400, `${nazev}: adresa má začínat https://.`);
    // nahraný soubor, nebo název či cesta staršího souboru z webu (při založení kopie)
    if (p.soubory?.includes(k) && !/^(\/foto\/(tour|turnaj|soutez)\/[a-z0-9-]+|([\p{L}\d_][\p{L}\d_ .-]*\/)*[\p{L}\d_][\p{L}\d_ .-]*)\.(webp|jpe?g|png|gif|pdf)$/iu.test(t)) throw new Chyba(400, `${nazev}: soubor není nahraný z redakce.`);
    if (/^(tiny|small|medium|big)?int/i.test(def.Type)) {
      if (!/^-?\d{1,9}$/.test(t) || (/^smallint/i.test(def.Type) && Math.abs(Number(t)) > 32767)) throw new Chyba(400, `${nazev}: má to být celé číslo.`);
      s[k] = Number(t);
    } else if (/^(double|float|decimal)/i.test(def.Type)) {
      if (!/^-?\d{1,6}([.,]\d{1,4})?$/.test(t)) throw new Chyba(400, `${nazev}: má to být číslo.`);
      s[k] = Number(t.replace(',', '.'));
    } else s[k] = t;
  }
  return s;
}

const jmeno = (sl: Sloupce, k: string) => `\`${sl.get(k)!.Field}\``;
export async function zmenRadek(c: mysql.Connection, p: Popis, sl: Sloupce, id: number, s: Record<string, Hodnota>): Promise<void> {
  const k = Object.keys(s);
  if (k.length) await c.query(`UPDATE ${p.tabulka} SET ${k.map((x) => `${jmeno(sl, x)} = ?`).join(', ')} WHERE ${p.prefix}ID = ?`, [...k.map((x) => s[x]), id]);
}
/** Vloží řádek a vrátí jeho ID. Povinné sloupce, které redakce nezná, dostanou prázdnou hodnotu. */
export async function vlozRadek(c: mysql.Connection, p: Pick<Popis, 'tabulka' | 'prefix'>, sl: Sloupce, hodnoty: Record<string, Hodnota>): Promise<number> {
  const s = { ...hodnoty };
  for (const [k, d] of sl) {
    if (k in s || k === 'ID' || d.Null === 'YES' || d.Default !== null || /auto_increment|default_generated/i.test(d.Extra)) continue;
    s[k] = /^enum/i.test(d.Type) ? d.Type.match(/'([^']*)'/)![1] : prazdna(d);
  }
  if (!/auto_increment/i.test(sl.get('ID')!.Extra)) {
    const [r] = await c.query(`SELECT COALESCE(MAX(${p.prefix}ID), 0) + 1 AS id FROM ${p.tabulka}`);
    s.ID = Number((r as { id: number }[])[0].id);
  }
  const k = Object.keys(s);
  const [r] = await c.query(`INSERT INTO ${p.tabulka} (${k.map((x) => jmeno(sl, x)).join(', ')}) VALUES (${k.map(() => '?').join(', ')})`, k.map((x) => s[x]));
  return Number(s.ID ?? (r as mysql.ResultSetHeader).insertId);
}
/** Uloží všechno, nebo nic. */
export async function najednou<T>(c: mysql.Connection, prace: () => Promise<T>): Promise<T> {
  await c.beginTransaction();
  try { const v = await prace(); await c.commit(); return v; }
  catch (e) { await c.rollback().catch(() => {}); throw e; }
}

/** Pořadí v přehledu (sloupec SEQ): v požadavku je [[ID, pořadí], …], jen změněné řádky. */
export async function ulozPoradi(req: Request, env: RedakceEnv, { tabulka, prefix }: Popis, zmizelo: string): Promise<Response> {
  const p = (await telo(req)).poradi;
  const platne = Array.isArray(p) && p.length > 0 && p.length <= 500 && p.every((x) => Array.isArray(x) && x.length === 2 && x.every((n) => Number.isSafeInteger(n) && n > 0 && n < 1e6));
  if (!platne || new Set(p.map((x) => x[0])).size !== p.length) throw new Chyba(400, 'Neplatné pořadí.');
  const dvojice = p as [number, number][], ids = dvojice.map(([i]) => i), otazniky = ids.map(() => '?').join(', ');
  const verejne = await sDb(env, async (c) => {
    const r = (await c.query(`SELECT ${prefix}FLAG AS flag FROM ${tabulka} WHERE ${prefix}ID IN (${otazniky})`, ids))[0] as { flag: string }[];
    if (r.length !== ids.length) throw new Chyba(409, zmizelo);
    // jeden příkaz, takže se nemůže uložit jen část pořadí
    await c.query(`UPDATE ${tabulka} SET ${prefix}SEQ = CASE ${prefix}ID ${dvojice.map(() => 'WHEN ? THEN ?').join(' ')} END WHERE ${prefix}ID IN (${otazniky})`, [...dvojice.flat(), ...ids]);
    return r.some((x) => x.flag === 'Y');
  }, tabulka);
  return ulozeno(env, verejne);
}
