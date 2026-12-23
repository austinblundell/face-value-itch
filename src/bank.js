// The bank: a teller window in an old lobby. Units are centimetres.
import * as THREE from "three";
import { texture, backdrop, model, panorama, roomEnv, glow, canvas, canvasTex, paperGrain, bumpToNormal, lcg, contact, rad, mix, clamp, smooth, easeIO, easeOut, RoundedBoxGeometry } from "./gfx.js";
import { CoinBox, RollPile, coinBag, tray, D, H, QX180 } from "./props.js";
import { CoinRow } from "./coins.js";
import { DENOMS, rollOf } from "./odds.js";
import { strapOf } from "./cash.js";
import { strapModel } from "./notes.js";

export const BANK = "Prairie & Main Savings Bank";

function granite() {
  const c = canvas(1024, 1024, (g, n) => {
    const R = lcg(11); g.fillStyle = "#2c3036"; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 26000; i++) { const x = R() * n, y = R() * n, r = .8 + 4.2 * R() ** 3, k = R(); g.fillStyle = k < .45 ? `rgba(12,13,15,${.3 + .5 * R()})` : k < .8 ? `rgba(86,90,96,${.12 + .4 * R()})` : k < .95 ? `rgba(150,140,124,${.1 + .35 * R()})` : `rgba(205,206,204,${.15 + .45 * R()})`; g.beginPath(); g.ellipse(x, y, r, r * (.4 + .6 * R()), R() * 3.14, 0, 6.3); g.fill(); }
  });
  return canvasTex(c, { repeat: [5, 1.1] });
}
function sign(lines, { w = 900, h = 300, bg = "#1c2430", fg = "#e9dfc6", sub = "#c9bd9e" } = {}) {
  return canvasTex(canvas(w, h, g => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = sub; g.lineWidth = 4; g.strokeRect(16, 16, w - 32, h - 32); g.textAlign = "center"; g.textBaseline = "middle"; lines.forEach(([t, size, y, font = "Georgia, serif", c = fg, sp = "0px"]) => { g.font = `${size}px ${font}`; g.letterSpacing = sp; g.fillStyle = c; g.fillText(t, w / 2, y); }); }));
}

// counter edge, pale stone floor and the windows shining on it
const bankFloor = c => { c.fillStyle = "#a89c88"; c.fillRect(-9, -9, 18, 18); c.fillStyle = "#191a1c"; c.fillRect(-9, -4, 18, 4.35); glow(c, 1.4, 2.0, 1.3, "255,252,244,1", .7); glow(c, -1.6, 2.6, 1.4, "255,252,244,.9", .6); glow(c, .2, 1.5, .7, "30,26,22,.75", .8); glow(c, 3.2, 2.4, 1, "40,34,28,.7", .7); };

export class Bank {
  constructor(renderer, clock, dialogue) { this.dialogue = dialogue; this.r = renderer; this.clock = clock; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(34, 16 / 9, 5, 2000); this.eye = new THREE.Vector3(0, 160, 122); this.look = new THREE.Vector3(0, 134, -20); this.sway = 0; this.item = null; this.mouse = new THREE.Vector2(); }
  async init() {
    const s = this.scene, [pano, back, pd, pn] = await Promise.all([panorama("lobby"), texture("backdrop", { srgb: true }), texture("panel_d", { srgb: true, repeat: [3, 1] }), texture("panel_n", { repeat: [3, 1] })]);
    s.environment = roomEnv(this.r, pano, { gain: .95, yaw: rad(200), floor: { gain: 1.1, paint: bankFloor }, panels: [[9, 5, -9, 6, 4, [2.6, 2.8, 3.1]], [5, 3, 5, 8, 5, [1.6, 1.4, 1.15]], [4, 1, .6, 3.6, -8.2, [.42, .38, .32]]] }); s.environmentIntensity = 1.05;
    const bg = backdrop(1100, 1100 * 1060 / 1600, back); bg.material.toneMapped = false; bg.position.set(-78, 172, -420); s.add(bg); this.bg = bg;
    // counter
    const top = new THREE.Mesh(new RoundedBoxGeometry(420, 4, 66, 3, .8), new THREE.MeshStandardMaterial({ map: granite(), roughness: .16, metalness: 0, envMapIntensity: 1.5 })); top.position.set(0, 102, 2); top.receiveShadow = true; s.add(top);
    const front = new THREE.Mesh(new THREE.BoxGeometry(420, 100, 3), new THREE.MeshStandardMaterial({ map: pd, normalMap: pn, color: 0x8a6a52, roughness: .42 })); front.position.set(0, 50, 30); s.add(front);
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 420, 24), new THREE.MeshStandardMaterial({ color: 0xc9a04e, metalness: 1, roughness: .24 })); rail.rotation.z = Math.PI / 2; rail.position.set(0, 98.4, 34.4); s.add(rail);
    // name plate and desk sign
    const brass = new THREE.MeshStandardMaterial({ color: 0xb98d3e, metalness: 1, roughness: .3 });
    const plate = new THREE.Group(), face = new THREE.Mesh(new THREE.PlaneGeometry(19, 4.6), new THREE.MeshStandardMaterial({ map: sign([["MARLENE", 120, 112, "Georgia, serif", "#2a1c08", "14px"], ["TELLER 3", 56, 220, "Georgia, serif", "#3a2a12", "10px"]], { w: 1100, h: 270, bg: "#c59d52", sub: "#8c6a2c" }), roughness: .35, metalness: .55 })); face.rotation.x = -rad(24); face.position.set(0, 3.5, .35); const base = new THREE.Mesh(new RoundedBoxGeometry(21, 1.2, 5, 2, .4), new THREE.MeshStandardMaterial({ color: 0x24150c, roughness: .4 })); base.position.y = .6; const back2 = new THREE.Mesh(new THREE.BoxGeometry(19.6, 5.2, .5), brass); back2.rotation.x = -rad(24); back2.position.set(0, 3.4, 0); plate.add(face, base, back2); plate.position.set(-31, 104, -6); plate.rotation.y = rad(15); plate.traverse(o => o.castShadow = true); s.add(plate, Object.assign(contact(21, 5, { spread: 1.5 }), {})); s.children.at(-1).position.set(-31, 104.03, -6); s.children.at(-1).rotation.z = rad(15);
    const tent = new THREE.Mesh(new THREE.PlaneGeometry(15, 10.5), new THREE.MeshStandardMaterial({ map: sign([["COIN & CURRENCY", 66, 92, "Georgia, serif", "#7b2a1e", "4px"], ["Boxes, rolls, bags and straps", 44, 180, "Georgia, serif", "#333"], ["Halves and dollars by order", 44, 244, "Georgia, serif", "#333"], ["Delivery Thursdays", 44, 308, "Georgia, serif", "#333"]], { w: 800, h: 400, bg: "#f4efe2", sub: "#7b2a1e" }), roughness: .6, side: THREE.DoubleSide })); tent.rotation.set(-rad(16), -rad(20), 0, "YXZ"); tent.position.set(43, 109, -10); tent.castShadow = true; s.add(tent); const tb = contact(15, 4, { spread: 2, opacity: .5 }); tb.position.set(43, 104.03, -11); tb.rotation.z = -rad(20); s.add(tb);
    // pen on a chain
    const penMat = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: .3 }), pen = new THREE.Mesh(new THREE.CylinderGeometry(.45, .3, 13, 16), penMat); pen.rotation.set(rad(90), 0, rad(58)); pen.position.set(27, 104.5, 3); pen.castShadow = true; s.add(pen); const foot = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3, 1.2, 32), brass); foot.position.set(38, 104.6, -2); foot.castShadow = true; s.add(foot);
    const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push(new THREE.Vector3(mix(37, 32.5, t) + Math.sin(t * 9) * 1.2, 104.25, mix(-2, 6.3, t) + Math.sin(t * 6) * 1.6)); } const cc = new THREE.CatmullRomCurve3(pts), bead = new THREE.InstancedMesh(new THREE.SphereGeometry(.17, 10, 8), brass, 64), M = new THREE.Matrix4(); for (let i = 0; i < 64; i++) { const p = cc.getPointAt(i / 63); M.makeTranslation(p.x, p.y, p.z); bead.setMatrixAt(i, M); } s.add(bead);
    // light: tall windows on the left, warm ceiling lamps
    const sun = new THREE.DirectionalLight(0xe6edff, 1.35); sun.position.set(-130, 235, 150); sun.target.position.set(0, 130, -40); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 80, bottom: -80, near: 20, far: 500 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .4; sun.shadow.radius = 5; s.add(sun, sun.target);
    s.add(new THREE.HemisphereLight(0xfff4e6, 0x8a6f58, .9)); const warm = new THREE.DirectionalLight(0xffe2bd, 1.15); warm.position.set(110, 215, 190); s.add(warm); const rim = new THREE.DirectionalLight(0xfff3da, 1.6); rim.position.set(-120, 365, -250); rim.target.position.set(0, 150, -50); s.add(rim, rim.target);
    await this.teller(); this.ready = true; return this;
  }
  async teller() {
    const T = (k, o) => texture(k, { flip: true, ...o }), [g, hc, hn, bc, bn, op] = await Promise.all([model("teller"), T("f015_head_color", { srgb: true }), T("f015_head_normal"), T("f015_body_color", { srgb: true }), T("f015_body_normal"), T("f015_opacity_color", { srgb: true })]);
    const skin = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n{ vec3 a=diffuseColor.rgb; float sk=smoothstep(.02,.18,a.r-a.b)*smoothstep(.18,.5,a.r); reflectedLight.directDiffuse=mix(reflectedLight.directDiffuse,reflectedLight.directDiffuse*vec3(1.04,.985,.96)+a*vec3(.07,.026,.016)*(.35+.65*saturate(1.-abs(dot(normal,normalize(vViewPosition))))),sk*.8); }`); }; return m; };
    const mats = { head: skin(new THREE.MeshStandardMaterial({ map: hc, normalMap: hn, normalScale: new THREE.Vector2(.8, .8), roughness: .56 })), body: new THREE.MeshStandardMaterial({ map: bc, normalMap: bn, roughness: .78 }), opacity: new THREE.MeshStandardMaterial({ map: op, transparent: true, alphaTest: .06, roughness: .55, side: THREE.DoubleSide, depthWrite: false }), glasses: new THREE.MeshPhysicalMaterial({ color: 0x1a1412, roughness: .2, metalness: .1 }) };
    this.faces = []; g.traverse(o => { if (o.isSkinnedMesh || o.isMesh) { const n = Object.keys(mats).find(k => o.name.startsWith(k)); if (n) { o.material = mats[n]; } o.frustumCulled = false; if (n === "opacity") o.castShadow = false; if (n === "glasses") o.visible = false; if (o.morphTargetInfluences) this.faces.push(o); } if (o.isBone) (this.bones ||= {})[o.name] = o; });
    g.position.set(0, 0, -66); this.scene.add(g); this.body = g; this.mix = new THREE.AnimationMixer(g); this.acts = {}; for (const c of g.animations) this.acts[c.name] = this.mix.clipAction(c); this.play("idle", 0); this.blink = 2; this.talkT = 0; this.mouth = {};
  }
  clearCounter() { this.goods?.dispose?.(); this.goods?.group.removeFromParent(); this.goods = null; }
  // what you asked for comes across the counter. lot as the desk takes it
  async setOnCounter(lot, mint, sound) {
    this.clearCounter(); const g = new THREE.Group(), o = (this.goods = { group: g }); let w = 16, d = 12;
    if (lot.form === "strap") { const s = await strapModel(strapOf(lot.face, lot.seed).slice(0, 1), lot.face); g.add(s); o.dispose = () => s.dispose(); d = 7; }
    else if (lot.kind === "bag") { g.add(await coinBag(lot.den)); w = 20; d = 18; }
    else if (lot.kind === "tray" || lot.kind === "reject") {
      const t = await tray(20, 13, 0x33353a), coins = rollOf(lot.profile, 0).coins, row = new CoinRow(mint, 48, 128), m = await row.load(lot.den, coins), R = lcg(lot.profile.seed % 9973 + 5), big = lot.profile.ike, s = (big ? 3.81 : D(lot.den)) / 2, th = big ? .258 : H(lot.den), M = new THREE.Matrix4(), q = new THREE.Quaternion();
      coins.forEach((c, i) => { q.setFromEuler(new THREE.Euler((R() - .5) * .3, R() * 6.28, (R() - .5) * .3)); if (!c.up) q.multiply(QX180); m.setMatrixAt(i, M.compose(new THREE.Vector3((R() + R() - 1) * 7, .5 + th * (i / 5 + 1), (R() + R() - 1) * 4), q, new THREE.Vector3(s, s, s))); }); m.instanceMatrix.needsUpdate = true; g.add(t, row.group); o.dispose = () => row.dispose(); w = 21; d = 15;
    } else if (lot.n === DENOMS[lot.den].rolls) { const b = new CoinBox(lot.den, lot.profile.kind, lot.profile.seed); g.add(b.group); o.dispose = () => b.dispose(); w = b.W; d = b.Dp; }
    else { const b = new RollPile(lot.den, lot.profile.kind, lot.n); await b.fill(mint, Array.from({ length: lot.n }, (_, i) => rollOf(lot.profile, i))); g.add(b.group); o.dispose = () => b.dispose(); w = b.W; d = b.Dp; }
    if (this.goods !== o) { o.dispose?.(); return; } g.traverse(x => { if (x.isMesh) x.castShadow = true; }); const a = this.r.domElement.width / this.r.domElement.height, z = 5 - d / 2, x = a > 1.25 ? 2 : 0; this.scene.add(g);
    const from = new THREE.Vector3(x - 5, 104, -24 - d / 2), to = new THREE.Vector3(x, 104, z); sound?.slide(); await this.clock.tween(1.25, t => { g.position.lerpVectors(from, to, t); g.rotation.y = rad(mix(-22, -7, t)); }, easeOut);
  }
  play(name, fade = .35, once = false) { const a = this.acts[name]; if (!a || this.cur === a && !once) return; a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = once; a.fadeIn(fade).play(); if (this.cur && this.cur !== a) this.cur.fadeOut(fade); this.cur = a; }
  // speaks for a while: body language plus mouth shapes taken from the letters of the line
  say(text, gesture) { this.dialogue.play("el06", text, this); this.line = text.toLowerCase(); this.talkT = 0; this.talkD = Math.min(6, .5 + text.length * .052); if (gesture) { this.play(gesture, .3, gesture !== "talk"); } else this.play("talk", .4); }
  hush() { this.talkD = 0; this.play("idle", .6); }
  update(dt, t) {
    if (!this.mix) return; this.mix.update(dt); const voice = this.dialogue.sample(this), want = { blinkL: 0, blinkR: 0, smileL: .9, smileR: .86, aa: 0, e: 0, o: 0, pp: 0, ff: 0, ss: 0, brow: 0 };
    this.blink -= dt; if (this.blink < 0) { if (this.blink < -.16) this.blink = 2 + Math.random() * 3.4; else want.blinkL = want.blinkR = Math.sin(clamp(-this.blink / .16) * Math.PI); }
    if (this.talkD > 0) { this.talkT = voice?.elapsed ?? (this.talkT + dt); if (this.talkT > this.talkD) this.hush(); else { const i = this.talkT / .052, c = this.line[i | 0] || " ", v = voice?.shape ?? { a: "aa", i: "e", e: "e", o: "o", u: "o", w: "o", b: "pp", p: "pp", m: "pp", f: "ff", v: "ff", s: "ss", z: "ss", c: "ss", t: "ss", d: "ss", n: "e", l: "e", r: "o", y: "e", h: "aa", k: "aa", g: "aa" }[c]; if (v) want[v] = .75; want.smileL = want.smileR = .5; want.brow = Math.max(0, .16 * Math.sin(t * 2.3)); } }
    for (const f of this.faces) for (const k in want) { const i = f.morphTargetDictionary?.[k]; if (i === undefined) continue; const q = k.startsWith("blink") ? 1 : 1 - Math.exp(-dt * 16); f.morphTargetInfluences[i] += (want[k] - f.morphTargetInfluences[i]) * q; }
    // eyes and head meet yours
    const h = this.bones?.Bip01_Head; if (h) { this.headY = mix(this.headY || 0, this.mouse.x * .05, 1 - Math.exp(-dt * 3)); }
    const c = this.cam, a = this.r.domElement.width / this.r.domElement.height, portrait = clamp((1.25 - a) / .7); c.position.copy(this.eye); c.position.x += this.mouse.x * 3 + Math.sin(t * .5) * .35; c.position.y += -this.mouse.y * 1.5 + Math.sin(t * .83) * .25; c.position.z += portrait * 26; c.lookAt(this.look.x + this.shift(a), this.look.y - portrait * 6, this.look.z);
  }
  shift(a) { return a > 1.25 ? 13 : 0; }          // leaves room for the slip on wide screens
  render() { const s = this.r.domElement; this.cam.aspect = s.width / s.height; this.cam.updateProjectionMatrix(); this.r.render(this.scene, this.cam); }
}
