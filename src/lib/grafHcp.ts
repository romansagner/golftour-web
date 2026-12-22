// Graf vývoje HCP na stránce hráče: vodorovně čas, svisle HCP po turnaji. Data jsou v atributu data-body ([datum, hcp, turnaj]…,
// od nejstaršího); s atributem data-start je první bod HCP před prvním turnajem. Kreslí se podle skutečné šířky bloku, aby písmo zůstalo čitelné i na mobilu.
import { hcpText as cislo } from './vykony';

const NS = 'http://www.w3.org/2000/svg';
const DEN = 86400000;
const MESICE = ['led', 'úno', 'bře', 'dub', 'kvě', 'čer', 'čvc', 'srp', 'zář', 'říj', 'lis', 'pro'];
const cas = (iso: string) => Date.parse(`${iso}T12:00:00Z`);

export function grafHcp(box: HTMLElement) {
  const body = (JSON.parse(box.dataset.body!) as [string, number, string][]).map(([datum, hcp, nazev]) => ({ t: cas(datum), datum, hcp, nazev }));
  const posledni = body.length - 1, start = box.dataset.start != null;
  // HCP před prvním turnajem má stejné datum jako HCP po něm, proto se nakreslí kousek vlevo
  if (start) body[0].t -= Math.max(4 * DEN, (body[posledni].t - body[0].t) * 0.03);
  let sirka = 0;

  const kresli = (W: number) => {
    const H = W < 520 ? 240 : 300, L = 38, R = 44, T = 22, B = 30;
    const svg = document.createElementNS(NS, 'svg');
    const el = (jmeno: string, atr: Record<string, string | number>, text?: string) => {
      const e = document.createElementNS(NS, jmeno);
      for (const [k, v] of Object.entries(atr)) e.setAttribute(k, String(v));
      if (text != null) e.textContent = text;
      svg.append(e);
      return e;
    };
    const popis = `Vývoj HCP od ${cislo(body[0].hcp)} do ${cislo(body[posledni].hcp)}, počet turnajů: ${body.length - (start && posledni ? 1 : 0)}. Šipkami vlevo a vpravo projdete jednotlivé turnaje.`;
    for (const [k, v] of Object.entries({ viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', tabindex: 0, 'aria-label': popis })) svg.setAttribute(k, String(v));

    // osa Y: celé „hezké“ kroky s rezervou nad a pod daty
    const lo = Math.min(...body.map((b) => b.hcp)), hi = Math.max(...body.map((b) => b.hcp));
    const krok = [0.5, 1, 2, 5, 10, 20].find((k) => (hi - lo + k) / k <= 5) ?? 20;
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

    el('polyline', { points: body.map((b) => `${x(b.t).toFixed(1)},${y(b.hcp).toFixed(1)}`).join(' '), class: 'g-cara' });
    if (body.length <= W / 18) body.forEach((b) => el('circle', { cx: x(b.t), cy: y(b.hcp), r: 4, class: 'g-bod' }));
    // přímé popisky: poslední hodnota a nejnižší HCP (pokud nejsou u sebe)
    const k = body[posledni];
    el('circle', { cx: x(k.t), cy: y(k.hcp), r: 5, class: 'g-bod' });
    el('text', { x: x(k.t) + 10, y: y(k.hcp) + 5, class: 'g-popisek' }, cislo(k.hcp));
    const min = body.findLast((b) => b.hcp === lo)!;
    if (x(k.t) - x(min.t) > 50) {
      el('circle', { cx: x(min.t), cy: y(min.hcp), r: 5, class: 'g-bod' });
      el('text', { x: Math.max(x(min.t), L + 40), y: y(min.hcp) + 20, 'text-anchor': 'middle', class: 'g-popisek' }, `min. ${cislo(lo)}`);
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
      vybrany.setAttribute('cx', String(bx)); vybrany.setAttribute('cy', String(y(b.hcp)));
      [linka, vybrany].forEach((e) => e.setAttribute('visibility', 'visible'));
      hodnota.textContent = `HCP ${cislo(b.hcp)}${predTurnajem ? ' před turnajem' : ''}`;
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
  };

  // skryté období má šířku 0, vykreslí se až po zobrazení
  new ResizeObserver(() => {
    const w = Math.floor(box.clientWidth);
    if (w > 0 && w !== sirka) { sirka = w; kresli(w); }
  }).observe(box);
}
