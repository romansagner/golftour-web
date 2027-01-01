// Rozbalovací nabídka tlačítek „Zapojit se“ a „Uložit do kalendáře“ (skript pro prohlížeč)
// web je statický: po skončení turnaje tlačítko zmizí i bez nového sestavení
const dnes = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Prague' });
document.querySelectorAll<HTMLElement>('[data-zapojit-do]').forEach((a) => { if (a.dataset.zapojitDo! < dnes) a.remove(); });
// nabídka se otevře pod tlačítkem (když se tam nevejde, nad ním) a posouvá se se stránkou
document.querySelectorAll<HTMLElement>('.zapojit').forEach((z) => {
  const btn = z.querySelector<HTMLElement>('.zapojit-btn')!, menu = z.querySelector<HTMLElement>('.zapojit-menu')!;
  menu.addEventListener('toggle', (e) => {
    if ((e as ToggleEvent).newState !== 'open') return;
    const b = btn.getBoundingClientRect(), sirka = document.documentElement.clientWidth;
    const dole = b.bottom + 6 + menu.offsetHeight <= window.innerHeight || b.top < menu.offsetHeight + 6;
    menu.style.left = `${Math.max(8, Math.min(b.right - menu.offsetWidth, sirka - menu.offsetWidth - 8)) + scrollX}px`;
    menu.style.top = `${(dole ? b.bottom + 6 : b.top - menu.offsetHeight - 6) + scrollY}px`;
    menu.classList.add('na-miste');
  });
  menu.addEventListener('beforetoggle', () => menu.classList.remove('na-miste'));
});
addEventListener('resize', () => document.querySelectorAll<HTMLElement>('.zapojit-menu:popover-open').forEach((m) => m.hidePopover()));
export {};
