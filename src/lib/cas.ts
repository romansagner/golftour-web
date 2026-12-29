// Data a časy článků jsou v databázi v českém čase (DATETIME bez časové zóny), servery ale běží v UTC.
const praha = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Prague', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
/** Okamžik jako český čas ve tvaru databáze "2026-12-29 12:05:00"; dá se porovnávat jako text. */
export const ceskyCas = (kdy: number = Date.now()): string => praha.format(kdy);
/** Má se článek objevit až v budoucnu? Bez data ne. */
export const ceka = (datum: string | null | undefined, ted: string = ceskyCas()): boolean => !!datum && datum.replace('T', ' ') > ted;
/** "29. 12. 2026 v 12:05"; půlnoc = čas není zadaný (starší články), ukáže se jen datum */
export function datumCas(v: string | null | undefined): string {
  const m = v?.match(/^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d))?/);
  if (!m || m[1] === '0000') return '';
  return `${Number(m[3])}. ${Number(m[2])}. ${m[1]}${m[4] && m[4] + m[5] !== '0000' ? ` v ${Number(m[4])}:${m[5]}` : ''}`;
}
