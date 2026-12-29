// Objekty webu, na které se dá z článku odkázat: nabídky v redakci (/redakce/odkazy.json) a oprava starších odkazů při sestavení
import { bezVerzalek, data, datumKratke, nazevTurnaje } from './db';

/** [název v nabídce, adresa, upřesnění v nabídce, text odkazu, když se liší od názvu] */
export type Odkaz = [nazev: string, url: string, info: string, text?: string];
/** "SÁGNER Roman" -> "Roman Ságner"; když příjmení nejde poznat podle velkých písmen, zůstane pořadí z databáze */
function jmenoPrijmeni(j: string): string {
  const slova = j.trim().split(/\s+/), velka = (s: string) => /\p{Lu}{2}/u.test(s) && !/\p{Ll}/u.test(s);
  const krestni = slova.filter((s) => !velka(s)), prijmeni = slova.filter(velka);
  return bezVerzalek([...krestni, ...prijmeni].join(' '));
}
const sRokem = (nazev: string, rok: number) => (nazev.includes(String(rok)) ? nazev : `${nazev} ${rok}`);
const cs = (a: string, b: string) => a.localeCompare(b, 'cs');

export async function odkazy(): Promise<Record<string, Odkaz[]>> {
  const { clanky, tours, turnaje, galerie, hriste, hraci, souteze } = await data();
  return {
    clanky: clanky.map((c) => [c.nadpis, c.url, c.datum ? datumKratke(c.datum.slice(0, 10)) : '']),
    tour: [...tours].sort((a, b) => b.ROK - a.ROK || cs(a.NAZEV, b.NAZEV)).map((t) => [sRokem(t.NAZEV, t.ROK), t.url, '']),
    turnaje: [...turnaje].sort((a, b) => b.DATUM_OD.localeCompare(a.DATUM_OD)).map((t) => [nazevTurnaje(t), t.url, datumKratke(t.DATUM_OD)]),
    galerie: galerie.map((g) => [g.nazev, g.url, datumKratke(g.datum), /^fotogalerie/i.test(g.nazev) ? g.nazev : `Fotogalerie ${g.nazev}`]),
    // ostatní seznamy filtruje podle FLAG = Y už db.ts, hřiště s FLAG = N mají stránku kvůli starým turnajům; hráči FLAG nemají
    hriste: hriste.filter((h) => h.FLAG === 'Y').sort((a, b) => cs(a.NAZEV, b.NAZEV)).map((h) => [h.NAZEV, `/hriste/${h.slug}/`, h.stat]),
    hraci: [...hraci].sort((a, b) => cs(a.prijmeniJmeno, b.prijmeniJmeno)).map((h) => [h.prijmeniJmeno, h.url, h.klub ?? '', jmenoPrijmeni(h.jmeno)]),
    souteze: [...souteze].sort((a, b) => b.ROK - a.ROK || cs(a.NAZEV, b.NAZEV)).map((s) => [sRokem(s.NAZEV, s.ROK), s.url, '']),
  };
}

let podleId: Map<string, string> | undefined;
/** Adresa článku, turnaje, galerie nebo hráče obsahuje i název. Když se název změní, odkazy v textech se podle čísla opraví na novou adresu. */
export async function opravOdkazy(html: string): Promise<string> {
  const klic = (u: string) => u.match(/^\/(clanky|turnaj|galerie|hrac)\/\d+(?=-)/)?.[0];
  podleId ??= new Map(Object.values(await odkazy()).flat().flatMap(([, u]) => { const k = klic(u); return k ? [[k, u] as [string, string]] : []; }));
  return html.replace(/(<a\b[^>]*?\shref=")(\/[^"#?]*)/gi, (_, a, u) => a + (podleId!.get(klic(u) ?? '') ?? u));
}
