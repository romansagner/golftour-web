// Redakce (/redakce/): přihlášení, ukládání článků do ccgt_CLANEK, soubory do R2 a spuštění nového sestavení webu (až tlačítkem, viz zaklad.ts).
// Slider je v sliderApi.ts, tour a turnaje v tourApi.ts, soutěže, rekordy a úvodní stránka v soutezApi.ts, společný základ (databáze, chyby) v zaklad.ts.
// Běží ve Workeru. Hesla jsou jen v tajných proměnných Workeru (Cloudflare → Settings → Variables and Secrets):
// EDITOR_HESLO, DB_USER, DB_PASSWORD, DEPLOY_HOOK. Bez EDITOR_HESLO je redakce vypnutá (i v náhledech větví).
import type mysql from 'mysql2/promise';
import { ceka, ceskyCas } from '../lib/cas';
import { sliderApi } from './sliderApi';
import { prehledApi, odznakyApi, rekordyApi, soutezeApi } from './soutezApi';
import { tourApi, turnajeApi } from './tourApi';
import { casWebu, Chyba, json, sDb, sestavit, stavWebu, telo, ulozeno, type RedakceEnv } from './zaklad';

export type { RedakceEnv };

export const API = '/redakce/api/';
const COOKIE = 'gt_redakce';
const PLATNOST = 30 * 24 * 3600; // sekundy
const MIN_HESLO = 12;
const MAX_FOTO = 15 * 1024 * 1024;
const MAX_VIDEO = 25 * 1024 * 1024;
const TYPY: Record<string, string> = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif' };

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

/** Je článek s tímto stavem a datem vidět na webu? Y = publikovaný (s datem v budoucnu čeká), N = koncept, K = koš. */
const viditelny = (flag: string | null | undefined, datum: string | null | undefined) => flag === 'Y' && !ceka(datum);

/** Článkům, kterým nastal čas až po posledním sestavení webu, spustí nové sestavení. Volá se každých 5 minut. */
export async function naplanovane(env: RedakceEnv): Promise<void> {
  if (!env.EDITOR_HESLO || !env.DB_USER || !env.DEPLOY_HOOK) return;
  const nacteno = await casWebu(env);
  if (!nacteno) return;
  // nejvýš půl hodiny zpátky: kdyby sestavení opakovaně končilo chybou, nebude se spouštět donekonečna
  const od = Math.max(nacteno, Date.now() - 30 * 60000);
  const [r] = await sDb(env, (c) => c.query("SELECT COUNT(*) AS n FROM ccgt_CLANEK WHERE CLANEK_FLAG = 'Y' AND CLANEK_DATUM > ? AND CLANEK_DATUM <= ?", [ceskyCas(od), ceskyCas()]));
  if (!Number((r as { n: number }[])[0].n)) return;
  const chyba = await sestavit(env);
  console.log('[redakce] naplánovaný článek, nové sestavení:', chyba ?? 'spuštěno');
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
    const zapis = (t: string, prefix: string) => sDb(env, async (c) => {
      await c.query(`SELECT ${prefix}ID FROM ${t} LIMIT 1`);
      await c.query(`UPDATE ${t} SET ${prefix}FLAG = 'N' WHERE 1 = 0`);
      await c.query(`INSERT INTO ${t} SELECT * FROM ${t} WHERE 1 = 0`);
      return null;
    }, t).catch((e: Error) => e.message);
    const db = await sDb(env, async (c) => {
      await c.query('SELECT CLANEK_ID, CLANEK_FEATURED FROM ccgt_CLANEK LIMIT 1');
      await c.query("UPDATE ccgt_CLANEK SET CLANEK_FLAG = 'N' WHERE 1 = 0");
      await c.query('INSERT INTO ccgt_CLANEK (CLANEK_NADPIS) SELECT CLANEK_NADPIS FROM ccgt_CLANEK WHERE 1 = 0');
      return null;
    }).catch((e: Error) => e.message) ?? await sDb(env, async (c) => {
      await c.query('SELECT SLIDER_ID FROM ccgt_SLIDER LIMIT 1');
      await c.query("UPDATE ccgt_SLIDER SET SLIDER_FLAG = 'N' WHERE 1 = 0");
      await c.query('INSERT INTO ccgt_SLIDER (SLIDER_FILE) SELECT SLIDER_FILE FROM ccgt_SLIDER WHERE 1 = 0');
      return null;
    }, 'ccgt_SLIDER').catch((e: Error) => e.message) ?? await sDb(env, async (c) => {
      for (const [t, id, sl] of [['TOUR', 'TOUR_ID', 'TOUR_NAZEV'], ['TURNAJ', 'TURNAJ_ID', 'TURNAJ_NAZEV'], ['TURNAJ_TOUR', 'TURNAJ_TOUR_ID', 'TURNAJ_TOUR_TOUR_ID']]) {
        await c.query(`SELECT ${id} FROM ccgt_${t} LIMIT 1`);
        await c.query(`UPDATE ccgt_${t} SET ${sl} = ${sl} WHERE 1 = 0`);
        await c.query(`INSERT INTO ccgt_${t} SELECT * FROM ccgt_${t} WHERE 1 = 0`);
      }
      await c.query('DELETE FROM ccgt_TURNAJ_TOUR WHERE 1 = 0');
      return null;
    }, 'ccgt_TURNAJ').catch((e: Error) => e.message) ?? await zapis('ccgt_SOUTEZ', 'SOUTEZ_') ?? await zapis('ccgt_REKORD', 'REK_') ?? await zapis('ccgt_ODZNAK', 'ODZ_');
    return json({ db, web: env.DEPLOY_HOOK?.startsWith('https://api.cloudflare.com/') ? null : 'V Cloudflare chybí tajná proměnná DEPLOY_HOOK, tlačítko Aktualizovat web proto nebude fungovat.' });
  }

  // promítnutí uložených změn na web: GET = co čeká a jestli se web právě sestavuje, POST = sestavit
  if (cesta === 'web' && m === 'GET') return json(await stavWebu(env));
  if (cesta === 'web' && m === 'POST') {
    const chyba = await sestavit(env);
    if (chyba) throw new Chyba(502, `Web se nepodařilo aktualizovat: ${chyba}. Změny zůstávají uložené.`);
    return json(await stavWebu(env));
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
    // na promítnutí čeká, jen když se změní něco viditelného (článek na webu je, má být, nebo z něj mizí)
    return ulozeno(env, bylo || je, { id: noveId, naWebu: je });
  }

  if (/^slider(\/|$)/.test(cesta)) {
    const r = await sliderApi(req, env, cesta);
    if (r) return r;
  }

  if (/^tour(\/|$)/.test(cesta)) {
    const r = await tourApi(req, env, cesta);
    if (r) return r;
  }
  if (/^turnaje(\/|$)/.test(cesta)) {
    const r = await turnajeApi(req, env, cesta, url);
    if (r) return r;
  }

  if (cesta === 'prehled' && m === 'GET') return prehledApi(env);
  if (/^souteze(\/|$)/.test(cesta)) {
    const r = await soutezeApi(req, env, cesta);
    if (r) return r;
  }
  if (/^rekordy(\/|$)/.test(cesta)) {
    const r = await rekordyApi(req, env, cesta);
    if (r) return r;
  }

  if (/^odznaky(\/|$)/.test(cesta)) {
    const r = await odznakyApi(req, env, cesta);
    if (r) return r;
  }

  if (cesta === 'foto' && m === 'POST') {
    // soubory slideru (i video) mají vlastní složku; video a jeho statický snímek pojí stejný název, proto značku posílá prohlížeč
    // tour a turnaje mohou mít kromě obrázků i PDF (leták, startovka)
    const kam = url.searchParams.get('kam'), slozka = ['slider', 'tour', 'turnaj', 'soutez'].find((x) => x === kam), proSlider = slozka === 'slider', znacka = url.searchParams.get('znacka');
    const typ = req.headers.get('Content-Type') ?? '', video = proSlider && typ === 'video/mp4', pripona = video ? 'mp4' : slozka && !proSlider && typ === 'application/pdf' ? 'pdf' : TYPY[typ], velikost = Number(req.headers.get('Content-Length'));
    if (!pripona) throw new Chyba(415, `Tenhle typ souboru nejde vložit, použij JPG, PNG${proSlider ? ', WebP nebo video MP4' : slozka ? ', WebP nebo PDF' : ' nebo WebP'}.`);
    if (!velikost) throw new Chyba(411, 'Soubor je prázdný.');
    if (velikost > (video ? MAX_VIDEO : MAX_FOTO)) throw new Chyba(413, video ? 'Video je moc velké, nejvýš 25 MB.' : 'Fotka je moc velká.');
    if (znacka !== null && !(proSlider && /^[0-9a-f]{8}$/.test(znacka))) throw new Chyba(400, 'Neplatný požadavek.');
    const nazev = (url.searchParams.get('nazev') ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'foto';
    const klic = `${slozka ?? `clanky/${new Date().getUTCFullYear()}`}/${nazev}-${znacka ?? crypto.randomUUID().slice(0, 8)}.${pripona}`;
    // název je pokaždé jiný, prohlížeč si proto soubor může pamatovat napořád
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
