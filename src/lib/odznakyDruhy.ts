// Odznaky hráče: co web umí spočítat a úrovně. Bez závislosti na databázi, používá se při sestavení i v redakci.
// Název, popis, hranice, pořadí a zapnutí řídí tabulka ccgt_ODZNAK (redakce, sekce Odznaky); hodnoty tady platí, jen dokud tabulka v databázi není.
export const UROVNE = ['zadna', 'bronz', 'stribro', 'zlato', 'diamant'] as const;
export const UROVNE_NAZVY = ['Bez odznaku', 'Bronz', 'Stříbro', 'Zlato', 'Diamant'];

export interface Druh { /** ODZ_ID: podle něj web pozná, co má počítat */ id: number; /** název souboru s obrázkem */ klic: string; nazev: string; popis: string;
  /** hranice úrovní bronz, stříbro, zlato, diamant; null = úroveň odznak nemá. Kdo nedosáhne na nejnižší, odznak nemá (rozhodnutí Romana 31. 12. 2026). */
  prahy: (number | null)[];
  /** 1, 2–4, 5 a více */
  jednotka: [string, string, string];
  /** hranice je počet ran, pod který se hráč musí dostat (čím méně, tím lépe) */
  pod?: boolean; }
export const DRUHY: Druh[] = [
  { id: 1, klic: 'ucastnik', nazev: 'Účastník', popis: 'odehrané turnaje', prahy: [3, 10, 25, 60], jednotka: ['turnaj', 'turnaje', 'turnajů'] },
  { id: 2, klic: 'verny', nazev: 'Věrný hráč', popis: 'odehrané sezóny', prahy: [3, 5, 8, 12], jednotka: ['sezóna', 'sezóny', 'sezón'] },
  { id: 3, klic: 'cestovatel', nazev: 'Cestovatel', popis: 'různá hřiště', prahy: [4, 8, 15, 25], jednotka: ['hřiště', 'hřiště', 'hřišť'] },
  { id: 4, klic: 'vsestranny', nazev: 'Všestranný', popis: 'nejvíc různých tour v jedné sezóně', prahy: [2, 3, 4, 5], jednotka: ['tour', 'tour', 'tour'] },
  { id: 5, klic: 'chodec', nazev: 'Chodec', popis: 'kilometry nachozené na hřišti', prahy: [25, 100, 250, 500], jednotka: ['km', 'km', 'km'] },
  { id: 6, klic: 'par', nazev: 'Par', popis: 'jamky zahrané v paru', prahy: [15, 50, 150, 400], jednotka: ['par', 'pary', 'parů'] },
  { id: 7, klic: 'birdie', nazev: 'Birdie', popis: 'jamky zahrané v birdie', prahy: [3, 10, 25, 50], jednotka: ['birdie', 'birdie', 'birdie'] },
  { id: 8, klic: 'eagle', nazev: 'Eagle', popis: 'jamky zahrané v eaglu', prahy: [null, 1, 2, 3], jednotka: ['eagle', 'eagly', 'eaglů'] },
  { id: 9, klic: 'hio', nazev: 'Hole in One', popis: 'jamka zahraná jednou ranou', prahy: [null, null, null, 1], jednotka: ['hole in one', 'hole in one', 'hole in one'] },
  { id: 10, klic: 'serie', nazev: 'Série parů', popis: 'nejvíc jamek v řadě v paru nebo lépe', prahy: [3, 5, 7, 9], jednotka: ['jamka', 'jamky', 'jamek'] },
  { id: 11, klic: 'body40', nazev: 'Stableford 40+', popis: 'kola se 40 a více body netto', prahy: [2, 3, 5, 8], jednotka: ['kolo', 'kola', 'kol'] },
  { id: 12, klic: 'skore', nazev: 'Skóre', popis: 'nejméně ran brutto na 18 jamek (pod hranicí)', prahy: [100, 90, 80, 75], jednotka: ['rána', 'rány', 'ran'], pod: true },
  { id: 13, klic: 'hcp', nazev: 'Zlepšení HCP', popis: 'součet snížení HCP v jednotlivých turnajích, jen pod HCP 36 (údaje od roku 2020)', prahy: [1, 3, 6, 12], jednotka: ['HCP', 'HCP', 'HCP'] },
  { id: 14, klic: 'vitez', nazev: 'Vítěz', popis: 'výhry v kategorii', prahy: [2, 3, 5, 10], jednotka: ['výhra', 'výhry', 'výher'] },
  { id: 15, klic: 'stupne', nazev: 'Stupně vítězů', popis: 'umístění do 3. místa v kategorii', prahy: [3, 5, 10, 20], jednotka: ['umístění', 'umístění', 'umístění'] },
  { id: 16, klic: 'sampion', nazev: 'Šampion', popis: 'celoroční vítězství v tour', prahy: [null, 1, 2, 3], jednotka: ['titul', 'tituly', 'titulů'] },
  { id: 17, klic: 'longest', nazev: 'Longest Drive', popis: 'vyhrané soutěže od roku 2024', prahy: [2, 3, 4, 6], jednotka: ['výhra', 'výhry', 'výher'] },
  { id: 18, klic: 'nearest', nazev: 'Nearest to Pin', popis: 'vyhrané soutěže od roku 2024', prahy: [2, 3, 4, 6], jednotka: ['výhra', 'výhry', 'výher'] },
];

/** Co je na hranicích špatně, null = v pořádku. */
export function chybaHranic(prahy: (number | null)[], pod = false): string | null {
  const p = prahy.filter((x): x is number => x != null);
  if (!p.length) return 'Vyplň aspoň jednu hranici.';
  if (p.some((x) => !Number.isInteger(x) || x < 1)) return 'Hranice má být celé číslo od 1.';
  if (p.some((x, i) => i > 0 && (pod ? x >= p[i - 1] : x <= p[i - 1]))) return pod ? 'Hranice se od bronzu k diamantu musí snižovat.' : 'Hranice se od bronzu k diamantu musí zvyšovat.';
  return null;
}
