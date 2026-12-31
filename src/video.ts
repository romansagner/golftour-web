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
