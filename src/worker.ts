// Cloudflare Worker: fotky galerií turnajů z úložiště R2 (bucket golftour-foto) na adrese /foto/<cesta v bucketu>.
// Druhá část je redakce na /redakce/api/ (src/redakce/api.ts).
// Počítadlo návštěvníků v zápatí je na /pocitadlo/ (src/pocitadlo.ts).
// Videa (*.mp4) posílá po částech src/video.ts, jinak by je Safari nepřehrálo; videa slideru nahraná v redakci jsou v R2 (/foto/slider/…).
// Adresy starého webu (/index.php/…, /images/…) přesměrovává src/stareAdresy.ts.
// Všechno ostatní jsou statické soubory z ./dist, Worker se pro ně nespouští (wrangler.jsonc, run_worker_first).
import { API, naplanovane, redakceApi, type RedakceEnv } from './redakce/api';
import { POCITADLO, pocitadloApi, type PocitadloEnv } from './pocitadlo';
import { jeStara, novaAdresa, type Mapa } from './stareAdresy';
import { videoOdpoved, videoZR2, type VideoR2 } from './video';

interface Objekt { httpEtag: string; writeHttpMetadata(h: Headers): void; body?: ReadableStream; }
interface Env extends RedakceEnv, PocitadloEnv {
  FOTO: RedakceEnv['FOTO'] & VideoR2 & { get(klic: string, o: { onlyIf: Headers }): Promise<Objekt | null>; };
  ASSETS: { fetch(r: Request): Promise<Response>; };
}
const CESTA = '/foto/';
export { Pocitadlo } from './pocitadlo'; // třída Durable Objectu musí být vyvezená z Workeru

export default {
  async fetch(req: Request, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname.startsWith(API)) return redakceApi(req, env, url);
    if (url.pathname === POCITADLO) return pocitadloApi(req, env, url);
    if (jeStara(url.pathname)) {
      const mapa = await (await env.ASSETS.fetch(new Request(`${url.origin}/stare-adresy.json`))).json() as Mapa;
      const nova = novaAdresa(url, mapa);
      return new Response(null, { status: nova.status, headers: { Location: nova.url } });
    }
    if (/\.mp4$/i.test(url.pathname) && !url.pathname.startsWith(CESTA)) {
      const h = new Headers(req.headers);
      h.delete('Range');
      return videoOdpoved(req, await env.ASSETS.fetch(new Request(req, { headers: h })));
    }
    if (!url.pathname.startsWith(CESTA)) return env.ASSETS.fetch(req);
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });

    if (/\.mp4$/i.test(url.pathname)) return videoZR2(req, env.FOTO, url.pathname.slice(CESTA.length));

    // stejná fotka se z R2 čte jen jednou, další návštěvníci ji dostanou z mezipaměti Cloudflare (bez parametrů v adrese)
    const cache = (caches as unknown as { default: Cache }).default;
    const klicCache = new Request(url.origin + url.pathname, { headers: req.headers });
    const ulozena = await cache.match(klicCache);
    if (ulozena) return ulozena;

    let klic: string;
    try { klic = decodeURIComponent(url.pathname.slice(CESTA.length)); } catch { return new Response('Fotka nenalezena', { status: 404 }); }
    const foto = klic && !klic.startsWith('redakce/') ? await env.FOTO.get(klic, { onlyIf: req.headers }) : null;
    if (!foto) return new Response('Fotka nenalezena', { status: 404 });
    const headers = new Headers();
    foto.writeHttpMetadata(headers); // Content-Type a Cache-Control uložené při nahrání
    headers.set('ETag', foto.httpEtag);
    if (!foto.body) return new Response(null, { status: 304, headers }); // prohlížeč už fotku má
    const odpoved = new Response(foto.body, { headers });
    if (req.method === 'GET') ctx.waitUntil(cache.put(klicCache, odpoved.clone()));
    return odpoved;
  },
  // každých 5 minut (wrangler.jsonc, triggers): naplánované články, kterým právě nastal čas publikace
  async scheduled(_udalost: unknown, env: Env): Promise<void> { await naplanovane(env); },
};
