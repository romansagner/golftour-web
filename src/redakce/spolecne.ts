// Společné části redakce v prohlížeči: zprávy, přihlášení a volání serveru, nahrávání souborů, čekání na nový web a přepínání sekcí.
export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
export const pole = (id: string) => $<HTMLInputElement>(id);
const API = '/redakce/api/';
const MAX_STRANA = 1600;

// ---- zprávy a server ----
let casovac = 0;
export function zprava(text: string, druh: 'ok' | 'chyba' | 'prace' = 'ok') {
  const z = $('zprava');
  clearTimeout(casovac);
  z.textContent = text; z.dataset.druh = druh; z.hidden = !text;
  if (druh === 'ok' && text) casovac = window.setTimeout(() => { z.hidden = true; }, 8000);
}
let cekaNaPrihlaseni: Promise<void> | null = null;
/** Otevře přihlášení nad rozepsanou stránkou, takže se při vypršení nic neztratí. */
function prihlasit(): Promise<void> {
  return (cekaNaPrihlaseni ??= new Promise<void>((hotovo) => {
    const okno = $<HTMLDialogElement>('prihlaseni');
    okno.showModal();
    $<HTMLFormElement>('p-form').onsubmit = async (e) => {
      e.preventDefault();
      $('p-chyba').textContent = '';
      const r = await fetch(`${API}prihlaseni`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ heslo: pole('heslo').value }) }).catch(() => null);
      if (r?.ok) { pole('heslo').value = ''; okno.close(); $('odhlasit').hidden = false; cekaNaPrihlaseni = null; hotovo(); return; }
      $('p-chyba').textContent = (await r?.json().catch(() => null))?.chyba ?? 'Server neodpovídá. Zkontroluj připojení k internetu.';
    };
  }));
}
$('prihlaseni').addEventListener('cancel', (e) => e.preventDefault());
export async function api(cesta: string, o: RequestInit = {}): Promise<any> {
  let r: Response;
  try { r = await fetch(API + cesta, o); } catch { throw new Error('Server neodpovídá. Zkontroluj připojení k internetu.'); }
  if (r.status === 401) { await prihlasit(); return api(cesta, o); }
  const d = await r.json().catch(() => null);
  if (!r.ok || !d) throw new Error(d?.chyba ?? `Server vrátil chybu ${r.status}.`);
  $('odhlasit').hidden = false;
  return d;
}
export const poslat = (cesta: string, metoda: string, data: unknown) => api(cesta, { method: metoda, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
export const text = (e: unknown) => (e instanceof Error ? e.message : String(e));

// ---- soubory: zmenšení v prohlížeči a nahrání ----
/** Zmenší obrázek, aby jeho delší strana měla nejvýš zadaný počet bodů, a převede ho na WebP. */
export async function zmensit(f: File, strana = MAX_STRANA): Promise<Blob> {
  if (f.type === 'image/gif') return f; // animace by se zmenšením ztratila
  const b = await createImageBitmap(f).catch(() => { throw new Error(`Fotku ${f.name} prohlížeč neumí otevřít. Ulož ji jako JPG a zkus to znovu.`); });
  const m = Math.min(1, strana / Math.max(b.width, b.height));
  const p = document.createElement('canvas');
  p.width = Math.max(1, Math.round(b.width * m)); p.height = Math.max(1, Math.round(b.height * m));
  const g = p.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(b, 0, 0, p.width, p.height);
  b.close();
  const doTypu = (t: string) => new Promise<Blob | null>((ok) => p.toBlob(ok, t, 0.84));
  const webp = await doTypu('image/webp');
  if (webp?.type === 'image/webp') return webp;
  // Safari neumí uložit WebP; PNG (průhlednost) zůstane PNG
  const jiny = await doTypu(f.type === 'image/png' ? 'image/png' : 'image/jpeg');
  if (!jiny) throw new Error(`Fotku ${f.name} se nepodařilo zmenšit.`);
  return jiny;
}
let nahrava = 0;
/** Právě se nahrává aspoň jeden soubor. */
export const nahravaSe = () => nahrava > 0;
export async function nahrat(f: File): Promise<string> {
  nahrava++;
  zprava(nahrava > 1 ? `Nahrávám fotky (${nahrava})…` : 'Nahrávám fotku…', 'prace');
  try {
    const b = await zmensit(f);
    return (await api(`foto?nazev=${encodeURIComponent(f.name)}`, { method: 'POST', headers: { 'Content-Type': b.type }, body: b })).adresa;
  } finally { if (!--nahrava) zprava(''); }
}
/** Nahraje obrázek (zmenšený, s rozměrem v názvu) nebo PDF k tour či turnaji a vrátí jeho adresu na webu. */
export async function nahratSoubor(f: File, kam: 'tour' | 'turnaj', strana: number, pdf: boolean): Promise<string> {
  const jePdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
  if (jePdf && !pdf) throw new Error('Sem patří obrázek, ne PDF.');
  nahrava++;
  zprava('Nahrávám soubor…', 'prace');
  try {
    let b: Blob = f, nazev = f.name.replace(/\.\w+$/, '').slice(0, 34), typ = 'application/pdf';
    if (!jePdf) {
      b = await zmensit(f, strana); typ = b.type;
      const o = await createImageBitmap(b); nazev += `-${o.width}x${o.height}`; o.close();
    }
    return (await api(`foto?kam=${kam}&nazev=${encodeURIComponent(nazev)}`, { method: 'POST', headers: { 'Content-Type': typ }, body: b })).adresa;
  } finally { if (!--nahrava) zprava(''); }
}
/** Nastaví obrázku nebo videu první adresu, která jde načíst; když nejde žádná, zavolá nic. */
export function nacti(e: HTMLImageElement | HTMLVideoElement, kandidati: string[], nic?: () => void) {
  const dalsi = [...kandidati];
  e.onerror = () => { const d = dalsi.shift(); if (d) e.src = d; else { e.onerror = null; nic?.(); } };
  e.src = dalsi.shift()!;
}
export const obrazky = (d: DataTransfer | null) => [...(d?.files ?? [])].filter((f) => f.type.startsWith('image/') || /\.hei[cf]$/i.test(f.name));
export function vybrat(kam: (f: File[]) => void, vic: boolean, typy = 'image/*') {
  const s = pole('soubor');
  s.accept = typy;
  s.multiple = vic; s.value = '';
  s.onchange = () => { if (s.files?.length) kam([...s.files]); };
  s.click();
}

export const bezDiakritiky = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// ---- čekání na nové sestavení webu ----
let hlidam = 0;
interface Hotovo { text: string; odkaz?: [adresa: string, popis: string]; }
/** Zpráva po uložení. Bez nového sestavení se ukáže jen text „jinak“, jinak se počká, až se změna objeví na webu. */
export function poUlozeni(r: { cas: number; sestaveni: boolean; chybaSestaveni: string | null }, hotovo: Hotovo, jinak: string) {
  hlidam++; // starší čekání na aktualizaci už nemá co hlásit
  if (r.chybaSestaveni) zprava(`Změna je uložená, ale web se sám neaktualizuje: ${r.chybaSestaveni}.`, 'chyba');
  else if (r.sestaveni) void pockej(r.cas, hotovo);
  else zprava(jinak);
}
/** Počká, až se na webu objeví verze postavená po uložení. */
async function pockej(cas: number, hotovo: Hotovo) {
  const ja = ++hlidam, konec = Date.now() + 15 * 60000;
  zprava('Uloženo. Web se aktualizuje, trvá to několik minut. Stránku můžeš klidně zavřít.', 'prace');
  while (Date.now() < konec) {
    await new Promise((r) => setTimeout(r, 15000));
    if (ja !== hlidam) return;
    const v = await fetch(`/redakce/stav.json?${Date.now()}`, { cache: 'no-store' }).then((r) => r.json()).catch(() => null);
    if (!(v?.nacteno > cas)) continue;
    zprava(hotovo.text);
    if (hotovo.odkaz) { const a = document.createElement('a'); a.href = hotovo.odkaz[0]; a.target = '_blank'; a.textContent = ` ${hotovo.odkaz[1]}`; $('zprava').append(a); }
    return;
  }
  if (ja === hlidam) zprava('Změna je uložená, ale web se do 15 minut neaktualizoval. Podívej se v Cloudflare, jestli sestavení neskončilo chybou.', 'chyba');
}

// ---- sekce redakce (menu nahoře); adresa je /redakce/#slider ----
/** otevri = ukáže seznam sekce, zavri = schová ji, smiOdejit = false, když se má napřed zeptat na neuložené změny (potom zavolá dal) */
interface Sekce { otevri(): void; zavri(): void; smiOdejit(dal: () => void): boolean; web: [adresa: string, popis: string]; }
const sekce = new Map<string, Sekce>();
let ted = '';
export const pridejSekci = (nazev: string, s: Sekce) => { sekce.set(nazev, s); };
const zAdresy = () => { const h = location.hash.slice(1); return sekce.has(h) ? h : 'clanky'; };
/** Bez ptaní zobrazí sekci. */
function ukazSekci(nazev: string) {
  sekce.get(ted)?.zavri();
  ted = nazev;
  if (zAdresy() !== nazev) history.pushState(null, '', `#${nazev}`);
  for (const a of document.querySelectorAll<HTMLElement>('[data-sekce]')) if (a.dataset.sekce === nazev) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  const s = sekce.get(nazev)!, w = $<HTMLAnchorElement>('na-webu');
  [w.href, w.textContent] = s.web;
  s.otevri();
}
function jdiNa(nazev: string) {
  if (!ted || sekce.get(ted)!.smiOdejit(() => ukazSekci(nazev))) ukazSekci(nazev);
  else history.replaceState(null, '', `#${ted}`); // zůstává se u rozepsané změny
}
export function spustSekce() {
  // klik na otevřenou sekci vede zpátky na její seznam
  for (const a of document.querySelectorAll<HTMLElement>('[data-sekce]')) a.onclick = (e) => { e.preventDefault(); jdiNa(a.dataset.sekce!); };
  window.addEventListener('popstate', () => { if (zAdresy() !== ted) jdiNa(zAdresy()); });
  $('odhlasit').onclick = () => {
    const pryc = async () => { try { await poslat('odhlaseni', 'POST', {}); location.reload(); } catch (e) { zprava(text(e), 'chyba'); } };
    if (sekce.get(ted)!.smiOdejit(pryc)) void pryc();
  };
  jdiNa(zAdresy());
}
