// Video ze statických souborů po částech (hlavička Range). Cloudflare u statických souborů Range neumí
// a Safari (iPhone, iPad, Mac) bez odpovědi 206 video nepřehraje.
export async function videoOdpoved(req: Request, soubor: Response): Promise<Response> {
  const headers = new Headers(soubor.headers);
  headers.set('Accept-Ranges', 'bytes');
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('Range')?.trim() ?? '');
  // celý soubor: bez Range, víc částí najednou, jiná metoda než GET, nebo chyba (404, 304)
  if (req.method !== 'GET' || soubor.status !== 200 || !m || (!m[1] && !m[2])) return new Response(soubor.body, { status: soubor.status, headers });
  // If-Range: část jen tehdy, když má prohlížeč stejnou verzi souboru
  const verze = req.headers.get('If-Range');
  if (verze && verze !== soubor.headers.get('ETag')) return new Response(soubor.body, { status: 200, headers });

  const data = await soubor.arrayBuffer();
  const n = data.byteLength;
  const od = m[1] ? Number(m[1]) : Math.max(0, n - Number(m[2]));
  const az = m[1] && m[2] ? Math.min(Number(m[2]), n - 1) : n - 1;
  headers.delete('Content-Length');
  if (od > az) {
    headers.set('Content-Range', `bytes */${n}`);
    return new Response(null, { status: 416, headers });
  }
  headers.set('Content-Range', `bytes ${od}-${az}/${n}`);
  return new Response(data.slice(od, az + 1), { status: 206, headers });
}

interface VideoObjekt { httpEtag: string; size: number; range?: { offset?: number; length?: number; suffix?: number }; writeHttpMetadata(h: Headers): void; body?: ReadableStream; }
export interface VideoR2 { get(klic: string, o: { onlyIf: Headers; range?: Headers }): Promise<VideoObjekt | null>; head(klic: string): Promise<{ size: number } | null>; }
/** Video z úložiště R2, které části souboru umí samo. Soubory se nikdy nepřepisují (název má pokaždé jiný), If-Range proto není potřeba řešit. */
export async function videoZR2(req: Request, r2: VideoR2, cesta: string): Promise<Response> {
  let klic: string;
  try { klic = decodeURIComponent(cesta); } catch { return new Response('Video nenalezeno', { status: 404 }); }
  const cast = req.method === 'GET' && /^bytes=(\d+-\d*|-\d+)$/.test(req.headers.get('Range')?.trim() ?? '');
  const zaKoncem = (n: number) => new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${n}` } });
  let v: VideoObjekt | null;
  try { v = await r2.get(klic, { onlyIf: req.headers, ...(cast && { range: req.headers }) }); }
  catch (e) {
    // R2 může část za koncem souboru odmítnout chybou
    const h = cast ? await r2.head(klic) : null;
    if (h) return zaKoncem(h.size);
    throw e;
  }
  if (!v) return new Response('Video nenalezeno', { status: 404 });
  if (cast && Number(/=(\d+)-/.exec(req.headers.get('Range')!)?.[1] ?? 0) >= v.size) return zaKoncem(v.size);
  const headers = new Headers({ 'Accept-Ranges': 'bytes', ETag: v.httpEtag });
  v.writeHttpMetadata(headers);
  if (!v.body) return new Response(null, { status: 304, headers });
  if (!cast) return new Response(v.body, { headers });
  const od = v.range?.suffix !== undefined ? Math.max(0, v.size - v.range.suffix) : v.range?.offset ?? 0;
  const az = Math.min(v.size, v.range?.suffix !== undefined ? v.size : od + (v.range?.length ?? v.size)) - 1;
  headers.set('Content-Range', `bytes ${od}-${az}/${v.size}`);
  return new Response(v.body, { status: 206, headers });
}
