// The title screen's coin, and the little photo booth that takes pictures of finds for the album.
import * as THREE from "three";
import { panorama, roomEnv, canvas, rad, clamp, smooth } from "./gfx.js";
import { HeroCoin } from "./coins.js";
import { drawSide } from "./notes.js";
import { DENOMS } from "./odds.js";

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion();
export const coin = (den, d, y, m, o = {}) => ({ id: 0, den, d, y, m, up: 1, rot: 0, seed: 12.7 + y % 37, wear: .10, grime: .30, tone: .28, luster: .45, ...o });
const SHOW = [coin("half", "walker", 1943, "S", { wear: .14, tone: .10, grime: .24 }), coin("cent", "wheat", 1909, "S", { wear: .2, tone: .62, grime: .4 }), coin("quarter", "slq", 1929, "", { wear: .2, tone: .14 }), coin("nickel", "buffalo", 1937, "D", { wear: .18, tone: .4 }), coin("half", "franklin", 1957, "D", { tone: .10 }), coin("dime", "mercury", 1941, "", { wear: .14, tone: .12 }), coin("half", "kennedy_90", 1964, "D", { wear: .05, luster: .8, tone: .1 })];

export class Cover {
  constructor(renderer, mint) { this.r = renderer; this.mint = mint; this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x0b0806); this.cam = new THREE.PerspectiveCamera(26, 16 / 9, .1, 50); this.mouse = new THREE.Vector2(); this.sway = new THREE.Vector2(); this.i = 0; this.t = 0; this.turn = 0; }
  async init() {
    const s = this.scene, pano = await panorama("home"); s.environment = roomEnv(this.r, pano, { gain: .42, tint: [1.04, 1, .95], yaw: rad(20), panels: [[8, 3.2, -5.5, 4.4, 3.4, [6.4, 6.1, 5.6]], [2.4, 8, 7.2, .4, 1.8, [3.2, 2.8, 2.3]], [10, 4, 1, -5.6, 4.5, [.9, .8, .68]], [9, 7, .4, 2.4, 9, [1.25, 1.22, 1.18]], [5, 4, -4.4, -1, 8.2, [.8, .8, .84]]] });
    const key = new THREE.DirectionalLight(0xfff0dc, 2.2); key.position.set(-3, 4, 3.4); s.add(key); this.dir = key.position.clone().normalize();
    this.a = new HeroCoin(this.mint, 1024); this.a.mesh.castShadow = this.a.mesh.receiveShadow = false; s.add(this.a.mesh); await this.a.set(SHOW[0]); this.a.prefetch(SHOW[1]); return this;
  }
  // sways in the light; every few seconds it flips to the back, then on to the next coin
  update(dt, t) {
    if (!this.a) return; this.t += dt; const T = 6.5, n = Math.floor(this.t / T), u = this.t - n * T; if (n !== this.n) { this.n = n; this.swap = n % 2 === 0 && n > 0; }
    const f = smooth(u / 1.15); if (this.swap && f > .5) { this.swap = false; this.i = (this.i + 1) % SHOW.length; this.a.set(SHOW[this.i]); this.a.prefetch(SHOW[(this.i + 1) % SHOW.length]); } this.turn = n === 0 ? 0 : (n - 1 + f) % 2;
    this.sway.lerp(this.mouse, 1 - Math.exp(-dt * 3)); const m = this.a.mesh, a = this.r.domElement.width / this.r.domElement.height, wide = a > 1.1, size = wide ? Math.min(1, a / 1.5) : .78;
    m.position.set(wide ? .62 * a : 0, wide ? .02 : .52, 0); m.scale.setScalar(size * .86); m.quaternion.setFromAxisAngle(Y, Math.sin(t * .42) * .34 + this.sway.x * .3).multiply(Q.setFromAxisAngle(X, Math.PI / 2 - .10 + Math.sin(t * .31) * .13 - this.sway.y * .22 + this.turn * Math.PI));
    this.mint.key.uKeyDir.value.copy(this.dir); const c = this.cam; c.aspect = a; c.position.set(0, 0, 5.2); c.updateProjectionMatrix();
  }
  render() { this.r.render(this.scene, this.cam); }
  dispose() { if (!this.a) return; this.a.o.dispose(); this.a.r.dispose(); this.a = null; this.scene.environment?.dispose(); }
}

export class Booth {
  constructor(renderer, mint, env) {
    this.r = renderer; this.mint = mint; this.env = env; this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x17120d); this.scene.environment = env; this.cam = new THREE.PerspectiveCamera(20, 1, .1, 50); const a = rad(48); this.cam.position.set(0, Math.sin(a) * 6.1, Math.cos(a) * 6.1); this.cam.lookAt(0, 0, 0); this.queue = Promise.resolve();
    const key = new THREE.DirectionalLight(0xffe2bf, 2.6); key.position.set(4.2, 5.8, -3.2); this.scene.add(key);
  }
  // a canvas with the find's picture; pictures are taken one after another
  shot(c, side) { const p = this.queue.then(() => c.note ? this.bill(c, side) : this.coin(c, side)); this.queue = p.catch(() => {}); return p; }
  async bill(c, side) { const a = await drawSide(canvas(1024, 436, () => {}), c, side), b = canvas(560, 238, () => {}), g = b.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(a, 0, 0, 560, 238); return b; }
  async coin(c, side) {
    if (!this.hero) { this.hero = new HeroCoin(this.mint, 512); this.hero.u.uKeyDir = { value: new THREE.Vector3() }; this.hero.u.uKeyCol = { value: new THREE.Color() }; this.hero.mesh.castShadow = this.hero.mesh.receiveShadow = false; this.scene.add(this.hero.mesh); } if (!await this.hero.set(c)) return null;
    const light=this.hero.u;
    if (light.uC.value.w) {
      light.uKeyDir.value.set(4.2,5.8,-3.2).normalize();
      light.uKeyCol.value.setRGB(1,.95,.86);
    } else {
      light.uKeyDir.value.copy(this.mint.key.uKeyDir.value);
      light.uKeyCol.value.copy(this.mint.key.uKeyCol.value);
    }
    const big = DENOMS[c.den].dia / 30.61, m = this.hero.mesh; m.scale.setScalar(.80 + .20 * clamp(big)); m.quaternion.copy(this.cam.quaternion).multiply(Q.setFromAxisAngle(X, Math.PI / 2 - .26 + (side ? Math.PI : 0)));
    const r = this.r, px = Math.min(320, r.domElement.width, r.domElement.height), k = px / r.getPixelRatio(), out = canvas(240, 240, () => {}), g = out.getContext("2d"), shadow = r.shadowMap.autoUpdate; r.setRenderTarget(null); r.setScissorTest(true); r.setScissor(0, 0, k, k); r.setViewport(0, 0, k, k); r.render(this.scene, this.cam);
    g.imageSmoothingQuality = "high"; g.drawImage(r.domElement, 0, r.domElement.height - px, px, px, 0, 0, 240, 240); r.setScissorTest(false); const v = r.getSize(new THREE.Vector2()); r.setViewport(0, 0, v.x, v.y); r.setScissor(0, 0, v.x, v.y); r.shadowMap.autoUpdate = shadow; return out;
  }
}
