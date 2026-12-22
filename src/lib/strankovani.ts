// Stránkování tabulek: <nav data-strankovani="5"> hned za blokem s tabulkou (.tabulka-wrap). Řádky mimo první stránku mají
// hidden už v HTML, aby tabulka při načtení neposkočila.
export function strankovani(nav: HTMLElement) {
  const naStranku = Number(nav.dataset.strankovani);
  const radky = [...nav.previousElementSibling!.querySelectorAll<HTMLElement>('tbody tr')];
  const stran = Math.ceil(radky.length / naStranku);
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
    radky.forEach((r, i) => { r.hidden = i < od || i >= od + naStranku; });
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
    info.textContent = `${od + 1}–${Math.min(od + naStranku, radky.length)} z ${radky.length}`;
    nav.replaceChildren(info, strany);
  };
  render();
}
