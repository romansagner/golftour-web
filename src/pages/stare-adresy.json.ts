// Čísla starého webu -> adresy stránek tohoto webu, čte je Worker (src/stareAdresy.ts). Číslo, jehož stránka na webu není, se vynechá.
import stare from '../data/stareAdresy.json';
import { data } from '../lib/db';

export const GET = async () => {
  const { turnaje, clanky, tours, hriste } = await data();
  const url = { turnaj: new Map(turnaje.map((t) => [t.TURNAJ_ID, t.url])), clanek: new Map(clanky.map((c) => [Number(c.url.match(/\d+/)![0]), c.url])) };
  const stranky = new Set([...tours.map((t) => t.url), ...hriste.map((h) => `/hriste/${h.slug}/`)]);
  const podleCisla = (m: Record<string, number>, u: Map<number, string>) => Object.fromEntries(Object.entries(m).flatMap(([k, id]) => (u.has(id) ? [[k, u.get(id)!]] : [])));
  const podleAdresy = (m: Record<string, string>) => Object.fromEntries(Object.entries(m).filter(([, u]) => stranky.has(u)));
  return new Response(JSON.stringify({
    turnaj: podleCisla(stare.turnaj, url.turnaj), clanek: podleCisla(stare.clanek, url.clanek), tour: podleAdresy(stare.tour), hriste: podleAdresy(stare.hriste),
  }), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
