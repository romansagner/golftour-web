// Názvy pro web i redakci (bez přístupu k databázi)
export const slugify = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Krátký název hřiště do názvu turnaje: "Golf Konopiště" -> "Konopiště"
const KRATCE: Record<string, string> = { 'golf-ypsilon-liberec': 'Liberec', 'panorama-kacov': 'Kácov', 'loreta-pysely': 'Pyšely' };
export function kratkyNazev(n: string): string {
  return KRATCE[slugify(n)] ?? n.replace(/^Golf(ový)?\s+(resort\s+|klub\s+)?/i, '').replace(/\s+Golf(\s+(Club|Resort|Klub))?$/i, '').trim();
}
export const tvarBody = (n: number) => (n === 1 ? 'bod' : n >= 2 && n <= 4 ? 'body' : 'bodů');
