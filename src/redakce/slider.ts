// Redakce, sekce Slider: přehled slidů homepage, jejich pořadí a úprava včetně nahrání obrázku nebo videa. Server je v sliderApi.ts.
import { $, api, bezDiakritiky, pole, poslat, poUlozeni, pridejSekci, text, vybrat, zmensit, zprava } from './spolecne';

type Slide = { SLIDER_ID: number | null; SLIDER_FLAG: string; SLIDER_NADPIS_1: string | null; SLIDER_NADPIS_2: string | null; SLIDER_FILE: string | null; SLIDER_LINK: string | null; SLIDER_BUTTON: string | null };
const SIRKA = 1920, VYSKA = 756, MAX_VIDEO = 25;
const HOTOVO = { text: 'Hotovo, slider je na webu aktualizovaný.', odkaz: ['/', 'Otevřít homepage'] as [string, string] };
/** Textová pole formuláře a jejich sloupce */
const TEXTY = { NADPIS_1: 'sl-nadpis1', NADPIS_2: 'sl-nadpis2', LINK: 'sl-link', BUTTON: 'sl-button' } as const;

let slidy: Slide[] = [];
let ulozenePoradi = '';
let slide: Slide | null = null; // otevřený slide
let soubor: string | null = null;
let zmeneno = false, pracuje = false;

// ---- soubory: z redakce "/foto/slider/…", starší jsou cesty od public/img/ ----
const jeVideo = (f: string | null) => /\.mp4$/i.test(f ?? '');
/** Možné adresy souboru; u starších videí může v databázi chybět podsložka video/. */
function adresy(f: string): string[] {
  const a = f.trim().replace(/\\/g, '/');
  if (a.startsWith('/foto/')) return [a];
  const c = `/img/${a.replace(/^\/+/, '')}`;
  return jeVideo(a) ? [c, c.replace(/([^/]+)$/, 'video/$1')] : [c];
}
/** Nastaví obrázku nebo videu první adresu, která jde načíst. */
function nacti(e: HTMLImageElement | HTMLVideoElement, kandidati: string[]) {
  const dalsi = [...kandidati];
  e.onerror = () => { const d = dalsi.shift(); if (d) e.src = d; else e.onerror = null; };
  e.src = dalsi.shift()!;
}
const snimky = (f: string) => adresy(f).map((a) => a.replace(/\.mp4$/i, '.jpg'));
const nazevSouboru = (f: string | null) => (f ?? '').split(/[\\/]/).pop()!.replace(/\.\w+$/, '').replace(/-[0-9a-f]{8}$/, '');
const nazev = (s: Slide) => s.SLIDER_NADPIS_1 || s.SLIDER_NADPIS_2 || nazevSouboru(s.SLIDER_FILE) || 'Slide bez názvu';

// ---- seznam ----
const poradi = () => slidy.map((s) => s.SLIDER_ID).join();
const poradiZmeneno = () => poradi() !== ulozenePoradi;
/** Neuložené pořadí by se při odchodu ze seznamu ztratilo. */
function poradiVyrizene(): boolean {
  if (!poradiZmeneno()) return true;
  zprava('Nejdřív ulož změněné pořadí slidů, nebo ho vrať zpět.', 'chyba');
  return false;
}
function kresliSeznam() {
  $('sl-poradi').hidden = !poradiZmeneno();
  $('sl-radky').replaceChildren(...slidy.map((s, i) => {
    const radek = document.createElement('div'), sipky = document.createElement('span'), foto = document.createElement('img');
    const n = document.createElement('button'), info = document.createElement('small'), stav = document.createElement('select'), jmeno = nazev(s);
    radek.className = 'red-radek red-radek-slide'; sipky.className = 'sipky'; foto.className = 'foto'; n.className = 'n'; n.type = 'button';
    if (s.SLIDER_FLAG !== 'Y') radek.classList.add('vypnuty');
    for (const [krok, znak, popis] of [[-1, '↑', 'výš'], [1, '↓', 'níž']] as const) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = znak; b.title = `Posunout ${popis}`; b.setAttribute('aria-label', `Posunout ${popis}: ${jmeno}`);
      b.disabled = i + krok < 0 || i + krok >= slidy.length;
      b.onclick = () => {
        slidy.splice(i + krok, 0, ...slidy.splice(i, 1));
        kresliSeznam();
        // klávesnice zůstane u posunutého slidu; na kraji je tlačítko tím směrem vypnuté
        const t = $('sl-radky').children[i + krok].querySelectorAll<HTMLButtonElement>('.sipky button');
        [...t][krok < 0 ? 0 : 1].focus(); if (document.activeElement === document.body) [...t][krok < 0 ? 1 : 0].focus();
      };
      sipky.append(b);
    }
    foto.alt = ''; foto.loading = 'lazy';
    if (s.SLIDER_FILE) nacti(foto, snimky(s.SLIDER_FILE));
    info.textContent = [jeVideo(s.SLIDER_FILE) ? 'Video' : 'Obrázek', s.SLIDER_LINK || 'bez odkazu'].join(' · ');
    n.append(jmeno, info);
    n.onclick = () => { if (poradiVyrizene()) otevri(s); };
    stav.append(new Option('Na webu', 'Y'), new Option('Vypnutý', 'N'));
    stav.value = s.SLIDER_FLAG === 'Y' ? 'Y' : 'N'; stav.dataset.stav = stav.value === 'Y' ? 'web' : 'koncept';
    stav.setAttribute('aria-label', `Stav slidu ${jmeno}`);
    stav.onchange = async () => {
      stav.disabled = true; zprava('Ukládám…', 'prace');
      try {
        const r = await poslat(`slider/${s.SLIDER_ID}`, 'PUT', { FLAG: stav.value });
        s.SLIDER_FLAG = stav.value;
        poUlozeni(r, HOTOVO, 'Uloženo.');
      } catch (e) { zprava(`Stav se nezměnil. ${text(e)}`, 'chyba'); }
      kresliSeznam();
    };
    radek.append(sipky, foto, n, stav);
    return radek;
  }));
  if (!slidy.length) $('sl-radky').textContent = 'Zatím tu není žádný slide.';
}
async function seznam() {
  slide = null; zmeneno = false;
  $('slide').hidden = true; $('slider').hidden = false;
  $('sl-soubor').replaceChildren(); // zastaví přehrávané video
  try { slidy = (await api('slider')).slidy; ulozenePoradi = poradi(); kresliSeznam(); } catch (e) { zprava(text(e), 'chyba'); }
}
$('sl-poradi-zpet').onclick = () => { const p = ulozenePoradi.split(','); slidy.sort((a, b) => p.indexOf(String(a.SLIDER_ID)) - p.indexOf(String(b.SLIDER_ID))); zprava(''); kresliSeznam(); };
$('sl-poradi-ulozit').onclick = async () => {
  const b = pole('sl-poradi-ulozit'), odeslane = poradi();
  b.disabled = true; zprava('Ukládám…', 'prace');
  try {
    const r = await poslat('slider/poradi', 'PUT', { ids: slidy.map((s) => s.SLIDER_ID) });
    ulozenePoradi = odeslane;
    kresliSeznam(); poUlozeni(r, HOTOVO, 'Uloženo.');
  } catch (e) { zprava(`Pořadí se neuložilo. ${text(e)}`, 'chyba'); }
  finally { b.disabled = false; }
};
$('sl-novy').onclick = () => { if (poradiVyrizene()) otevri({ SLIDER_ID: null, SLIDER_FLAG: 'Y', SLIDER_NADPIS_1: null, SLIDER_NADPIS_2: null, SLIDER_FILE: null, SLIDER_LINK: null, SLIDER_BUTTON: null }); };

// ---- úprava slidu ----
function stav() {
  $('sl-stav').textContent = `${!slide?.SLIDER_ID ? 'Nový slide' : slide.SLIDER_FLAG === 'Y' ? 'Na webu' : 'Vypnutý'}${zmeneno ? ', neuložené změny' : ''}`;
  pole('sl-ulozit').disabled = pracuje;
}
function zmena() { zmeneno = true; stav(); kresliText(); }
function otevri(s: Slide) {
  slide = s; soubor = s.SLIDER_FILE; zmeneno = false;
  for (const [k, id] of Object.entries(TEXTY)) pole(id).value = s[`SLIDER_${k as keyof typeof TEXTY}`] ?? '';
  pole('sl-flag').checked = s.SLIDER_FLAG === 'Y';
  pole('sl-hledat').value = ''; $('sl-nalezene').hidden = true; $('sl-odejit').hidden = true; $('sl-rozmer').hidden = true;
  $('slider').hidden = true; $('slide').hidden = false;
  kresliSoubor(); stav(); scrollTo(0, 0);
}
/** Náhled vypadá jako slide na homepage (HeroSlider.astro). */
function kresliSoubor() {
  const box = $('sl-soubor'), tl = (t: string, f: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = f; return b; };
  const vyber = () => vybrat((f) => void vloz(f[0]), false, 'image/*,video/mp4,.mp4');
  if (!soubor) { box.replaceChildren(tl('Přetáhni sem obrázek nebo video, nebo klikni', vyber)); return; }
  const nahled = document.createElement('section'), obsah = document.createElement('span'), t = document.createElement('span'), akce = document.createElement('div');
  nahled.className = 'slider red-slide-nahled'; obsah.className = 'slide-obsah'; t.className = 'slide-text'; t.id = 'sl-text';
  const m = document.createElement(jeVideo(soubor) ? 'video' : 'img');
  if (m instanceof HTMLVideoElement) { m.muted = true; m.playsInline = true; m.autoplay = true; akce.append(tl('Přehrát znovu', () => { m.currentTime = 0; void m.play(); })); } else m.alt = 'Náhled slidu';
  nacti(m, adresy(soubor));
  obsah.append(m, t); nahled.append(obsah);
  akce.append(tl(jeVideo(soubor) ? 'Vyměnit video' : 'Vyměnit obrázek', vyber));
  box.replaceChildren(nahled, akce);
  kresliText();
}
function kresliText() {
  const t = document.getElementById('sl-text');
  if (!t) return;
  const v = (k: keyof typeof TEXTY) => pole(TEXTY[k]).value.trim();
  const casti = ([['slide-nadpis1', v('NADPIS_1')], ['slide-nadpis2', v('NADPIS_2')], ['btn btn-lime', v('LINK') && v('BUTTON')]] as const).filter(([, x]) => x);
  t.hidden = !casti.length;
  t.replaceChildren(...casti.map(([trida, x]) => { const p = document.createElement(trida.startsWith('btn') ? 'span' : 'p'); p.className = trida; p.textContent = x; return p; }));
}

/** Zkontroluje video a připraví jeho poslední snímek, který web ukazuje, když se video nemůže přehrát. */
async function snimekVidea(f: File): Promise<{ snimek: Blob; w: number; h: number }> {
  if (f.size > MAX_VIDEO * 1024 * 1024) throw new Error(`Video má ${Math.ceil(f.size / 1024 / 1024)} MB, vejde se nejvýš ${MAX_VIDEO} MB. Ulož ho menší a zkus to znovu.`);
  // HEVC a jiné formáty přehraje jen část prohlížečů
  if (!/avc[13]/.test(new TextDecoder('latin1').decode(await f.arrayBuffer()))) throw new Error('Video není ve formátu H.264, část návštěvníků by ho neviděla. Ulož ho jako MP4 (H.264).');
  const v = document.createElement('video'), adresa = URL.createObjectURL(f);
  const udalost = (co: string) => new Promise<void>((ok, ne) => {
    const t = setTimeout(() => ne(new Error('Video se nepodařilo načíst.')), 20000);
    v.addEventListener(co, () => { clearTimeout(t); ok(); }, { once: true });
    v.addEventListener('error', () => { clearTimeout(t); ne(new Error('Video prohlížeč neumí otevřít. Ulož ho jako MP4 (H.264) a zkus to znovu.')); }, { once: true });
  });
  try {
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    const nactene = udalost('loadeddata');
    v.src = adresa; await nactene;
    const naKonci = udalost('seeked');
    v.currentTime = Math.max(0, v.duration - 0.05); await naKonci;
    const w = v.videoWidth, h = v.videoHeight, p = document.createElement('canvas'), m = Math.min(1, SIRKA / w);
    p.width = Math.round(w * m); p.height = Math.round(h * m);
    p.getContext('2d')!.drawImage(v, 0, 0, p.width, p.height);
    const snimek = await new Promise<Blob | null>((ok) => p.toBlob(ok, 'image/jpeg', 0.86));
    if (!snimek) throw new Error('Z videa se nepodařilo uložit poslední snímek.');
    return { snimek, w, h };
  } finally { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(adresa); }
}
async function vloz(f: File) {
  if (pracuje || !slide) return;
  const pro = slide, video = f.type === 'video/mp4' || /\.mp4$/i.test(f.name);
  if (!video && f.type.startsWith('video/')) { zprava('Video musí být ve formátu MP4.', 'chyba'); return; }
  // stejná značka v názvu spojuje video a jeho snímek
  const znacka = [...crypto.getRandomValues(new Uint8Array(4))].map((x) => x.toString(16).padStart(2, '0')).join('');
  const posli = async (b: Blob, typ: string): Promise<string> => (await api(`foto?kam=slider&znacka=${znacka}&nazev=${encodeURIComponent(f.name)}`, { method: 'POST', headers: { 'Content-Type': typ }, body: b })).adresa;
  pracuje = true; stav();
  zprava(video ? 'Nahrávám video, může to chvíli trvat…' : 'Nahrávám obrázek…', 'prace');
  try {
    let adresa: string, w: number, h: number;
    if (video) {
      const s = await snimekVidea(f);
      ({ w, h } = s);
      await posli(s.snimek, 'image/jpeg');
      adresa = await posli(f, 'video/mp4');
    } else {
      const b = await zmensit(f, SIRKA), o = await createImageBitmap(f);
      w = o.width; h = o.height; o.close();
      adresa = await posli(b, b.type);
    }
    if (slide !== pro) return; // mezitím byl otevřený jiný slide
    soubor = adresa; zprava('');
    const r = $('sl-rozmer'), jinyTvar = Math.abs(w / h - SIRKA / VYSKA) > 0.03;
    r.hidden = !jinyTvar && w >= SIRKA;
    r.textContent = jinyTvar ? `${video ? 'Video' : 'Obrázek'} má rozměr ${w} × ${h}, na webu se proto ořízne tak, jak je vidět v náhledu.` : `${video ? 'Video' : 'Obrázek'} má rozměr jen ${w} × ${h}, na velké obrazovce může být neostrý.`;
    kresliSoubor(); zmena();
  } catch (e) { zprava(text(e), 'chyba'); }
  finally { pracuje = false; stav(); }
}
const box = $('sl-soubor');
box.ondragover = (e) => { e.preventDefault(); box.classList.add('nad'); };
box.ondragleave = () => box.classList.remove('nad');
box.ondrop = (e) => { e.preventDefault(); box.classList.remove('nad'); const f = e.dataTransfer?.files[0]; if (f) void vloz(f); };

for (const id of Object.values(TEXTY)) $(id).addEventListener('input', zmena);
$('sl-flag').addEventListener('change', zmena);

/** Odkaz do databáze: "www.neco.cz" dostane https://, stránka tohoto webu začíná lomítkem. */
function adresaOdkazu(zadani: string): string {
  const a = zadani.trim();
  if (!a || /^(https?:\/\/|mailto:|tel:|\/|#)/i.test(a)) return a;
  if (/^[^\s@/:]+@[^\s@/]+\.\w+$/.test(a)) return `mailto:${a}`;
  if (/^[^/\s:]+\.[a-z]{2,}([/:?#]\S*)?$/i.test(a)) return `https://${a}`;
  throw new Error('Adresa, kam slide vede, není správně. Má být např. www.golftour.cz.');
}
async function ulozit() {
  if (!slide || pracuje) return;
  const s = slide;
  const nove: Record<string, string | null> = { FLAG: pole('sl-flag').checked ? 'Y' : 'N', FILE: soubor };
  try {
    if (!soubor) throw new Error('Nejdřív vlož obrázek nebo video.');
    for (const [k, id] of Object.entries(TEXTY)) nove[k] = pole(id).value.trim() || null;
    if (nove.LINK !== (s.SLIDER_LINK?.trim() || null)) nove.LINK = adresaOdkazu(nove.LINK ?? '') || null;
    if (nove.BUTTON && !nove.LINK) throw new Error('Tlačítko potřebuje odkaz. Doplň, kam má vést.');
  } catch (e) { zprava(text(e), 'chyba'); return; }
  // nezměněné údaje se neposílají, v databázi zůstanou přesně tak, jak jsou
  if (s.SLIDER_ID) for (const k of Object.keys(nove)) if ((nove[k] ?? '') === String((s as Record<string, unknown>)[`SLIDER_${k}`] ?? '').trim()) delete nove[k];
  if (!Object.keys(nove).length) { zmeneno = false; stav(); zprava('Nic se nezměnilo.'); return; }
  pracuje = true; stav(); zprava('Ukládám…', 'prace');
  $('slide').inert = true; // co by se dopsalo během ukládání, by se po návratu do seznamu ztratilo
  try {
    const r = await poslat(s.SLIDER_ID ? `slider/${s.SLIDER_ID}` : 'slider', s.SLIDER_ID ? 'PUT' : 'POST', nove);
    zmeneno = false;
    if (slide === s) await seznam();
    poUlozeni(r, HOTOVO, 'Slide je uložený. Na webu není vidět, protože je vypnutý.');
  } catch (e) { zprava(`Neuloženo. ${text(e)}`, 'chyba'); }
  finally { pracuje = false; $('slide').inert = false; stav(); }
}
$('sl-ulozit').onclick = () => void ulozit();

// ---- výběr stránky webu, na kterou slide vede ----
type Stranka = [nazev: string, url: string, info: string];
const DRUHY: Record<string, string> = { clanky: 'Článek', tour: 'Tour', turnaje: 'Turnaj', souteze: 'Soutěž', hriste: 'Hřiště', galerie: 'Fotogalerie' };
const STALE: Stranka[] = [['Kalendář turnajů', '/kalendar/', 'Stránka'], ['Tour', '/tour/', 'Stránka'], ['Soutěže', '/soutez/', 'Stránka'], ['Články', '/clanky/', 'Stránka'], ['Fotogalerie', '/galerie/', 'Stránka'], ['Hřiště', '/hriste/', 'Stránka'], ['Rekordy', '/rekordy/', 'Stránka'], ['Partner', '/partner/', 'Stránka'], ['Kontakt', '/kontakt/', 'Stránka']];
let stranky: Promise<Stranka[]> | null = null;
const nactiStranky = () => (stranky ??= fetch('/redakce/odkazy.json').then(async (r) => {
  if (!r.ok) throw new Error();
  const o = await r.json() as Record<string, Stranka[]>;
  return [...STALE, ...Object.entries(DRUHY).flatMap(([k, druh]) => (o[k] ?? []).map(([n, u, i]): Stranka => [n, u, [druh, i].filter(Boolean).join(' · ')]))];
}));
$('sl-hledat').oninput = async () => {
  const kam = $('sl-nalezene'), hledane = pole('sl-hledat').value, slova = bezDiakritiky(hledane).split(/\s+/).filter(Boolean);
  if (!slova.length) { kam.hidden = true; return; }
  let vse: Stranka[];
  try { vse = await nactiStranky(); } catch { stranky = null; kam.hidden = false; kam.textContent = 'Nabídku se nepodařilo načíst. Zkus to znovu.'; return; }
  if (pole('sl-hledat').value !== hledane) return; // mezitím se psalo dál
  const nalezene = vse.filter(([n, , i]) => { const h = bezDiakritiky(`${n} ${i}`); return slova.every((x) => h.includes(x)); }).slice(0, 30);
  kam.hidden = false;
  kam.replaceChildren(...nalezene.map(([n, u, i]) => {
    const b = document.createElement('button'), d = document.createElement('small');
    b.type = 'button'; d.textContent = i; b.append(n, d);
    b.onclick = () => { pole('sl-link').value = u; pole('sl-hledat').value = ''; kam.hidden = true; zmena(); $('sl-link').focus(); };
    return b;
  }));
  if (!nalezene.length) kam.textContent = 'Nic takového na webu není.';
};

// ---- odchod a zapojení do menu ----
let poZahozeni: () => void = () => void seznam();
function smiOdejit(dal: () => void): boolean {
  if (!slide) return poradiVyrizene();
  if (pracuje) { zprava('Počkej, než se dokončí ukládání.', 'chyba'); return false; }
  if (!zmeneno) return true;
  poZahozeni = dal; $('sl-odejit').hidden = false; scrollTo(0, 0);
  return false;
}
$('sl-zpet').onclick = () => { if (smiOdejit(() => void seznam())) void seznam(); };
$('sl-odejit-ano').onclick = () => { zmeneno = false; poZahozeni(); };
$('sl-odejit-ne').onclick = () => { $('sl-odejit').hidden = true; };
window.addEventListener('beforeunload', (e) => { if (zmeneno || poradiZmeneno()) e.preventDefault(); });
pridejSekci('slider', {
  otevri: () => void seznam(), smiOdejit, web: ['/', 'Homepage'],
  zavri: () => { slide = null; zmeneno = false; $('sl-soubor').replaceChildren(); $('slider').hidden = $('slide').hidden = true; },
});
