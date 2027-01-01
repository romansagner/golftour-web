import type { Turnaj } from './db';
// Kratší název turnaje do seznamů, kde je datum i tour vidět hned vedle:
//   "BARCELO Golf Tour 2027 (Konopiště (Radecký) / 1.5.2027)"                   -> "Konopiště (Radecký)"
//   "BOGNER Golf Cup 2026 --- MAXX Golf Tour 2026 (Panorama Kácov (RM) / …)"    -> "BOGNER Golf Cup – Panorama Kácov (RM)"
// Co není tour, hřiště ani datum (partner, Texas, finále), zůstává. Celý název má detail turnaje a databáze.

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const OKRAJE = /^[\s\-–&:]+|[\s\-–&:]+$/g;
const bezRoku = (s: string) => s.replace(/(?<!\d)(19|20)\d{2}\b/g, ' ').replace(/\s+/g, ' ').replace(OKRAJE, '');

/** Název hřiště k zobrazení: "Haugschlag - Haugschlag" -> "Haugschlag". */
export const nazevHriste = (n: string) => n.replace(/^(.+) - \1$/, '$1');

/** Okruh z místa v názvu: "Konopiště (dEste)", "Konopiště - dEste" i "Konopiště dEste" -> "dEste". */
const okruh = (misto: string) => (misto.match(/\(([^()]+)\)\s*$/)?.[1] ?? misto.match(/\s(Radecký|Rad\.|dEste|Heritage|Legend|Old|New)$/i)?.[1] ?? '').replace(/^Rad\.$/, 'Radecký').trim();

/** Odstraní z textu názvy tour, které má turnaj na štítku (i bez háčků a čárek a ve spojení "MAXX & MASTERS Golf Tour"). */
function bezTour(s: string, kody: string[]) {
  // porovnává se text bez diakritiky; BARCELÓ a BARCELO mají stejnou délku, takže pozice sedí
  const re = `(?:${kody.map((k) => esc(norm(k))).join('|')})`;
  const vzory = [`${re}(?:\\s*&\\s*${re})*\\s+golf tour\\b`, ...(kody.some((k) => norm(k) === 'masters') ? ['golf masters\\b', '^masters(?=\\s*-)'] : [])];
  let t = s.normalize('NFC');
  for (const v of vzory) {
    const bez = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const m = bez.match(new RegExp(v));
    if (m) t = `${t.slice(0, m.index)} ${t.slice(m.index! + m[0].length)}`;
  }
  return t;
}

export function kratkyTurnaj(t: Turnaj): string {
  const nazev = (t.NAZEV ?? '').replace(/\s+/g, ' ').trim();
  const h = nazevHriste(t.hriste?.NAZEV ?? '');
  // hřiště vedená pod zemí ("Golf Turecko") nejsou skutečné hřiště, místo je jen v názvu turnaje
  const skutecne = h && !/^Golf\s/i.test(h);
  const kody = t.toury.map((x) => x.kod);
  // "(Místo (okruh) / datum)"; starší názvy mají v závorce jen datum
  const m = nazev.match(/^(.*?)\s*\((.*?)\)?\s*\/\s*[\d.\s&–-]+\)?\s*(.*)$/);
  const jenDatum = nazev.match(/^(.*?)\s*\([\d.\s–-]+\)\s*(.*)$/);
  const mistoCele = m ? nazev.slice(nazev.indexOf('(', m[1].length) + 1, nazev.lastIndexOf('/')).trim() : '';
  const ok = okruh(mistoCele);
  const misto = skutecne ? `${h}${ok && !norm(h).includes(norm(ok)) ? ` (${ok})` : ''}` : mistoCele;
  const casti = m ? [m[1], m[3]] : jenDatum ? [jenDatum[1], jenDatum[2]] : [nazev];
  let navic = casti.map((c) => bezRoku(bezTour(bezRoku(c), kody).replace(/\s*-{3}\s*/g, ' – '))).filter(Boolean)
    .map((c) => c.replace(/^(presented )?by /i, '').replace(/\s+-\s+/g, ' – ').replace(/( –)+ /g, ' – ')).join(' – ');
  if (!m && skutecne && navic.includes(h)) navic = ''; // "SWING Golf Tour 2018 - Kaskáda / 25.4.2018"
  const poradove = navic.match(/^\d+\.$/); // "150. EPIC Golf Tour" -> "150. EPIC"
  if (poradove) navic = `${navic} ${kody[0]}`;
  const zeme = /^Golf\s/i.test(h) ? norm(h.replace(/^Golf\s+/i, '')) : '';
  const jeZeme = zeme && [zeme, norm(h)].includes(norm(mistoCele));
  if (navic && misto && (kody.some((k) => norm(k) === norm(navic)) || norm(navic) === norm(misto) || norm(navic) === norm(mistoCele))) navic = '';
  if (navic && jeZeme) return navic; // "Garda (Golf Itálie / …)": zemi ukazuje popisek
  return [navic, misto].filter(Boolean).join(' – ') || nazev || h;
}
