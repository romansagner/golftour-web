// Rány za celé kolo ze skóre karty. Brutto jen u dohraného kola (18 jamek bez škrtu), jinak by nejméně ran měl ten, kdo vzdal.
import type { Skorekarta, Vysledek } from './db';

const soucet = (x: (number | null)[]) => x.reduce<number>((a, y) => a + (y ?? 0), 0);
const klic = (turnajId: number, golferId: number) => `${turnajId}|${golferId}`;

/** Rány netto podle výsledků ČGF (klíč turnaj a hráč) */
export function nettoZVysledku(vysledky: Vysledek[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const v of vysledky) if (v.GOLFER_ID && v.HRACI_SYSTEM !== 'Stableford' && v.HRA_S_HCP === 'Y' && v.SKORE) out.set(klic(v.TURNAJ_ID, v.GOLFER_ID), v.SKORE);
  return out;
}
export const ranyBrutto = (k: Skorekarta) => (k.rany.every(Boolean) ? soucet(k.rany) : null);
/** Bez výsledku ČGF: rány − hrací HCP; turnajový HCP je 0, když se hrálo brutto, pak platí plný. */
export function ranyNetto(k: Skorekarta, golferId: number, nettoCgf: Map<string, number>): number | null {
  const b = ranyBrutto(k), hcp = k.HRACI_HCP_TURNAJOVY || k.HRACI_HCP_PLNY;
  return b == null ? null : nettoCgf.get(klic(k.turnaj.TURNAJ_ID, golferId)) ?? (hcp == null ? null : b - hcp);
}
