// Bills: every note is printed on a canvas with its own serial number, branch and series, then bent like paper.
import * as THREE from "three";
import { createScrip } from "./scrip.js";
import { canvas, canvasTex, bumpToNormal, lcg, rad, mix, clamp, smooth, easeIO, easeOut, easeIn } from "./gfx.js";
import { BANKS, serial } from "./cash.js";

export const NW = 15.6, NH = 6.63;                                          // size of a bill, centimetres
const TW = 1024, v3 = (x, y, z) => new THREE.Vector3(x, y, z);

const prairieScrip = createScrip(canvas, serial, BANKS);
export const preload = async notes => {
  for (const type of new Set(notes.map(item => item.type))) prairieScrip.plate(type, false);
};
const backPlate = async type => prairieScrip.plate(type, true);

// soil that multiplies over the whole note: warm, blotchy, darkest along the folds and edges
let soil; const grime = () => soil ||= canvas(512, 218, (g, w, h) => {
  const R = lcg(41), d = g.createImageData(w, h), n = []; for (let o = 0; o < 5; o++) n.push(Float32Array.from({ length: 70 * 34 }, () => R())); const N = (o, x, y) => { const q = 3 << o, fx = x / w * q * 2.3, fy = y / h * q, ix = fx | 0, iy = fy | 0, u = smooth(fx - ix), v = smooth(fy - iy), a = n[o], p = (i, j) => a[((j % 34) * 70 + i % 70)]; return mix(mix(p(ix, iy), p(ix + 1, iy), u), mix(p(ix, iy + 1), p(ix + 1, iy + 1), u), v); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let f = 0, s = 0; for (let o = 0; o < 5; o++) { const a = .62 ** o; f += N(o, x, y) * a; s += a; } const e = Math.min(x, w - x, (y + 1) * 1.4, (h - y) * 1.4) / 26, k = clamp((f / s - .34) * 2.1) * .75 + Math.max(0, 1 - e) * .26, i = (y * w + x) * 4; d.data[i] = 255 - 58 * k; d.data[i + 1] = 255 - 66 * k; d.data[i + 2] = 255 - 92 * k; d.data[i + 3] = 255; } g.putImageData(d, 0, 0);
});
function age(g, c, W, H) {
  const w = c.wear, R = lcg((c.seed % 99991) + 17); for (let i = 0; i < 4; i++) R(); if (w < .04) return; g.save(); g.globalCompositeOperation = "multiply"; g.globalAlpha = clamp(.15 + w * 1.05); const fx = R() < .5, fy = R() < .5; g.translate(fx ? W : 0, fy ? H : 0); g.scale(fx ? -1 : 1, fy ? -1 : 1); g.drawImage(grime(), 0, 0, W, H); g.restore();
  g.save(); const fold = (x0, y0, x1, y1, k) => { g.globalCompositeOperation = "multiply"; g.strokeStyle = `rgba(120,104,78,${.34 * k})`; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.globalCompositeOperation = "source-over"; g.strokeStyle = `rgba(250,246,232,${.40 * k})`; g.lineWidth = 1; g.beginPath(); g.moveTo(x0 + 1.4, y0); g.lineTo(x1 + 1.4, y1); g.stroke(); };
  const at = W * (.49 + .02 * R()); fold(at, 0, at + 3 * (R() - .5), H, w); if (w > .3) { const y = H * (.48 + .04 * R()); fold(0, y, W, y + 3 * (R() - .5), w * .8); } if (w > .45) for (const q of [.25, .75]) { const x = W * (q + .02 * (R() - .5)); fold(x, 0, x, H, w * .7); }
  const n = Math.round(w * 16 * R()); for (let i = 0; i < n; i++) { const x = R() * W, y = R() * H, l = 16 + 60 * R(), a = R() * 6.28; fold(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, w * .35 * R()); }
  if (R() < .035 + .05 * w) { g.globalCompositeOperation = "multiply"; g.strokeStyle = R() < .6 ? "rgba(26,40,120,.75)" : "rgba(30,30,34,.7)"; g.lineWidth = 2.4; g.lineCap = "round"; let x = W * (.30 + .4 * R()), y = H * (.2 + .6 * R()); g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 9; i++) { const p = x + 8 + 12 * R(), q = y + 26 * (R() - .5); g.quadraticCurveTo(x + 8 * R(), y - 14 * R(), p, q); x = p; y = q; } g.stroke(); }     // somebody's pen
  if (R() < .03 * w) { g.globalCompositeOperation = "multiply"; g.strokeStyle = "rgba(176,36,40,.5)"; g.lineWidth = 3; g.save(); g.translate(W * (.3 + .4 * R()), H * (.3 + .4 * R())); g.rotate(R() * 6); g.beginPath(); g.ellipse(0, 0, 30, 18, 0, 0, 7); g.stroke(); g.restore(); } g.restore();
}
// Draw the fictional front plate, then apply the original paper wear.
export function printNote(g, c, W, H) {
  prairieScrip.front(g, c, W, H);
  age(g, c, W, H);
}
export async function drawSide(cv, c, side) { const g = cv.getContext("2d"); if (side) { const b = await backPlate(c.type); g.drawImage(b, 0, 0, cv.width, cv.height); age(g, c, cv.width, cv.height); } else { await preload([c]); printNote(g, c, cv.width, cv.height); } return cv; }

// ---------------------------------------------------------------- paper that bends
let crumple; const creases = () => crumple ||= (() => { const c = canvas(768, 328, (g, w, h) => { const R = lcg(77); g.fillStyle = "#808080"; g.fillRect(0, 0, w, h); for (let i = 0; i < 170; i++) { const x = R() * w, y = R() * h, r = 20 + 90 * R(), d = g.createRadialGradient(x, y, 0, x, y, r), s = R() < .5 ? 255 : 0; d.addColorStop(0, `rgba(${s},${s},${s},.10)`); d.addColorStop(1, `rgba(${s},${s},${s},0)`); g.fillStyle = d; g.fillRect(x - r, y - r, 2 * r, 2 * r); } g.lineCap = "round"; for (let i = 0; i < 60; i++) { let x = R() * w, y = R() * h, a = R() * 6.28; g.strokeStyle = R() < .5 ? "rgba(255,255,255,.20)" : "rgba(0,0,0,.20)"; g.lineWidth = 1 + 1.5 * R(); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { a += (R() - .5) * .9; x += Math.cos(a) * 26 * R(); y += Math.sin(a) * 26 * R(); g.lineTo(x, y); } g.stroke(); } for (const [x0, y0, x1, y1] of [[w / 2, 0, w / 2 + 2, h], [0, h * .5, w, h * .49], [w * .25, 0, w * .25, h], [w * .75, 0, w * .75, h]]) { g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); } }); return canvasTex(bumpToNormal(c, 2.2), { srgb: false }); })();
const side = (() => { let a; return back => { a ||= [0, 1].map(k => { const g = new THREE.PlaneGeometry(NW, NH, 44, 10); g.rotateX(-Math.PI / 2); if (k) { g.rotateZ(Math.PI); } return g; }); return a[back]; }; })();
const backs = {}; async function backTex(type) { return (backs[type] ||= backPlate(type).then(b => { const t = new THREE.Texture(b); t.flipY = false; t.repeat.y = -1; t.offset.y = 1; t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; })); }
export class Sheet {
  constructor(w = TW) {
    this.cv = canvas(w, Math.round(w * .4252), () => {}); this.tex = canvasTex(this.cv); this.bend = new THREE.Vector4(0, .05, 0, 0); this.group = new THREE.Group(); this.group.visible = false; this.mats = [0, 1].map(() => this.paper());
    this.group.add(...[0, 1].map(k => { const m = new THREE.Mesh(side(k), this.mats[k]); m.castShadow = k === 0; m.receiveShadow = true; m.frustumCulled = false; return m; })); this.mats[0].map = this.tex;
  }
  paper() {
    const m = new THREE.MeshStandardMaterial({ roughness: .78, normalMap: creases(), normalScale: new THREE.Vector2(.3, .3), envMapIntensity: .9 }); const u = { uB: { value: this.bend } };
    m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform vec4 uB;\nvec3 paper(vec2 p){float b=p.x/7.8,a=p.x*.55+uB.z,c=p.y*.9+p.x*.2+uB.z*1.7;return vec3(uB.x*b*b+uB.y*(.5*sin(a)+.35*sin(c))+uB.w*b*p.y*.1,uB.x*2.*b/7.8+uB.y*(.275*cos(a)+.07*cos(c))+uB.w*p.y*.0128,uB.y*.315*cos(c)+uB.w*b*.1);}")
      .replace("#include <beginnormal_vertex>", "vec3 bend3=paper(position.xz); vec3 objectNormal=normalize(vec3(-bend3.y,1.,-bend3.z))*sign(normal.y);").replace("#include <begin_vertex>", "vec3 transformed=position+vec3(0.,bend3.x+sign(normal.y)*.004,0.);"); }; m.customProgramCacheKey = () => "bill"; return m;
  }
  async set(c) {
    if (this.note === c) return; this.note = c; await preload([c]); if (this.note !== c) return; printNote(this.cv.getContext("2d"), c, this.cv.width, this.cv.height); this.tex.needsUpdate = true; const k = .10 + c.wear * .85; for (const m of this.mats) m.normalScale.set(k, k); this.bend.z = c.seed % 6.28; this.bend.y = .015 + c.wear * .10; this.group.visible = true;
    const t = await backTex(c.type); if (this.note === c && this.mats[1].map !== t) { const first = !this.mats[1].map; this.mats[1].map = t; if (first) this.mats[1].needsUpdate = true; }
  }
  dispose() { this.tex.dispose(); this.mats.forEach(m => m.dispose()); this.group.removeFromParent(); this.note = null; }
}

// ---------------------------------------------------------------- a strap: 100 bills in a paper band
const BAND = { 1: "#2b62b4", 2: "#3f8f4c", 5: "#c23a34", 10: "#d8b02c", 20: "#7a4ba0", 50: "#7d5a3c", 100: "#c79a2e" };          // American Bankers Association colours
let edgeT; const edges = () => edgeT ||= canvasTex(canvas(1024, 64, (g, w, h) => { const R = lcg(5); for (let y = 0; y < h; y++) { const k = .62 + .34 * R(); g.fillStyle = `rgb(${226 * k},${222 * k},${204 * k})`; g.fillRect(0, y, w, 1); for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(${R() < .5 ? "60,70,60" : "255,252,240"},${.22 * R()})`; g.fillRect(R() * w, y, 30 + R() * 150, 1); } } }));
export class Pile {
  constructor() { const m = new THREE.MeshStandardMaterial({ map: edges(), roughness: .95 }); this.mesh = new THREE.Mesh(new THREE.BoxGeometry(NW - .06, 1, NH - .06), m); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.visible = false; }
  set(h) { this.mesh.visible = h > .012; this.mesh.scale.y = Math.max(h, .001); this.h = h; }
  at(x, y, z, yaw = 0) { this.mesh.position.set(x, y + this.h / 2, z); this.mesh.rotation.y = yaw; }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}
export function band(face, h) {
  const c = BAND[face], t = canvasTex(canvas(256, 544, (g, w, H) => { g.fillStyle = "#efe9da"; g.fillRect(0, 0, w, H); g.fillStyle = c; g.fillRect(14, 0, 34, H); g.fillRect(w - 48, 0, 34, H); g.fillStyle = "#2a2a2c"; g.textAlign = "center"; g.textBaseline = "middle"; for (const y of [.27, .73]) { g.save(); g.translate(w / 2, H * y); g.rotate(Math.PI / 2); g.fillStyle = c; g.font = '400 112px "League Gothic", Impact, sans-serif'; g.fillText("$" + (face * 100).toLocaleString("en-US"), 0, 4); g.restore(); } g.fillStyle = "rgba(60,50,40,.5)"; for (let i = 0; i < 260; i++) g.fillRect((i * 97) % w, (i * 57) % H, 1.4, 1.4); g.strokeStyle = "rgba(40,50,110,.8)"; g.lineWidth = 3; g.beginPath(); g.moveTo(96, H / 2 + 8); g.quadraticCurveTo(112, H / 2 - 26, 122, H / 2 + 4); g.quadraticCurveTo(134, H / 2 + 24, 160, H / 2 - 14); g.stroke(); }));
  const paper = new THREE.MeshStandardMaterial({ map: t, roughness: .8 }), plain = new THREE.MeshStandardMaterial({ color: 0xe6dfcd, roughness: .85 }), none = new THREE.MeshBasicMaterial({ visible: false }), m = new THREE.Mesh(new THREE.BoxGeometry(3.2, h + .07, NH + .08), [none, none, paper, plain, plain, plain]); m.castShadow = true; m.receiveShadow = true; return m;
}
// the whole strap as one object, for the counter and the desk before it is opened
export async function strapModel(notes, face) {
  const g = new THREE.Group(), h = 1.55, body = new Pile(), top = new Sheet(512), b = band(face, h); body.set(h); body.at(0, 0, 0); await top.set(notes[0]); top.bend.set(0, .02, 1, 0); top.group.position.y = h + .03; b.position.y = h / 2 + .03; g.add(body.mesh, top.group, b); g.userData = { body, top, band: b, h }; g.dispose = () => { body.dispose(); top.dispose(); b.geometry.dispose(); g.removeFromParent(); }; return g;
}

// ---------------------------------------------------------------- going through them at the desk. Works on the desk's own order / cur / pos / flip
const LEFT = v3(-11.6, 0, 6.6), RIGHT = v3(11.6, 0, 6.6), THICK = .0155;
export class Bills {
  constructor(desk, notes, base) { this.desk = desk; this.notes = notes; this.base = base; this.sheets = Array.from({ length: 5 }, () => new Sheet()); this.left = new Pile(); this.right = new Pile(); this.kept = []; this.bandOff = 0; const s = desk.scene; s.add(this.left.mesh, this.right.mesh); for (const q of this.sheets) s.add(q.group); this.heroM = new THREE.Matrix4(); this.sweep = 0; }
  // k places from the fingers: waiting bills on the left, finished ones on the right
  pilePose(k, p, q) { const n = this.desk.order.length, pos = this.desk.pos, side = k > 0 ? LEFT : RIGHT, left = Math.max(0, n - 1 - pos), right = Math.max(0, pos), h = (k > 0 ? left - (k - 1) : right - (-k - 1)) * THICK; p.copy(side).add(this.base); p.y += Math.max(0, h) + .02; p.x += this.sweep * 46; q.setFromEuler(new THREE.Euler(0, (k > 0 ? .10 : -.12) + Math.sin(Math.round(this.desk.pos + k) * 2.7) * .035, 0)); }
  heroPose(p, q) {
    const D = this.desk, cam = D.cam, t = D.clock.t, a = D.aspect(), tn = Math.tan(rad(cam.fov / 2)), still = 1 - Math.min(1, D.tiltTo.length() * 4), dist = Math.max(NH / (.50 * 2 * tn), NW * 1.10 / (2 * tn * a)) * mix(1, .72, D.zoom);
    p.set(0, (a > 1.15 ? .050 + .018 * D.zoom : .085) * dist, -dist).applyQuaternion(cam.quaternion).add(cam.position); q.copy(cam.quaternion).multiply(Q.setFromAxisAngle(AY, D.tilt.x + Math.sin(t * .5) * .035 * still)).multiply(Q.setFromAxisAngle(AX, D.tilt.y - .20 + Math.sin(t * .71) * .03 * still + Math.PI / 2)).multiply(Q.setFromAxisAngle(AZ, D.flip * Math.PI));
  }
  sheetFor(i) { let s = this.sheets.find(s => s.i === i); if (!s) { const at = Math.round(this.desk.pos); s = this.sheets.filter(s => s.i === undefined).concat(this.sheets.filter(s => s.i !== undefined).sort((x, y) => Math.abs(this.where(y.i) - at) - Math.abs(this.where(x.i) - at)))[0]; s.i = i; s.set(this.notes[i]); } return s; }
  where(i) { const j = this.desk.order.indexOf(i); return j < 0 ? 1e6 : j; }
  layout(dt) {
    const D = this.desk, n = D.order.length, p = v3(), q = new THREE.Quaternion(), hp = v3(), hq = new THREE.Quaternion(); D.pos += (D.cur - D.pos) * (1 - Math.exp(-dt * (D.autoRate > 6 ? 22 : 11))); if (Math.abs(D.pos - D.cur) < .0008) D.pos = D.cur;
    this.left.set(Math.max(0, n - 1 - D.pos) * THICK); this.left.at(LEFT.x + this.base.x + this.sweep * 46, this.base.y, LEFT.z + this.base.z, .10); this.right.set(Math.max(0, D.pos) * THICK); this.right.at(RIGHT.x + this.base.x + this.sweep * 46, this.base.y, RIGHT.z + this.base.z, -.12);
    const c = Math.round(D.pos), want = []; for (const j of [c, c + 1, c - 1, c + 2]) if (j >= 0 && j < n) want.push(j); for (const s of this.sheets) s.use = false;
    for (const j of want) {
      const s = this.sheetFor(D.order[j]), k = j - D.pos; s.use = true; if (Math.abs(k) < 1 && !this.sweep) { this.pilePose(k >= 0 ? 1 : -1, p, q); const t = smooth(1 - Math.abs(k)); this.heroPose(hp, hq); p.lerp(hp, t); p.y += Math.sin(t * Math.PI) * 1.6; q.slerp(hq, t); s.bend.x = mix(0, -.55, t) + Math.sin(t * Math.PI) * 1.5; s.bend.w = Math.sin(t * Math.PI) * (k > 0 ? 1.2 : -1.2); if (j === c) this.heroM.compose(p, q, ONE); } else { this.pilePose(k || 1, p, q); s.bend.x = 0; s.bend.w = 0; if (Math.abs(k) > 1.02 + (k > 0 ? .97 : 0)) { s.group.visible = false; continue; } }
      s.group.position.copy(p); s.group.position.y += s.bend.y * .86; s.group.quaternion.copy(q); s.group.visible = s.note === this.notes[s.i];     // worn paper ripples, so it rests a little higher
    }
    for (const s of this.sheets) if (!s.use) s.group.visible = false;
  }
  // the bill in your fingers goes into the tray
  async keep(slot) {
    const D = this.desk, j = D.cur, i = D.order[j], c = this.notes[i], s = new Sheet(512), p0 = v3(), q0 = new THREE.Quaternion(), sc = v3(), old = this.sheets.find(x => x.i === i); this.heroM.decompose(p0, q0, sc); await s.set(c); D.scene.add(s.group); if (old) { old.i = undefined; old.note = null; old.group.visible = false; }
    D.order.splice(j, 1); if (j >= D.order.length) D.cur = Math.max(0, D.order.length - 1); D.pos = D.cur + .9; D.flip = D.flipTo = 0; this.kept.push(s); const [p1, q1] = this.slot(slot, c); D.clock.tween(.62, t => { s.group.position.copy(p0).lerp(p1, t); s.group.position.y += Math.sin(t * Math.PI) * 4; s.group.quaternion.copy(q0).slerp(q1, t); s.bend.x = Math.sin(t * Math.PI) * 1.6; }); return c;
  }
  slot(n, c) { const a = this.desk.trayAt; return [v3(a.x + Math.sin(n * 2.3) * 1.6, a.y + .04 + n * .03, a.z + Math.cos(n * 1.7) * 1.6), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.sin(n * 5.1) * .16, 0))]; }
  async stow(c, n) { const s = new Sheet(512); await s.set(c); const [p, q] = this.slot(n, c); s.group.position.copy(p); s.group.quaternion.copy(q); this.desk.scene.add(s.group); this.kept.push(s); }
  over(ray) { const inv = new THREE.Matrix4().copy(this.heroM).invert(), r = ray.clone().applyMatrix4(inv), k = -r.origin.y / r.direction.y; if (!(k > 0)) return null; const x = r.origin.x + r.direction.x * k, z = r.origin.z + r.direction.z * k; return Math.abs(x) < NW / 2 && Math.abs(z) < NH / 2; }
  pilePick(m) { for (const [S, d] of [[LEFT, 1], [RIGHT, -1]]) if (Math.abs(m.x - S.x) < NW / 2 + .4 && Math.abs(m.z - S.z) < NH / 2 + .4) return d; return 0; }
  dispose() { for (const s of [...this.sheets, ...this.kept]) s.dispose(); this.left.dispose(); this.right.dispose(); }
}
const Q = new THREE.Quaternion(), AX = v3(1, 0, 0), AY = v3(0, 1, 0), AZ = v3(0, 0, 1), ONE = v3(1, 1, 1);
