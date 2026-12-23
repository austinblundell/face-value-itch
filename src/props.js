// Things money comes in: paper rolls, cardboard boxes, canvas bags, trays. Units are centimetres.
import * as THREE from "three";
import { canvas, canvasTex, paperGrain, bumpToNormal, lcg, rad, mix, clamp, smooth, contact, footprint, texture, RoundedBoxGeometry, easeIO, easeOut } from "./gfx.js";
import { CoinRow } from "./coins.js";
import { DENOMS, rollOf } from "./odds.js";

export const COLOR = { cent: "#b23a30", nickel: "#2a62a6", dime: "#257a4c", quarter: "#d0722c", half: "#8d7047", dollar: "#62676d" };
export const PRINT = { cent: ["PENNIES", "50¢"], nickel: ["NICKELS", "$2"], dime: ["DIMES", "$5"], quarter: ["QUARTERS", "$10"], half: ["HALF DOLLARS", "$10"], dollar: ["DOLLAR COINS", "$25"] };
const HAND = "'Reenie Beanie','Segoe Script','Bradley Hand',cursive", GROT = "'Franklin Gothic Medium','Libre Franklin','Arial Narrow',Arial,sans-serif";
export const D = den => DENOMS[den].dia / 10, H = den => DENOMS[den].thick / 10;
export const rollLen = (den, n = DENOMS[den].roll) => n * H(den);
export const rollR = den => D(den) / 2 + .035;

// ---------------------------------------------------------------- wrappers
// canvas x runs round the roll, y along it
export function wrapperTexture(den, kind, seed = 3) {
  const L = rollLen(den) + .3, C = 2 * Math.PI * rollR(den), w = 1024, h = Math.round(w * L / C / 2) * 2, col = COLOR[den], [word, amt] = PRINT[den], R = lcg(seed * 97 + 5);
  const c = canvas(w, h, g => {
    const along = (x, f) => { g.save(); g.translate(x, h / 2); g.rotate(-Math.PI / 2); f(); g.restore(); };
    if (kind === "cwr") {
      g.fillStyle = "#c9a470"; g.fillRect(0, 0, w, h); paperGrain(g, w, h, { seed, amt: .10, fibres: 1600, dark: .16 });
      g.fillStyle = col; g.globalAlpha = .88; g.fillRect(0, h * .055, w, h * .035); g.fillRect(0, h * .91, w, h * .035); along(w * .27, () => { g.textAlign = "center"; g.textBaseline = "middle"; g.font = `700 ${w * .105}px ${GROT}`; g.letterSpacing = "5px"; g.fillText(word, 0, -w * .03, h * .8); g.font = `700 ${w * .07}px ${GROT}`; g.fillText(amt === "50¢" ? "50 CENTS" : amt + ".00", 0, w * .06, h * .7); });
      g.globalAlpha = .7; along(w * .68, () => { g.font = `${w * .032}px ${GROT}`; g.textAlign = "left"; g.letterSpacing = "2px"; const a = h * .4; for (const [t, y] of [["NAME", -w * .06], ["ACCT. NO.", w * .02], ["VERIFIED BY", w * .10]]) { g.fillText(t, -a, y); g.fillRect(-a + w * .155, y + 4, a * 2 - w * .16, 2.4); } });
      g.globalAlpha = .85; if (R() < .75) along(w * .665, () => { g.fillStyle = R() < .7 ? "#22305c" : "#2b2b2b"; g.font = `${w * .105}px ${HAND}`; g.textAlign = "left"; g.rotate(-.02 + R() * .04); const N = ["R. Olsen", "Dee's Laundry", "jar #2", "M. Pruitt", "St. Anne's", "Hank", "Car Wash", "T. Vasquez", "Grandpa"][(R() * 9) | 0]; g.fillText(N, -h * .4 + w * .18, -w * .064, h * .55); }); g.globalAlpha = 1;
    } else {
      g.fillStyle = kind === "mint" ? "#e9e4d6" : "#ece6d8"; g.fillRect(0, 0, w, h); g.fillStyle = col; const band = h * .085; g.fillRect(0, 0, w, band); g.fillRect(0, h - band, w, band);
      const rows = 8; for (let i = 0; i < rows; i++) along((i + .5) * w / rows, () => { g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = col; g.letterSpacing = "3px"; g.font = `700 ${w * .060}px ${GROT}`; const t = i % 2 ? `${amt}   ${word}   ${amt}` : `${word}   ${amt}   ${word}`; g.fillText(t, (i % 2 ? .06 : -.04) * h, 0, h * .80); });
      for (let i = 0; i < rows; i++) { g.globalAlpha = .55; g.fillRect((i + 1) * w / rows - 2, band, 4, h - 2 * band); } g.globalAlpha = 1; paperGrain(g, w, h, { seed, amt: .05, fibres: 500, dark: .07 });
      g.filter = "blur(9px)"; g.globalAlpha = .07; g.fillStyle = "#5a4a38"; for (let i = 0; i < 22; i++) { g.beginPath(); g.ellipse(R() * w, R() * h, 14 + R() * 60, 8 + R() * 22, R() * 3, 0, 7); g.fill(); } g.filter = "none"; g.globalAlpha = 1;
    }
  });
  const t = canvasTex(c); t.wrapS = THREE.RepeatWrapping; return t;
}
// one half (or all) of a wrapper: open tube with a crimped lip at each end. Axis is Y.
export function wrapperGeometry(R, L, a0 = 0, a1 = Math.PI * 2, { inner = .70, ripples = 30, amp = .032, ends = [1, 1] } = {}) {
  const pos = [], uv = [], idx = [], n = Math.max(24, Math.round((a1 - a0) / (Math.PI * 2) * 132)), rows = []; const prof = [];
  const lip = s => { const o = []; for (let j = 0; j <= 7; j++) { const t = j / 7; o.push([R * (1 - (1 - inner) * t), s * (L / 2 + .085 * Math.sin(Math.min(1, t * 1.5) * Math.PI / 2) - .03 * t), t, s]); } return o; };
  if (ends[0]) prof.push(...lip(-1).reverse()); else prof.push([R, -L / 2, 0, -1]); for (let j = 1; j < 8; j++) prof.push([R, -L / 2 + L * j / 8, 0, 0]); if (ends[1]) prof.push(...lip(1)); else prof.push([R, L / 2, 0, 1]);
  prof.forEach(([r, y, t, s], q) => { rows.push(pos.length / 3); for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, w = t * amp * Math.sin(ripples * a + s) * (1 + .5 * Math.sin(a * 7)); const rr = r + w * .9; pos.push(rr * Math.cos(a), y + w * s * .9, rr * Math.sin(a)); uv.push(1 - a / (Math.PI * 2), clamp(y / L + .5 - s * t * .06, .004, .996)); } });
  for (let q = 0; q < rows.length - 1; q++) for (let i = 0; i < n; i++) { const a = rows[q] + i, b = rows[q + 1] + i; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const LIP = { cwr: { inner: .60, ripples: 11, amp: .05 }, bwr: { inner: .70, ripples: 30, amp: .032 } }, lipOf = kind => kind === "cwr" ? LIP.cwr : LIP.bwr;
// The paper round one roll, lying along X with its underside at y = 0. open(0) is tight; open(1) has split along the top and lies flat under the coins.
export class Wrapper {
  constructor(den, kind, seed, n = DENOMS[den].roll) {
    this.R = rollR(den); this.L = rollLen(den, n) + .3; this.lip = lipOf(kind); const N = (this.N = 168), half = this.L / 2; this.rows = [];
    for (let j = 7; j >= 0; j--) this.rows.push([-1, j / 7, -half]); for (let j = 1; j < 10; j++) this.rows.push([0, 0, -half + this.L * j / 10]); for (let j = 0; j <= 7; j++) this.rows.push([1, j / 7, half]);
    const g = (this.geo = new THREE.BufferGeometry()), uv = [], idx = [], lead = kind === "cwr" ? .27 + 118 / 360 : .19 + 118 / 360;
    for (const [s, t, x] of this.rows) for (let i = 0; i <= N; i++) uv.push(lead - (i / N - .5), clamp(x / this.L + .5 - s * t * .06, .004, .996));
    for (let q = 0; q < this.rows.length - 1; q++) for (let i = 0; i < N; i++) { const a = q * (N + 1) + i, b = a + N + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.rows.length * (N + 1) * 3), 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const R = lcg(seed * 31 + 9); this.tear = this.rows.map(() => [(R() - .5) * .16, (R() - .5) * .16]); const out = wrapperMaterial(den, kind, seed).clone(); out.side = THREE.FrontSide; const inn = new THREE.MeshStandardMaterial({ color: kind === "cwr" ? 0xb8925f : 0xd9d2c2, roughness: .9, side: THREE.BackSide });
    this.group = new THREE.Group(); for (const m of [out, inn]) { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; this.group.add(o); } this.open(0);
  }
  open(u) {
    const { N, R, lip } = this, k = 1 - .93 * u, C = R / k, p = this.geo.attributes.position, fold = (1 - u) * Math.PI / 2, sf = Math.sin(fold), cf = Math.cos(fold);
    this.rows.forEach(([s, t, x], q) => { const d = R * (1 - lip.inner) * t, bulge = s * (.085 * Math.sin(Math.min(1, t * 1.5) * Math.PI / 2) - .03 * t) * (1 - u); for (let i = 0; i <= N; i++) { let a = (i / N - .5) * Math.PI * 2; if (u > 0 && (i < 3 || i > N - 3)) a += (i < 3 ? this.tear[q][0] : this.tear[q][1]) * Math.min(1, u * 6); const w = t * lip.amp * Math.sin(lip.ripples * a + s) * (1 + .5 * Math.sin(a * 7)) * (1 - .45 * u), r = C - d * sf + w * .9; p.setXYZ(q * (N + 1) + i, x + bulge + s * d * cf + w * s * .9, C - r * Math.cos(a * k) + .006, r * Math.sin(a * k)); } });
    p.needsUpdate = true; this.geo.computeVertexNormals();
  }
  dispose() { this.geo.dispose(); this.group.removeFromParent(); }
}
const wrapCache = {};
export function wrapperMaterial(den, kind, seed = 3) { const k = den + kind + (kind === "cwr" ? seed % 7 : 0); return wrapCache[k] ||= new THREE.MeshStandardMaterial({ map: wrapperTexture(den, kind, kind === "cwr" ? seed % 7 + 1 : 3), roughness: .78, side: THREE.DoubleSide }); }

// ---------------------------------------------------------------- cardboard
let card;
export function cardboard() {
  if (card) return card; const c = canvas(1024, 1024, (g, n) => { g.fillStyle = "#b58a5a"; g.fillRect(0, 0, n, n); const R = lcg(21); for (let y = 0; y < n; y += 9) { g.fillStyle = `rgba(${R() < .5 ? "80,52,26" : "255,226,180"},${.03 + .05 * R()})`; g.fillRect(0, y, n, 4); } paperGrain(g, n, n, { seed: 9, amt: .09, fibres: 5200, dark: .16 }); });
  const e = canvas(256, 64, (g, w, h) => { g.fillStyle = "#7c5a36"; g.fillRect(0, 0, w, h); g.strokeStyle = "#c79e6c"; g.lineWidth = 6; g.beginPath(); for (let x = 0; x <= w; x += 2) { const y = h / 2 + Math.sin(x / w * Math.PI * 2 * 8) * h * .28; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); g.fillStyle = "#b58a5a"; g.fillRect(0, 0, w, 9); g.fillRect(0, h - 9, w, 9); });
  card = { map: c, face: new THREE.MeshStandardMaterial({ map: canvasTex(c, { repeat: [1, 1] }), roughness: .86 }), edge: new THREE.MeshStandardMaterial({ map: canvasTex(e, { repeat: [6, 1] }), roughness: .9 }) }; return card;
}
// a sheet of corrugated board, w × h × t, printed on its +Z side if asked
function board(w, h, t, print) {
  const C = cardboard(), m = print ? new THREE.MeshStandardMaterial({ map: print, roughness: .84 }) : C.face, g = new THREE.BoxGeometry(w, h, t), b = new THREE.Mesh(g, [C.edge, C.edge, C.edge, C.edge, m, C.face]); const uv = g.attributes.uv, s = 1 / 26;
  for (let f = print ? 5 : 4; f < 6; f++) for (let i = 0; i < 4; i++) uv.setXY(f * 4 + i, uv.getX(f * 4 + i) * w * s, uv.getY(f * 4 + i) * h * s); b.castShadow = b.receiveShadow = true; return b;
}
function boxPrint(w, h, den, seed, kind) {
  const px = 1024, py = Math.round(px * h / w), [word] = PRINT[den], d = DENOMS[den], total = d.value * d.roll * d.rolls; return canvasTex(canvas(px, py, g => {
    g.drawImage(cardboard().map, 0, 0, px, py); g.fillStyle = COLOR[den]; g.globalAlpha = .9; g.fillRect(0, py * .08, px, py * .055); g.fillRect(0, py * .87, px, py * .055); g.fillStyle = "#2b2118"; g.globalAlpha = .88; g.textAlign = "left"; g.textBaseline = "middle"; g.font = `700 ${py * .27}px ${GROT}`; g.letterSpacing = "6px"; g.fillText(word, px * .045, py * .36, px * .58); g.font = `700 ${py * .20}px ${GROT}`; g.fillText("$" + total.toLocaleString("en-US") + ".00", px * .045, py * .64, px * .4); g.font = `${py * .095}px ${GROT}`; g.fillText(`${d.rolls} ROLLS   ${kind === "mint" ? "NEW COIN" : "CIRCULATED"}`, px * .40, py * .65, px * .24); g.globalAlpha = 1;
    const R = lcg(seed + 3); g.save(); g.translate(px * .82, py * .5); g.rotate(-.02 + R() * .04); g.fillStyle = "#f3f0e8"; g.fillRect(-px * .135, -py * .31, px * .27, py * .62); g.fillStyle = "#222"; g.font = `${py * .075}px ${GROT}`; g.letterSpacing = "1px"; g.textAlign = "center"; g.fillText("COIN WRAP   LOT " + (10000 + (R() * 89999 | 0)), 0, -py * .225, px * .25); let x = -px * .11; while (x < px * .11) { const b = 1 + (R() * 4 | 0); g.fillRect(x, -py * .16, b, py * .27); x += b + 2 + (R() * 4 | 0); } g.fillText("PACKED 12/" + String(1 + (R() * 14 | 0)).padStart(2, "0") + "/2026", 0, py * .195, px * .25); g.restore();
  }));
}
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

// ---------------------------------------------------------------- a box of fifty rolls standing on end
export class CoinBox {
  constructor(den, kind, seed) {
    this.den = den; this.n = DENOMS[den].rolls; this.cols = 10; this.rows = this.n / 10; const R = rollR(den), L = rollLen(den) + .3; this.R = R; this.L = L; const p = R * 2 + .06, W = p * this.cols + .2, Dp = p * this.rows + .2, h = L + .9, t = .32; Object.assign(this, { p, W, Dp, h, t }); const g = this.group = new THREE.Group(); this.kind = kind;
    const floor = board(W + t * 2, Dp + t * 2, t); floor.rotation.x = -Math.PI / 2; floor.position.y = t / 2; g.add(floor);
    const front = board(W + t * 2, h, t, boxPrint(W, h, den, seed, kind)); front.position.set(0, h / 2, Dp / 2 + t / 2); const back = board(W + t * 2, h, t, boxPrint(W, h, den, seed, kind)); back.rotation.y = Math.PI; back.position.set(0, h / 2, -Dp / 2 - t / 2); const left = board(Dp, h, t); left.rotation.y = -Math.PI / 2; left.position.set(-W / 2 - t / 2, h / 2, 0); const right = board(Dp, h, t); right.rotation.y = Math.PI / 2; right.position.set(W / 2 + t / 2, h / 2, 0); g.add(front, back, left, right);
    this.flaps = []; const flap = (w, d, x, z, ry, lift) => { const hinge = new THREE.Group(); hinge.position.set(x, h + lift, z); hinge.rotation.y = ry; const b = board(w, d, t * .9); b.position.set(0, d / 2, 0); const pv = new THREE.Group(); pv.add(b); hinge.add(pv); g.add(hinge); this.flaps.push(pv); return pv; };
    flap(Dp, W * .24, -W / 2 - t / 2, 0, -Math.PI / 2, -.02); flap(Dp, W * .24, W / 2 + t / 2, 0, Math.PI / 2, -.02); flap(W + t * 2, Dp / 2 + t, 0, -Dp / 2 - t / 2, Math.PI, .3); flap(W + t * 2, Dp / 2 + t, 0, Dp / 2 + t / 2, 0, .3);
    const tape = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.04, Math.min(5, Dp * .42)), new THREE.MeshStandardMaterial({ color: 0xc9b184, roughness: .25, transparent: true, opacity: .62 })); tape.rotation.x = -Math.PI / 2; tape.position.y = h + .3 + t * .5 + .02; g.add(tape); this.tape = tape; this.lid(0);
    const sh = contact(W, Dp, { spread: 2.6, opacity: .6 }); g.add(sh); this.taken = new Set();
  }
  // 0 = shut, 1 = flaps folded right back
  lid(k) { const inner = clamp(k * 2 - .9), outer = clamp(k * 1.55); this.flaps.forEach((f, i) => { const s = i < 2 ? inner : outer; f.rotation.x = mix(-Math.PI / 2, rad(i < 2 ? 112 : 128), s); }); this.tape.visible = k <= 0; }
  place(i, out = new THREE.Vector3()) { const c = i % this.cols, r = (i / this.cols) | 0; return out.set((c - (this.cols - 1) / 2) * this.p, this.t + this.L / 2 + .02, (r - (this.rows - 1) / 2) * this.p); }
  async fill(mint, rolls) {
    const kind = this.kind, geo = wrapperGeometry(this.R, this.L, 0, Math.PI * 2, lipOf(kind)), m = new THREE.InstancedMesh(geo, wrapperMaterial(this.den, kind === "mint" ? "mint" : "bwr"), this.n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.tubes = m; this.group.add(m);
    this.enders = new CoinRow(mint, this.n, 160); this.ends = rolls.map(r => r.coins[r.coins.length - 1]); const e = await this.enders.load(this.den, this.ends); this.group.add(this.enders.group); this.em = e; this.lift = new Float32Array(this.n); this.spin = rolls.map((r, i) => (i * 2.399) % 6.283); this.layout(); return this;
  }
  layout() {
    if (!this.tubes) return; const s = D(this.den) / 2; for (let i = 0; i < this.n; i++) { this.place(i, V); V.y += this.lift[i]; const on = this.taken.has(i) ? 0 : 1; M4.compose(V, Q.setFromAxisAngle(Y, this.spin[i]), ONE.setScalar(on || 1e-4)); this.tubes.setMatrixAt(i, M4); const c = this.ends[i]; V.y += this.L / 2 - .15 - H(this.den) / 2 + .06; Q.setFromAxisAngle(Y, c.rot); if (!c.up) Q.multiply(QX180); M4.compose(V, Q, ONE.setScalar(on ? s : 1e-4)); this.em.setMatrixAt(i, M4); } ONE.setScalar(1); this.tubes.instanceMatrix.needsUpdate = this.em.instanceMatrix.needsUpdate = true;
  }
  hover(i, dt) { if (!this.lift) return; let ch = false; for (let k = 0; k < this.n; k++) { const w = k === i ? .9 : 0, v = this.lift[k]; if (Math.abs(v - w) > .002) { this.lift[k] += (w - v) * (1 - Math.exp(-dt * 14)); ch = true; } } if (ch) this.layout(); }
  take(i) { this.taken.add(i); this.lift[i] = 0; this.layout(); }
  // which roll is under a ray (world space)
  pick(ray) { const l = this.group.worldToLocal(ray.origin.clone()), d = ray.direction.clone().transformDirection(this.group.matrixWorld.clone().invert()), k = (this.t + this.L - l.y) / d.y; if (k < 0) return -1; const x = l.x + d.x * k, z = l.z + d.z * k, c = Math.floor(x / this.p + this.cols / 2), r = Math.floor(z / this.p + this.rows / 2); if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return -1; const i = r * this.cols + c; return this.taken.has(i) ? -1 : i; }
  dispose() { this.enders?.dispose(); this.group.removeFromParent(); }
}
export const QX180 = new THREE.Quaternion().setFromAxisAngle(X, Math.PI);

// ---------------------------------------------------------------- a few loose rolls stacked on the desk
const PILE_YAW = rad(-60);                              // the ends face you
export class RollPile {
  constructor(den, kind, n) { this.den = den; this.kind = kind; this.n = n; this.R = rollR(den); this.L = rollLen(den) + .3; this.group = new THREE.Group(); this.taken = new Set();
    // a pyramid: at[i] = [layer, place in the layer, rolls in the layer]; roll 0 lies on top so the pile comes down in order
    this.at = []; let b = Math.ceil((Math.sqrt(8 * n + 1) - 1) / 2), lay = 0; const base = Math.min(b, n); for (let left = n; left > 0; b--, lay++) { const k = Math.min(b, left); for (let j = 0; j < k; j++) this.at.unshift([lay, j, k]); left -= k; }
    const w = this.R * 2.02 * base, c = Math.abs(Math.cos(PILE_YAW)), s = Math.abs(Math.sin(PILE_YAW)); this.base = base; this.yaw = PILE_YAW; this.low = true; this.W = this.L * c + w * s; this.Dp = this.L * s + w * c; this.h = this.R * 2 + (lay - 1) * this.R * 1.75; this.group.rotation.y = PILE_YAW; this.sh = footprint(this.L, w); this.w = w; this.group.add(this.sh); }
  place(i, out = new THREE.Vector3()) { const [lay, k] = this.at[i]; return out.set(Math.sin(i * 5.1) * .12, this.R + lay * this.R * 1.75, (k - (this.base - 1) / 2 + lay * .5) * this.R * 2.02); }
  // the roll to take when you reach for roll i: whatever is lying on it comes first
  free(i) { const [lay, k] = this.at[i], j = this.at.findIndex(([l, q], m) => l === lay + 1 && (q === k || q === k - 1) && !this.taken.has(m)); return j < 0 ? i : this.free(j); }
  async fill(mint, rolls) {
    this.items = rolls.map((r, i) => { const g = new THREE.Group(), m = new THREE.Mesh(wrapperGeometry(this.R, this.L, 0, Math.PI * 2, lipOf(this.kind)), wrapperMaterial(this.den, this.kind, i + 1)); m.castShadow = m.receiveShadow = true; g.add(m); this.place(i, g.position); g.rotation.set(0, Math.sin(i * 3.7) * .03, -Math.PI / 2); m.rotation.y = (this.kind === "cwr" ? 2.0 : 1.3) + (i % 5 === 4 ? 0 : Math.sin(i * 5.3) * .5); this.group.add(g); return g; });
    this.enders = new CoinRow(mint, this.n, 160); this.ends = rolls.map(r => r.coins[r.coins.length - 1]); this.em = await this.enders.load(this.den, this.ends); this.group.add(this.enders.group); this.layout(); return this;
  }
  layout() { if (!this.em) return; this.items.forEach((g, i) => { g.visible = !this.taken.has(i); g.updateMatrix(); const c = this.ends[i]; Q.setFromAxisAngle(Y, c.rot); if (!c.up) Q.multiply(QX180); M4.compose(V.set(0, this.L / 2 - .15 - H(this.den) / 2 + .06, 0), Q, ONE.setScalar(g.visible ? D(this.den) / 2 : 1e-4)); ONE.setScalar(1); this.em.setMatrixAt(i, M4.premultiply(g.matrix)); }); this.em.instanceMatrix.needsUpdate = true; }
  lid() {} hover(i, dt) { if (!this.items) return; let ch = 0; this.items.forEach((g, k) => { const y = this.place(k, V).y + (k === i ? .35 : 0); if (Math.abs(g.position.y - y) > .002) { g.position.y += (y - g.position.y) * (1 - Math.exp(-dt * 14)); ch = 1; } }); if (ch) this.layout(); }
  take(i) { this.taken.add(i); this.layout(); const z = this.at.flatMap((_, k) => this.taken.has(k) ? [] : [this.place(k, V).z]), a = Math.min(...z) - this.R, b = Math.max(...z) + this.R; this.sh.visible = z.length > 0; if (z.length) { this.sh.position.z = (a + b) / 2; this.sh.userData.resize(this.L, b - a); } }
  pick(ray) { const r = new THREE.Raycaster(ray.origin, ray.direction), h = r.intersectObjects(this.items.filter(g => g.visible), true)[0]; return h ? this.free(this.items.indexOf(h.object.parent)) : -1; }
  dispose() { this.enders?.dispose(); this.group.removeFromParent(); }
}

// ---------------------------------------------------------------- canvas coin bag
export const BAG = { cent: ["PENNIES", "$50", "#a92f2b", 5000], nickel: ["NICKELS", "$200", "#2a5ea3", 4000], dime: ["DIMES", "$1,000", "#24784a", 10000], quarter: ["QUARTERS", "$1,000", "#cf6f28", 4000], half: ["HALF DOLLARS", "$1,000", "#b59a6c", 2000], dollar: ["DOLLAR COINS", "$2,000", "#6b7076", 2000] };
export async function coinBag(den) {
  const [nm, ld] = await Promise.all([texture("linen_n", { repeat: [5, 4] }), texture("linen_d")]); const [word, amt, tag] = BAG[den], g = new THREE.Group(), n = 96, m = 72, uv = [], idx = [], R0 = 9.2, HH = 24, R1 = 10.2, tied = [], loose = [];
  // half profile of the bag: tied at the neck, and with the top turned down
  const prof = t => { const belly = 1 + .16 * Math.sin(t * 2.6) - .10 * t; if (t < .06) return R0 * belly * Math.sqrt(1 - (1 - t / .06) ** 2) * .98; if (t < .74) return R0 * belly; if (t < .86) return mix(R0 * .92, 2.5, ((t - .74) / .12) ** .8); return mix(2.5, 6.2, ((t - .86) / .14) ** .9); };
  const turned = (t, a) => { const top = 12.4 + .55 * Math.sin(a * 2 + .6) + .22 * Math.sin(a * 5 + 2), side = R1 * (1 + .05 * Math.sin(Math.min(t, .62) * 4.6)); if (t < .06) return [R1 * Math.sqrt(1 - (1 - t / .06) ** 2) * 1.01, t * 18]; if (t < .62) { const k = (t - .06) / .56; return [side, mix(1.08, top, k)]; } if (t < .74) { const b = (t - .62) / .12 * Math.PI; return [side + .62 * (1 - Math.cos(b)), top + .62 * Math.sin(b)]; } const k = (t - .74) / .26; return [side + 1.24 + (.30 + .22 * Math.sin(a * 7 + 1)) * k, top - (4.6 + .7 * Math.sin(a * 3 + 4)) * k]; };
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
    const t = j / m, a = i % n / n * Math.PI * 2, fold = clamp((t - .55) / .3) * .9 + .12, w = Math.sin(a * 9 + Math.sin(t * 6)) * .30 * fold + Math.sin(a * 17 + 2) * .16 * fold + Math.sin(a * 3 + t * 5) * .42 * (1 - t), r = Math.max(.02, prof(t) + w * (t > .03 ? 1 : t / .03)); tied.push(r * Math.cos(a) * 1.06, t * HH * (1 - .02 * Math.sin(a * 2)), r * Math.sin(a) * .94); uv.push(1 - i / n, t);
    const [q, y] = turned(t, a), e = q + (t > .05 ? Math.sin(a * 3 + t * 5) * .30 + Math.sin(a * 9 + Math.sin(t * 9) * 1.4) * .14 + Math.sin(a * 13 + t * 7) * .09 : 0); loose.push(e * Math.cos(a) * 1.04, y, e * Math.sin(a) * .96);
  }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } const geo = new THREE.BufferGeometry(), at = new THREE.Float32BufferAttribute(tied.slice(), 3); geo.setAttribute("position", at); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const dress = () => { geo.computeVertexNormals(); const q = geo.attributes.normal; for (let j = 0; j <= m; j++) { const a = j * (n + 1), b = a + n, x = q.getX(a) + q.getX(b), y = q.getY(a) + q.getY(b), z = q.getZ(a) + q.getZ(b), l = Math.hypot(x, y, z) || 1; q.setXYZ(a, x / l, y / l, z / l); q.setXYZ(b, x / l, y / l, z / l); } q.needsUpdate = true; }; dress();
  const print = canvasTex(canvas(2048, 1024, (c, w, h) => { c.fillStyle = "#d9cdb0"; c.fillRect(0, 0, w, h); paperGrain(c, w, h, { seed: 4, amt: .08, fibres: 4000, dark: .12 }); c.textAlign = "center"; c.textBaseline = "middle"; for (const x of [w * .25, w * .75]) { c.fillStyle = "#2e2a24"; c.globalAlpha = .82; c.font = `700 150px ${GROT}`; c.letterSpacing = "10px"; c.fillText(amt, x, h * .50, 520); c.font = `700 104px ${GROT}`; c.fillText(word, x, h * .63, 560); c.font = `44px ${GROT}`; c.letterSpacing = "8px"; c.fillText("COIN  BAG", x, h * .74); c.globalAlpha = 1; } }));
  const body = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: print, normalMap: nm, normalScale: new THREE.Vector2(.8, .8), roughness: .95 })); body.castShadow = body.receiveShadow = true; const lining = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xcfc2a3, normalMap: nm, normalScale: new THREE.Vector2(.8, .8), roughness: .97, side: THREE.BackSide })); lining.receiveShadow = true; g.add(body, lining);
  const bed = new THREE.Mesh(new THREE.CircleGeometry(10.3, 48), new THREE.MeshStandardMaterial({ color: { cent: 0x2a1409 }[den] || 0x1b1c1e, roughness: .8, metalness: .2 })); bed.rotation.x = -Math.PI / 2; bed.scale.set(1.03, .95, 1); bed.visible = false; g.add(bed); g.userData.bed = bed;
  // string round the neck, with the tag hanging down over the shoulder
  const cord = new THREE.MeshStandardMaterial({ color: 0x8a7650, roughness: .9 }), tie = new THREE.Mesh(new THREE.TorusGeometry(2.75, .28, 12, 48), cord); tie.rotation.x = Math.PI / 2; tie.position.y = HH * .86; tie.castShadow = true;
  const t2 = new THREE.Mesh(new RoundedBoxGeometry(5.6, 3, .12, 2, .05), new THREE.MeshStandardMaterial({ map: canvasTex(canvas(512, 274, (c, w, h) => { c.fillStyle = tag; c.fillRect(0, 0, w, h); c.fillStyle = "rgba(255,255,255,.92)"; c.font = `700 92px ${GROT}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(amt, w / 2 + 20, h * .38, 400); c.font = `44px ${GROT}`; c.fillText(word, w / 2 + 20, h * .72, 420); c.beginPath(); c.arc(40, h / 2, 15, 0, 7); c.fill(); })), roughness: .6 })); t2.castShadow = true;
  const dir = .34, out = new THREE.Vector3(Math.sin(dir), 0, Math.cos(dir)), nrm = out.clone().multiplyScalar(.62).setY(.78).normalize(), up = new THREE.Vector3(0, 1, 0).addScaledVector(nrm, -nrm.y).normalize(), q0 = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(up, nrm), up, nrm)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -.16)), p0 = out.clone().multiplyScalar(7.3).setY(19.6); t2.position.copy(p0); t2.quaternion.copy(q0);
  const hole = new THREE.Vector3(-2.35, 0, .1).applyQuaternion(q0).add(p0), string = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-.5, HH * .86, 2.75), new THREE.Vector3(hole.x * .45, HH * .86 - .1, hole.z * .72), hole]), 16, .07, 6), cord); g.add(tie, t2, string, contact(19, 17, { spread: 3, opacity: .62 }));
  const p1 = new THREE.Vector3(-9.5, .08, 14.5), q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, -.35)), r1 = new THREE.Vector3(-12.6, .3, 11.2); g.userData.h = HH; g.userData.openH = 13.2;
  g.userData.open = t => {                            // 0 tied, 1 open
    const a = clamp(t / .45), s = smooth(clamp((t - .22) / .78)), hop = Math.sin(a * Math.PI) * 3; string.visible = t <= 0; tie.position.set(r1.x * a, mix(HH * .86, r1.y, a) + hop, r1.z * a); tie.scale.setScalar(1 + .25 * a); t2.position.lerpVectors(p0, p1, a).y += hop; t2.quaternion.slerpQuaternions(q0, q1, a);
    for (let k = 0; k < tied.length; k++) at.array[k] = mix(tied[k], loose[k], s); at.needsUpdate = true; dress(); geo.computeBoundingSphere();
  }; return g;
}

// ---------------------------------------------------------------- velvet-lined wooden tray
export async function tray(w, d, feltColor = 0x2a2f4a) {
  const [fd, fn, wd] = await Promise.all([texture("felt_d", { srgb: true, repeat: [w / 14, d / 14] }), texture("felt_n", { repeat: [w / 14, d / 14] }), texture("wood_d", { srgb: true, repeat: [.5, .12] })]); const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ map: wd, color: 0xb98d66, roughness: .42 }), h = 1.5, t = .8;
  const bar = (a, b, c, x, z) => { const m = new THREE.Mesh(new RoundedBoxGeometry(a, b, c, 3, .18), wood); m.position.set(x, b / 2, z); m.castShadow = m.receiveShadow = true; g.add(m); }; bar(w + t * 2, h, t, 0, d / 2 + t / 2); bar(w + t * 2, h, t, 0, -d / 2 - t / 2); bar(t, h, d, -w / 2 - t / 2, 0); bar(t, h, d, w / 2 + t / 2, 0);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: fd, normalMap: fn, color: feltColor, roughness: 1 })); f.rotation.x = -Math.PI / 2; f.position.y = .35; f.receiveShadow = true; g.add(f, contact(w + 2, d + 2, { spread: 1.6 })); g.userData.floor = .36; return g;
}
// ---------------------------------------------------------------- tub for coins on their way back to the bank
export function tub(w = 26, d = 19, h = 9) {
  const g = new THREE.Group(), m = new THREE.MeshPhysicalMaterial({ color: 0x4f5c64, roughness: .38, transmission: 0, transparent: true, opacity: .5, side: THREE.DoubleSide }); const solid = new THREE.MeshStandardMaterial({ color: 0x47535b, roughness: .5 });
  const side = (a, x, z, ry) => { const s = new THREE.Mesh(new THREE.PlaneGeometry(a, h), m); s.position.set(x, h / 2, z); s.rotation.y = ry; g.add(s); }; side(w, 0, d / 2, 0); side(w, 0, -d / 2, Math.PI); side(d, -w / 2, 0, -Math.PI / 2); side(d, w / 2, 0, Math.PI / 2);
  const rim = (a, b, x, z) => { const s = new THREE.Mesh(new RoundedBoxGeometry(a, .7, b, 2, .25), solid); s.position.set(x, h, z); s.castShadow = true; g.add(s); }; rim(w + 1.4, 1, 0, d / 2 + .2); rim(w + 1.4, 1, 0, -d / 2 - .2); rim(1, d + 1.4, -w / 2 - .2, 0); rim(1, d + 1.4, w / 2 + .2, 0); const b = new THREE.Mesh(new THREE.BoxGeometry(w, .3, d), solid); b.position.y = .15; b.receiveShadow = true; g.add(b, contact(w, d, { spread: 2.4 })); return g;
}
