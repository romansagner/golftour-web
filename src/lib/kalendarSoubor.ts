// Termíny turnajů do kalendáře: soubory .ics (/turnaj/{slug}.ics, /tour/{rok}/{slug}.ics) a odkaz do Googlu.
// UID je stálé podle TURNAJ_ID, takže odebíraný kalendář přeložený termín opraví a nezaloží podruhé.
import type { Tour, Turnaj } from './db';
import { kratkyTurnaj } from './nazevTurnaje';

const WEB = 'https://www.golftour.cz';
const bezPomlcek = (s: string) => s.replace(/-/g, '');
const denPo = (s: string) => new Date(Date.parse(`${s}T12:00:00Z`) + 86400000).toISOString().slice(0, 10);

/** Pražský čas -> UTC ve tvaru 20270805T080000Z (letní i zimní čas). */
function utc(den: string, cas: string) {
  const odhad = new Date(`${den}T${cas}:00Z`);
  const praha = new Date(`${odhad.toLocaleString('sv-SE', { timeZone: 'Europe/Prague' }).replace(' ', 'T')}Z`);
  return `${new Date(2 * odhad.getTime() - praha.getTime()).toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`;
}

/** Jednodenní turnaj se začátkem i koncem má hodiny, ostatní jsou celodenní (konec celodenní události je den po ní). */
function termin(t: Turnaj) {
  const casy = [...(t.CAS ?? '').matchAll(/(\d{1,2})[:.](\d{2})/g)].map((m) => `${m[1].padStart(2, '0')}:${m[2]}`);
  return !t.DATUM_DO && casy.length === 2 && casy[1] > casy[0]
    ? { hodiny: true, od: utc(t.DATUM_OD, casy[0]), do: utc(t.DATUM_OD, casy[1]) }
    : { hodiny: false, od: bezPomlcek(t.DATUM_OD), do: bezPomlcek(denPo(t.DATUM_DO ?? t.DATUM_OD)) };
}

/** "MAXX Golf Tour: Karlštejn"; u finále a podobných, které "Golf Tour" už v názvu mají, jen jejich název. */
function nazev(t: Turnaj, tour: Tour) {
  const kratce = kratkyTurnaj(t);
  return /golf tour/i.test(kratce) ? kratce : `${tour.NAZEV.replace(/\s*\b(19|20)\d{2}\b/g, '').trim()}: ${kratce}`;
}
const misto = (t: Turnaj) => (!t.hriste || /^Golf\s/i.test(t.hriste.NAZEV) ? '' : [t.hriste.NAZEV, t.hriste.ADRESA].filter(Boolean).join(', '));

/** Program turnaje jako prostý text po řádcích (v DB je prostý text nebo HTML). */
const program = (s: string | null | undefined) => (s ?? '').replace(/<br\s*\/?>|<\/(p|li|div)>/gi, '\n').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .split('\n').map((x) => x.trim()).filter(Boolean).join('\n');

const text = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
/** Řádek smí mít nejvýš 75 bajtů, pokračování začíná mezerou. */
function radek(s: string) {
  const casti: string[] = []; let cast = '', delka = 0;
  for (const znak of s) {
    const n = Buffer.byteLength(znak);
    if (delka + n > 74) { casti.push(cast); cast = ''; delka = 0; }
    cast += znak; delka += n;
  }
  return [...casti, cast].join('\r\n ');
}

function udalost(t: Turnaj, tour: Tour, ted: string) {
  const c = termin(t), typ = c.hodiny ? '' : ';VALUE=DATE', kde = misto(t), prog = program((t as { PROGRAM?: string | null }).PROGRAM);
  return ['BEGIN:VEVENT', `UID:turnaj-${t.TURNAJ_ID}@golftour.cz`, `DTSTAMP:${ted}`, `DTSTART${typ}:${c.od}`, `DTEND${typ}:${c.do}`, `SUMMARY:${text(nazev(t, tour))}`,
    kde && `LOCATION:${text(kde)}`, `DESCRIPTION:${text([prog, `${WEB}${t.url}`].filter(Boolean).join('\n\n'))}`, `URL:${WEB}${t.url}`, 'END:VEVENT'].filter(Boolean) as string[];
}

/** Obsah souboru .ics; jmeno = název odebíraného kalendáře. */
export function ics(turnaje: Turnaj[], jmeno: string, tour?: Tour) {
  const ted = `${new Date().toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`;
  return [...['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GolfTour.cz//Kalendar turnaju//CS', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${text(jmeno)}`,
    'REFRESH-INTERVAL;VALUE=DURATION:P1D', 'X-PUBLISHED-TTL:P1D', ...turnaje.flatMap((t) => udalost(t, tour ?? t.tour, ted)), 'END:VCALENDAR'].map(radek), ''].join('\r\n');
}
export const odpovedIcs = (obsah: string) => new Response(obsah, { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
export const icsTurnaje = (t: Turnaj) => `${t.url.replace(/\/$/, '')}.ics`;
export const icsTour = (t: Tour) => `${t.url.replace(/\/$/, '')}.ics`;

/** Odkaz, který otevře novou událost v Google Kalendáři. */
export function googleTurnaj(t: Turnaj) {
  const c = termin(t);
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: nazev(t, t.tour), dates: `${c.od}/${c.do}`, location: misto(t), details: `${WEB}${t.url}`, ctz: 'Europe/Prague' })}`;
}
