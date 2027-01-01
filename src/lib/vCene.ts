// Co je v poplatku za turnaj (Roman 2027-01-01): green fee, organizace a catering podle nastavení turnaje.
// Catering se čte z řádku „catering: …“ v dalších informacích turnaje (TURNAJ_OTHER); bez něj (zájezdy, Legendy, finále) se seznam neukazuje.
const velke = (s: string) => s.charAt(0).toLocaleUpperCase('cs') + s.slice(1);

export function vCene(other: string | null | undefined): string[] | null {
  const catering = (other ?? '').replace(/<br\s*\/?>|<\/(?:li|p|div)>/gi, '\n').replace(/<[^>]*>/g, '').match(/^.*catering\s*:\s*(.+)$/im)?.[1];
  if (!catering) return null;
  // čárky v závorce položku nedělí: „na hřišti (káva, koláčky)“
  const polozky = catering.split(/,(?![^(]*\))/).map((s) => s.trim().replace(/\.$/, '')).filter(Boolean);
  return ['Green fee', 'Organizace turnaje', ...polozky.map(velke)];
}
