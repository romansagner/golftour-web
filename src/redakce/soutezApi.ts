// Redakce, sekce Soutěže (ccgt_SOUTEZ) a Rekordy (ccgt_REKORD), Odznaky (ccgt_ODZNAK) a čísla na úvodní stránku. Přihlášení už ověřil api.ts.
import type mysql from 'mysql2/promise';
import { bezPredpon, overRadek, proFormular, sloupceTabulky, ulozPoradi, vlozRadek, zmenRadek, type Hodnota, type Popis } from './tabulka';
import { DRUHY, chybaHranic } from '../lib/odznakyDruhy';
import { Chyba, json, sDb, telo, ulozeno, type RedakceEnv } from './zaklad';

const SOUTEZ: Popis = {
  tabulka: 'ccgt_SOUTEZ', prefix: 'SOUTEZ_', povinne: ['FLAG', 'NAZEV', 'ROK', 'TOUR_IDS'],
  pole: {
    FLAG: 'Stav', NAZEV: 'Název', NAZEV_2: 'Druhý řádek názvu', ROK: 'Rok', TOUR_IDS: 'Tour', POPIS: 'Popis', LOGO: 'Obrázek na kartě', SLIDER: 'Obrázek v záhlaví', FUNKCE: 'Výpočet bodů', SORT: 'Kdo vyhrává',
    SLOUPCE: 'Podoba žebříčku', TOP_N: 'Počet nejlepších výsledků', POCET_CEN: 'Počet oceněných', CENA: 'Ceny', VITEZ: 'Vítěz', VITEZ_GOLFER_ID: 'Číslo hráče', COLORS: 'Barvy',
  },
  soubory: ['LOGO', 'SLIDER'],
};
const REKORD: Popis = {
  tabulka: 'ccgt_REKORD', prefix: 'REK_', povinne: ['FLAG', 'NAZEV', 'FUNKCE'],
  pole: { FLAG: 'Stav', NAZEV: 'Název', SEQ: 'Pořadí', POPIS: 'Popis', FUNKCE: 'Co se počítá', ORDER: 'Řazení', FILTR: 'Filtry' },
};
const ODZNAK: Popis = {
  tabulka: 'ccgt_ODZNAK', prefix: 'ODZ_', povinne: ['FLAG', 'NAZEV'],
  pole: { FLAG: 'Stav', NAZEV: 'Název', POPIS: 'Popis', BRONZ: 'Bronz od', STRIBRO: 'Stříbro od', ZLATO: 'Zlato od', DIAMANT: 'Diamant od' },
};
type Radky = Record<string, unknown>[];
const dotaz = async (c: mysql.Connection, sql: string, hodnoty: unknown[] = []) => (await c.query(sql, hodnoty))[0] as Radky;

/** Uloží nový (id = 0) nebo změněný řádek krátké tabulky. */
async function uloz(req: Request, env: RedakceEnv, p: Popis, id: number, chybi: string, over?: (c: mysql.Connection, s: Record<string, Hodnota>) => Promise<void>): Promise<Response> {
  const vstup = await telo(req);
  const { noveId, verejne } = await sDb(env, async (c) => {
    const sl = await sloupceTabulky(c, p), s = overRadek(p, sl, vstup);
    if (!id) for (const k of p.povinne) if (!s[k]) throw new Chyba(400, `Vyplň pole ${p.pole[k]}.`);
    if (!Object.keys(s).length) throw new Chyba(400, 'Není co uložit.');
    const [pred] = id ? await dotaz(c, `SELECT ${p.prefix}FLAG AS flag FROM ${p.tabulka} WHERE ${p.prefix}ID = ?`, [id]) : [];
    if (id && !pred) throw new Chyba(404, chybi);
    await over?.(c, s);
    if (id) await zmenRadek(c, p, sl, id, s);
    return { noveId: id || await vlozRadek(c, p, sl, s), verejne: pred?.flag === 'Y' || s.FLAG === 'Y' };
  }, p.tabulka);
  return ulozeno(env, verejne, { id: noveId });
}

/** Vyřídí požadavky na souteze…; null = neznámý požadavek. */
export async function soutezeApi(req: Request, env: RedakceEnv, cesta: string): Promise<Response | null> {
  const m = req.method;
  if (cesta === 'souteze' && m === 'GET') {
    return json(await sDb(env, async (c) => {
      const sl = await sloupceTabulky(c, SOUTEZ);
      // sloupce, které smí jmenovat vzorec; tabulka, která chybí, se při kontrole vzorce přeskočí
      const proVzorec: Record<string, string[]> = {};
      for (const t of ['SCORECARD', 'VYSLEDKY', 'TURNAJ', 'TOUR']) {
        const r = await dotaz(c, `SHOW COLUMNS FROM ccgt_${t}`).catch(() => null);
        if (r) proVzorec[t] = r.map((x) => String(x.Field).toUpperCase());
      }
      return {
        souteze: (await dotaz(c, 'SELECT * FROM ccgt_SOUTEZ ORDER BY SOUTEZ_ROK DESC, SOUTEZ_ID')).map((x) => bezPredpon(x, SOUTEZ.prefix)), sloupce: proFormular(SOUTEZ, sl), proVzorec,
        tour: (await dotaz(c, 'SELECT TOUR_ID, TOUR_FLAG, TOUR_NAZEV, TOUR_ROK, TOUR_GROUP, TOUR_BG_COLOR, TOUR_COLOR FROM ccgt_TOUR ORDER BY TOUR_ROK DESC, TOUR_SEQ, TOUR_ID')).map((x) => bezPredpon(x, 'TOUR_')),
      };
    }, SOUTEZ.tabulka));
  }
  const id = Number(cesta.match(/^souteze\/(\d{1,9})$/)?.[1] ?? 0);
  if (!((cesta === 'souteze' && m === 'POST') || (id && m === 'PUT'))) return null;
  return uloz(req, env, SOUTEZ, id, 'Soutěž v databázi není.', async (c, s) => {
    if (!('TOUR_IDS' in s)) return;
    const t = String(s.TOUR_IDS);
    if (!/^\d{1,9}(, \d{1,9})*$/.test(t)) throw new Chyba(400, 'Neplatný seznam tour.');
    const ids = [...new Set(t.split(', ').map(Number))];
    if ((await dotaz(c, `SELECT TOUR_ID FROM ccgt_TOUR WHERE TOUR_ID IN (${ids.map(() => '?').join(', ')})`, ids)).length !== ids.length) throw new Chyba(400, 'Vybraná tour v databázi není.');
  });
}

/** Vyřídí požadavky na rekordy…; null = neznámý požadavek. */
export async function rekordyApi(req: Request, env: RedakceEnv, cesta: string): Promise<Response | null> {
  const m = req.method;
  if (cesta === 'rekordy' && m === 'GET') {
    return json(await sDb(env, async (c) => ({
      sloupce: proFormular(REKORD, await sloupceTabulky(c, REKORD)),
      rekordy: (await dotaz(c, 'SELECT * FROM ccgt_REKORD ORDER BY REK_SEQ, REK_ID')).map((x) => bezPredpon(x, REKORD.prefix)),
    }), REKORD.tabulka));
  }
  if (cesta === 'rekordy/poradi' && m === 'PUT') return ulozPoradi(req, env, REKORD, 'Rekordy se mezitím změnily. Načti stránku znovu.');
  const id = Number(cesta.match(/^rekordy\/(\d{1,9})$/)?.[1] ?? 0);
  if (!((cesta === 'rekordy' && m === 'POST') || (id && m === 'PUT'))) return null;
  return uloz(req, env, REKORD, id, 'Rekord v databázi není.');
}

/** Vyřídí požadavky na odznaky…; null = neznámý požadavek. Nový odznak založit nejde, web by nevěděl, co má počítat. */
export async function odznakyApi(req: Request, env: RedakceEnv, cesta: string): Promise<Response | null> {
  const m = req.method;
  if (cesta === 'odznaky' && m === 'GET') {
    return json(await sDb(env, async (c) => ({
      sloupce: proFormular(ODZNAK, await sloupceTabulky(c, ODZNAK)),
      odznaky: (await dotaz(c, 'SELECT * FROM ccgt_ODZNAK ORDER BY ODZ_SEQ, ODZ_ID')).map((x) => bezPredpon(x, ODZNAK.prefix)),
    }), ODZNAK.tabulka));
  }
  if (cesta === 'odznaky/poradi' && m === 'PUT') return ulozPoradi(req, env, ODZNAK, 'Odznaky se mezitím změnily. Načti stránku znovu.');
  const id = Number(cesta.match(/^odznaky\/(\d{1,9})$/)?.[1] ?? 0);
  if (!id || m !== 'PUT') return null;
  return uloz(req, env, ODZNAK, id, 'Odznak v databázi není.', async (c, s) => {
    const hranice = ['BRONZ', 'STRIBRO', 'ZLATO', 'DIAMANT'];
    if (!hranice.some((k) => k in s)) return;
    // hranice se kontrolují dohromady, i když se mění jen jedna
    const [r] = await dotaz(c, 'SELECT ODZ_KOD, ODZ_BRONZ, ODZ_STRIBRO, ODZ_ZLATO, ODZ_DIAMANT FROM ccgt_ODZNAK WHERE ODZ_ID = ?', [id]);
    const chyba = chybaHranic(hranice.map((k) => { const v = k in s ? s[k] : r[`ODZ_${k}`]; return v == null ? null : Number(v); }), DRUHY.find((d) => d.klic === r.ODZ_KOD)?.pod);
    if (chyba) throw new Chyba(400, chyba);
  });
}

/** Počty na úvodní stránku: po letech a celkem, jen to, co je na webu vidět. Hřiště a hráči se v součtu za všechny roky počítají jednou. */
const POCTY: [klic: string, zdroj: string, datum: string, co: string][] = [
  ['clanky', "ccgt_CLANEK WHERE CLANEK_FLAG = 'Y'", 'YEAR(CLANEK_DATUM)', '*'],
  ['tour', "ccgt_TOUR WHERE TOUR_FLAG = 'Y'", 'TOUR_ROK', '*'],
  ['turnaje', "ccgt_TURNAJ WHERE TURNAJ_FLAG = 'Y'", 'YEAR(TURNAJ_DATUM_OD)', '*'],
  ['souteze', "ccgt_SOUTEZ WHERE SOUTEZ_FLAG = 'Y'", 'SOUTEZ_ROK', '*'],
  ['hriste', "ccgt_TURNAJ WHERE TURNAJ_FLAG = 'Y' AND TURNAJ_HRISTE_ID > 0", 'YEAR(TURNAJ_DATUM_OD)', 'DISTINCT TURNAJ_HRISTE_ID'],
  ['hraci', "ccgt_VYSLEDKY JOIN ccgt_TURNAJ ON TURNAJ_ID = VYSLEDKY_TURNAJ_ID WHERE TURNAJ_FLAG = 'Y' AND VYSLEDKY_GOLFER_ID > 0", 'YEAR(TURNAJ_DATUM_OD)', 'DISTINCT VYSLEDKY_GOLFER_ID'],
  ['kola', "ccgt_SCORECARD JOIN ccgt_TURNAJ ON TURNAJ_ID = SCORECARD_TURNAJ_ID WHERE TURNAJ_FLAG = 'Y'", 'YEAR(TURNAJ_DATUM_OD)', '*'],
  ['galerie', "ccgt_GALLERY LEFT JOIN ccgt_TURNAJ ON TURNAJ_ID = GAL_TURNAJ_ID WHERE GAL_FLAG = 'Y'", 'YEAR(COALESCE(GAL_DATUM, TURNAJ_DATUM_OD))', '*'],
];
export async function prehledApi(env: RedakceEnv): Promise<Response> {
  return json(await sDb(env, async (c) => {
    const pocty: Record<string, { celkem: number; roky: Record<string, number> }> = {};
    for (const [klic, zdroj, rok, co] of POCTY) {
      // počet bez jedné tabulky nebo práva k ní nesmí shodit celou stránku; box se prostě neukáže
      const r = await dotaz(c, `SELECT ${rok} AS rok, COUNT(${co}) AS n FROM ${zdroj} GROUP BY ${rok} WITH ROLLUP`).catch((e) => { console.error('[redakce] přehled', klic, e); return null; });
      // poslední řádek je součet (u DISTINCT znovu spočítaný přes všechny roky)
      if (r) pocty[klic] = { celkem: Number(r.at(-1)?.n ?? 0), roky: Object.fromEntries(r.slice(0, -1).filter((x) => Number(x.rok) > 0).map((x) => [x.rok, Number(x.n)])) };
    }
    // předvolený je rok posledního odehraného turnaje, takže na začátku sezóny přehled nezačíná nulami
    const [posledni] = await dotaz(c, "SELECT YEAR(MAX(TURNAJ_DATUM_OD)) AS rok FROM ccgt_TURNAJ WHERE TURNAJ_FLAG = 'Y' AND TURNAJ_DATUM_OD <= CURDATE()").catch(() => [] as Radky);
    return { rok: Number(posledni?.rok) || new Date().getUTCFullYear(), pocty };
  }));
}
