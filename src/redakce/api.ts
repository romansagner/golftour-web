// Redakce (/redakce/): přihlášení, ukládání článků do ccgt_CLANEK, fotky do R2 a spuštění nového sestavení webu.
// Běží ve Workeru. Hesla jsou jen v tajných proměnných Workeru (Cloudflare → Settings → Variables and Secrets):
// EDITOR_HESLO, DB_USER, DB_PASSWORD, DEPLOY_HOOK. Bez EDITOR_HESLO je redakce vypnutá (i v náhledech větví).
import mysql from 'mysql2/promise';
import { ceka, ceskyCas } from '../lib/cas';

export interface RedakceEnv {
  EDITOR_HESLO?: string; DB_HOST?: string; DB_PORT?: string; DB_USER?: string; DB_PASSWORD?: string; DB_NAME?: string; DEPLOY_HOOK?: string;
  FOTO: { put(klic: string, telo: ReadableStream | null, o: { httpMetadata: { contentType: string; cacheControl: string } }): Promise<unknown> };
  ASSETS: { fetch(r: Request): Promise<Response> };
  POKUSY?: { limit(o: { key: string }): Promise<{ success: boolean }> };
}

export const API = '/redakce/api/';
const COOKIE = 'gt_redakce';
const PLATNOST = 30 * 24 * 3600; // sekundy
const MIN_HESLO = 12;
const MAX_FOTO = 15 * 1024 * 1024;
const MAX_TEXT = 4 * 1024 * 1024;
const TYPY: Record<string, string> = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif' };

const json = (data: unknown, status = 200, dalsi: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...dalsi } });
class Chyba extends Error { constructor(public status: number, zprava: string) { super(zprava); } }

// ---- přihlášení: cookie "vyprší.podpis", podpis je HMAC s klíčem z hesla, takže změna hesla všechny odhlásí ----
const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
async function podpis(heslo: string, text: string): Promise<string> {
  const klic = await crypto.subtle.importKey('raw', enc.encode(heslo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', klic, enc.encode(text)));
}
// porovnání bez předčasného konce, ať se z doby odpovědi nedá nic poznat
function stejne(a: string, b: string): boolean {
  let rozdil = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) rozdil |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1));
  return rozdil === 0;
}
async function prihlaseny(req: Request, heslo: string): Promise<boolean> {
  const c = req.headers.get('Cookie')?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=(\\d+)\\.([0-9a-f]{64})`));
  return !!c && Number(c[1]) > Date.now() / 1000 && stejne(await podpis(heslo, `redakce|${c[1]}`), c[2]);
}
const cookie = (hodnota: string, vek: number) => ({ 'Set-Cookie': `${COOKIE}=${hodnota}; Path=/redakce; Max-Age=${vek}; HttpOnly; Secure; SameSite=Strict` });

// ---- databáze ----
async function sDb<T>(env: RedakceEnv, prace: (c: mysql.Connection) => Promise<T>): Promise<T> {
  if (!env.DB_USER || !env.DB_PASSWORD) throw new Chyba(503, 'V Cloudflare chybí tajná proměnná DB_USER nebo DB_PASSWORD.');
  let c: mysql.Connection;
  try {
    c = await mysql.createConnection({
      host: env.DB_HOST ?? 'sql17.web4u.cz', port: Number(env.DB_PORT ?? 3306), user: env.DB_USER, password: env.DB_PASSWORD, database: env.DB_NAME ?? 'golftour',
      charset: 'utf8mb4', dateStrings: true, connectTimeout: 10000,
      disableEval: true, // Workers nedovolují eval
    });
  } catch (e) { throw chybaDb(e); }
  try { return await prace(c); }
  catch (e) { throw e instanceof Chyba ? e : chybaDb(e); }
  finally { c.destroy(); }
}
function chybaDb(e: unknown): Chyba {
  const kod = String((e as { code?: string })?.code ?? '');
  console.error('[redakce] databáze', kod, e);
  if (kod === 'ER_ACCESS_DENIED_ERROR') return new Chyba(502, 'Databáze odmítla přihlášení. Zkontroluj DB_USER a DB_PASSWORD v Cloudflare.');
  if (/ER_(TABLEACCESS|DBACCESS|COLUMNACCESS|SPECIFIC_ACCESS)_DENIED/.test(kod)) return new Chyba(502, 'Databázový uživatel nemá právo zapisovat do tabulky ccgt_CLANEK.');
  if (kod === 'ER_NO_SUCH_TABLE') return new Chyba(502, 'V databázi chybí tabulka ccgt_CLANEK.');
  if (kod === 'ER_BAD_FIELD_ERROR') return new Chyba(502, 'V databázi chybí nové sloupce pro zobrazení článku. Spusť v ní jednou skript 61_clanek_zobrazeni.sql.');
  if (/^ER_/.test(kod)) return new Chyba(502, `Databáze článek nepřijala (${kod}).`);
  return new Chyba(502, `K databázi se nepodařilo připojit${kod ? ` (${kod})` : ''}. Zkus to za chvíli znovu.`);
}

// ---- články ----
/** Y/N ze skriptu 61: co se u článku na webu ukazuje a jestli je v novinkách a přehledu článků (FEATURED) */
const PRIZNAKY = ['SHOW_DATUM', 'SHOW_AUTOR', 'SHOW_FB', 'SHOW_ODKAZ', 'SHOW_KATEGORIE', 'SHOW_TAGS', 'FEATURED'] as const;
const POLE = ['FLAG', 'DATUM', 'AUTOR', 'KATEGORIE', 'NADPIS', 'BODY', 'TAGS', 'INTRO_IMG', 'FULL_IMG', 'META_DESC', 'KEYWORDS', ...PRIZNAKY] as const;
const DELKY: Partial<Record<(typeof POLE)[number], [number, string]>> = { AUTOR: [100, 'Autor'], KATEGORIE: [200, 'Kategorie'], NADPIS: [255, 'Nadpis'], TAGS: [255, 'Tagy dohromady'], INTRO_IMG: [255, 'Adresa fotky'], FULL_IMG: [255, 'Adresa fotky'], META_DESC: [2000, 'Popis pro Google'], KEYWORDS: [2000, 'Klíčová slova'] };

/** Ověří a připraví sloupce k uložení; co v požadavku není, se v databázi nemění. */
function sloupce(vstup: Record<string, unknown>): Record<string, string | null> {
  const s: Record<string, string | null> = {};
  for (const p of POLE) {
    if (!(p in vstup)) continue;
    const v = vstup[p];
    if (v !== null && typeof v !== 'string') throw new Chyba(400, `Neplatná hodnota pole ${p}.`);
    s[p] = v?.trim() || null;
    const [max, nazev] = DELKY[p] ?? [];
    if (max && s[p] && [...s[p]].length > max) throw new Chyba(400, `${nazev}: nejvýš ${max} znaků.`);
  }
  if ('NADPIS' in s && !s.NADPIS) throw new Chyba(400, 'Vyplň nadpis.');
  if ('FLAG' in s && !['Y', 'N', 'K'].includes(s.FLAG ?? '')) throw new Chyba(400, 'Neplatný stav článku.');
  for (const p of PRIZNAKY) if (p in s && s[p] !== 'Y' && s[p] !== 'N') throw new Chyba(400, `Neplatná hodnota pole ${p}.`);
  if (s.DATUM && (!/^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}(:\d{2})?)?$/.test(s.DATUM) || Number.isNaN(Date.parse(s.DATUM.replace(' ', 'T'))))) throw new Chyba(400, 'Neplatné datum nebo čas.');
  return s;
}

/** Spustí nové sestavení webu; vrací null, nebo důvod, proč to nešlo (článek už je v tu chvíli uložený). */
async function sestavit(env: RedakceEnv): Promise<string | null> {
  if (!env.DEPLOY_HOOK) return 'v Cloudflare chybí tajná proměnná DEPLOY_HOOK';
  if (!env.DEPLOY_HOOK.startsWith('https://api.cloudflare.com/')) return 'DEPLOY_HOOK v Cloudflare není adresa z Deploy Hooks';
  try {
    const r = await fetch(env.DEPLOY_HOOK, { method: 'POST' });
    return r.ok ? null : `Cloudflare odpověděl chybou ${r.status}`;
  } catch { return 'Cloudflare neodpověděl'; }
}

/** Je článek s tímto stavem a datem vidět na webu? Y = publikovaný (s datem v budoucnu čeká), N = koncept, K = koš. */
const viditelny = (flag: string | null | undefined, datum: string | null | undefined) => flag === 'Y' && !ceka(datum);

/** Článkům, kterým nastal čas až po posledním sestavení webu, spustí nové sestavení. Volá se každých 5 minut. */
export async function naplanovane(env: RedakceEnv): Promise<void> {
  if (!env.EDITOR_HESLO || !env.DB_USER || !env.DEPLOY_HOOK) return;
  const stav = await env.ASSETS.fetch(new Request('https://web/redakce/stav.json')).then((r) => r.json() as Promise<{ nacteno?: number }>).catch(() => null);
  if (!stav?.nacteno) return;
  // nejvýš půl hodiny zpátky: kdyby sestavení opakovaně končilo chybou, nebude se spouštět donekonečna
  const od = Math.max(stav.nacteno, Date.now() - 30 * 60000);
  const [r] = await sDb(env, (c) => c.query("SELECT COUNT(*) AS n FROM ccgt_CLANEK WHERE CLANEK_FLAG = 'Y' AND CLANEK_DATUM > ? AND CLANEK_DATUM <= ?", [ceskyCas(od), ceskyCas()]));
  if (!Number((r as { n: number }[])[0].n)) return;
  const chyba = await sestavit(env);
  console.log('[redakce] naplánovaný článek, nové sestavení:', chyba ?? 'spuštěno');
}

async function telo(req: Request): Promise<Record<string, unknown>> {
  if (Number(req.headers.get('Content-Length')) > MAX_TEXT) throw new Chyba(413, 'Článek je příliš dlouhý.');
  const t = await req.json().catch(() => null);
  if (!t || typeof t !== 'object' || Array.isArray(t)) throw new Chyba(400, 'Neplatný požadavek.');
  return t as Record<string, unknown>;
}

async function vyrid(req: Request, env: RedakceEnv, url: URL): Promise<Response> {
  const heslo = env.EDITOR_HESLO;
  if (!heslo) throw new Chyba(503, 'Redakce ještě není nastavená: v Cloudflare chybí tajná proměnná EDITOR_HESLO.');
  if (heslo.length < MIN_HESLO) throw new Chyba(503, `EDITOR_HESLO v Cloudflare je moc krátké, musí mít aspoň ${MIN_HESLO} znaků.`);
  const cesta = url.pathname.slice(API.length).replace(/\/$/, ''), m = req.method;
  // změny jen ze stránky tohoto webu
  if (m !== 'GET' && req.headers.get('Origin') !== url.origin) throw new Chyba(403, 'Požadavek nepřišel z redakce.');

  if (cesta === 'prihlaseni' && m === 'POST') {
    const ip = req.headers.get('CF-Connecting-IP') ?? '?';
    if (env.POKUSY && !(await env.POKUSY.limit({ key: ip })).success) throw new Chyba(429, 'Moc pokusů. Počkej minutu a zkus to znovu.');
    const zadane = String((await telo(req)).heslo ?? '');
    // porovnávají se podpisy, ne hesla samotná
    if (!stejne(await podpis(heslo, zadane), await podpis(heslo, heslo))) throw new Chyba(403, 'Heslo nesouhlasí.');
    const vyprsi = Math.floor(Date.now() / 1000) + PLATNOST;
    return json({ ok: true }, 200, cookie(`${vyprsi}.${await podpis(heslo, `redakce|${vyprsi}`)}`, PLATNOST));
  }
  if (cesta === 'odhlaseni' && m === 'POST') return json({ ok: true }, 200, cookie('', 0));
  if (!(await prihlaseny(req, heslo))) throw new Chyba(401, 'Přihlas se.');

  // zkouška nastavení: práva se ověří příkazy, které nezmění žádný řádek
  if (cesta === 'kontrola' && m === 'GET') {
    const db = await sDb(env, async (c) => {
      await c.query('SELECT CLANEK_ID, CLANEK_FEATURED FROM ccgt_CLANEK LIMIT 1');
      await c.query("UPDATE ccgt_CLANEK SET CLANEK_FLAG = 'N' WHERE 1 = 0");
      await c.query('INSERT INTO ccgt_CLANEK (CLANEK_NADPIS) SELECT CLANEK_NADPIS FROM ccgt_CLANEK WHERE 1 = 0');
      return null;
    }).catch((e: Error) => e.message);
    return json({ db, web: env.DEPLOY_HOOK?.startsWith('https://api.cloudflare.com/') ? null : 'V Cloudflare chybí tajná proměnná DEPLOY_HOOK, web se po publikování sám nesestaví.' });
  }

  if (cesta === 'clanky' && m === 'GET') {
    const dotaz = (dalsi: string) => `SELECT CLANEK_ID, CLANEK_FLAG, CLANEK_DATUM, CLANEK_AUTOR, CLANEK_KATEGORIE, CLANEK_NADPIS, CLANEK_TAGS${dalsi} FROM ccgt_CLANEK ORDER BY CLANEK_DATUM IS NULL DESC, CLANEK_DATUM DESC, CLANEK_ID DESC`;
    const clanky = await sDb(env, async (c) => {
      try { return (await c.query(dotaz(', CLANEK_FEATURED')))[0]; }
      catch (e) {
        // před skriptem 61 sloupec chybí a za Featured se považují všechny články, stejně jako na webu
        if ((e as { code?: string }).code !== 'ER_BAD_FIELD_ERROR') throw e;
        return (await c.query(dotaz('')))[0];
      }
    });
    return json({ clanky });
  }
  const id = cesta.match(/^clanky\/(\d{1,9})$/)?.[1];
  if (id && m === 'GET') {
    const r = await sDb(env, async (c) => (await c.query('SELECT * FROM ccgt_CLANEK WHERE CLANEK_ID = ?', [Number(id)]))[0] as unknown[]);
    if (!r.length) throw new Chyba(404, 'Článek v databázi není.');
    return json({ clanek: r[0] });
  }
  if ((cesta === 'clanky' && m === 'POST') || (id && m === 'PUT')) {
    const s = sloupce(await telo(req)), jmena = Object.keys(s);
    if (!id && !s.NADPIS) throw new Chyba(400, 'Vyplň nadpis.');
    if (!jmena.length) throw new Chyba(400, 'Není co uložit.');
    if (!id && !s.FLAG) { s.FLAG = 'N'; jmena.push('FLAG'); }
    const { noveId, bylo, je } = await sDb(env, async (c) => {
      if (!id) {
        const [r] = await c.query(`INSERT INTO ccgt_CLANEK (${jmena.map((x) => `CLANEK_${x}`).join(', ')}) VALUES (${jmena.map(() => '?').join(', ')})`, jmena.map((x) => s[x]));
        return { noveId: (r as mysql.ResultSetHeader).insertId, bylo: false, je: viditelny(s.FLAG, s.DATUM) };
      }
      const [p] = await c.query('SELECT CLANEK_FLAG, CLANEK_DATUM FROM ccgt_CLANEK WHERE CLANEK_ID = ?', [Number(id)]);
      const pred = (p as { CLANEK_FLAG: string; CLANEK_DATUM: string | null }[])[0];
      if (!pred) throw new Chyba(404, 'Článek v databázi není.');
      if (s.FLAG === 'K') {
        const [t] = await c.query("SHOW COLUMNS FROM ccgt_CLANEK LIKE 'CLANEK_FLAG'");
        if (!/'K'/.test((t as { Type: string }[])[0]?.Type ?? '')) throw new Chyba(409, 'Databáze zatím stav Koš nezná. Spusť v ní jednou skript 51_clanek_kos.sql.');
      }
      await c.query(`UPDATE ccgt_CLANEK SET ${jmena.map((x) => `CLANEK_${x} = ?`).join(', ')} WHERE CLANEK_ID = ?`, [...jmena.map((x) => s[x]), Number(id)]);
      return { noveId: Number(id), bylo: viditelny(pred.CLANEK_FLAG, pred.CLANEK_DATUM), je: viditelny(s.FLAG ?? pred.CLANEK_FLAG, 'DATUM' in s ? s.DATUM : pred.CLANEK_DATUM) };
    });
    // web se sestavuje znovu, jen když se změní něco viditelného (článek na webu je, má být, nebo z něj mizí)
    const cas = Date.now(), verejne = bylo || je;
    return json({ id: noveId, cas, naWebu: je, sestaveni: verejne, chybaSestaveni: verejne ? await sestavit(env) : null });
  }

  if (cesta === 'foto' && m === 'POST') {
    const typ = req.headers.get('Content-Type') ?? '', pripona = TYPY[typ], velikost = Number(req.headers.get('Content-Length'));
    if (!pripona) throw new Chyba(415, 'Tenhle typ souboru nejde vložit, použij JPG, PNG nebo WebP.');
    if (!velikost) throw new Chyba(411, 'Fotka je prázdná.');
    if (velikost > MAX_FOTO) throw new Chyba(413, 'Fotka je moc velká.');
    const nazev = (url.searchParams.get('nazev') ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'foto';
    const klic = `clanky/${new Date().getUTCFullYear()}/${nazev}-${crypto.randomUUID().slice(0, 8)}.${pripona}`;
    // název je pokaždé jiný, prohlížeč si proto fotku může pamatovat napořád
    await env.FOTO.put(klic, req.body, { httpMetadata: { contentType: typ, cacheControl: 'public, max-age=31536000, immutable' } });
    return json({ adresa: `/foto/${klic}` });
  }
  throw new Chyba(404, 'Neznámý požadavek.');
}

export async function redakceApi(req: Request, env: RedakceEnv, url: URL): Promise<Response> {
  try { return await vyrid(req, env, url); }
  catch (e) {
    if (e instanceof Chyba) return json({ chyba: e.message }, e.status);
    console.error('[redakce]', e);
    return json({ chyba: 'Něco se nepovedlo. Zkus to znovu.' }, 500);
  }
}
