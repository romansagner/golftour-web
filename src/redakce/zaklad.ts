// Společný základ redakce na serveru: odpovědi, chyby, připojení k databázi a spuštění nového sestavení webu.
import mysql from 'mysql2/promise';

export interface RedakceEnv {
  EDITOR_HESLO?: string; DB_HOST?: string; DB_PORT?: string; DB_USER?: string; DB_PASSWORD?: string; DB_NAME?: string; DEPLOY_HOOK?: string;
  FOTO: { put(klic: string, telo: ReadableStream | null, o: { httpMetadata: { contentType: string; cacheControl: string } }): Promise<unknown> };
  ASSETS: { fetch(r: Request): Promise<Response> };
  POKUSY?: { limit(o: { key: string }): Promise<{ success: boolean }> };
}

const MAX_TEXT = 4 * 1024 * 1024;

export const json = (data: unknown, status = 200, dalsi: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...dalsi } });
export class Chyba extends Error { constructor(public status: number, zprava: string) { super(zprava); } }

// ---- databáze ----
export async function sDb<T>(env: RedakceEnv, prace: (c: mysql.Connection) => Promise<T>, tabulka = 'ccgt_CLANEK'): Promise<T> {
  if (!env.DB_USER || !env.DB_PASSWORD) throw new Chyba(503, 'V Cloudflare chybí tajná proměnná DB_USER nebo DB_PASSWORD.');
  let c: mysql.Connection;
  try {
    c = await mysql.createConnection({
      host: env.DB_HOST ?? 'sql17.web4u.cz', port: Number(env.DB_PORT ?? 3306), user: env.DB_USER, password: env.DB_PASSWORD, database: env.DB_NAME ?? 'golftour',
      charset: 'utf8mb4', dateStrings: true, connectTimeout: 10000,
      disableEval: true, // Workers nedovolují eval
    });
  } catch (e) { throw chybaDb(e, tabulka); }
  try { return await prace(c); }
  catch (e) { throw e instanceof Chyba ? e : chybaDb(e, tabulka); }
  finally { c.destroy(); }
}
function chybaDb(e: unknown, tabulka: string): Chyba {
  const kod = String((e as { code?: string })?.code ?? '');
  console.error('[redakce] databáze', kod, e);
  if (kod === 'ER_ACCESS_DENIED_ERROR') return new Chyba(502, 'Databáze odmítla přihlášení. Zkontroluj DB_USER a DB_PASSWORD v Cloudflare.');
  if (/ER_(TABLEACCESS|DBACCESS|COLUMNACCESS|SPECIFIC_ACCESS)_DENIED/.test(kod)) return new Chyba(502, `Databázový uživatel nemá právo zapisovat do tabulky ${tabulka}.`);
  if (kod === 'ER_NO_SUCH_TABLE') return new Chyba(502, `V databázi chybí tabulka ${tabulka}.`);
  if (kod === 'ER_BAD_FIELD_ERROR' && tabulka === 'ccgt_CLANEK') return new Chyba(502, 'V databázi chybí nové sloupce pro zobrazení článku. Spusť v ní jednou skript 61_clanek_zobrazeni.sql.');
  if (/^ER_/.test(kod)) return new Chyba(502, `Databáze změnu nepřijala (${kod}).`);
  return new Chyba(502, `K databázi se nepodařilo připojit${kod ? ` (${kod})` : ''}. Zkus to za chvíli znovu.`);
}

/** Spustí nové sestavení webu; vrací null, nebo důvod, proč to nešlo (článek už je v tu chvíli uložený). */
export async function sestavit(env: RedakceEnv): Promise<string | null> {
  if (!env.DEPLOY_HOOK) return 'v Cloudflare chybí tajná proměnná DEPLOY_HOOK';
  if (!env.DEPLOY_HOOK.startsWith('https://api.cloudflare.com/')) return 'DEPLOY_HOOK v Cloudflare není adresa z Deploy Hooks';
  try {
    const r = await fetch(env.DEPLOY_HOOK, { method: 'POST' });
    return r.ok ? null : `Cloudflare odpověděl chybou ${r.status}`;
  } catch { return 'Cloudflare neodpověděl'; }
}

export async function telo(req: Request): Promise<Record<string, unknown>> {
  if (Number(req.headers.get('Content-Length')) > MAX_TEXT) throw new Chyba(413, 'Text je příliš dlouhý.');
  const t = await req.json().catch(() => null);
  if (!t || typeof t !== 'object' || Array.isArray(t)) throw new Chyba(400, 'Neplatný požadavek.');
  return t as Record<string, unknown>;
}
