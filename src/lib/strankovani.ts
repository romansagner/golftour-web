// Stránkování tabulek a seznamů: <nav data-strankovani="5"> hned za blokem s tabulkou (.tabulka-wrap) nebo za seznamem <ul>.
// Řádky mimo první stránku mají hidden už v HTML, aby tabulka při načtení neposkočila.
// Volitelný filtr vybírá řádky, které se stránkují. Vrácená funkce po změně filtru překreslí od první stránky a vrátí počet řádků.
export function strankovani(nav: HTMLElement, filtr: (radek: HTMLElement) => boolean = () => true) {
  const naStranku = Number(nav.dataset.strankovani);
  const vsechny = [...nav.previousElementSibling!.querySelectorAll<HTMLElement>('tbody tr, :scope > li')];
  let radky: HTMLElement[] = [];
  const nastav = ovladaniStran(nav, naStranku, (od, po) => {
    vsechny.forEach((r) => { r.hidden = true; });
    radky.slice(od, po).forEach((r) => { r.hidden = false; });
  });
  const obnovit = () => {
    radky = vsechny.filter(filtr);
    nastav(radky.length);
    return radky.length;
  };
  obnovit();
  return obnovit;
}

/** Jen ovládání stránek, řádky od–po (bez po) vykreslí volající. Vrácená funkce nastaví počet řádků a ukáže první (nebo zadanou) stránku. */
export function ovladaniStran(nav: HTMLElement, naStranku: number, kresli: (od: number, po: number) => void) {
  let celkem = 0;
  let stran = 0;
  let s = 1;
  const tlacitko = (text: string, cil: number, popis: string, vypnuto = false) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = text; b.disabled = vypnuto; b.dataset.cil = popis;
    b.setAttribute('aria-label', popis);
    if (cil === s && !vypnuto) b.setAttribute('aria-current', 'page');
    b.addEventListener('click', () => {
      s = cil; render();
      // po překreslení vrátit fokus na stejné tlačítko (nebo na aktuální stránku, když je na kraji)
      (nav.querySelector<HTMLButtonElement>(`button[data-cil="${popis}"]:not(:disabled)`) ?? nav.querySelector<HTMLButtonElement>('[aria-current]'))?.focus({ preventScroll: true });
    });
    return b;
  };
  const render = () => {
    const od = (s - 1) * naStranku;
    kresli(od, od + naStranku);
    nav.hidden = stran <= 1;
    const strany = document.createElement('div');
    strany.className = 'pismena';
    strany.append(tlacitko('‹', s - 1, 'Předchozí stránka', s === 1));
    let minula = 0;
    for (let i = 1; i <= stran; i++) {
      if (i !== 1 && i !== stran && Math.abs(i - s) > 1) continue;
      if (i - minula > 1) { const m = document.createElement('span'); m.textContent = '…'; strany.append(m); }
      strany.append(tlacitko(String(i), i, `Stránka ${i}`)); minula = i;
    }
    strany.append(tlacitko('›', s + 1, 'Další stránka', s === stran));
    const info = document.createElement('span');
    info.className = 'muted'; info.setAttribute('aria-live', 'polite');
    info.textContent = `${od + 1}–${Math.min(od + naStranku, celkem)} z ${celkem}`;
    nav.replaceChildren(info, strany);
  };
  return (radku: number, strana = 1) => {
    celkem = radku;
    stran = Math.ceil(celkem / naStranku);
    s = Math.min(Math.max(1, strana), Math.max(1, stran)); render();
  };
}
