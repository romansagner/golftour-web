// Redakce: změna pořadí šipkami v seznamu (sloupec SEQ). Používají ji sekce Tour, Rekordy a Odznaky. Neuložené pořadí hlásí pruh {id}-poradi.
import { $, pole, poslat, poUlozeni, text, zprava } from './spolecne';
import type { Radek } from './formular';

/** skupina = pořadí platí jen uvnitř skupiny (u tour je to rok), hlaska = co se má uložit („tour“) */
export function poradi(id: string, o: { zaznamy: () => Radek[]; skupina: (r: Radek) => string; serad: () => void; kresli: () => void; hlaska: string }) {
  let ulozene = new Map<number, number>();
  const zmenene = () => o.zaznamy().filter((t) => Number(t.SEQ) !== ulozene.get(t.ID!)).map((t) => [t.ID, Number(t.SEQ)]);
  const zapamatuj = () => { ulozene = new Map(o.zaznamy().map((t) => [t.ID!, Number(t.SEQ)])); };
  /** Prohodí záznam se sousedním; když skupina nemá pořadí vyplněné nebo se opakuje, očísluje se napřed od jedničky. */
  function posun(t: Radek, krok: -1 | 1) {
    const spolu = o.zaznamy().filter((x) => o.skupina(x) === o.skupina(t)), cisla = spolu.map((x) => Number(x.SEQ));
    if (new Set(cisla).size !== spolu.length || cisla.some((c) => !(c > 0))) spolu.forEach((x, i) => { x.SEQ = i + 1; });
    const soused = spolu[spolu.indexOf(t) + krok];
    [t.SEQ, soused.SEQ] = [soused.SEQ, t.SEQ];
    o.serad(); o.kresli();
    // klávesnice zůstane u posunutého záznamu; na kraji je tlačítko tím směrem vypnuté
    const b = [...$(`${id}-radky`).querySelectorAll<HTMLButtonElement>(`[data-id="${t.ID}"] .poradi button`)], prvni = krok < 0 ? 0 : 1;
    (b[prvni].disabled ? b[1 - prvni] : b[prvni]).focus();
  }
  $(`${id}-poradi-zpet`).onclick = () => { for (const t of o.zaznamy()) t.SEQ = ulozene.get(t.ID!); o.serad(); zprava(''); o.kresli(); };
  $(`${id}-poradi-ulozit`).onclick = async () => {
    const b = pole(`${id}-poradi-ulozit`), nove = zmenene();
    b.disabled = true; $(`${id}-radky`).inert = true; zprava('Ukládám…', 'prace');
    try { const r = await poslat(`${id}/poradi`, 'PUT', { poradi: nove }); zapamatuj(); o.kresli(); poUlozeni(r, 'Uloženo.'); }
    catch (e) { zprava(`Pořadí se neuložilo. ${text(e)}`, 'chyba'); }
    finally { b.disabled = false; $(`${id}-radky`).inert = false; }
  };
  window.addEventListener('beforeunload', (e) => { if (zmenene().length) e.preventDefault(); });
  return {
    zapamatuj, neulozeno: () => zmenene().length > 0,
    /** Ukáže nebo schová pruh s tlačítkem Uložit pořadí. */
    pruh() { $(`${id}-poradi`).hidden = !zmenene().length; },
    /** Neuložené pořadí by se při odchodu ze seznamu ztratilo. */
    vyrizene(): boolean {
      if (!zmenene().length) return true;
      zprava(`Nejdřív ulož změněné pořadí ${o.hlaska}, nebo ho vrať zpět.`, 'chyba');
      return false;
    },
    /** Údaje pro radekSeznamu; vyber = právě zobrazené řádky */
    pro(vyber: Radek[], i: number, sipky: boolean) {
      const t = vyber[i], vedle = (krok: -1 | 1) => (vyber[i + krok] && o.skupina(vyber[i + krok]) === o.skupina(t) ? () => posun(t, krok) : undefined);
      return { cislo: String(t.SEQ ?? '') || '–', sipky, vys: vedle(-1), niz: vedle(1) };
    },
  };
}
