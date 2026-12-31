// Redakce, sekce Slider: slidy hlavního slideru na homepage (ccgt_SLIDER). Přihlášení už ověřil api.ts.
import type mysql from 'mysql2/promise';
import { Chyba, json, sDb, sestavit, telo, type RedakceEnv } from './zaklad';

const POLE = ['FLAG', 'NADPIS_1', 'NADPIS_2', 'FILE', 'LINK', 'BUTTON'] as const;
type Pole = (typeof POLE)[number];
const DELKY: Partial<Record<Pole, [number, string]>> = { NADPIS_1: [200, 'Nadpis'], NADPIS_2: [200, 'Text pod nadpisem'], FILE: [200, 'Adresa souboru'], LINK: [200, 'Odkaz'], BUTTON: [20, 'Text tlačítka'] };
const T = 'ccgt_SLIDER';

/** Ověří a připraví sloupce k uložení; co v požadavku není, se v databázi nemění. */
function sloupce(vstup: Record<string, unknown>): Partial<Record<Pole, string | null>> {
  const s: Partial<Record<Pole, string | null>> = {};
  for (const p of POLE) {
    if (!(p in vstup)) continue;
    const v = vstup[p];
    if (v !== null && typeof v !== 'string') throw new Chyba(400, `Neplatná hodnota pole ${p}.`);
    s[p] = v?.trim() || null;
    const [max, nazev] = DELKY[p] ?? [];
    if (max && s[p] && [...s[p]!].length > max) throw new Chyba(400, `${nazev}: nejvýš ${max} znaků.`);
  }
  if ('FLAG' in s && s.FLAG !== 'Y' && s.FLAG !== 'N') throw new Chyba(400, 'Neplatný stav slidu.');
  // nový soubor je vždycky nahraný z redakce do R2
  if ('FILE' in s && !/^\/foto\/slider\/[a-z0-9-]+\.(webp|jpg|png|gif|mp4)$/.test(s.FILE ?? '')) throw new Chyba(400, 'Vyber obrázek nebo video.');
  if (s.LINK && !/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(s.LINK)) throw new Chyba(400, 'Adresa odkazu není správně.');
  return s;
}

/** Vyřídí požadavky na slider…; null = neznámý požadavek. */
export async function sliderApi(req: Request, env: RedakceEnv, cesta: string): Promise<Response | null> {
  const m = req.method;
  if (cesta === 'slider' && m === 'GET') {
    return json({ slidy: await sDb(env, async (c) => (await c.query(`SELECT * FROM ${T} ORDER BY SLIDER_SEQ, SLIDER_ID`))[0], T) });
  }

  if (cesta === 'slider/poradi' && m === 'PUT') {
    const ids = (await telo(req)).ids;
    if (!Array.isArray(ids) || !ids.length || !ids.every((x) => Number.isSafeInteger(x) && x > 0)) throw new Chyba(400, 'Neplatné pořadí slidů.');
    await sDb(env, async (c) => {
      const [r] = await c.query(`SELECT SLIDER_ID FROM ${T}`);
      const vDb = new Set((r as { SLIDER_ID: number }[]).map((x) => Number(x.SLIDER_ID)));
      if (vDb.size !== ids.length || new Set(ids).size !== ids.length || !ids.every((x) => vDb.has(x))) throw new Chyba(409, 'Slidy se mezitím změnily. Načti stránku znovu.');
      // jeden příkaz, takže se nemůže uložit jen část pořadí
      await c.query(`UPDATE ${T} SET SLIDER_SEQ = FIELD(SLIDER_ID, ${ids.map(() => '?').join(', ')}) * 10`, ids);
    }, T);
    return json({ cas: Date.now(), sestaveni: true, chybaSestaveni: await sestavit(env) });
  }

  const id = Number(cesta.match(/^slider\/(\d{1,9})$/)?.[1] ?? 0);
  if (!((cesta === 'slider' && m === 'POST') || (id && m === 'PUT'))) return null;
  const s = sloupce(await telo(req));
  if (!id && !s.FILE) throw new Chyba(400, 'Vyber obrázek nebo video.');
  if (!id) s.FLAG ??= 'N';
  const jmena = Object.keys(s) as Pole[];
  if (!jmena.length) throw new Chyba(400, 'Není co uložit.');
  const { noveId, verejne } = await sDb(env, async (c) => {
    const pred = id ? ((await c.query(`SELECT * FROM ${T} WHERE SLIDER_ID = ?`, [id]))[0] as Record<string, string | null>[])[0] : null;
    if (id && !pred) throw new Chyba(404, 'Slide v databázi není.');
    const po = (p: Pole) => (p in s ? s[p] : pred?.[`SLIDER_${p}`]?.trim()) || null;
    if (po('BUTTON') && !po('LINK')) throw new Chyba(400, 'Tlačítko potřebuje odkaz. Doplň, kam má vést.');
    if (pred) {
      await c.query(`UPDATE ${T} SET ${jmena.map((x) => `SLIDER_${x} = ?`).join(', ')} WHERE SLIDER_ID = ?`, [...jmena.map((x) => s[x]), id]);
      return { noveId: id, verejne: pred.SLIDER_FLAG === 'Y' || s.FLAG === 'Y' };
    }
    // nový slide patří na konec
    const [p] = await c.query(`SELECT COALESCE(MAX(SLIDER_SEQ), 0) + 10 AS seq FROM ${T}`);
    const [r] = await c.query(`INSERT INTO ${T} (SLIDER_SEQ, ${jmena.map((x) => `SLIDER_${x}`).join(', ')}) VALUES (?, ${jmena.map(() => '?').join(', ')})`, [Number((p as { seq: number }[])[0].seq), ...jmena.map((x) => s[x])]);
    return { noveId: (r as mysql.ResultSetHeader).insertId, verejne: s.FLAG === 'Y' };
  }, T);
  // vypnutý slide na webu není, kvůli jeho úpravě se web sestavovat nemusí
  return json({ id: noveId, cas: Date.now(), sestaveni: verejne, chybaSestaveni: verejne ? await sestavit(env) : null });
}
