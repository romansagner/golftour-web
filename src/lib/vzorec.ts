// Vyhodnocení vzorců ze sloupce ccgt_SOUTEZ.SOUTEZ_FUNKCE. Vzorec píše pořadatel ve stylu Excelu, např.
//   (2*SCORECARD_STBL_CELKEM + SCORECARD_BSTBL_CELKEM)*TURNAJ_KOEFICIENT + KDYŽ((VYSLEDKY_PORADI=1) A (TOUR_GROUP=MAXX);1000;0)
// Umí: + - * /, závorky, porovnání = <> < > <= >=, spojky A / NEBO, funkce KDYŽ, MIN, MAX, seznam hodnot (MAXX,MASTERS) = „je jedna z“,
// <> (MAXX,MASTERS) = „není žádná z“. Názvy s předponou tabulky (SCORECARD_…, VYSLEDKY_…, TURNAJ_…, TOUR_…) jsou sloupce databáze,
// ostatní slova jsou text (MAXX). Nic se nespouští jako kód, vzorec se jen čte.
type Hodnota = number | string | boolean | (number | string)[];
type Uzel = (sloupec: (nazev: string) => number | string) => Hodnota;

const TOKEN = /\s*(?:(\d+(?:[.,]\d+)?)|"([^"]*)"|([\p{L}_][\p{L}\d_]*)|(<>|<=|>=|[-+*/()=<>;,]))/uy;
const SLOUPEC = /^(SCORECARD|VYSLEDKY|TURNAJ|TOUR)_/;
interface Token { typ: 'cislo' | 'text' | 'slovo' | 'znak'; v: string; }

function tokeny(vzorec: string): Token[] {
  const out: Token[] = [];
  const s = vzorec.trim();
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < s.length) {
    const od = TOKEN.lastIndex;
    const m = TOKEN.exec(s);
    if (!m) throw new Error(`nečekaný znak na pozici ${od + 1}: „${s.slice(od, od + 15)}“`);
    if (m[1] != null) out.push({ typ: 'cislo', v: m[1].replace(',', '.') });
    else if (m[2] != null) out.push({ typ: 'text', v: m[2] });
    else if (m[3] != null) out.push({ typ: 'slovo', v: m[3].toLocaleUpperCase('cs') });
    else out.push({ typ: 'znak', v: m[4] });
  }
  return out;
}

const cislo = (h: Hodnota): number => {
  const n = Array.isArray(h) ? NaN : Number(h);
  if (!Number.isFinite(n)) throw new Error(`„${h}“ není číslo`);
  return n;
};
const stejne = (a: number | string | boolean, b: number | string | boolean) => String(a).trim().toLocaleUpperCase('cs') === String(b).trim().toLocaleUpperCase('cs');
const jeRovno = (a: Hodnota, b: Hodnota): boolean => {
  const x = Array.isArray(a) ? a : [a], y = Array.isArray(b) ? b : [b];
  return x.some((p) => y.some((q) => stejne(p, q)));
};

export interface Vzorec { sloupce: string[]; spocti: (sloupec: (nazev: string) => number | string) => number; }

/** Přečte vzorec; při chybě v zápisu vyhodí Error s popisem. */
export function vzorec(text: string): Vzorec {
  const t = tokeny(text);
  const sloupce = new Set<string>();
  let i = 0;
  const je = (v: string) => t[i]?.v === v && (t[i].typ === 'znak' || t[i].typ === 'slovo');
  const vezmi = (v: string) => { if (!je(v)) throw new Error(`čekám „${v}“, je tam „${t[i]?.v ?? 'konec vzorce'}“`); i++; };

  const nebo = (): Uzel => {
    let a = spojkaA();
    while (je('NEBO')) { i++; const l = a, r = spojkaA(); a = (s) => !!l(s) || !!r(s); }
    return a;
  };
  const spojkaA = (): Uzel => {
    let a = porovnani();
    while (je('A')) { i++; const l = a, r = porovnani(); a = (s) => !!l(s) && !!r(s); }
    return a;
  };
  const porovnani = (): Uzel => {
    const l = soucet();
    const op = t[i]?.typ === 'znak' ? t[i].v : '';
    if (!['=', '<>', '<', '>', '<=', '>='].includes(op)) return l;
    i++;
    const r = soucet();
    if (op === '=') return (s) => jeRovno(l(s), r(s));
    if (op === '<>') return (s) => !jeRovno(l(s), r(s));
    if (op === '<') return (s) => cislo(l(s)) < cislo(r(s));
    if (op === '>') return (s) => cislo(l(s)) > cislo(r(s));
    if (op === '<=') return (s) => cislo(l(s)) <= cislo(r(s));
    return (s) => cislo(l(s)) >= cislo(r(s));
  };
  const soucet = (): Uzel => {
    let a = soucin();
    while (je('+') || je('-')) { const op = t[i++].v, l = a, r = soucin(); a = op === '+' ? (s) => cislo(l(s)) + cislo(r(s)) : (s) => cislo(l(s)) - cislo(r(s)); }
    return a;
  };
  const soucin = (): Uzel => {
    let a = prvek();
    while (je('*') || je('/')) { const op = t[i++].v, l = a, r = prvek(); a = op === '*' ? (s) => cislo(l(s)) * cislo(r(s)) : (s) => cislo(l(s)) / cislo(r(s)); }
    return a;
  };
  const prvek = (): Uzel => {
    const x = t[i++];
    if (!x) throw new Error('vzorec není dokončený');
    if (x.typ === 'cislo') { const n = Number(x.v); return () => n; }
    if (x.typ === 'text') return () => x.v;
    if (x.typ === 'znak') {
      if (x.v === '-') { const a = prvek(); return (s) => -cislo(a(s)); }
      if (x.v !== '(') throw new Error(`nečekané „${x.v}“`);
      const cast = [nebo()];
      while (je(',')) { i++; cast.push(nebo()); }
      vezmi(')');
      return cast.length === 1 ? cast[0] : (s) => cast.flatMap((c) => c(s) as number | string);
    }
    if (je('(')) {
      i++;
      const arg = [nebo()];
      while (je(';')) { i++; arg.push(nebo()); }
      vezmi(')');
      if (x.v === 'KDYŽ' && arg.length === 3) return (s) => (arg[0](s) ? arg[1](s) : arg[2](s));
      if (x.v === 'MIN') return (s) => Math.min(...arg.map((a) => cislo(a(s))));
      if (x.v === 'MAX') return (s) => Math.max(...arg.map((a) => cislo(a(s))));
      throw new Error(`neznámá funkce ${x.v} (${arg.length} hodnot)`);
    }
    if (SLOUPEC.test(x.v)) { sloupce.add(x.v); return (s) => s(x.v); }
    return () => x.v;
  };

  const strom = nebo();
  if (i < t.length) throw new Error(`nečekané „${t[i].v}“`);
  return { sloupce: [...sloupce], spocti: (s) => cislo(strom(s)) };
}
