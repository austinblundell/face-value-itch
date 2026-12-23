// The desk at home: open the box, crack a roll, check the edges, thumb through the coins. Units are centimetres.
import * as THREE from "three";
import { Film, texture, backdrop, model, panorama, roomEnv, glow, canvas, canvasTex, contact, rad, mix, clamp, smooth, easeIO, easeOut, easeIn, lcg, RoundedBoxGeometry } from "./gfx.js";
import { CoinRow, HeroCoin, wheat } from "./coins.js";
import { DENOMS, rollOf, keeper } from "./odds.js";
import { dateSide } from "./faces.js";
import { CoinBox, RollPile, Wrapper, coinBag, tray, tub, D, H, rollLen, rollR, QX180 } from "./props.js";
import { strapOf, noteKeeper } from "./cash.js";
import { Bills, strapModel, preload } from "./notes.js";

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const M = new THREE.Matrix4(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), S = new THREE.Vector3();
const FELT = .34;                                   // top of the mat
export const STAGE = new THREE.Vector3(0, FELT, 5.5);       // where rolls are opened
const LYING = new THREE.Quaternion().setFromAxisAngle(Z, -Math.PI / 2);   // a coin on its edge, axis along X
const euler = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const BULB = v3(44, 60, -26);                         // where the lamp shines from

// the lit desk top as a coin standing on its edge reflects it
const deskFloor = c => {
  c.fillStyle = "#4d3122"; c.fillRect(-9, -9, 18, 18); c.fillStyle = "#4a5249"; c.fillRect(-3.4, -2.6, 6.8, 5.2); c.fillStyle = "#d8cf9c"; c.fillRect(-5.4, -.4, 1.5, 2.2);
  glow(c, -.5, .9, 1.5, "8,8,7,.9", 1.1); glow(c, 2.5, .6, 1.1, "10,9,8,.85", .8); glow(c, .9, 2.2, .9, "8,8,7,.8", 1.6); for (let k = 0; k < 3; k++) { glow(c, 1.02, .62, .95, "238,232,220,.9", .72); glow(c, 1.12, -.48, .85, "238,232,220,.8", .8); }
};

export class Desk {
  constructor(renderer, clock, mint, sound) {
    Object.assign(this, { r: renderer, clock, mint, snd: sound, phase: "idle", on: {} });
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(34, 16 / 9, .5, 900);
    this.mouse = new THREE.Vector2(9, 9); this.ray = new THREE.Raycaster();
    // camera: position, look-at, field of view, half-width of the area that gets sharp shadows
    this.view = { p: v3(4, 50, 56), l: v3(0, 2, -3), f: 36, e: 46 }; this.now = { p: this.view.p.clone(), l: this.view.l.clone(), f: 36, e: 46 }; this.stiff = 3.4; this.shake = 0;
    // thumbing state: order = indices of the coins still in the row, cur = the one in your fingers, pos = where the animation is
    this.coins = []; this.order = []; this.cur = 0; this.pos = 0; this.gap = 0; this.gapAt = 0; this.spread = 0; this.kept = [];
    this.tilt = new THREE.Vector2(); this.tiltTo = new THREE.Vector2(); this.flip = this.flipTo = 0; this.zoom = this.zoomTo = 0; this.autoRate = 0; this.autoDir = 1; this.autoNext = 0; this.at = 0; this.blur = 1;
  }

  // ================================================================ scenery
  async init() {
    const s = this.scene, wood = {}, cloth = { repeat: [5, 3.2] };
    const [pano, room, wd, wn, wr, fd, fn] = await Promise.all([panorama("home"), texture("homeback", { srgb: true }), texture("wood_d", { srgb: true, ...wood }), texture("wood_n", wood), texture("wood_r", wood), texture("felt_d", { srgb: true, ...cloth }), texture("felt_n", cloth)]);
    s.background = new THREE.Color(0x0d0b09);
    s.environment = roomEnv(this.r, pano, { gain: .30, tint: [.95, .98, 1.12], yaw: rad(-35), floor: { gain: 1.15, paint: deskFloor }, panels: [
      [11, 3.4, -3.5, 4.6, -7.4, [.42, .37, .31]],     // the wall behind, catching some of it
      [5.2, 4, 5.0, 6.0, -3.6, [2.6, 2.25, 1.75]], [1.9, 1.5, 4.5, 5.7, -3.1, [10, 8.6, 6.6]],     // the lamp shade
      [5, 5, -9, 3.4, 3, [1.9, 2.15, 2.6]],           // a window off to the left
      [5, 3, 8, 4, 4, [.75, .62, .5]], [9, 3.4, 1, -.7, 6.4, [.62, .57, .48]],     // the lit front of the desk
      [9, 4, 2.2, 6.8, 6.8, [.46, .43, .39]], [2.4, 7, -2.7, 8.4, 2.6, [2.0, 1.9, 1.74]], [3.4, 6, .8, 8.9, 1.6, [.46, .43, .39]], [4, 6, 4.4, 8.0, 1.2, [.20, .19, .17]]] });
    const top = new THREE.Mesh(new RoundedBoxGeometry(190, 4, 112, 4, 1), new THREE.MeshStandardMaterial({ map: wd, normalMap: wn, roughnessMap: wr, roughness: .82, color: 0xffffff })); top.position.set(0, -2, 6); top.receiveShadow = true; s.add(top);
    const mat = new THREE.Mesh(new RoundedBoxGeometry(62, FELT, 42, 4, .16), new THREE.MeshStandardMaterial({ map: fd, normalMap: fn, normalScale: new THREE.Vector2(1.2, 1.2), color: new THREE.Color(.62, 1.0, .80), roughness: 1 })); mat.position.set(0, FELT / 2, 3); mat.receiveShadow = true; s.add(mat); this.shadowUnder(0, 3, 0, 62, 42, 1.2, .5);
    const key = new THREE.SpotLight(0xffe2bf, 21000, 0, rad(50), .95, 2); key.position.copy(BULB); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.camera.near = 15; key.shadow.camera.far = 170; key.shadow.bias = -.0005; key.shadow.radius = 3.4; s.add(key, key.target); this.key = key;
    const far = backdrop(720, 480, room); far.position.set(-10, -85, -290); far.rotation.x = rad(-14); s.add(far);
    this.lampKey();
    const fill = new THREE.DirectionalLight(0xc9d6ee, .75); fill.position.set(-50, 44, 70); s.add(fill);
    await this.dress();
    this.hero = new HeroCoin(this.mint, 1024); this.row = new CoinRow(this.mint, 64, 320); this.trayRow = new CoinRow(this.mint, 60, 160); this.pile = new CoinRow(this.mint, 40, 128, 320); this.sack = new CoinRow(this.mint, 48, 128, 300);
    s.add(this.hero.mesh, this.row.group, this.trayRow.group, this.pile.group); this.ready = true; return this;
  }
  // the coin shader's luster follows the lamp
  lampKey() { this.mint.key.uKeyDir.value.copy(BULB).sub(STAGE).normalize(); this.mint.key.uKeyCol.value.setRGB(2.2, 1.95, 1.6); }
  shadowUnder(x, z, yaw, w, d, spread = 1.6, opacity = .6) { const c = contact(w, d, { spread, opacity, y: .012 }); c.position.x = x; c.position.z = z; c.rotation.z = yaw; this.scene.add(c); return c; }
  async dress() {
    const s = this.scene, [lamp, mag, plant, clock, cup, pencils, keep] = await Promise.all([model("lamp", { scale: 92 }), model("magnifier", { scale: 78 }), model("plant", { scale: 88 }), model("clock", { scale: 82 }), model("cup"), model("pencils"), tray(22, 13, 0x56628f)]);
    const stand = (o, x, z, yaw, w, d) => { o.position.set(x, 0, z); o.rotation.y = yaw; s.add(o); this.shadowUnder(x, z, yaw, w, d); };
    lamp.position.set(52, 0, -47.5); lamp.rotation.y = rad(152); lamp.traverse(o => { o.castShadow = false; if (o.isMesh && o.material.name.endsWith("_light")) o.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 7.6, 5.4) }); }); s.add(lamp); stand(plant, -55, -30, .6, 11, 11); stand(clock, 17, -37, rad(-8), 24, 8);
    mag.rotation.set(-Math.PI / 2, 0, rad(-28)); mag.position.set(40.5, .9, -17); s.add(mag); this.shadowUnder(40.5, -17, rad(-28), 8, 17, 1.4, .5);
    // cup and saucer, pencil cup: the files hold loose parts, so stand them up here
    const centred = (o, fn) => { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; return fn(b.getCenter(v3()), b.getSize(v3()), b); };
    const meshes = g => { const L = []; g.traverse(o => o.isMesh && L.push(o)); return L; };
    const cg = new THREE.Group(); for (const o of meshes(cup)) { centred(o, (c, z, b) => o.position.set(-c.x, -b.min.y + (o.name.includes("cup") ? .006 : 0), -c.z)); cg.add(o); } cg.scale.setScalar(112); stand(cg, -58, -6, .7, 13, 13);
    const tea = new THREE.Mesh(new THREE.CircleGeometry(3.6, 40), new THREE.MeshPhysicalMaterial({ color: 0x2a1206, roughness: .06 })); tea.rotation.x = -Math.PI / 2; tea.position.set(-58, 5.4, -6); s.add(tea);
    const pg = new THREE.Group(), R = lcg(8); for (const o of meshes(pencils)) centred(o, (c, z, b) => { if (o.name.includes("pencilcup")) { o.position.set(-c.x, -b.min.y, -c.z); pg.add(o); } else if (o.name.includes("pen") && Math.max(z.x, z.z) > .1) { const up = new THREE.Group(), lean = new THREE.Group(); o.position.copy(c).negate(); up.add(o); z.x > z.z ? (up.rotation.z = Math.PI / 2) : (up.rotation.x = Math.PI / 2); lean.add(up); lean.position.set((R() - .5) * .035, .098, (R() - .5) * .035); lean.rotation.set((R() - .5) * .4, R() * 6, (R() - .5) * .4); pg.add(lean); } }); pg.scale.setScalar(96); stand(pg, 63, -24, .3, 9, 9);
    // the pad the tally is written on
    this.padC = canvas(560, 800, () => {}); this.padT = canvasTex(this.padC); const pad = new THREE.Mesh(new RoundedBoxGeometry(14, .7, 20, 2, .08), [0, 1, 2, 3, 4, 5].map(i => new THREE.MeshStandardMaterial({ color: i === 2 ? 0xffffff : 0xe9e2c0, map: i === 2 ? this.padT : null, roughness: .85 })));
    const uv = pad.geometry.attributes.uv, p = pad.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 14 + .5, .5 - p.getZ(i) / 20); pad.castShadow = pad.receiveShadow = true; pad.position.set(-40, .36, 9); pad.rotation.y = rad(9); s.add(pad); this.shadowUnder(-40, 9, rad(9), 14, 20, 1.1, .5); this.tally([]);
    keep.position.set(18.6, FELT, -9.6); s.add(keep); this.trayAt = v3(18.6, FELT + .38, -9.6);
    const bin = (this.bin = tub(25, 18, 8)); bin.position.set(47, 0, 10); bin.rotation.y = rad(-8); s.add(bin); this.binAt = v3(47, .4, 10);
  }
  // handwriting on the legal pad
  tally(lines) {
    const g = this.padC.getContext("2d"), w = 560, h = 800, rule = (x0, y0, x1, y1) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
    g.fillStyle = "#f3ecb9"; g.fillRect(0, 0, w, h); g.lineWidth = 2; g.strokeStyle = "rgba(70,110,170,.34)"; for (let y = 130; y < h; y += 52) rule(0, y, w, y); g.strokeStyle = "rgba(190,60,50,.45)"; rule(78, 0, 78, h); rule(84, 0, 84, h); g.fillStyle = "#7a5a34"; g.fillRect(0, 0, w, 44); g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(0, 44, w, 5);
    g.fillStyle = "#26335e"; lines.forEach((t, i) => { g.font = `${i ? 50 : 58}px "Reenie Beanie", "Segoe Script", cursive`; g.save(); g.translate(98, 122 + i * 52); g.rotate(-.008 + .006 * Math.sin(i * 7)); g.fillText(t, 0, 0, w - 112); g.restore(); }); this.padT.needsUpdate = true;
  }

  // ================================================================ camera
  aspect() { const c = this.r.domElement; return c.width / c.height; }
  look(p, l, f = 34, e = 40, stiff = 3.4) { this.view = { p, l, f, e }; this.stiff = stiff; }
  // width over height, counting the wider lens that tall windows get in moveCamera
  get span() { const a = this.aspect(); return a < 1.2 ? a * Math.min(2.1, 1.2 / a) : a; }
  lookOver() {
    if (this.aspect() < .85) { const o = this.box ? this.box.group.position : this.strap?.position, x = o ? o.x * .6 : 4; return this.look(v3(x, 92, 54), v3(x, 0, 1), 27, 56); }
    const k = clamp(1.5 - this.aspect()); this.look(v3(1, 57 + 30 * k, 57 + 24 * k), v3(.5, 0, -4), 40, 60);
  }
  lookBox() {
    const b = this.box, a = this.span; if (b.low) { const c = b.group.position, d = Math.max((Math.max(b.W, b.h * 2.4) + 5) / Math.min(a, 1.7) * 1.9, 18); return this.look(v3(c.x + 2, c.y + b.h * .5 + d * .66, c.z + d * .86), v3(c.x + .4, c.y + b.h * .30 - .6, c.z + .8), 34, 18); }
    const w = Math.max(b.W, b.Dp * 1.5) + 6, d = Math.max(w / Math.min(a, 1.9) * 1.55, 24), c = b.group.position;
    this.look(v3(c.x + 1.5, c.y + b.h + d * .98, c.z + d * .62), v3(c.x + (a > 1.2 ? 1.5 : 0), c.y + b.h * .7, c.z + .6), 34, 26);
  }
  stageView(p, l) { const d = this.d; this.look(v3(...p).multiplyScalar(d).add(STAGE), v3(...l).multiplyScalar(d).add(STAGE), 34, d * 5.2 + 3); }
  lookStack() { const L = rollLen(this.den, this.coins.length) / this.d, k = Math.max(3.1, (L + 1.1) / Math.min(this.span, 1.8) * 1.72); this.stageView([0, k * .80, k * .78], [0, .42, 0]); }
  lookRoll() { const L = rollLen(this.den) / this.d, k = Math.max(3.3, (L + 1.2) / Math.min(this.span, 1.8) * 1.6); this.stageView([.47 * k, .62 * k, .70 * k], [.12, .40, .1]); }
  lookRow() { if (this.lot?.form === "strap") return this.look(v3(0, 29, 25).add(STAGE), v3(0, .5, 1.4).add(STAGE), 34, 27); this.stageView([0, 6.2, 5.6], [0, .55, .25]); }
  // after the window changed shape
  reframe() { const p = this.phase; if (!this.ready) return; if (p === "box" && !this.box?.loose || p === "opening" && this.box || p === "taking") this.lookBox(); else if (p === "roll") this.lookRoll(); else if (p === "stack" || p === "cracking") this.lookStack(); else if (p === "row" || p === "spreading") this.lookRow(); else this.lookOver(); }

  // ================================================================ what is on the desk
  async clearLot() {
    this.box?.dispose(); this.box = null; this.paper?.dispose(); this.paper = null; this.bills?.dispose(); this.bills = null; this.strap?.dispose(); this.strap = null; this.loop?.removeFromParent(); this.loop = null; this.ri = -1; this.coins = []; this.order = []; this.kept = []; this.sack.clear(); this.lying = null; this.trayRow.clear(); this.row.group.visible = this.pile.group.visible = this.hero.mesh.visible = false; this.heroFor = null; this.phase = "idle";
  }
  // lot: { den, kind, n, profile }   n = rolls, or handfuls for loose coin; or { form: "strap", face, seed }
  // done = rolls already searched, kept = what is already in the tray
  async setLot(lot, done = [], kept = []) {
    await this.clearLot(); this.lot = lot; this.bin.visible = lot.form !== "strap"; this.done = new Set(done); this.had = new Set(kept.map(c => c.seed)); if (lot.form === "strap") return this.setStrap(lot, kept);
    const den = (this.den = lot.den), big = lot.profile.ike; this.d = big ? 3.81 : D(den); this.h = big ? .258 : H(den); const pile = { hover() {}, pick: ray => { const b = this.box, c = V.copy(b.group.position); c.y += b.h * .45; return ray.distanceSqToPoint(c) < (b.W * .46) ** 2 ? this.next() : -1; }, lid() {}, take() {}, loose: true, dispose() { this.group.removeFromParent(); } };
    if (lot.kind === "bag") { const g = await coinBag(den); g.position.set(-18, FELT, -9); g.rotation.y = rad(14); this.box = { ...pile, W: 23, Dp: 20, h: 26, group: g, bag: g.userData }; this.scene.add(g); g.add(this.sack.group); this.sack.group.visible = g.userData.bed.visible = false; if (done.length) { g.userData.open(1); this.box.h = g.userData.openH; await this.fillSack(); } }
    else if (lot.kind === "tray" || lot.kind === "reject") { const g = await tray(20, 13, 0x33353a); g.position.set(-17, FELT, -7); this.box = { ...pile, W: 22, Dp: 15, h: 3, group: g }; this.scene.add(g); if (!done.length) await this.fillTray(g); }
    else {
      this.rolls = Array.from({ length: lot.n }, (_, i) => this.rollAt(i)); this.box = lot.n === DENOMS[den].rolls ? new CoinBox(den, lot.profile.kind, lot.profile.seed) : new RollPile(den, lot.profile.kind, lot.n);
      if (this.box.low) this.box.group.position.set(-20, FELT, -8.5); else { const half = this.box.Dp / 2, w = this.box.W; this.box.group.position.set(Math.min(-30 + w / 2, 5.6 - w * .223 - w / 2), FELT, Math.min(half - 17, .8 - half - .79 * (half + .32)));     // open flaps stay clear of the spot where rolls are cracked
        this.box.group.rotation.y = rad(4); } this.scene.add(this.box.group); await this.box.fill(this.mint, this.rolls); this.box.lid(done.length ? 1 : 0); for (const i of done) this.box.take(i);
    }
    for (const c of kept) { const n = this.kept.length, k = n % 60, m = await this.trayRow.put(k, c); this.kept.push(c); m.setMatrixAt(k, this.traySlot(n, c)); m.instanceMatrix.needsUpdate = true; }
    if (done.length) await this.fillPile(this.peekRoll(done.at(-1)).coins); this.go(!done.length ? "closed" : this.next() < 0 ? "empty" : "box"); this.lookOver();
  }
  async setStrap(lot, kept) {
    this.den = "bill"; this.d = 6; this.h = .0155; const notes = (this.coins = strapOf(lot.face, lot.seed).filter(c => !this.had.has(c.seed))); this.strap = await strapModel(notes, lot.face); this.strap.position.set(-13, FELT, 2); this.strap.rotation.y = rad(9); this.scene.add(this.strap);
    this.bills = new Bills(this, notes, STAGE); this.order = []; this.sheetsReady = preload(notes); for (const c of kept) { await this.bills.stow(c, this.kept.length); this.kept.push(c); } this.go(this.done.size ? "empty" : "closed"); if (this.done.size) { this.strap.dispose(); this.strap = null; } this.lookOver();
  }
  // a roll without the coins already lying in the keeper tray (matters after a reload)
  rollAt(i) { const r = rollOf(this.lot.profile, i), left = r.coins.filter(c => !this.had.has(c.seed)); if (left.length) r.coins = left; return r; }
  peekRoll(i) { return this.box.loose ? this.rollAt(i) : this.rolls[i]; }
  get count() { const p = this.phase; return (p === "row" || p === "stack" || p === "spreading") && this.order.length ? [this.cur + 1, this.order.length] : null; }
  soft(on) { this.blur = on ? 1 : 0; if (this.film) this.film.blur = this.blur; }
  go(phase) { this.phase = phase; this.on.phase?.(phase); }
  next() { for (let i = 0; i < this.lot.n; i++) if (!this.done.has(i)) return i; return -1; }
  async openBox() {
    if (this.phase !== "closed") return; this.go("opening"); if (this.strap) return this.unband(); this.lookBox();
    if (this.box instanceof CoinBox) { this.snd?.tape(); await this.clock.tween(1.15, t => this.box.lid(t)); this.snd?.card(); }
    if (this.box.bag) { const b = this.box, f = this.fillSack(); const show = on => { this.sack.group.visible = b.bag.bed.visible = on; }; show(false); this.snd?.tear(); b.h = b.bag.openH; this.lookBox(); this.clock.wait(.8).then(() => this.snd?.pour(.5)); await this.clock.tween(1.5, t => { b.bag.open(t); show(t > .3); }, t => t); await f; }
    this.go("box");
  }
  // loose coins lying in the tray they came in
  async fillTray(g) {
    const coins = this.peekRoll(0).coins, m = await this.sack.load(this.den, coins), R = lcg(this.lot.profile.seed % 9973 + 5), s = this.d / 2, off = g.position; g.add(this.sack.group); this.sack.group.visible = true;
    this.lying = coins.map((c, i) => { const q = euler((R() - .5) * .26, R() * 6.28, (R() - .5) * .26), p = v3((R() + R() - 1) * 7, .42 + this.h * (i / 6 + 1), (R() + R() - 1) * 4); if (!c.up) q.multiply(QX180); m.setMatrixAt(i, M.compose(p, q, S.setScalar(s))); return { p: p.add(off), q }; }); m.instanceMatrix.needsUpdate = true;
  }
  // the coins you can see in the mouth of an open bag; they sink as the bag empties
  async fillSack(fresh = true) {
    const i = this.next(), part = this.done.size / this.lot.n, want = 300, sack = this.sack; const bed = this.box.bag.bed; sack.group.visible = bed.visible = i >= 0; if (i < 0) return; const m = fresh || !sack.cur ? await sack.load(this.den, this.peekRoll(i).coins.slice(0, 30), null, want) : sack.cur, R = lcg(31), top = mix(10.6, 1.6, part); S.setScalar(this.d / 2); bed.position.y = Math.max(.45, top - 1.3);
    for (let k = 0; k < want; k++) { const u = k / want, a = R() * 6.283, r = (k < 90 ? .66 + .34 * Math.sqrt(R()) : Math.sqrt(R()) * mix(1, .9, u)) * 9.95; V.set(Math.cos(a) * r * 1.03, Math.max(.5, top - 1.6 + 1.9 * u + (1 - (r / 9.95) ** 2) * 1.3 + Math.sin(a * 2 + 1) * .25), Math.sin(a) * r * .95); Q.copy(euler((R() - .5) * .75, R() * 6.28, (R() - .5) * .75)); if (R() < .5) Q.multiply(QX180); m.setMatrixAt(k, M.compose(V, Q, S)); } m.instanceMatrix.needsUpdate = true;
  }

  // slides the paper band off a strap and takes the first bill
  async unband() {
    const g = this.strap, { band, body, top } = g.userData, p0 = g.position.clone(), y0 = g.rotation.y, p1 = v3(-11.6, 0, 6.6).add(STAGE); this.lookRow(); this.snd?.paper(.5); await this.clock.tween(.7, t => { g.position.lerpVectors(p0, p1, t); g.position.y += Math.sin(t * Math.PI) * 4; g.rotation.y = mix(y0, .10, t); }); this.snd?.thud(.2); await this.sheetsReady;
    this.snd?.tear(); this.scene.attach(band); const b0 = band.position.clone(), r0 = band.rotation.y; await this.clock.tween(.75, t => { band.position.set(b0.x - 3 * t, b0.y + Math.sin(t * Math.PI) * 3.4 - (b0.y - FELT - .05) * t, b0.z - 15 * t); band.rotation.y = r0 + t * .7; band.scale.y = mix(1, .05, smooth(t * 1.4 - .4)); }); this.loop = band; body.mesh.removeFromParent(); top.group.removeFromParent();
    this.strap = null; g.removeFromParent(); this.ri = 0; this.order = this.coins.map((_, i) => i); this.cur = clamp(this.lot.at || 0, 0, this.order.length - 1); this.pos = this.cur - 1; this.flip = this.flipTo = 0; this.on.roll?.(0, { coins: this.coins }); this.go("row"); this.arrive();
  }

  // ================================================================ one roll
  async takeRoll(i) {
    if (this.phase !== "box" || i < 0 || this.done.has(i)) return; this.go("taking"); this.ri = i; const loose = this.box.loose, roll = (this.roll = this.peekRoll(i));
    this.coins = roll.coins; this.order = roll.coins.map((_, k) => k); this.cur = this.pos = this.gap = this.spread = 0; this.hero.mesh.visible = false; this.heroFor = null; this.row.group.visible = false; this.peek = new Float32Array(roll.coins.length); this.peekAt = -1; this.scatter = null;
    const load = this.row.load(this.den, roll.coins);
    if (loose) { if (this.box.bag) this.clock.wait(.35).then(() => this.box?.bag && this.fillSack(false));   // a handful dropped on the mat
      this.scatter = this.handful(); this.drop = 0; await load; this.row.group.visible = true; if (!this.box.bag) { const g = this.box.group; this.sack.group.visible = false; this.clock.tween(1.3, t => { const k = Math.sin(t * Math.PI); g.position.y = FELT + 5 * k; g.rotation.set(.5 * k, 0, -.35 * k); }, t => t); } this.lookStack(); this.snd?.pour(.7); this.phase = "stack"; await this.clock.tween(1.05, t => { this.drop = t; }, t => t); this.on.roll?.(i, roll); return this.spreadOut(0);
    }
    const g = (this.rollG = new THREE.Group()), up = this.box instanceof CoinBox, paper = (this.paper = new Wrapper(this.den, roll.kind === "mint" ? "mint" : this.lot.profile.kind, i + 1, DENOMS[this.den].roll)); g.add(paper.group); this.scene.add(g);
    const R = rollR(this.den), start = this.box.place(i, v3()).applyMatrix4(this.box.group.matrixWorld), q0 = up ? euler(0, 0, Math.PI / 2) : euler(0, this.box.group.rotation.y, 0), q1 = euler(0, -.30, 0);
    // the group's origin is under the roll's middle, so shift it to line the paper up with the one in the box
    start.sub(v3(0, R, 0).applyQuaternion(q0)); const mid = start.clone().lerp(STAGE, .5); mid.y += up ? 13 : 7; const b = v3();
    g.position.copy(start); g.quaternion.copy(q0); this.box.take(i); this.snd?.paper(.5); load.then(() => { if (this.ri === i) this.row.group.visible = true; }); this.lookRoll();
    await this.clock.tween(.95, t => { b.copy(mid).lerp(STAGE, t); g.position.copy(start).lerp(mid, t).lerp(b, t); g.quaternion.copy(q0).slerp(q1, smooth((t - .1) / .85)); }); await load; this.snd?.thud(.35); this.on.roll?.(i, roll); this.go("roll");
  }
  // rap it on the desk, split the paper, pull the paper out from under the coins
  async crack() {
    if (this.phase !== "roll") return; this.go("cracking"); this.lookStack(); const g = this.rollG, paper = this.paper;
    await this.clock.tween(.20, t => { g.position.y = FELT + 2.2 * t; }, easeOut); await this.clock.tween(.085, t => { g.position.y = FELT + 2.2 * (1 - t); }, t => t * t); this.snd?.crack(this.den); this.shake = .35;
    const q0 = g.quaternion.clone(), q1 = new THREE.Quaternion(); this.snd?.tear(); await this.clock.tween(.72, t => { paper.open(t); g.quaternion.copy(q0).slerp(q1, smooth(t * 1.3)); });
    this.go("stack"); await this.clock.tween(.5, t => { paper.group.position.set(-t * 2, 0, t * this.d * 7); }, easeIn); paper.dispose(); if (this.paper === paper) this.paper = null;
  }
  async spreadOut(at = 0) {
    if (this.phase !== "stack") return; this.cur = this.pos = clamp(at, 0, this.order.length - 1); this.go("spreading"); this.lookRow(); this.snd?.spread(this.coins.length, this.den);
    await this.clock.tween(.95, t => { this.spread = t; }, t => t); this.autoNext = 0; this.flip = this.flipTo = 0; this.go("row"); this.arrive();
  }
  handful() {
    const R = lcg((this.ri + 3) * 911 + 7), n = this.coins.length; return this.coins.map((c, i) => { const a = R() * 6.28, r = Math.sqrt(R()) * this.d * 1.9, q = euler((R() - .5) * .34, R() * 6.28, (R() - .5) * .34); if (!c.up) q.multiply(QX180); const f = this.lying?.[i], b = this.box; return { p: v3(Math.cos(a) * r * 1.25, (i / n) * this.h * 3.2 + this.h / 2 + .1 * R(), Math.sin(a) * r * .8).add(STAGE), q, t: R() * .45, f: f?.p || v3((R() - .5) * 7, b.h * .72, (R() - .5) * 7).add(b.group.position), fq: f?.q || euler(R() * 6, R() * 6, R() * 6), spin: (R() - .5) * 9 }; });
  }

  // ================================================================ thumbing
  get coin() { return this.phase === "row" ? this.coins[this.order[this.cur]] : null; }
  step(k) { const j = clamp(this.cur + k, 0, this.order.length - 1); if (this.phase !== "row" || j === this.cur) return false; this.cur = j; this.flipTo = 0; this.arrive(); return true; }
  goTo(j) { return this.step(j - this.cur); }
  arrive() { const c = this.coin; if (!c) return; this.at = this.clock.t; if (this.bills) { this.snd?.note(); return this.on.coin?.(c, this.cur, this.order.length); } this.snd?.clink(c); this.on.coin?.(c, this.cur, this.order.length); for (let k = 1; k <= 2; k++) this.hero.prefetch(this.coins[this.order[this.cur + k]]); }
  turn() { if (this.phase !== "row") return; this.flipTo = this.flipTo ? 0 : 1; this.snd?.flip(); }
  // the coin in your fingers goes into the tray
  async keep(automatic = false) {
    const c = this.coin; if (!c || this.busy) return null; this.busy = true; if (this.bills) { const n = this.kept.length; this.kept.push(c); await this.bills.keep(n); this.snd?.note(); this.on.kept?.(c); this.busy = false; if (this.order.length) this.arrive(); else this.finishRoll(); return c; } const j = this.cur, i = this.order[j], slot = this.kept.length, k = slot % 60, a = { p: v3(), q: new THREE.Quaternion(), s: v3() }, b = { p: v3(), q: new THREE.Quaternion(), s: v3() };
    if (this.heroM && this.heroFor === c) this.heroM.decompose(a.p, a.q, a.s);
    else { this.heroPose(a.p, a.q, c); a.s.setScalar(this.d / 2); }
    this.traySlot(slot, c).decompose(b.p, b.q, b.s); this.kept.push(c); this.order.splice(j, 1); this.hero.mesh.visible = false; this.heroFor = null; this.row.hide(i);
    if (j >= this.order.length) { this.cur = Math.max(0, this.order.length - 1); this.pos = this.cur + .9; } else { this.gap = 1; this.gapAt = j; } this.flip = this.flipTo = 0;
    const m = await this.trayRow.put(k, c); this.snd?.keep(c); this.on.kept?.(c);
    let preview;
    try { if (!automatic) preview = this.on.place(c, a); }
    catch (error) { console.warn('Album preview unavailable', error); }
    if (preview) {
      // Persist a completed roll immediately, even on reload during the flight.
      if (!this.order.length) this.finishRoll();
      await preview;
      m.setMatrixAt(k, this.traySlot(slot, c));
      m.instanceMatrix.needsUpdate = true;
    } else this.clock.tween(.6, t => { V.copy(a.p).lerp(b.p, t); V.y += Math.sin(t * Math.PI) * 5; m.setMatrixAt(k, M.compose(V, Q.copy(a.q).slerp(b.q, t), b.s)); m.instanceMatrix.needsUpdate = true; }).then(() => this.snd?.drop(c));
    this.busy = false;
    if (this.order.length) this.arrive(); else if (!preview) this.finishRoll(); return c;
  }
  traySlot(n, c) {
    const d = this.d * 1.04, cols = Math.floor(21 / d), rows = Math.max(1, Math.floor(12.4 / d)), per = cols * rows, k = n % per, lay = Math.floor(n / per), p = v3((k % cols - (cols - 1) / 2) * d + lay * .3, this.h / 2 + lay * this.h, (Math.floor(k / cols) - (rows - 1) / 2) * d - lay * .2).add(this.trayAt);
    Q.setFromAxisAngle(Y, Math.sin(n * 4.1) * .16); if (dateSide(c) === "r") Q.multiply(QX180); return new THREE.Matrix4().compose(p, Q, S.setScalar(this.d / 2));
  }
  // searched coins go into the tub
  async finishRoll() {
    if (this.phase !== "row" && this.phase !== "stack") return; const row = this.phase === "row", left = this.order.map(i => this.coins[i]), missed = left.filter(c => c.note ? noteKeeper(c) : keeper(c)); this.autoRate = 0;
    if (this.bills) { this.done.add(0); this.go("sweep"); this.on.rollDone?.(0, this.coins, left, missed); this.snd?.paper(1); this.lookOver(); await this.clock.tween(.9, t => { this.bills.sweep = t; }, easeIn); this.order = []; this.loop?.removeFromParent(); this.loop = null; return this.go("empty"); }
    this.sweep = this.order.map((i, j) => { const p = v3(), q = new THREE.Quaternion(); row ? this.rowPose(j - this.pos, j, p, q) : this.stackPose(i, p, q); return { i, p, q, t: Math.random() * .4 }; }); this.sweepT = 0; this.hero.mesh.visible = false; this.heroFor = null; this.done.add(this.ri); this.go("sweep"); this.on.rollDone?.(this.ri, this.coins, left, missed); this.snd?.pour(1); this.lookOver();
    const load = this.fillPile(left); await this.clock.tween(1, t => { this.sweepT = t; }, t => t); await load; this.row.group.visible = false; this.sweep = null; const more = this.next() >= 0; if (more && !this.box.loose) this.lookBox(); this.go(more ? "box" : "empty");
  }
  // quick search of one roll without taking it to the mat
  skim(i) { const r = this.peekRoll(i); this.box.take(i); this.done.add(i); return r.coins; }
  async toss(c) {
    const n = this.kept.length, k = n % 60, a = this.box.group.position.clone(), b = v3(), q = new THREE.Quaternion(), s = v3(); this.kept.push(c); this.traySlot(n, c).decompose(b, q, s); const m = await this.trayRow.put(k, c); this.snd?.keep(c);
    this.clock.tween(.55, t => { V.copy(a).setY(a.y + this.box.h).lerp(b, t); V.y += Math.sin(t * Math.PI) * 9; m.setMatrixAt(k, M.compose(V, Q.copy(q).multiply(Q2.setFromAxisAngle(X, (1 - t) * 9)), s)); m.instanceMatrix.needsUpdate = true; }).then(() => this.snd?.drop(c));
  }
  async restock() { if (this.done.size) await this.fillPile(this.peekRoll([...this.done].at(-1)).coins); this.snd?.pour(.8); this.lookOver(); this.go(this.next() < 0 ? "empty" : "box"); }
  async fillPile(left) {
    if (!left.length) return; const part = this.done.size / this.lot.n, want = Math.min(320, Math.round(part ** .8 * 296) + 24), m = await this.pile.load(this.den, left.slice(0, 40), null, want), R = lcg(99), high = 1.2 + 4.6 * part; this.pile.group.visible = true; S.setScalar(this.d / 2);
    for (let k = 0; k < want; k++) { const u = (R() - .5) * 2, v = (R() - .5) * 2, e = Math.max(0, 1 - .42 * (u * u + v * v)); V.set(u * 10.8, high * e * (.35 + .65 * k / want) + .2 + R() * .15, v * 7.4).applyAxisAngle(Y, rad(-8)).add(this.binAt); Q.copy(euler((R() - .5) * .7, R() * 6.28, (R() - .5) * .7)); if (R() < .5) Q.multiply(QX180); m.setMatrixAt(k, M.compose(V, Q, S)); } m.instanceMatrix.needsUpdate = true;
  }

  // ================================================================ poses
  // k = places from the middle; from |k| = 1 outward the coins lie shingled on the mat
  rowPose(k, j, p, q) {
    const d = this.d, side = k < 0 ? -1 : 1, a = Math.max(1, Math.abs(k)), gap = .30 * d, end = side < 0 ? j === 0 : j === this.order.length - 1, th = end ? 0 : Math.asin(Math.min(.6, this.h / gap)), c = this.coins[this.order[j]];
    p.set(side * (1.04 * d + (a - 1) * gap), Math.sin(th) * d / 2 + this.h / 2 * Math.cos(th) + .01, 1.34 * d).add(STAGE); q.setFromAxisAngle(Z, side * th).multiply(Q2.setFromAxisAngle(Y, c.rot)); if (!c.up) q.multiply(QX180);
  }
  stackPose(i, p, q) {
    const c = this.coins[i]; if (this.scatter) { const s = this.scatter[i], t = clamp((this.drop - s.t) / .55), k = Math.sin(t * Math.PI); p.copy(s.f).lerp(s.p, t * (.6 + .4 * t)); p.y += k * 6; q.copy(s.fq).slerp(s.q, t); if (t < 1) q.multiply(Q2.setFromAxisAngle(X, k * s.spin)); return; }
    const g = this.rollG; p.set((i - (this.coins.length - 1) / 2) * this.h, rollR(this.den), 0).applyQuaternion(g.quaternion).add(g.position); q.copy(g.quaternion).multiply(LYING).multiply(Q2.setFromAxisAngle(Y, c.rot)); if (!c.up) q.multiply(QX180); p.y += this.peek[i] * this.d * .36;
  }
  heroPose(p, q, c) {
    const d = this.d, cam = this.cam, wide = this.aspect() > 1.15, dist = (wide ? mix(3.4, 2.15, this.zoom) : mix(2.5, 1.86, this.zoom)) * d, t = this.clock.t, still = 1 - Math.min(1, this.tiltTo.length() * 4);
    p.set(wide ? -.02 * dist : 0, (wide ? .040 : mix(.06, .10, this.zoom)) * dist, -dist).applyQuaternion(cam.quaternion).add(cam.position);
    q.copy(cam.quaternion).multiply(Q2.setFromAxisAngle(Y, this.tilt.x + Math.sin(t * .55) * .05 * still)).multiply(Q2.setFromAxisAngle(X, this.tilt.y - .26 + Math.sin(t * .73 + 1) * .045 * still + Math.PI / 2 + (dateSide(c) === "r" ? Math.PI : 0) + this.flip * Math.PI));
  }

  // ================================================================ every frame
  update(dt) {
    if (!this.ready) return; this.moveCamera(dt); const ease = r => 1 - Math.exp(-dt * r);
    this.tilt.lerp(this.tiltTo, ease(12)); if (!this.dragging) this.tiltTo.multiplyScalar(Math.exp(-dt * 2.2)); this.flip += (this.flipTo - this.flip) * ease(9); this.zoom += (this.zoomTo - this.zoom) * ease(8); this.gap *= Math.exp(-dt * 11); if (this.gap < .002) this.gap = 0;
    if (this.autoRate && this.phase === "row" && !this.on.uiBusy()) this.riffle(dt);
    if (this.box) this.box.hover(this.phase === "box" ? this.pick() : -1, dt);
    if (this.peek) { const h = this.phase === "stack" && !this.scatter ? this.pickStack() : -1; for (let i = 0; i < this.peek.length; i++) this.peek[i] += ((h < 0 ? 0 : Math.max(0, 1 - Math.abs(i - h) * .45)) - this.peek[i]) * ease(13); if (h !== this.peekAt) { this.peekAt = h; this.on.peek?.(h); } }
    this.layout(dt);
  }
  // the coins go by on their own until something worth stopping for turns up
  async riffle(dt) {
    if (this.busy || (this.autoNext -= dt) > 0) return;
    this.autoNext = Math.max(0, this.autoNext + 1 / this.autoRate);
    let advanced;
    if (this.on.autoKeep?.(this.coin)) {
      advanced = this.cur + 1 < this.order.length;
      await this.keep(true);
      if (!this.autoRate || this.phase !== 'row') return;
    } else {
      advanced = this.step(this.autoDir);
    }
    if (!advanced) {
      this.autoRate = 0;
      this.on.autoEnd?.();
    } else if (this.on.auto?.(this.coin)) {
      this.autoRate = 0;
      this.on.autoStop?.();
    }
  }
  moveCamera(dt) {
    const c = this.cam, v = this.view, w = this.now, k = 1 - Math.exp(-dt * this.stiff), a = this.aspect(); w.p.lerp(v.p, k); w.l.lerp(v.l, k); w.f += (v.f - w.f) * k; w.e += (v.e - w.e) * k;
    const fov = a < 1.2 ? 2 * Math.atan(Math.tan(rad(w.f / 2)) * Math.min(2.1, 1.2 / a)) * 180 / Math.PI : w.f; c.position.copy(w.p); if (this.shake > .002) { c.position.y += Math.sin(this.clock.t * 90) * this.shake * .12; this.shake *= Math.exp(-dt * 9); } c.lookAt(w.l); if (c.fov !== fov || c.aspect !== a) { c.fov = fov; c.aspect = a; c.updateProjectionMatrix(); } c.updateMatrixWorld();
    const key = this.key, e = w.e, d = key.position.distanceTo(key.target.position); key.target.position.copy(w.l).setY(Math.max(0, w.l.y * .3)); key.shadow.focus = Math.min(1, Math.atan(e / d) / key.angle); key.shadow.normalBias = .0035 * e / 10;
    this.focus = { sharp: w.p.distanceTo(w.l) * 1.12, soft: w.p.distanceTo(w.l) * 2.4 + 10 };
  }
  layout(dt) {
    if (this.bills) { if (this.order.length) this.bills.layout(dt); return; } wheat.hideNearRow(this.row);
    const m = this.row.cur, ph = this.phase, n = this.order.length, s = this.d / 2; if (!m || !this.row.group.visible) return; const put = (i, p, q, k) => m.setMatrixAt(i, M.compose(p, q, S.setScalar(k))); m.instanceMatrix.needsUpdate = true;
    if (ph === "sweep") { for (const o of this.sweep || []) { const t = clamp((this.sweepT - o.t) / .6), b = this.binAt; V.copy(o.p).lerp(V2.set(b.x + Math.sin(o.i * 7) * 7, 4, b.z + Math.cos(o.i * 5) * 5), easeIO(t)); V.y += Math.sin(t * Math.PI) * 9; put(o.i, V, Q.copy(o.q).multiply(Q2.setFromAxisAngle(X, t * (5 + o.i % 4))), t >= 1 ? 1e-4 : s); } return; }
    const p = v3(), q = new THREE.Quaternion(), hp = v3(), hq = new THREE.Quaternion(), row = ph === "row"; let front = -1;
    if (row && n) {
      this.pos += (this.cur - this.pos) * (1 - Math.exp(-dt * (this.autoRate > 8 ? 30 : 15))); if (Math.abs(this.pos - this.cur) < .0008) this.pos = this.cur;
      front = this.order[clamp(Math.round(this.pos), 0, n - 1)]; const c = this.coins[front]; if (this.heroFor !== c && this.clock.t - this.at > (this.autoRate ? .05 : .012)) { this.heroFor = c; this.hero.set(c).catch(() => {}); }
    } else this.hero.mesh.visible = false;
    for (let j = 0; j < n; j++) {
      const i = this.order[j], c = this.coins[i]; let size = s;
      if (row) {
        const k = j - this.pos + (this.gap && j >= this.gapAt ? this.gap : 0); this.rowPose(k, j, p, q);
        if (Math.abs(k) < 1) {                       // on its way to or from your fingers
          const t = smooth(1 - Math.abs(k)); this.heroPose(hp, hq, c); p.lerp(hp, t); p.y += Math.sin(t * Math.PI) * this.d * .22; q.slerp(hq, t);
          if (i === front) { (this.heroM ||= new THREE.Matrix4()).compose(p, q, S.setScalar(s)); if (this.hero.coin === c && this.hero.mesh.visible) { const h = this.hero.mesh; h.position.copy(p); h.quaternion.copy(q); h.scale.setScalar(s); size = 1e-4; } }
        }
      } else {
        this.stackPose(i, p, q);
        if (ph === "spreading") { const t = smooth((this.spread - Math.min(.45, Math.abs(j - this.cur) * .012)) / .55); if (j === this.cur) this.heroPose(hp, hq, c); else this.rowPose(j - this.cur, j, hp, hq); p.lerp(hp, t); p.y += Math.sin(t * Math.PI) * this.d * .8; q.slerp(hq, t); }
      }
      put(i, p, q, size);
    }
    if (row && n && this.den === "cent") wheat.nearby(this, m, s);
  }

  // ================================================================ pointer
  get outside() { return Math.abs(this.mouse.x) > 1.2; }
  cast() { this.ray.setFromCamera(this.mouse, this.cam); return this.ray.ray; }
  onMat(y) { const r = this.cast(), k = (STAGE.y + y - r.origin.y) / r.direction.y; return k > 0 ? V.copy(r.direction).multiplyScalar(k).add(r.origin).sub(STAGE) : V.set(999, 0, 999); }
  pick() { return this.outside || !this.box ? -1 : this.box.pick(this.cast()); }
  hot() { if (this.outside) return false; const p = this.phase; return p === "closed" || p === "roll" ? true : p === "box" ? this.pick() >= 0 : p === "stack" ? this.pickStack() >= 0 : p === "row" ? this.overHero() || this.pickRow() >= 0 : false; }
  pickStack() { if (this.outside) return -1; const p = this.onMat(this.d * .55); if (Math.abs(p.z) > this.d * .9) return -1; const n = this.coins.length, i = Math.round(p.x / this.h + (n - 1) / 2); return i >= 0 && i < n ? i : -1; }
  // which place in the row is under the pointer
  pickRow() { if (this.bills) { const k = this.bills.pilePick(this.onMat(1)), j = this.cur + k; return k && j >= 0 && j < this.order.length ? j : -1; } const d = this.d, p = this.onMat(.1), a = Math.abs(p.x); if (Math.abs(p.z - 1.34 * d) > d * .62 || a < d * .5) return -1; const o = Math.max(1, Math.round(1 + (a - 1.04 * d + .35 * d) / (.30 * d))), j = this.cur + (p.x > 0 ? o : -o); return j >= 0 && j < this.order.length ? j : -1; }
  overHero() { if (this.phase !== "row") return false; if (this.bills) return !this.outside && !!this.bills.over(this.cast()); if (!this.heroM) return false; V.setFromMatrixPosition(this.heroM); const e = this.d / 2 / (Math.tan(rad(this.cam.fov / 2)) * V.distanceTo(this.cam.position)); V.project(this.cam); return Math.hypot((V.x - this.mouse.x) * this.aspect(), V.y - this.mouse.y) < e; }
  render() { if (!this.film) { this.film = new Film(this.r); this.film.blur = this.blur; } this.film.render(this.scene, this.cam, { ...this.focus, amount: .011, vignette: .62 }); }
}
