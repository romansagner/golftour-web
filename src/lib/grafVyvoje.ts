// Graf vývoje na stránce hráče: vodorovně čas, svisle hodnota zvolené řady (HCP, rány, stableford, pary, birdie). Data období jsou
// v atributu data-graf; u HCP je první bod HCP před prvním turnajem. Volba řady platí pro všechna období. Kreslí se podle skutečné šířky bloku, aby písmo zůstalo čitelné i na mobilu.
import { hcpText } from './vykony';

const NS = 'http://www.w3.org/2000/svg';
const DEN = 86400000;
const MESICE = ['led', 'úno', 'bře', 'dub', 'kvě', 'čer', 'čvc', 'srp', 'zář', 'říj', 'lis', 'pro'];
const cas = (iso: string) => Date.parse(`${iso}T12:00:00Z`);

export interface Rada { nazev: string; popis: string; lepsi: 'min' | 'max'; jednotka: (n: number) => string; }
const tvar = (jeden: string, dva: string, pet: string) => (n: number) => `${cislo2(n)} ${n === 1 ? jeden : n >= 2 && n <= 4 ? dva : pet}`;
const cislo2 = (n: number) => String(n).replace('.', ',').replace('-', '−');
const bodu = tvar('bod', 'body', 'bodů'), ran = tvar('rána', 'rány', 'ran');
/** Řady v pořadí tlačítek; stejné pořadí mají hodnoty v GrafData.body (od indexu 2). */
export const RADY: Rada[] = [
  { nazev: 'HCP', popis: '', lepsi: 'min', jednotka: (n) => `HCP ${hcpText(n)}` },
  { nazev: 'Rány', popis: 'Počet ran v kole (brutto).', lepsi: 'min', jednotka: ran },
  { nazev: 'Netto rány', popis: 'Počet ran v kole po odečtení hracího HCP.', lepsi: 'min', jednotka: (n) => `${ran(n)} netto` },
  { nazev: 'Netto stableford', popis: 'Stablefordové body netto v kole.', lepsi: 'max', jednotka: (n) => `${bodu(n)} netto` },
  { nazev: 'Brutto stableford', popis: 'Stablefordové body brutto v kole.', lepsi: 'max', jednotka: (n) => `${bodu(n)} brutto` },
  { nazev: 'Počet parů', popis: 'Počet parů v kole.', lepsi: 'max', jednotka: tvar('par', 'pary', 'parů') },
  { nazev: 'Počet birdie', popis: 'Počet birdie v kole.', lepsi: 'max', jednotka: (n) => `${n} birdie` },
];
/** start = [datum, turnaj, HCP před ním], body = [datum, turnaj, …hodnoty podle RADY] od nejstaršího; počty kol: všechna se skóre, bez výsledku na rány, bez 18 jamek */
export interface GrafData { start: (string | number | null)[] | null; body: (string | number | null)[][]; kol: number; bezRan: number; neuplna: number; }

const PRUMER = 10; // počet kol v klouzavém průměru
const sPrumerem = (r: number, kol: number) => r > 0 && kol > 3 * PRUMER;

function popisRady(r: number, d: GrafData): string {
  const smer = RADY[r].lepsi === 'min' ? 'Klesající čára znamená zlepšení.' : 'Rostoucí čára znamená zlepšení.';
  if (r === 0) return `${d.start ? 'Začíná HCP před prvním turnajem, pak následuje HCP po každém odehraném turnaji.' : 'HCP po každém odehraném turnaji.'} ${smer}`;
  const naRany = r <= 2, chybi = naRany ? d.bezRan : d.neuplna, kol = d.body.filter((b) => b[2 + r] != null).length;
  return `${RADY[r].popis}${sPrumerem(r, kol) ? ` Tečky jsou jednotlivá kola, čára průměr posledních ${PRUMER} kol.` : ''} ${smer}${chybi ? ` Graf vynechává ${naRany ? 'kola se škrtnutou jamkou, ' : ''}kola na 9 jamek a nedohraná kola (${chybi} z ${d.kol}).` : ''}`;
}

export function grafyVyvoje() {
  const tlacitka = [...document.querySelectorAll<HTMLButtonElement>('.graf-volba button')];
  const grafy = [...document.querySelectorAll<HTMLElement>('.graf-vyvoj')].map(grafVyvoje);
  const vyber = (r: number) => {
    tlacitka.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.rada) === r)));
    grafy.forEach((g) => g(r));
  };
  tlacitka.forEach((b) => b.addEventListener('click', () => vyber(Number(b.dataset.rada))));
  vyber(0);
}

/** Připraví graf jednoho období a vrátí funkci, která přepne řadu. */
function grafVyvoje(box: HTMLElement) {
  const d = JSON.parse(box.dataset.graf!) as GrafData;
  let sirka = 0, rada = 0;
  const prekresli = () => {
    if (!sirka) return; // skryté období má šířku 0, vykreslí se až po zobrazení
    const body = [...(rada === 0 && d.start ? [d.start] : []), ...d.body.map((b) => [b[0], b[1], b[2 + rada]])]
      .filter((b) => b[2] != null).map(([datum, nazev, hodnota]) => ({ t: cas(datum as string), datum: datum as string, nazev: nazev as string, hodnota: hodnota as number }));
    if (body.length) kresli(box, sirka, body, rada, rada === 0 && !!d.start);
    else box.replaceChildren(Object.assign(document.createElement('p'), { className: 'muted', textContent: 'Za toto období nejsou pro graf žádná data.' }));
  };
  new ResizeObserver(() => {
    const w = Math.floor(box.clientWidth);
    if (w > 0 && w !== sirka) { sirka = w; prekresli(); }
  }).observe(box);
  return (r: number) => {
    rada = r;
    box.parentElement!.querySelector('.graf-popis')!.textContent = popisRady(r, d);
    prekresli();
  };
}

interface Bod { t: number; datum: string; nazev: string; hodnota: number; }
function kresli(box: HTMLElement, W: number, body: Bod[], rada: number, start: boolean) {
  const r = RADY[rada], jeHcp = rada === 0, cislo = jeHcp ? hcpText : cislo2;
  const posledni = body.length - 1;
  // HCP před prvním turnajem má stejné datum jako HCP po něm, proto se nakreslí kousek vlevo
  if (start) body[0].t -= Math.max(4 * DEN, (body[posledni].t - body[0].t) * 0.03);
  const H = W < 520 ? 240 : 300, L = 38, R = sPrumerem(rada, body.length) ? 62 : 44, T = 22, B = 30;
  const svg = document.createElementNS(NS, 'svg');
  const el = (jmeno: string, atr: Record<string, string | number>, text?: string) => {
    const e = document.createElementNS(NS, jmeno);
    for (const [k, v] of Object.entries(atr)) e.setAttribute(k, String(v));
    if (text != null) e.textContent = text;
    svg.append(e);
    return e;
  };
  const popis = `${r.nazev}, vývoj od ${cislo(body[0].hodnota)} do ${cislo(body[posledni].hodnota)}, počet turnajů: ${body.length - (start && posledni ? 1 : 0)}. Šipkami vlevo a vpravo projdete jednotlivé turnaje.`;
  for (const [k, v] of Object.entries({ viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', tabindex: 0, 'aria-label': popis })) svg.setAttribute(k, String(v));

  // osa Y: celé „hezké“ kroky s rezervou nad a pod daty
  const lo = Math.min(...body.map((b) => b.hodnota)), hi = Math.max(...body.map((b) => b.hodnota));
  const krok = (jeHcp ? [0.5, 1, 2, 5, 10, 20] : [1, 2, 5, 10, 20, 50]).find((k) => (hi - lo + k) / k <= 5) ?? 50;
  // pod nulu jen u hráčů s plusovým HCP (v datech záporný)
  const dno = lo < 0 ? -Infinity : 0;
  let y0 = Math.max(dno, Math.floor(lo / krok) * krok), y1 = Math.ceil(hi / krok) * krok;
  if (y1 - y0 < 2 * krok) { y0 = Math.max(dno, y0 - krok); y1 += krok; }
  const y = (v: number) => T + ((y1 - v) / (y1 - y0)) * (H - T - B);
  for (let v = y0; v <= y1 + 1e-9; v += krok) {
    el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'g-mrizka' });
    el('text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end', class: 'g-osa' }, cislo(v));
  }

  // osa X: do 14 měsíců po měsících, jinak po rocích; popisky se podle šířky proředí
  let x0 = body[0].t, x1 = body[posledni].t;
  if (x1 - x0 < 60 * DEN) { const s = (x0 + x1) / 2; x0 = s - 30 * DEN; x1 = s + 30 * DEN; }
  const x = (t: number) => L + 8 + ((t - x0) / (x1 - x0)) * (W - L - R - 16);
  const poMesicich = x1 - x0 < 425 * DEN;
  const znacky: { t: number; text: string }[] = [];
  const d = new Date(x0);
  for (let r = d.getUTCFullYear(), m = poMesicich ? d.getUTCMonth() : 0; ; poMesicich ? m++ : r++) {
    const t = Date.UTC(r, m, 1);
    if (t > x1) break;
    const z = new Date(t);
    if (t >= x0) znacky.push({ t, text: poMesicich ? `${MESICE[z.getUTCMonth()]} ${z.getUTCFullYear()}` : String(r) });
  }
  const kazdy = Math.max(1, Math.ceil((znacky.length * (poMesicich ? 72 : 48)) / (W - L - R)));
  znacky.filter((_, i) => i % kazdy === 0).forEach((z) => {
    el('line', { x1: x(z.t), x2: x(z.t), y1: H - B, y2: H - B + 5, class: 'g-mrizka' });
    el('text', { x: x(z.t), y: H - 8, 'text-anchor': 'middle', class: 'g-osa' }, z.text);
  });

  const usecka = (b: { t: number; hodnota: number }[]) => el('polyline', { points: b.map((p) => `${x(p.t).toFixed(1)},${y(p.hodnota).toFixed(1)}`).join(' '), class: 'g-cara' });
  // výsledky kolísají kolo od kola, proto u více kol čára ukazuje klouzavý průměr a jednotlivá kola jsou tečky
  const prumer = sPrumerem(rada, body.length) ? body.slice(PRUMER - 1).map((b, j) => ({ t: b.t, hodnota: body.slice(j, j + PRUMER).reduce((a, p) => a + p.hodnota, 0) / PRUMER })) : null;
  if (prumer) body.forEach((b) => el('circle', { cx: x(b.t), cy: y(b.hodnota), r: 3, class: 'g-kolo' }));
  usecka(prumer ?? body);
  if (!prumer && body.length <= W / 18) body.forEach((b) => el('circle', { cx: x(b.t), cy: y(b.hodnota), r: 4, class: 'g-bod' }));
  // přímé popisky: konec čáry a nejlepší hodnota (pokud nejsou u sebe)
  const k = prumer ? prumer[prumer.length - 1] : body[posledni];
  el('circle', { cx: x(k.t), cy: y(k.hodnota), r: 5, class: 'g-bod' });
  el('text', { x: x(k.t) + 10, y: y(k.hodnota) + 5, class: 'g-popisek' }, `${prumer ? '⌀ ' : ''}${cislo(Math.round(k.hodnota * 10) / 10)}`);
  const nej = r.lepsi === 'min' ? lo : hi, naj = body.findLast((b) => b.hodnota === nej)!;
  if (x(k.t) - x(naj.t) > 50) {
    el('circle', { cx: x(naj.t), cy: y(naj.hodnota), r: 5, class: 'g-bod' });
    el('text', { x: Math.max(x(naj.t), L + 40), y: y(naj.hodnota) + (r.lepsi === 'min' ? 20 : -10), 'text-anchor': 'middle', class: 'g-popisek' }, `${r.lepsi}. ${cislo(nej)}`);
  }

  // najetí myší, dotyk a šipky na klávesnici: nejbližší turnaj, svislá linka a bublina
  const linka = el('line', { y1: T - 6, y2: H - B, class: 'g-linka' }), vybrany = el('circle', { r: 6, class: 'g-bod' });
  const bublina = document.createElement('div');
  bublina.className = 'g-bublina'; bublina.setAttribute('aria-live', 'polite');
  const hodnota = document.createElement('strong'), datum = document.createElement('span'), nazev = document.createElement('span');
  bublina.append(hodnota, datum, nazev);
  let i = -1;
  const skryj = () => { i = -1; [linka, vybrany].forEach((e) => e.setAttribute('visibility', 'hidden')); bublina.hidden = true; };
  const ukaz = (j: number) => {
    i = Math.min(posledni, Math.max(0, j));
    const b = body[i], bx = x(b.t), predTurnajem = start && i === 0, dt = new Date(cas(b.datum));
    linka.setAttribute('x1', String(bx)); linka.setAttribute('x2', String(bx));
    vybrany.setAttribute('cx', String(bx)); vybrany.setAttribute('cy', String(y(b.hodnota)));
    [linka, vybrany].forEach((e) => e.setAttribute('visibility', 'visible'));
    hodnota.textContent = `${r.jednotka(b.hodnota)}${predTurnajem ? ' před turnajem' : ''}`;
    datum.textContent = `${dt.getUTCDate()}. ${dt.getUTCMonth() + 1}. ${dt.getUTCFullYear()}`;
    nazev.textContent = b.nazev;
    bublina.hidden = false;
    const sb = bublina.offsetWidth;
    bublina.style.left = `${Math.max(0, Math.min(W - sb, bx < W / 2 ? bx + 12 : bx - sb - 12))}px`;
  };
  svg.addEventListener('pointermove', (e) => {
    const px = e.clientX - svg.getBoundingClientRect().left;
    let n = 0;
    body.forEach((b, j) => { if (Math.abs(x(b.t) - px) <= Math.abs(x(body[n].t) - px)) n = j; });
    ukaz(n);
  });
  svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') skryj(); });
  svg.addEventListener('blur', skryj);
  svg.addEventListener('keydown', (e) => {
    const krokem = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!krokem) return;
    e.preventDefault();
    ukaz(i < 0 ? (krokem > 0 ? 0 : posledni) : i + krokem);
  });
  skryj();
  box.replaceChildren(svg, bublina);
}
