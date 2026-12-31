// Texty tour a turnajů: databáze v nich má HTML odrážky nebo řádky, v redakci se píše prostý text, co řádek, to odrážka.
// Každý převod z databáze vrací null, když by se při něm ztratilo formátování; text se pak upravuje jako HTML kód.
const ZNAKY: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', ndash: '–', mdash: '—' };
const bezEntit = (t: string) => t.replace(/&(\w+);/g, (cele, z) => ZNAKY[z] ?? cele);
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const znacka = (t: string) => /<\/?[a-z!]/i.test(t);
const jedenRadek = (t: string) => bezEntit(t).replace(/\s*\n\s*/g, ' ').trim();
const radky = (t: string) => t.split(/\r?\n/).map((r) => r.trim()).filter(Boolean);

/** "<ul><li>a</li><li>b</li></ul>" -> "a\nb" */
export function zeSeznamu(html: string): string | null {
  if (!html.trim()) return '';
  if (!znacka(html)) return html;
  const m = html.trim().match(/^<ul>([\s\S]*)<\/ul>$/i);
  if (!m) return null;
  const polozky = [...m[1].matchAll(/<li>([\s\S]*?)<\/li>/gi)].map((x) => x[1]);
  if (m[1].replace(/<li>[\s\S]*?<\/li>/gi, '').trim() || polozky.some(znacka)) return null;
  return polozky.map(jedenRadek).filter(Boolean).join('\n');
}
export const naSeznam = (t: string): string => { const r = radky(t); return r.length ? `<ul>\n${r.map((x) => `  <li>${esc(x)}</li>`).join('\n')}\n</ul>` : ''; };

/** Menu: "<strong>Polévka:</strong><br>Vývar" -> "Polévka:\nVývar"; řádek končící dvojtečkou je mezinadpis. */
export function zMenu(html: string): string | null {
  if (!znacka(html)) return html;
  const casti = html.split(/<br\s*\/?>/i).map((x) => x.trim()).filter(Boolean), ven: string[] = [];
  for (const c of casti) {
    const nadpis = c.match(/^<strong>([^<]*)<\/strong>(:?)$/i);
    if (!nadpis && (znacka(c) || c.endsWith(':'))) return null;
    ven.push(nadpis ? `${jedenRadek(nadpis[1]).replace(/:$/, '')}:` : jedenRadek(c));
  }
  return ven.join('\n');
}
export const naMenu = (t: string): string => radky(t).map((x) => (x.endsWith(':') ? `<strong>${esc(x)}</strong>` : esc(x))).join('<br>');
