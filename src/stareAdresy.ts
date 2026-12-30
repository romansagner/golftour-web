// Adresy starého webu (Joomla, /index.php/…, /images/…) po přechodu domény golftour.cz na tento web.
// Co má novou stránku, vede trvale (301) na ni. Zbytek (starší články, fotogalerie, obrázky, administrace) vede dočasně (302)
// na stejnou cestu starého webu na STARY_WEB.
// Čísla starých turnajů, tour, hřišť a článků jsou v src/data/stareAdresy.json, adresy k nim skládá sestavení (/stare-adresy.json).
export const STARY_WEB = 'https://stary.golftour.cz';
export type Mapa = Record<'turnaj' | 'tour' | 'hriste' | 'clanek', Record<string, string>>;

/** Cesty, které patří starému webu; stejný seznam je ve wrangler.jsonc (run_worker_first). */
export const jeStara = (cesta: string) => /^\/(index\.php|images\/|files\/|administrator)/.test(cesta);

// přehledy a stránky bez čísla: konec staré cesty za /index.php/
const STRANKY: Record<string, string> = {
  '': '/', home: '/', 'home/posts': '/clanky/', 'home/o-nas': '/kontakt/', kontakt: '/kontakt/',
  'data/turnaj': '/kalendar/', 'data/tour': '/tour/', 'data/hriste': '/hriste/', 'data/hrac': '/hrac/', 'data/foto': '/galerie/',
  'data/soutez': '/soutez/', 'data/rekord': '/rekordy/', 'data/partner': '/partner/',
  'golf-tour/tour-info/kalendar-turnaju': '/kalendar/', 'golf-tour/tour-info/google-kalendar': '/kalendar/', 'golf-tour/tour-info/souteze-tour': '/soutez/',
  'golf-tour/tour-info/zapojeni-do-tour': '/partner/', 'sluzby/reklama': '/partner/',
};
// parametr s číslem -> část mapy; číslo bez nové stránky (a jiné parametry s číslem, např. fotogalerie g_id) zůstává na starém webu
const CISLA: Record<string, keyof Mapa> = { turnaj_id: 'turnaj', tour_id: 'tour', hriste_id: 'hriste' };

export function novaAdresa(url: URL, mapa: Mapa): { url: string; status: 301 | 302 } {
  const stary = { url: STARY_WEB + url.pathname + url.search, status: 302 as const };
  if (!/^\/index\.php(\/|$)/.test(url.pathname)) return stary;
  const cesta = url.pathname.slice('/index.php'.length).replace(/^\/+|\/+$/g, '');
  const clanek = cesta.match(/^(?:home\/posts|component\/content\/article)\/(\d+)-/)?.[1];
  if (clanek) return mapa.clanek[clanek] ? { url: mapa.clanek[clanek], status: 301 } : stary;
  const [parametr, cislo] = [...url.searchParams].find(([k, v]) => /_id$/.test(k) && v) ?? [];
  const druh = cesta.startsWith('data/') && parametr ? CISLA[parametr] : undefined;
  if (druh && cislo && Object.hasOwn(mapa[druh], cislo)) return { url: mapa[druh][cislo], status: 301 };
  if (parametr || !Object.hasOwn(STRANKY, cesta)) return stary;
  return { url: STRANKY[cesta], status: 301 };
}
