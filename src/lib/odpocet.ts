// Odpočet do startu (.countdown s data-start a data-end, časy jsou v pražském čase). Běží v prohlížeči.
export function odpocet(el: HTMLElement, probiha: string, skoncil: string) {
  const praha = (iso: string) => {
    const d = new Date(iso + 'Z');
    const off = (new Date(d.toLocaleString('en-US', { timeZone: 'Europe/Prague' })).getTime() - new Date(d.toLocaleString('en-US', { timeZone: 'UTC' })).getTime());
    return d.getTime() - off;
  };
  const start = praha(el.dataset.start!), end = praha(el.dataset.end!);
  const units = el.querySelector<HTMLElement>('.cd-units')!, msg = el.querySelector<HTMLElement>('.cd-msg')!, label = el.querySelector<HTMLElement>('.cd-label')!;
  const set = (u: string, v: number) => { el.querySelector(`[data-u="${u}"]`)!.textContent = String(v).padStart(u === 'd' ? 1 : 2, '0'); };
  let timer: ReturnType<typeof setInterval> | undefined;
  const tick = () => {
    const now = Date.now(), diff = start - now;
    if (diff > 0) {
      const s = Math.floor(diff / 1000);
      set('d', Math.floor(s / 86400)); set('h', Math.floor(s / 3600) % 24); set('m', Math.floor(s / 60) % 60); set('s', s % 60);
      return;
    }
    units.hidden = true; label.hidden = true; msg.hidden = false;
    msg.textContent = now <= end ? probiha : skoncil;
    el.classList.add('done'); clearInterval(timer);
  };
  el.hidden = false; tick();
  if (!el.classList.contains('done')) timer = setInterval(tick, 1000);
}
