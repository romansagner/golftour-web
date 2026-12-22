// Výkony na jamkách (hole in one … škrt). Bez závislosti na databázi, používá se při sestavení i v prohlížeči.
export const VYKONY = ['Hole in one', 'Eagle', 'Birdie', 'Par', 'Bogey', 'Double', 'Triple', 'Ostatní', 'Škrt'];
export const VYKONY_TRIDY = ['hio', 'eagle', 'birdie', 'par', 'bogey', 'dbogey', 'tbogey', 'ostatni', 'skrt'];

/** Pořadí výkonu ve VYKONY; null = jamka se nehrála (kolo na 9 jamek nemá u druhé devítky par). Bez skóre = škrt. */
export function vykon(par: number | null, rany: number | null): number | null {
  if (!par) return null;
  if (!rany) return 8;
  if (rany === 1) return 0;
  const d = rany - par;
  return d <= -2 ? 1 : d >= 4 ? 7 : d + 3;
}
export function pocty(par: (number | null)[], rany: (number | null)[]): number[] {
  const p = VYKONY.map(() => 0);
  par.forEach((x, i) => { const v = vykon(x, rany[i]); if (v != null) p[v]++; });
  return p;
}
/** Metry odehraných jamek: jen jamky s parem (kolo na 9 jamek) a jen devítky, ve kterých má hráč aspoň jedno skóre
 *  (vzdal po první devítce). Škrtnutou jamku hráč ušel, proto se počítá. */
export function metry(par: (number | null)[], rany: (number | null)[], delka: (number | null)[]): number {
  return [0, 9].filter((od) => rany.slice(od, od + 9).some(Boolean))
    .reduce((a, od) => a + delka.slice(od, od + 9).reduce<number>((b, m, i) => b + (par[od + i] ? m ?? 0 : 0), 0), 0);
}
/** Hrálo se celých 18 jamek? Ne u kola na 9 jamek (druhá devítka nemá par) a když má hráč některou devítku bez jediného skóre. */
export const celeKolo = (par: (number | null)[], rany: (number | null)[]) => par.every(Boolean) && [0, 9].every((od) => rany.slice(od, od + 9).some(Boolean));
/** HCP k zobrazení: plusový HCP je v databázi záporný (−2,5 -> "+2,5"). */
export const hcpText = (n: number | null | undefined) => (n == null ? '–' : `${n < 0 ? '+' : ''}${String(Math.abs(n)).replace('.', ',')}`);
/** HCP před a po turnaji: "8,5 → 9,1" */
export const hcpZmena = (pred: number | null | undefined, po: number | null | undefined) => (pred == null && po == null ? '–' : `${hcpText(pred)} → ${hcpText(po)}`);
