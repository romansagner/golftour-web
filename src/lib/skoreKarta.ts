// Blok Skóre karta na stránce hráče: roleta turnajů (podle filtru ROK), parametry kola, tabulka po jamkách a počty výkonů.
import { VYKONY, VYKONY_TRIDY, pocty, vykon } from './vykony';
export interface KartaData { rok: number; nazev: string; url: string; parametry: [string, string][]; par: (number | null)[]; index: (number | null)[]; metry: (number | null)[]; rany: (number | null)[]; netto: (number | null)[]; brutto: (number | null)[]; }

const el = <K extends keyof HTMLElementTagNameMap>(jmeno: K, trida = '', text?: string | number | null) => {
  const e = document.createElement(jmeno);
  if (trida) e.className = trida;
  if (text != null) e.textContent = String(text);
  return e;
};

export function dlazdiceVykonu(p: number[]) {
  const box = el('div', 'vykony');
  p.forEach((n, i) => { const x = el('div', n ? '' : 'nula'); x.append(el('strong', '', n), el('span', '', VYKONY[i])); box.append(x); });
  return box;
}

function tabulka(k: KartaData, od: number, celkem: boolean) {
  const jamky = Array.from({ length: 9 }, (_, i) => od + i);
  const hrane = k.par.map((p, i) => (p ? i : -1)).filter((i) => i >= 0);
  const soucet = (h: (number | null)[], kde: number[], uplne: boolean) => (uplne && kde.some((i) => !h[i]) ? '–' : kde.reduce((a, i) => a + (h[i] ?? 0), 0));
  const t = el('table', 'karta');
  const hlava = el('tr'), th = (text: string | number, trida = '') => { const x = el('th', trida, text); x.scope = 'col'; hlava.append(x); };
  th('Jamka'); jamky.forEach((i) => th(i + 1)); th(od ? 'IN' : 'OUT', 's'); if (celkem) th('Celkem', 's');
  const thead = el('thead'); thead.append(hlava);
  const tbody = el('tbody');
  const radek = (nazev: string, h: (number | null)[], trida: string, soucty: 'ne' | 'vzdy' | 'uplne') => {
    const tr = el('tr', trida), n = el('th', '', nazev); n.scope = 'row'; tr.append(n);
    for (const i of jamky) {
      const td = el('td');
      if (!k.par[i]) td.textContent = '';
      else if (trida === 'rany') { const v = vykon(k.par[i], h[i])!, s = el('span', `v-${VYKONY_TRIDY[v]}`, h[i] || '–'); s.title = VYKONY[v]; td.append(s); }
      else td.textContent = String(h[i] ?? '–');
      tr.append(td);
    }
    const s = (kde: number[]) => tr.append(el('td', 's', soucty === 'ne' ? '' : soucet(h, kde, soucty === 'uplne')));
    s(jamky); if (celkem) s(hrane);
    tbody.append(tr);
  };
  radek('Par', k.par, '', 'vzdy');
  radek('Index', k.index, 'tise', 'ne');
  radek('Metry', k.metry, 'tise', 'vzdy');
  radek('Brutto rány', k.rany, 'rany', 'uplne');
  radek('Netto stableford', k.netto, '', 'vzdy');
  radek('Brutto stableford', k.brutto, '', 'vzdy');
  t.append(thead, tbody);
  const obal = el('div', 'tabulka-wrap'); obal.append(t);
  return obal;
}

export function skoreKarta(box: HTMLElement) {
  const karty = JSON.parse(box.querySelector('script')!.textContent!) as KartaData[];
  const roleta = box.querySelector('select')!, telo = box.querySelector<HTMLElement>('.karta-telo')!, prazdne = box.querySelector<HTMLElement>('.karta-prazdne')!;
  const kresli = () => {
    const k = karty[Number(roleta.value)];
    const dl = el('dl', 'kat-param');
    for (const [n, h] of k.parametry) { const d = el('div'); d.append(el('dt', '', n), el('dd', '', h)); dl.append(d); }
    // kolo na 9 jamek: jen devítka, která se hrála
    const pulky = [0, 9].filter((od) => k.par.slice(od, od + 9).some(Boolean));
    const odkaz = el('a', 'karta-odkaz', 'Detail turnaje →'); odkaz.href = k.url;
    telo.replaceChildren(dl, ...pulky.map((od, i) => tabulka(k, od, pulky.length > 1 && i === 1)));
    telo.append(k.rany.some(Boolean) ? dlazdiceVykonu(pocty(k.par, k.rany)) : el('p', 'muted', 'Skóre po jamkách není u tohoto turnaje k dispozici.'), odkaz);
  };
  roleta.addEventListener('change', kresli);
  /** nabídka turnajů podle roku ("" = vše), vybere se nejnovější */
  return (rok: string) => {
    roleta.replaceChildren(...karty.flatMap((k, i) => (rok && String(k.rok) !== rok ? [] : [new Option(k.nazev, String(i))])));
    const nic = roleta.options.length === 0;
    prazdne.hidden = !nic; telo.hidden = nic; roleta.parentElement!.hidden = nic;
    if (!nic) kresli();
  };
}
