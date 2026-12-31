// Redakce, sekce Tour (ccgt_TOUR) a Turnaje (ccgt_TURNAJ s vazbou na tour ccgt_TURNAJ_TOUR). Přihlášení už ověřil api.ts.
import type mysql from 'mysql2/promise';
import { bezPredpon, najednou, overRadek, platneDatum, proFormular, sloupceTabulky, vlozRadek, zmenRadek, type Popis } from './tabulka';
import { Chyba, json, sDb, telo, ulozeno, type RedakceEnv } from './zaklad';

const TOUR: Popis = {
  tabulka: 'ccgt_TOUR', prefix: 'TOUR_', povinne: ['FLAG', 'NAZEV', 'ROK', 'GROUP'],
  pole: {
    FLAG: 'Stav', NAZEV: 'Název', ROK: 'Rok', GROUP: 'Série', ROCNIK: 'Ročník', SEQ: 'Pořadí', POPIS: 'Popis', FINALISTE: 'Počet finalistů', BG_COLOR: 'Barva tour', COLOR: 'Barva textu',
    VITEZ: 'Vítěz', VITEZ_GOLFER_ID: 'Číslo hráče', LOGO_FILE: 'Úvodní fotka', LETAK: 'Leták', LETAK_FILE: 'Leták', SLIDER_1: 'První obrázek', SLIDER_2: 'Druhý obrázek', INFOGRAFIKA: 'Infografika',
    PROP_TOUR: 'Propozice, tour', PROP_SYSTEM: 'Propozice, systém', PROP_DALSI: 'Propozice, další',
  },
  soubory: ['LOGO_FILE', 'LETAK', 'LETAK_FILE', 'SLIDER_1', 'SLIDER_2', 'INFOGRAFIKA'], barvy: ['BG_COLOR', 'COLOR'],
};
const TURNAJ: Popis = {
  tabulka: 'ccgt_TURNAJ', prefix: 'TURNAJ_', povinne: ['FLAG', 'NAZEV', 'TOUR_ID', 'DATUM_OD'],
  pole: {
    FLAG: 'Stav', NAZEV: 'Název', TOUR_ID: 'Hlavní tour', HRISTE_ID: 'Hřiště', DATUM_OD: 'Datum', DATUM_DO: 'Konec', CAS: 'Čas', CGF_ID: 'Číslo turnaje na ČGF', CGF_LINK: 'Odkaz na ČGF',
    PRICE_KREDIT: 'Poplatek za turnaj', PRICE_START: 'Cena od', PRICE_FULL: 'Plná cena', INTRO_POPIS: 'Krátký popis', POPIS: 'Popis', PROGRAM: 'Program', PROPOZICE: 'Propozice', OTHER: 'Další informace',
    STARTOVKA_FILE: 'Startovka', STARTOVKA_IMG: 'Obrázek startovky', OBED_TXT: 'Menu', OBED_IMG: 'Obrázek menu', INFOGRAFIKA: 'Infografika', GALLERY_ID: 'Fotogalerie',
    VITEZ: 'Vítěz', VITEZ_GOLFER_ID: 'Číslo hráče', VITEZ_BODY: 'Body vítěze', HOUSKY: 'Housky', KOLACKY: 'Koláčky', LEVEL: 'Body pro vítěze', KOEFICIENT: 'Koeficient',
  },
  soubory: ['STARTOVKA_FILE', 'STARTOVKA_IMG', 'OBED_IMG', 'INFOGRAFIKA'], odkazy: ['CGF_LINK'],
};
const VAZBA = { tabulka: 'ccgt_TURNAJ_TOUR', prefix: 'TURNAJ_TOUR_' };
type Radky = Record<string, unknown>[];
const dotaz = async (c: mysql.Connection, sql: string, hodnoty: unknown[] = []) => (await c.query(sql, hodnoty))[0] as Radky;
const klicSerie = (v: unknown) => String(v ?? '').trim().toLocaleUpperCase('cs');

/**
 * Přečísluje turnaje zadaných sérií: PORADI = kolikátý je turnaj v ročníku tour, GLOBAL_SEQ = kolikátý je v sérii od prvního ročníku.
 * Číslují se jen turnaje s FLAG = Y podle data; vazba jen do soutěží (KALENDAR = N) číslo nemá.
 */
async function precisluj(c: mysql.Connection, serie: Set<string>): Promise<void> {
  if (!serie.size) return;
  const r = await dotaz(c, `SELECT v.*, z.TURNAJ_FLAG AS Z_FLAG, t.TOUR_GROUP AS SERIE FROM ccgt_TURNAJ_TOUR v
    JOIN ccgt_TURNAJ z ON z.TURNAJ_ID = v.TURNAJ_TOUR_TURNAJ_ID JOIN ccgt_TOUR t ON t.TOUR_ID = v.TURNAJ_TOUR_TOUR_ID
    WHERE UPPER(TRIM(t.TOUR_GROUP)) IN (${[...serie].map(() => '?').join(', ')}) ORDER BY z.TURNAJ_DATUM_OD, z.TURNAJ_ID`, [...serie]);
  const vTour = new Map<number, number>(), vSerii = new Map<string, number>(), zmeny: [number, number | null, number | null][] = [];
  const dalsi = <K>(m: Map<K, number>, k: K) => { const n = (m.get(k) ?? 0) + 1; m.set(k, n); return n; };
  const cislo = (v: unknown) => (v === null || v === undefined ? null : Number(v));
  for (const x of r) {
    const pocita = x.Z_FLAG === 'Y' && x.TURNAJ_TOUR_KALENDAR !== 'N';
    const poradi = pocita ? dalsi(vTour, Number(x.TURNAJ_TOUR_TOUR_ID)) : null, seq = pocita ? dalsi(vSerii, klicSerie(x.SERIE)) : null;
    if (cislo(x.TURNAJ_TOUR_PORADI) !== poradi || cislo(x.TURNAJ_TOUR_GLOBAL_SEQ) !== seq) zmeny.push([Number(x.TURNAJ_TOUR_ID), poradi, seq]);
  }
  if (!zmeny.length) return;
  const kdyz = `CASE TURNAJ_TOUR_ID ${zmeny.map(() => 'WHEN ? THEN ?').join(' ')} END`;
  await c.query(`UPDATE ccgt_TURNAJ_TOUR SET TURNAJ_TOUR_PORADI = ${kdyz}, TURNAJ_TOUR_GLOBAL_SEQ = ${kdyz} WHERE TURNAJ_TOUR_ID IN (${zmeny.map(() => '?').join(', ')})`,
    [...zmeny.flatMap(([id, p]) => [id, p]), ...zmeny.flatMap(([id, , s]) => [id, s]), ...zmeny.map(([id]) => id)]);
}

/** Vyřídí požadavky na tour…; null = neznámý požadavek. */
export async function tourApi(req: Request, env: RedakceEnv, cesta: string): Promise<Response | null> {
  const m = req.method;
  if (cesta === 'tour' && m === 'GET') {
    return json(await sDb(env, async (c) => {
      const sl = await sloupceTabulky(c, TOUR);
      const chce = ['ID', 'FLAG', 'NAZEV', 'ROK', 'GROUP', 'SEQ', 'LOGO_FILE', 'VITEZ', 'BG_COLOR', 'COLOR', 'ROCNIK'].filter((k) => sl.has(k));
      const r = await dotaz(c, `SELECT ${chce.map((k) => `\`${sl.get(k)!.Field}\``).join(', ')} FROM ${TOUR.tabulka} ORDER BY TOUR_ROK DESC, TOUR_SEQ, TOUR_ID`);
      return { tour: r.map((x) => bezPredpon(x, TOUR.prefix)), sloupce: proFormular(TOUR, sl) };
    }, TOUR.tabulka));
  }
  // pořadí v přehledu: [[ID, pořadí], …], jen změněné tour
  if (cesta === 'tour/poradi' && m === 'PUT') {
    const p = (await telo(req)).poradi;
    const platne = Array.isArray(p) && p.length > 0 && p.length <= 500 && p.every((x) => Array.isArray(x) && x.length === 2 && x.every((n) => Number.isSafeInteger(n) && n > 0 && n < 1e6));
    if (!platne || new Set(p.map((x) => x[0])).size !== p.length) throw new Chyba(400, 'Neplatné pořadí tour.');
    const dvojice = p as [number, number][], ids = dvojice.map(([i]) => i), otazniky = ids.map(() => '?').join(', ');
    const verejne = await sDb(env, async (c) => {
      const r = await dotaz(c, `SELECT TOUR_FLAG FROM ccgt_TOUR WHERE TOUR_ID IN (${otazniky})`, ids);
      if (r.length !== ids.length) throw new Chyba(409, 'Tour se mezitím změnily. Načti stránku znovu.');
      // jeden příkaz, takže se nemůže uložit jen část pořadí
      await c.query(`UPDATE ccgt_TOUR SET TOUR_SEQ = CASE TOUR_ID ${dvojice.map(() => 'WHEN ? THEN ?').join(' ')} END WHERE TOUR_ID IN (${otazniky})`, [...dvojice.flat(), ...ids]);
      return r.some((x) => x.TOUR_FLAG === 'Y');
    }, TOUR.tabulka);
    return ulozeno(env, verejne);
  }
  const id = Number(cesta.match(/^tour\/(\d{1,9})$/)?.[1] ?? 0);
  if (id && m === 'GET') {
    const r = await sDb(env, (c) => dotaz(c, 'SELECT * FROM ccgt_TOUR WHERE TOUR_ID = ?', [id]), TOUR.tabulka);
    if (!r.length) throw new Chyba(404, 'Tour v databázi není.');
    return json({ radek: bezPredpon(r[0], TOUR.prefix) });
  }
  if (!((cesta === 'tour' && m === 'POST') || (id && m === 'PUT'))) return null;
  const vstup = await telo(req);
  const { noveId, verejne } = await sDb(env, async (c) => {
    const sl = await sloupceTabulky(c, TOUR), s = overRadek(TOUR, sl, vstup);
    if (!id) {
      for (const k of TOUR.povinne) if (!s[k]) throw new Chyba(400, `Vyplň pole ${TOUR.pole[k]}.`);
      return { noveId: await vlozRadek(c, TOUR, sl, s), verejne: s.FLAG === 'Y' };
    }
    if (!Object.keys(s).length) throw new Chyba(400, 'Není co uložit.');
    const [pred] = await dotaz(c, 'SELECT TOUR_FLAG, TOUR_GROUP FROM ccgt_TOUR WHERE TOUR_ID = ?', [id]);
    if (!pred) throw new Chyba(404, 'Tour v databázi není.');
    await najednou(c, async () => {
      await zmenRadek(c, TOUR, sl, id, s);
      if (s.GROUP && klicSerie(s.GROUP) !== klicSerie(pred.TOUR_GROUP)) await precisluj(c, new Set([klicSerie(s.GROUP), klicSerie(pred.TOUR_GROUP)]));
    });
    return { noveId: id, verejne: pred.TOUR_FLAG === 'Y' || s.FLAG === 'Y' };
  }, TOUR.tabulka);
  return ulozeno(env, verejne, { id: noveId });
}

type Vazba = { tour: number; kalendar: boolean };
/** Tour turnaje z požadavku; hlavní tour je v kalendáři vždycky. null = vazby se nemění. */
function vazbyZ(v: unknown): Vazba[] | null {
  if (v === undefined) return null;
  if (!Array.isArray(v) || v.length > 30 || !v.every((x) => Number.isSafeInteger(x?.tour) && x.tour > 0 && typeof x.kalendar === 'boolean')) throw new Chyba(400, 'Neplatný seznam tour.');
  return v.map((x) => ({ tour: x.tour, kalendar: x.kalendar }));
}

/** Vyřídí požadavky na turnaje…; null = neznámý požadavek. */
export async function turnajeApi(req: Request, env: RedakceEnv, cesta: string, url: URL): Promise<Response | null> {
  const m = req.method;
  if (cesta === 'turnaje' && m === 'GET') {
    const chce = Number(url.searchParams.get('rok')) || 0;
    return json(await sDb(env, async (c) => {
      const roky = (await dotaz(c, 'SELECT YEAR(TURNAJ_DATUM_OD) AS rok, COUNT(*) AS n FROM ccgt_TURNAJ GROUP BY YEAR(TURNAJ_DATUM_OD) ORDER BY rok DESC')).map((x) => Number(x.rok)).filter(Boolean);
      const rok = roky.includes(chce) ? chce : roky[0] ?? new Date().getUTCFullYear();
      const turnaje = await dotaz(c, `SELECT TURNAJ_ID, TURNAJ_FLAG, TURNAJ_NAZEV, TURNAJ_TOUR_ID, TURNAJ_HRISTE_ID, TURNAJ_DATUM_OD, TURNAJ_DATUM_DO, TURNAJ_VITEZ FROM ccgt_TURNAJ
        WHERE TURNAJ_DATUM_OD >= ? AND TURNAJ_DATUM_OD <= ? ORDER BY TURNAJ_DATUM_OD, TURNAJ_ID`, [`${rok}-01-01`, `${rok}-12-31`]);
      const vazby = turnaje.length ? await dotaz(c, `SELECT TURNAJ_TOUR_TURNAJ_ID AS turnaj, TURNAJ_TOUR_TOUR_ID AS tour FROM ccgt_TURNAJ_TOUR WHERE TURNAJ_TOUR_TURNAJ_ID IN (${turnaje.map(() => '?').join(', ')})`, turnaje.map((x) => x.TURNAJ_ID)) : [];
      return { rok, roky, turnaje: turnaje.map((x) => bezPredpon(x, TURNAJ.prefix)), vazby };
    }, TURNAJ.tabulka));
  }
  // nabídky pro formulář
  if (cesta === 'turnaje/nabidky' && m === 'GET') {
    return json(await sDb(env, async (c) => ({
      sloupce: proFormular(TURNAJ, await sloupceTabulky(c, TURNAJ)),
      jenSoutez: (await sloupceTabulky(c, VAZBA)).has('KALENDAR'),
      tour: (await dotaz(c, 'SELECT TOUR_ID, TOUR_FLAG, TOUR_NAZEV, TOUR_ROK, TOUR_GROUP, TOUR_BG_COLOR, TOUR_COLOR FROM ccgt_TOUR ORDER BY TOUR_ROK DESC, TOUR_SEQ, TOUR_ID')).map((x) => bezPredpon(x, 'TOUR_')),
      hriste: (await dotaz(c, 'SELECT HRISTE_ID, HRISTE_FLAG, HRISTE_NAZEV FROM ccgt_HRISTE')).map((x) => bezPredpon(x, 'HRISTE_')),
      galerie: (await dotaz(c, "SELECT GAL_ID, GAL_DATUM, GAL_NADPIS FROM ccgt_GALLERY WHERE GAL_FLAG = 'Y' ORDER BY GAL_DATUM DESC").catch(() => [] as Radky)).map((x) => bezPredpon(x, 'GAL_')),
    }), TURNAJ.tabulka));
  }
  const id = Number(cesta.match(/^turnaje\/(\d{1,9})$/)?.[1] ?? 0);
  if (id && m === 'GET') {
    return json(await sDb(env, async (c) => {
      const [r] = await dotaz(c, 'SELECT * FROM ccgt_TURNAJ WHERE TURNAJ_ID = ?', [id]);
      if (!r) throw new Chyba(404, 'Turnaj v databázi není.');
      const vazby = await dotaz(c, 'SELECT * FROM ccgt_TURNAJ_TOUR WHERE TURNAJ_TOUR_TURNAJ_ID = ? ORDER BY TURNAJ_TOUR_ID', [id]);
      return { radek: bezPredpon(r, TURNAJ.prefix), vazby: vazby.map((v) => ({ tour: Number(v.TURNAJ_TOUR_TOUR_ID), kalendar: v.TURNAJ_TOUR_KALENDAR !== 'N', cislo: v.TURNAJ_TOUR_GLOBAL_SEQ })) };
    }, TURNAJ.tabulka));
  }
  if (!((cesta === 'turnaje' && m === 'POST') || (id && m === 'PUT'))) return null;
  const vstup = await telo(req), noveVazby = vazbyZ(vstup.TOURY);
  const { noveId, verejne } = await sDb(env, async (c) => {
    const sl = await sloupceTabulky(c, TURNAJ), s = overRadek(TURNAJ, sl, vstup);
    const [pred] = id ? await dotaz(c, 'SELECT TURNAJ_FLAG, TURNAJ_TOUR_ID, TURNAJ_HRISTE_ID, TURNAJ_DATUM_OD, TURNAJ_DATUM_DO FROM ccgt_TURNAJ WHERE TURNAJ_ID = ?', [id]) : [];
    if (id && !pred) throw new Chyba(404, 'Turnaj v databázi není.');
    if (!id) for (const k of TURNAJ.povinne) if (!s[k]) throw new Chyba(400, `Vyplň pole ${TURNAJ.pole[k]}.`);
    if (id && !Object.keys(s).length && !noveVazby) throw new Chyba(400, 'Není co uložit.');
    const od = String(s.DATUM_OD ?? pred?.TURNAJ_DATUM_OD ?? ''), konec = String(('DATUM_DO' in s ? s.DATUM_DO : pred?.TURNAJ_DATUM_DO) ?? '');
    if (('DATUM_OD' in s || 'DATUM_DO' in s) && platneDatum(konec) && konec < od) throw new Chyba(400, 'Konec turnaje je dřív než jeho začátek.');
    if (s.HRISTE_ID && !(await dotaz(c, 'SELECT 1 FROM ccgt_HRISTE WHERE HRISTE_ID = ?', [s.HRISTE_ID])).length) throw new Chyba(400, 'Hřiště v databázi není.');

    const hlavni = Number(s.TOUR_ID ?? pred?.TURNAJ_TOUR_ID);
    const hlavniZmena = !id || hlavni !== Number(pred.TURNAJ_TOUR_ID);
    const vysledek = await najednou(c, async () => {
      const zid = id || await vlozRadek(c, TURNAJ, sl, s);
      if (id) await zmenRadek(c, TURNAJ, sl, id, s);
      const stare = await dotaz(c, 'SELECT * FROM ccgt_TURNAJ_TOUR WHERE TURNAJ_TOUR_TURNAJ_ID = ?', [zid]);
      const dotcene = new Set(stare.map((v) => Number(v.TURNAJ_TOUR_TOUR_ID)));
      if (noveVazby || hlavniZmena) {
        // jen nová hlavní tour: ostatní vazby zůstanou, dosavadní hlavní se nahradí
        const zaklad = noveVazby ?? stare.filter((v) => v.TURNAJ_TOUR_HLAVNI !== 'Y').map((v) => ({ tour: Number(v.TURNAJ_TOUR_TOUR_ID), kalendar: v.TURNAJ_TOUR_KALENDAR !== 'N' }));
        const maji = new Map(zaklad.map((v) => [v.tour, v.kalendar]));
        maji.set(hlavni, true);
        const zname = await dotaz(c, `SELECT TOUR_ID FROM ccgt_TOUR WHERE TOUR_ID IN (${[...maji].map(() => '?').join(', ')})`, [...maji.keys()]);
        if (zname.length !== maji.size) throw new Chyba(400, 'Vybraná tour v databázi není.');
        const vsl = await sloupceTabulky(c, VAZBA), umiKalendar = vsl.has('KALENDAR');
        if (!umiKalendar && [...maji.values()].includes(false)) throw new Chyba(409, 'Databáze zatím neumí zařazení jen do soutěží. Spusť v ní jednou skript 63_souteze_2024_2025.sql.');
        const pryc = stare.filter((v) => !maji.has(Number(v.TURNAJ_TOUR_TOUR_ID))).map((v) => v.TURNAJ_TOUR_ID);
        if (pryc.length) await c.query(`DELETE FROM ccgt_TURNAJ_TOUR WHERE TURNAJ_TOUR_ID IN (${pryc.map(() => '?').join(', ')})`, pryc);
        for (const [tour, kalendar] of maji) {
          const v = stare.find((x) => Number(x.TURNAJ_TOUR_TOUR_ID) === tour), h = tour === hlavni ? 'Y' : 'N', k = kalendar ? 'Y' : 'N';
          if (!v) await vlozRadek(c, VAZBA, vsl, { TURNAJ_ID: zid, TOUR_ID: tour, HLAVNI: h, ...(umiKalendar && { KALENDAR: k }) });
          else if (v.TURNAJ_TOUR_HLAVNI !== h || (umiKalendar && v.TURNAJ_TOUR_KALENDAR !== k)) await c.query(`UPDATE ccgt_TURNAJ_TOUR SET TURNAJ_TOUR_HLAVNI = ?${umiKalendar ? ', TURNAJ_TOUR_KALENDAR = ?' : ''} WHERE TURNAJ_TOUR_ID = ?`, [h, ...(umiKalendar ? [k] : []), v.TURNAJ_TOUR_ID]);
          dotcene.add(tour);
        }
      }
      if (noveVazby || hlavniZmena || 'DATUM_OD' in s || 'FLAG' in s) {
        const serie = await dotaz(c, `SELECT DISTINCT TOUR_GROUP FROM ccgt_TOUR WHERE TOUR_ID IN (${[...dotcene].map(() => '?').join(', ') || 'NULL'})`, [...dotcene]);
        await precisluj(c, new Set(serie.map((x) => klicSerie(x.TOUR_GROUP)).filter(Boolean)));
      }
      return zid;
    });
    return { noveId: vysledek, verejne: pred?.TURNAJ_FLAG === 'Y' || s.FLAG === 'Y' };
  }, TURNAJ.tabulka);
  return ulozeno(env, verejne, { id: noveId });
}
