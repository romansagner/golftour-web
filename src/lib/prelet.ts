// 3D přelet jamky: skutečný terén (výšky ČÚZK), letecký snímek, stromy a budovy podle modelu povrchu. Souřadnice v metrech: x = východ, z = jih.
import { AmbientLight, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DirectionalLight, DoubleSide, ExtrudeGeometry, Fog, Group,
  IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PerspectiveCamera, PlaneGeometry, Quaternion, Scene, Shape, ShapeGeometry, SphereGeometry, SRGBColorSpace,
  Texture, TextureLoader, Vector3, WebGLRenderer } from 'three';
import type { Dlazdice, JamkaMapy } from './mapyJamek';
import { soubor } from './mapyJamek';

interface Data { cesta: string; okoli: Dlazdice; jamky: JamkaMapy[]; oznaceni: string[]; zaklad?: number; }
interface Okoli { budovy: { p: number[][]; z: number; v: number }[]; voda: { p: number[][]; z: number }[]; }
interface Teren { d: Dlazdice; z: Float32Array; }
interface Stav { podil: number; zbyva: number; hraje: boolean; }

const NEBE = '#BFD9EA', RYCHLOST = 30, KRUH = 9; // m/s při přeletu, sekund kolem greenu
const plynule = (t: number) => t * t * (3 - 2 * t);

export class Prelet {
  zmena: (s: Stav) => void = () => {};
  konec: () => void = () => {};
  private r: WebGLRenderer; private scena = new Scene(); private kamera = new PerspectiveCamera(52, 16 / 9, 1, 4200);
  private okoli: Promise<{ teren: Teren; tex: Texture; stromy: DataView; okoli: Okoli }>;
  private skupina: Group | null = null; private zrusene = false; private snimek = 0; private naposledy = 0; private pokus = 0;
  private cas = 0; private delka = 1; private letu = 1; private hraje = false;
  private draha!: CatmullRomCurve3; private cil!: Vector3; private vyska: (x: number, y: number) => number = () => 0;
  private vysky: number[] = [];
  private stocit = { x: 0, y: 0 }; private pozorovatel: ResizeObserver;

  constructor(private platno: HTMLCanvasElement, private data: Data) {
    this.r = new WebGLRenderer({ canvas: platno, antialias: true, powerPreference: 'high-performance' });
    this.r.setPixelRatio(Math.min(devicePixelRatio, matchMedia('(pointer: coarse)').matches ? 1.5 : 2));
    this.scena.background = new Color(NEBE); this.scena.fog = new Fog(NEBE, 400, 1600);
    const slunce = new DirectionalLight('#FFF3DC', 2.1); slunce.position.set(-0.6, 1, 0.5);
    this.scena.add(new AmbientLight('#DDE9F2', 1.7), slunce);
    this.okoli = this.nactiOkoli();
    this.okoli.catch(() => {}); // chybu ohlásí jamka()
    this.pozorovatel = new ResizeObserver(() => this.velikost()); this.pozorovatel.observe(platno.parentElement!);
    this.velikost();
    platno.addEventListener('pointerdown', this.tahni); platno.style.touchAction = 'none';
  }

  // --- načítání
  private async bin(nazev: string) {
    const o = await fetch(this.data.cesta + nazev);
    if (!o.ok) throw new Error(`${nazev}: ${o.status}`);
    return o.arrayBuffer();
  }
  private async teren(nazev: string, d: Dlazdice): Promise<Teren> {
    const v = new DataView(await this.bin(`${nazev}.bin`)), z = new Float32Array(d.nx * d.ny);
    for (let i = 0; i < z.length; i++) z[i] = v.getInt16(i * 2, true) / 100 + (this.data.zaklad ?? 300);
    return { d, z };
  }
  private async textura(nazev: string) {
    const t = await new TextureLoader().loadAsync(`${this.data.cesta}${nazev}.webp`);
    t.colorSpace = SRGBColorSpace; t.anisotropy = Math.min(8, this.r.capabilities.getMaxAnisotropy());
    return t;
  }
  private async nactiOkoli() {
    const [teren, tex, stromy, okoli] = await Promise.all([this.teren('okoli', this.data.okoli), this.textura('okoli'), this.bin('stromy.bin'),
      this.bin('okoli.json').then((b) => JSON.parse(new TextDecoder().decode(b)) as Okoli)]);
    return { teren, tex, stromy: new DataView(stromy), okoli };
  }

  // --- stavba scény
  private vyskaV({ d, z }: Teren, x: number, y: number) {
    const [w, e, s, n] = d.b, u = Math.min(Math.max(((x - w) / (e - w)) * (d.nx - 1), 0), d.nx - 1.001), v = Math.min(Math.max(((n - y) / (n - s)) * (d.ny - 1), 0), d.ny - 1.001);
    const i = Math.floor(u), k = Math.floor(v), a = u - i, b = v - k, o = k * d.nx + i;
    return (z[o] * (1 - a) + z[o + 1] * a) * (1 - b) + (z[o + d.nx] * (1 - a) + z[o + d.nx + 1] * a) * b;
  }
  private plocha(t: Teren, tex: Texture, dira?: number[]) {
    const { d, z } = t, [w, e, s, n] = d.b, g = new PlaneGeometry(1, 1, d.nx - 1, d.ny - 1), p = g.attributes.position as BufferAttribute;
    for (let k = 0, i = 0; k < d.ny; k++) for (let j = 0; j < d.nx; j++, i++) {
      const x = w + ((e - w) * j) / (d.nx - 1), y = n - ((n - s) * k) / (d.ny - 1);
      // hrubý terén okolí se pod podrobným výřezem jamky zanoří, aby neprosvítal
      const dolu = dira && x > dira[0] + 6 && x < dira[1] - 6 && y > dira[2] + 6 && y < dira[3] - 6 ? 9 : dira ? 0.4 : 0;
      p.setXYZ(i, x, z[i] - dolu, -y);
    }
    g.computeVertexNormals();
    return new Mesh(g, new MeshLambertMaterial({ map: tex }));
  }
  /** Stál by strom mezi kamerou (na posledních desítkách metrů) a greenem? */
  private zaclani(c: Vector3, x: number, y: number, r: number, vrch: number) {
    const dx = this.cil.x - c.x, dz = this.cil.z - c.z, l2 = dx * dx + dz * dz;
    if (l2 > 75 * 75) return false;
    const t = ((x - c.x) * dx + (-y - c.z) * dz) / l2;
    return t > 0 && t < 1 && Math.hypot(c.x + dx * t - x, c.z + dz * t + y) < r + 12 * (1 - t) && c.y + (this.cil.y - c.y) * t < vrch + 1;
  }
  private stromy(v: DataView, j: JamkaMapy, cesta: Vector3[]) {
    const g = new Group(), blizko: number[] = [], daleko: number[] = [], jehlicnate: number[] = [];
    const [w, e, s, n] = j.dlazdice.b;
    for (let o = 0; o < v.byteLength; o += 12) {
      const x = v.getInt16(o, true) / 10, y = v.getInt16(o + 2, true) / 10, h = v.getUint16(o + 4, true) / 100;
      const mez = v.getUint8(o + 6) / 20 + 9, vrch = this.vyska(x, y) + h + 3;
      if (cesta.some((c, i) => c.y < vrch && Math.hypot(c.x - x, c.z + y) < (i < 14 ? mez + 7 : mez))) continue;
      if (Math.hypot(this.cil.x - x, this.cil.z + y) < 80 && cesta.some((c) => this.zaclani(c, x, y, mez - 8, vrch - 3))) continue;
      const svetlo = v.getUint8(o + 7) + v.getUint8(o + 8) + v.getUint8(o + 9);
      (h > 13 && svetlo < 150 ? jehlicnate : x > w && x < e && y > s && y < n ? blizko : daleko).push(o);
    }
    const m = new Matrix4(), q = new Quaternion(), osa = new Vector3(0, 1, 0), barva = new Color();
    const pridej = (list: number[], geo: BufferGeometry, tvar: 'koule' | 'kuzel') => {
      const im = new InstancedMesh(geo, new MeshLambertMaterial({ flatShading: true }), list.length);
      list.forEach((o, i) => {
        const x = v.getInt16(o, true) / 10, y = v.getInt16(o + 2, true) / 10, h = v.getUint16(o + 4, true) / 100, r = v.getUint8(o + 6) / 20;
        const z = this.vyska(x, y), nahoda = ((o * 7919) % 97) / 97;
        q.setFromAxisAngle(osa, nahoda * 6.28);
        if (tvar === 'koule') m.compose(new Vector3(x, z + h * 0.54, -y), q, new Vector3(r, h * 0.47, r));
        else m.compose(new Vector3(x, z + h * 0.52, -y), q, new Vector3(r * 0.95, h * 0.98, r * 0.95));
        im.setMatrixAt(i, m);
        // barva koruny z leteckého snímku, zesvětlená (snímek má stromy hodně tmavé)
        barva.setRGB(Math.min(1, (v.getUint8(o + 7) / 255) * 1.12 + 0.06), Math.min(1, (v.getUint8(o + 8) / 255) * 1.16 + 0.07), Math.min(1, (v.getUint8(o + 9) / 255) * 0.92 + 0.01), SRGBColorSpace).multiplyScalar(0.85 + nahoda * 0.35);
        im.setColorAt(i, barva);
      });
      im.frustumCulled = false; g.add(im);
    };
    const koruna = new IcosahedronGeometry(1, 2), p = koruna.attributes.position as BufferAttribute;
    // nepravidelná koruna: vrcholy na stejném místě se posunou stejně, aby plocha zůstala uzavřená
    for (let i = 0; i < p.count; i++) { const k = 0.96 + 0.1 * Math.sin(p.getX(i) * 7.3 + p.getY(i) * 5.1 + p.getZ(i) * 9.7) + 0.07 * Math.sin(p.getX(i) * 17 - p.getY(i) * 23 + p.getZ(i) * 13); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
    pridej(blizko, koruna, 'koule'); pridej(daleko, new IcosahedronGeometry(1, 0), 'koule'); pridej(jehlicnate, new ConeGeometry(1, 1, 7), 'kuzel');
    return g;
  }
  private tvar(p: number[][]) { const t = new Shape(); p.forEach(([x, y], i) => (i ? t.lineTo(x, y) : t.moveTo(x, y))); return t; }
  private stavby({ budovy, voda }: Okoli) {
    const g = new Group(), zdi = new MeshLambertMaterial({ color: '#D8CDBD' }), strecha = new MeshLambertMaterial({ color: '#A8958A' });
    for (const b of budovy) { const m = new Mesh(new ExtrudeGeometry(this.tvar(b.p), { depth: b.v + 1, bevelEnabled: false }), [strecha, zdi]); m.rotation.x = -Math.PI / 2; m.position.y = b.z - 1; g.add(m); }
    const hladina = new MeshBasicMaterial({ color: '#3E7391', transparent: true, opacity: 0.5, side: DoubleSide, depthWrite: false });
    for (const v of voda) { const m = new Mesh(new ShapeGeometry(this.tvar(v.p)), hladina); m.rotation.x = -Math.PI / 2; m.position.y = v.z + 0.35; g.add(m); }
    return g;
  }
  private vlajka(j: JamkaMapy) {
    const g = new Group(), [x, y] = j.vlajka, z = this.vyska(x, y);
    // vlajka je schválně větší než skutečná, aby byla vidět už z odpaliště
    const tyc = new Mesh(new CylinderGeometry(0.12, 0.12, 9, 8), new MeshBasicMaterial({ color: '#FFFFFF' })); tyc.position.set(x, z + 4.5, -y);
    const c = document.createElement('canvas'); c.width = 160; c.height = 100;
    const k = c.getContext('2d')!; k.fillStyle = '#DC143C'; k.fillRect(0, 0, 160, 100); k.fillStyle = '#fff'; k.font = '700 78px sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(this.data.oznaceni[j.n - 1], 80, 54);
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
    const latka = new Mesh(new BoxGeometry(4.8, 3, 0.06), new MeshBasicMaterial({ map: t }));
    latka.name = 'latka'; latka.position.set(0, z + 7.5, 0); latka.geometry.translate(2.4, 0, 0); latka.position.x = x; latka.position.z = -y;
    g.add(tyc, latka);
    const kamen = new MeshBasicMaterial({ color: '#FFD400' }), [ox, oy] = j.odpaliste, sx = j.linie[1][0] - j.linie[0][0], sy = j.linie[1][1] - j.linie[0][1], l = Math.hypot(sx, sy);
    for (const s of [-3, 3]) { const m = new Mesh(new SphereGeometry(0.45, 12, 8), kamen), mx = ox - (sy / l) * s, my = oy + (sx / l) * s; m.position.set(mx, this.vyska(mx, my) + 0.3, -my); g.add(m); }
    return g;
  }

  /** Načte jamku a nastaví kameru na začátek; po načtení se vrátí. */
  async jamka(n: number, spustit: boolean) {
    const muj = ++this.pokus, j = this.data.jamky[n - 1], jmeno = soubor(n);
    this.hraje = false;
    const [o, teren, tex] = await Promise.all([this.okoli, this.teren(jmeno, j.dlazdice), this.textura(jmeno)]);
    if (this.zrusene || muj !== this.pokus) { tex.dispose(); return; }
    this.uklid();
    const [w, e, s, sev] = j.dlazdice.b;
    this.vyska = (x, y) => (x > w && x < e && y > s && y < sev ? this.vyskaV(teren, x, y) : this.vyskaV(o.teren, x, y));
    // dráha: začíná kousek za odpalištěm, vede po hrací linii a končí u vlajky
    const [a, b] = j.linie, l = Math.hypot(b[0] - a[0], b[1] - a[1]), start = [a[0] - ((b[0] - a[0]) / l) * 24, a[1] - ((b[1] - a[1]) / l) * 24];
    this.draha = new CatmullRomCurve3([start, ...j.linie].map(([x, y]) => new Vector3(x, 0, -y)), false, 'centripetal'); this.draha.arcLengthDivisions = 400;
    this.cil = new Vector3(j.vlajka[0], this.vyska(j.vlajka[0], j.vlajka[1]), -j.vlajka[1]);
    // výška kamery podél dráhy: nejvyšší terén v okolí, vyhlazený
    const N = 80, zem = Array.from({ length: N + 1 }, (_, i) => { const p = this.draha.getPointAt(i / N); return this.vyska(p.x, -p.z); });
    const nej = zem.map((_, i) => Math.max(...zem.slice(Math.max(0, i - 3), i + 5)));
    this.vysky = nej.map((_, i) => { const x = nej.slice(Math.max(0, i - 7), i + 8); return x.reduce((p, q) => p + q, 0) / x.length; });
    this.letu = Math.max(7, this.draha.getLength() / RYCHLOST); this.delka = this.letu + KRUH;
    // místa, kudy kamera poletí: stromy, do kterých by vletěla, se vynechají
    const cesta = Array.from({ length: 121 }, (_, i) => { this.cas = (this.delka * i) / 120; this.umisti(); return this.kamera.position.clone(); });
    this.skupina = new Group();
    this.skupina.add(this.plocha(teren, tex), this.plocha(o.teren, o.tex, j.dlazdice.b), this.stromy(o.stromy, j, cesta), this.stavby(o.okoli), this.vlajka(j));
    this.scena.add(this.skupina);
    this.cas = 0; this.stocit = { x: 0, y: 0 }; this.hraje = spustit; this.naposledy = 0;
    this.kresli();
    cancelAnimationFrame(this.snimek); this.snimek = requestAnimationFrame(this.krok);
  }

  // --- přehrávání
  private umisti() {
    const t = Math.min(1, this.cas / this.letu), L = this.draha.getLength(), celek = 1 - 62 / L; // k vlajce přiletí na 62 m, pak ji obletí
    const u = celek * (t < 0.5 ? plynule(t) * 0.5 + t * 0.5 : plynule(t) * 0.5 + t * 0.5);
    const p = this.draha.getPointAt(u), f = u * (this.vysky.length - 1), i = Math.floor(f), zem = this.vysky[i] + ((this.vysky[i + 1] ?? this.vysky[i]) - this.vysky[i]) * (f - i);
    const nahoru = 9 + 15 * plynule(Math.min(1, u * 5)) - 5 * plynule(Math.max(0, (t - 0.7) / 0.3));
    const poz = new Vector3(p.x, zem + nahoru, p.z);
    const vpred = this.draha.getPointAt(Math.min(1, u + 110 / L)); vpred.y = this.vyska(vpred.x, -vpred.z) + 1;
    const pohled = vpred.lerp(this.cil, plynule(Math.min(1, u * 1.15)));
    if (this.cas > this.letu) {
      const k = plynule(Math.min(1, (this.cas - this.letu) / KRUH)), dx = poz.x - this.cil.x, dz = poz.z - this.cil.z, uhel = Math.atan2(dz, dx) + k * Math.PI * 1.15, r = Math.hypot(dx, dz) * (1 - 0.18 * Math.sin(k * Math.PI));
      poz.x = this.cil.x + Math.cos(uhel) * r; poz.z = this.cil.z + Math.sin(uhel) * r;
      poz.y = Math.max(poz.y, this.vyska(poz.x, -poz.z) + 12);
    }
    this.kamera.position.copy(poz); this.kamera.lookAt(pohled);
    this.kamera.rotateOnWorldAxis(new Vector3(0, 1, 0), this.stocit.x); this.kamera.rotateX(this.stocit.y);
    const latka = this.skupina?.getObjectByName('latka'); if (latka) latka.rotation.y = Math.atan2(poz.x - latka.position.x, poz.z - latka.position.z);
    return Math.hypot(p.x - this.cil.x, p.z - this.cil.z);
  }
  private kresli() {
    const zbyva = this.umisti();
    this.r.render(this.scena, this.kamera);
    this.zmena({ podil: this.cas / this.delka, zbyva: this.cas >= this.letu ? 0 : Math.round(zbyva), hraje: this.hraje });
  }
  private krok = (ted: number) => {
    if (this.zrusene) return;
    this.snimek = requestAnimationFrame(this.krok);
    const dt = this.naposledy ? Math.min(0.1, (ted - this.naposledy) / 1000) : 0;
    this.naposledy = ted;
    if (!this.hraje) return;
    this.cas += dt;
    // pohled natočený tažením se za letu pomalu vrací na jamku
    if (!this.tazeni) { const k = Math.exp(-dt * 0.8); this.stocit.x *= k; this.stocit.y *= k; }
    const hotovo = this.cas >= this.delka;
    if (hotovo) { this.cas = this.delka; this.hraje = false; }
    this.kresli();
    if (hotovo) this.konec();
  };
  prepni() {
    if (!this.skupina) return;
    if (!this.hraje && this.cas >= this.delka) this.cas = 0;
    this.hraje = !this.hraje; this.kresli();
  }
  na(podil: number) { if (!this.skupina) return; this.cas = podil * this.delka; this.kresli(); }

  private tazeni = false;
  private tahni = (e: PointerEvent) => {
    if (!this.skupina) return;
    this.tazeni = true; let x = e.clientX, y = e.clientY;
    const pohyb = (p: PointerEvent) => {
      this.stocit.x += (p.clientX - x) * 0.004; this.stocit.y = Math.min(0.7, Math.max(-0.7, this.stocit.y + (p.clientY - y) * 0.004)); x = p.clientX; y = p.clientY;
      if (!this.hraje) this.kresli();
    };
    const pust = () => { this.tazeni = false; removeEventListener('pointermove', pohyb); removeEventListener('pointerup', pust); removeEventListener('pointercancel', pust); };
    addEventListener('pointermove', pohyb); addEventListener('pointerup', pust); addEventListener('pointercancel', pust);
  };
  private velikost() {
    const w = this.platno.clientWidth, h = this.platno.clientHeight;
    if (!w || !h) return;
    this.r.setSize(w, h, false); this.kamera.aspect = w / h; this.kamera.fov = w < h ? 68 : 52; this.kamera.updateProjectionMatrix();
    if (this.skupina) this.kresli();
  }
  private uklid() {
    if (!this.skupina) return;
    this.scena.remove(this.skupina);
    this.skupina.traverse((o) => {
      const m = o as Mesh; if (!m.geometry) return;
      m.geometry.dispose(); if (o instanceof InstancedMesh) o.dispose();
      for (const x of [m.material].flat() as MeshLambertMaterial[]) { x.map?.dispose(); x.dispose(); } // textura okolí se při další jamce nahraje znovu
    });
    this.skupina = null;
  }
  zrus() {
    this.zrusene = true; cancelAnimationFrame(this.snimek); this.pozorovatel.disconnect(); this.platno.removeEventListener('pointerdown', this.tahni);
    this.uklid(); this.r.dispose();
  }
}
