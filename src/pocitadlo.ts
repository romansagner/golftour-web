// Počítadlo v zápatí: kolik lidí je právě na webu a kolik návštěvníků přišlo dnes (POST /pocitadlo/).
// Data drží jeden Durable Object s vlastní malou databází v Cloudflare, databáze webu u Web4U se nepoužívá.
// Bez cookies: návštěvník je otisk IP adresy a prohlížeče s náhodnou solí. Sůl i otisky se každý den mažou,
// IP adresa se neukládá a natrvalo zůstává jen počet návštěvníků za den (tabulka dny).
import { DurableObject } from 'cloudflare:workers';

export const POCITADLO = '/pocitadlo/';
const ONLINE_MS = 150_000; // stránka se hlásí po minutě (Base.astro); kdo se neozve 2,5 minuty, už na webu není
const ROBOT = /(?<!cu)bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp|monitor|curl|wget|python|java\/|okhttp|axios|^node/i;

export interface Pocty { online: number; dnes: number; }
interface Radek { [sloupec: string]: string | number; }
interface Sql { exec(dotaz: string, ...p: (string | number)[]): { toArray(): Radek[] }; }
export interface PocitadloEnv { POCITADLO: { getByName(n: string): { ping(navstevnik: string | null): Promise<Pocty> } }; }

const cesky = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Prague' }); // RRRR-MM-DD
const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

export class Pocitadlo extends DurableObject {
  private sql: Sql;
  constructor(ctx: any, env: any) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS dny (den TEXT PRIMARY KEY, pocet INTEGER NOT NULL) WITHOUT ROWID');
    this.sql.exec('CREATE TABLE IF NOT EXISTS sul (den TEXT PRIMARY KEY, sul TEXT NOT NULL) WITHOUT ROWID');
    this.sql.exec('CREATE TABLE IF NOT EXISTS dnes (otisk TEXT PRIMARY KEY) WITHOUT ROWID');
    this.sql.exec('CREATE TABLE IF NOT EXISTS online (otisk TEXT PRIMARY KEY, cas INTEGER NOT NULL) WITHOUT ROWID');
  }

  private sulDne(den: string): string {
    const [ulozena] = this.sql.exec('SELECT sul FROM sul WHERE den = ?', den).toArray();
    if (ulozena) return String(ulozena.sul);
    // první návštěva nového dne: včerejší sůl a otisky pryč
    for (const t of ['sul', 'dnes', 'online']) this.sql.exec(`DELETE FROM ${t}`);
    const nova = hex(crypto.getRandomValues(new Uint8Array(32)));
    this.sql.exec('INSERT INTO sul VALUES (?, ?)', den, nova);
    this.sql.exec('INSERT OR IGNORE INTO dny VALUES (?, 0)', den);
    return nova;
  }

  // navstevnik = IP adresa a prohlížeč; null (robot) se nepočítá, jen dostane čísla
  async ping(navstevnik: string | null): Promise<Pocty> {
    const ted = Date.now(), den = cesky.format(ted), sul = this.sulDne(den);
    if (navstevnik) {
      const otisk = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${sul}|${navstevnik}`))).slice(0, 32);
      if (this.sql.exec('INSERT OR IGNORE INTO dnes VALUES (?) RETURNING otisk', otisk).toArray().length)
        this.sql.exec('UPDATE dny SET pocet = pocet + 1 WHERE den = ?', den);
      this.sql.exec('INSERT INTO online VALUES (?, ?) ON CONFLICT (otisk) DO UPDATE SET cas = excluded.cas', otisk, ted);
    }
    this.sql.exec('DELETE FROM online WHERE cas < ?', ted - ONLINE_MS);
    const [o] = this.sql.exec('SELECT COUNT(*) AS n FROM online').toArray();
    const [d] = this.sql.exec('SELECT pocet AS n FROM dny WHERE den = ?', den).toArray();
    return { online: Number(o.n), dnes: Number(d.n) };
  }
}

// IPv6: zařízení během dne střídá konec adresy, stálá je první polovina (síť)
function sit(ip: string): string {
  if (!ip.includes(':')) return ip;
  const [zacatek, konec] = ip.split('::'), a = zacatek ? zacatek.split(':') : [], b = konec ? konec.split(':') : [];
  const cela = konec === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b];
  return cela.slice(0, 4).join(':');
}

export async function pocitadloApi(req: Request, env: PocitadloEnv, url: URL): Promise<Response> {
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  if (req.headers.get('Origin') !== url.origin) return new Response(null, { status: 403 }); // jen z našich stránek
  const prohlizec = req.headers.get('User-Agent') ?? '', ip = req.headers.get('CF-Connecting-IP');
  const navstevnik = ip && prohlizec && !ROBOT.test(prohlizec) ? `${sit(ip)}|${prohlizec}` : null;
  return Response.json(await env.POCITADLO.getByName('web').ping(navstevnik), { headers: { 'Cache-Control': 'no-store' } });
}
