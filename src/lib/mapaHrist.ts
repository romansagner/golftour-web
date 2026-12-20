// Mapa hřišť: Google Maps (pokud je při buildu PUBLIC_GOOGLE_MAPS_API_KEY), jinak Leaflet + OpenStreetMap.
// Ikona: golfová jamka s vlajkou v barvách webu.
export interface BodHriste { id: number; n: string; u: string; l: string | null; a: string | null; la: number; ln: number; j: number; }
export interface Mapa { ukaz(ids: Set<string>): void; }

// Barva vlajky podle počtu jamek: červená > 18, zelená = 18, žlutá < 18
export const barvaJamky = (j: number) => (j > 18 ? '#E5383B' : j === 18 ? '#2BA84A' : '#F5C518');
export const pinSvg = (barva: string) => `<svg viewBox="0 0 40 48" width="40" height="48" aria-hidden="true"><ellipse cx="14" cy="43" rx="13" ry="4.5" fill="#1E5A3F"/><ellipse cx="14" cy="43" rx="4" ry="1.6" fill="#0E2A1F"/><path d="M14 43V4" stroke="#0E2A1F" stroke-width="2.4" stroke-linecap="round"/><path d="M15 4l20 7-20 7z" fill="${barva}" stroke="#0E2A1F" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
export const PIN_SVG = pinSvg('#C6F432');

const KEY = import.meta.env.PUBLIC_GOOGLE_MAPS_API_KEY as string | undefined;
const MAP_ID = (import.meta.env.PUBLIC_GOOGLE_MAPS_MAP_ID as string | undefined) || 'DEMO_MAP_ID';

export async function vytvorMapu(box: HTMLElement, body: BodHriste[], popup: (h: BodHriste) => string): Promise<Mapa> {
  if (KEY) {
    try {
      const g = await googleMapa(box, body, popup);
      // Google může klíč odmítnout až po vykreslení (např. doména náhledu není v omezeních klíče):
      // pak mapu vyměníme za OpenStreetMap a zachováme aktuální výběr hřišť.
      let aktivni: Mapa = g;
      let posledni: Set<string> | undefined;
      (window as any).gm_authFailure = async () => {
        console.warn('Google Maps odmítly klíč, používám OpenStreetMap');
        // nový prázdný kontejner místo původního, do kterého Google dál vykresluje chybové hlášení
        const novy = box.cloneNode(false) as HTMLElement;
        novy.removeAttribute('style');
        box.replaceWith(novy);
        const l = await leafletMapa(novy, body, popup);
        aktivni = l;
        if (posledni) l.ukaz(posledni);
      };
      return { ukaz(ids) { posledni = ids; aktivni.ukaz(ids); } };
    } catch (e) { console.warn('Google mapa se nenačetla, používám OpenStreetMap', e); box.innerHTML = ''; }
  }
  return leafletMapa(box, body, popup);
}

// Oficiální „dynamic library import“ loader Google Maps
function nactiGoogle(key: string): Promise<void> {
  const w = window as any;
  if (w.google?.maps?.importLibrary) return Promise.resolve();
  return new Promise((ok, chyba) => {
    const cb = '__gtMapsReady';
    w[cb] = () => ok();
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&loading=async&language=cs&region=CZ&callback=${cb}`;
    s.async = true;
    s.onerror = () => chyba(new Error('Google Maps script error'));
    w.gm_authFailure = () => chyba(new Error('Google Maps: neplatný klíč nebo nepovolená doména'));
    document.head.appendChild(s);
  });
}

async function googleMapa(box: HTMLElement, body: BodHriste[], popup: (h: BodHriste) => string): Promise<Mapa> {
  await nactiGoogle(KEY!);
  const g = (window as any).google.maps;
  const { Map, InfoWindow } = await g.importLibrary('maps');
  const { AdvancedMarkerElement } = await g.importLibrary('marker');
  const map = new Map(box, { center: { lat: 49.8, lng: 15.5 }, zoom: 7, mapId: MAP_ID, gestureHandling: 'cooperative', streetViewControl: false, mapTypeControl: true, fullscreenControl: true });
  const info = new InfoWindow();
  const markery = new globalThis.Map<string, any>();
  for (const h of body) {
    const el = document.createElement('div');
    el.className = 'golf-pin g'; el.innerHTML = pinSvg(barvaJamky(h.j));
    const m = new AdvancedMarkerElement({ position: { lat: h.la, lng: h.ln }, content: el, title: h.n });
    m.addListener('click', () => { info.setContent(popup(h)); info.open({ map, anchor: m }); });
    markery.set(String(h.id), m);
  }
  return {
    ukaz(ids) {
      const b = new g.LatLngBounds(); let n = 0;
      for (const [id, m] of markery) {
        if (ids.has(id)) { m.map = map; b.extend(m.position); n++; } else m.map = null;
      }
      info.close();
      if (n === 1) { map.setCenter(b.getCenter()); map.setZoom(11); } else if (n) map.fitBounds(b, 40);
    },
  };
}

async function leafletMapa(box: HTMLElement, body: BodHriste[], popup: (h: BodHriste) => string): Promise<Mapa> {
  const L = (await import('leaflet')).default;
  await import('leaflet/dist/leaflet.css');
  const map = L.map(box, { scrollWheelZoom: false }).setView([49.8, 15.5], 7);
  // CARTO dlaždice už bez klíče nefungují („API KEY REQUIRED“), proto standardní OpenStreetMap
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>', maxZoom: 18,
  }).addTo(map);
  const ikona = (h: BodHriste) => L.divIcon({ className: 'golf-pin', iconSize: [40, 48], iconAnchor: [14, 46], popupAnchor: [6, -40], html: pinSvg(barvaJamky(h.j)) });
  const markery = new Map<string, any>();
  for (const h of body) markery.set(String(h.id), L.marker([h.la, h.ln], { icon: ikona(h), title: h.n }).bindPopup(() => popup(h)));
  return {
    ukaz(ids) {
      const b: any[] = [];
      for (const [id, m] of markery) { if (ids.has(id)) { m.addTo(map); b.push(m.getLatLng()); } else m.remove(); }
      if (b.length) map.fitBounds(L.latLngBounds(b), { padding: [40, 40], maxZoom: 11 });
    },
  };
}
