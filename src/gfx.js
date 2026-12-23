// Shared rendering helpers: textures, models, room lighting, printed paper and other procedural surfaces.
import * as THREE from "three";
import { GLTFLoader } from "jsm/loaders/GLTFLoader.js";
import { HDRLoader } from "jsm/loaders/HDRLoader.js";
import { RoundedBoxGeometry } from "jsm/geometries/RoundedBoxGeometry.js";
import { blob, bitmap } from "./assets.js";
// pictures inside a model load through <img>: some hosts refuse to fetch blob: addresses, which is how the loader would do it
const models = new GLTFLoader().register(p => { p.textureLoader = new THREE.TextureLoader(p.options.manager); return { name: "pictures" }; });
export { RoundedBoxGeometry };

export const rad = d => d * Math.PI / 180, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const easeOut = t => 1 - (1 - t) ** 3, easeIn = t => t * t * t, easeIO = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

export function makeRenderer() {
  const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" }); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; return r;
}
export async function texture(key, { srgb = false, repeat, flip = true, aniso = 8 } = {}) {
  const t = new THREE.Texture(await bitmap(key, flip ? { imageOrientation: "flipY" } : undefined)); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } t.needsUpdate = true; return t;
}
// a photo backdrop that repeats mirrored past its sides, so very wide windows never see an edge
export function backdrop(w, h, map) {
  const g = new THREE.PlaneGeometry(w * 3, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 3 - 1); map.wrapS = THREE.MirroredRepeatWrapping; return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map }));
}
export async function model(key, { scale = 1, shadow = true } = {}) {
  const g = await models.parseAsync(await (await blob(key)).arrayBuffer(), ""); g.scene.scale.setScalar(scale); if (shadow) g.scene.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); g.scene.animations = g.animations; return g.scene;
}
export async function panorama(key) {
  const d = new HDRLoader().parse(await (await blob(key)).arrayBuffer()), t = new THREE.DataTexture(d.data, d.width, d.height, THREE.RGBAFormat, d.type); t.minFilter = t.magFilter = THREE.LinearFilter; t.flipY = true; t.colorSpace = THREE.LinearSRGBColorSpace; t.needsUpdate = true; return t;
}
// room reflections: a photographed room (dimmed and tinted) plus soft light panels. panels: [w, h, x, y, z, [r, g, b]]
export function glow(c, x, y, r, col, sx = 1) { c.save(); c.translate(x, y); c.scale(sx, 1); const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, `rgba(${col})`); g.addColorStop(1, `rgba(${col.replace(/[^,]*$/, "0")})`); c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore(); }
export function roomEnv(renderer, pano, { gain = 1, tint = [1, 1, 1], yaw = 0, panels = [], floor, blur = .012 } = {}) {
  const s = new THREE.Scene(), b = new THREE.Mesh(new THREE.SphereGeometry(40, 48, 32), new THREE.MeshBasicMaterial({ map: pano, side: THREE.BackSide, color: new THREE.Color(gain * tint[0], gain * tint[1], gain * tint[2]) })); b.rotation.y = yaw; b.scale.x = -1; b.material.side = THREE.FrontSide; s.add(b);
  for (const [w, h, x, y, z, c, at] of panels) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(...(at || [0, 0, 0])); s.add(m); }
  // what lies below: x to the right, y towards you, a table top about as big as it would look from the coin
  if (floor) { const m = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.MeshBasicMaterial({ map: canvasTex(canvas(720, 720, c => { c.setTransform(40, 0, 0, 40, 360, 360); floor.paint(c); })), color: new THREE.Color().setScalar(floor.gain) })); m.rotation.x = -Math.PI / 2; m.position.y = -.9; s.add(m); }
  const g = new THREE.PMREMGenerator(renderer), rt = g.fromScene(s, blur, .1, 100); g.dispose(); s.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); return rt.texture;
}
// ---------------------------------------------------------------- camera film: depth of field, vignette, a little grain, tone mapping
export class Film {
  constructor(renderer) {
    this.r = renderer; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.blur = 1;
    const u = (this.u = { tC: { value: this.rt.texture }, tZ: { value: this.rt.depthTexture }, uPx: { value: new THREE.Vector2() }, uClip: { value: new THREE.Vector2() }, uDof: { value: new THREE.Vector4() }, uT: { value: 0 }, uVig: { value: .5 } });
    this.mat = new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: "varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: /* glsl */`
      varying vec2 v; uniform sampler2D tC,tZ; uniform vec2 uPx,uClip; uniform vec4 uDof; uniform float uT,uVig;
      float depth(vec2 p){ float d=texture2D(tZ,p).x; return uClip.x*uClip.y/(uClip.y-d*(uClip.y-uClip.x)); }
      float coc(float z){ return uDof.z*smoothstep(uDof.x,uDof.y,z); }        // sharp up to x, fully soft from y on
      void main(){ vec3 c=texture2D(tC,v).rgb; float z=depth(v),r0=coc(z),n=1.; if(r0>.6){ float rad=1.2,a=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*.9; for(int i=0;i<110;i++){ if(rad>r0*1.15)break; vec2 p=v+vec2(cos(a),sin(a))*uPx*rad; vec3 s=texture2D(tC,p).rgb; float zs=depth(p),q=coc(zs); if(zs>z)q=min(q,r0*2.); c+=mix(c/n,min(s,vec3(6.)),smoothstep(rad-.6,rad+.6,q)); n+=1.; a+=2.39996; rad+=uDof.w/rad; } c/=n; }
        vec2 e=(v-.5)*vec2(1.06,1.); c*=mix(1.,smoothstep(1.02,.22,length(e)),uVig); c*=1.+(fract(sin(dot(gl_FragCoord.xy+uT,vec2(39.346,11.135)))*51943.317)-.5)*.022; gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const q = new THREE.Mesh(g, this.mat); q.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(q); this.cam = new THREE.Camera();
  }
  // sharp = distance that is still in focus, soft = distance from which the blur is full, amount = blur radius as a share of the picture height
  render(scene, cam, { sharp = 1e3, soft = 2e3, amount = 0, vignette = .5 } = {}) {
    const c = this.r.domElement, w = c.width, h = c.height, u = this.u; if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h); u.uPx.value.set(1 / w, 1 / h); u.uClip.value.set(cam.near, cam.far); const R = Math.min(16, amount * h) * this.blur; u.uDof.value.set(sharp, soft, R, Math.max(.6, R * R / 190)); u.uVig.value = vignette; u.uT.value = (u.uT.value + 7.31) % 977;
    this.r.setRenderTarget(this.rt); this.r.render(scene, cam); this.r.setRenderTarget(null); this.r.render(this.scene, this.cam);
  }
}
// ---------------------------------------------------------------- canvas textures
export function canvas(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); return c; }
export function canvasTex(c, { srgb = true, repeat, aniso = 8 } = {}) { const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } return t; }
export function lcg(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
// fibres, flecks and slight unevenness over whatever is on the canvas
export function paperGrain(g, w, h, { seed = 5, amt = .06, fibres = 900, dark = .10 } = {}) {
  const R = lcg(seed); const d = g.getImageData(0, 0, w, h), p = d.data, q = 16, gw = Math.ceil(w / q) + 2, gh = Math.ceil(h / q) + 2, n = Float32Array.from({ length: gw * gh }, () => R() - .5);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const fx = x / q, fy = y / q, ix = fx | 0, iy = fy | 0, u = fx - ix, v = fy - iy, a = n[iy * gw + ix] * (1 - u) + n[iy * gw + ix + 1] * u, b = n[(iy + 1) * gw + ix] * (1 - u) + n[(iy + 1) * gw + ix + 1] * u, k = 1 + (a * (1 - v) + b * v) * amt + (R() - .5) * amt * 1.2, i = (y * w + x) * 4; p[i] *= k; p[i + 1] *= k; p[i + 2] *= k; }
  g.putImageData(d, 0, 0); for (let i = 0; i < fibres; i++) { const x = R() * w, y = R() * h, a = R() * 6.28, l = 3 + R() * 12; g.strokeStyle = R() < .6 ? `rgba(70,50,30,${dark * R()})` : `rgba(255,255,255,${dark * 1.4 * R()})`; g.lineWidth = .5 + R(); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l / 2 + R() * 4 - 2, y + Math.sin(a) * l / 2 + R() * 4 - 2, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
}
// grey-scale canvas -> normal map
export function bumpToNormal(c, k = 2) {
  const w = c.width, h = c.height, s = c.getContext("2d").getImageData(0, 0, w, h).data, o = canvas(w, h, () => {}), g = o.getContext("2d"), d = g.createImageData(w, h), H = (x, y) => s[(((y + h) % h) * w + (x + w) % w) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (H(x + 1, y) - H(x - 1, y)) * k, dy = (H(x, y + 1) - H(x, y - 1)) * k, l = 1 / Math.hypot(dx, dy, 1), i = (y * w + x) * 4; d.data[i] = (-dx * l * .5 + .5) * 255; d.data[i + 1] = (dy * l * .5 + .5) * 255; d.data[i + 2] = (l * .5 + .5) * 255; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); return o;
}
// soft contact shadow under an object standing on a surface
const shadowTex = (() => { let t; return () => t ||= canvasTex(canvas(128, 128, (g, w) => { const d = g.createImageData(w, w); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const u = Math.max(0, Math.abs(x / w * 2 - 1) - .5) / .5, v = Math.max(0, Math.abs(y / w * 2 - 1) - .5) / .5, a = Math.max(0, 1 - Math.hypot(u, v)); d.data[(y * w + x) * 4 + 3] = 255 * a * a * (3 - 2 * a); } g.putImageData(d, 0, 0); })); })();
export function contact(w, d, { spread = 1.5, opacity = .55, y = .02 } = {}) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 2 * .5 + spread * 2 + w * .5, d + spread * 2 + d * .5), new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, opacity, depthWrite: false, color: 0x000000 })); m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = 1; return m; }
// the same with a fade of fixed width, for small things whose outline changes: resize(w, d)
export function footprint(w, d, { out = .9, inn = .6, opacity = .55, y = .02 } = {}) {
  const g = new THREE.PlaneGeometry(1, 1, 3, 3), p = g.attributes.position, uv = g.attributes.uv, U = [0, .25, .75, 1], m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, opacity, depthWrite: false, color: 0x000000 })); m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = 1;
  const cut = q => [-q / 2 - out, -q / 2 + inn, q / 2 - inn, q / 2 + out]; m.userData.resize = (w, d) => { const X = cut(w), Y = cut(d); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { p.setXY(j * 4 + i, X[i], Y[3 - j]); uv.setXY(j * 4 + i, U[i], U[3 - j]); } p.needsUpdate = uv.needsUpdate = true; g.computeBoundingSphere(); }; m.userData.resize(w, d); return m;
}
export function disposeTree(o) { o.traverse(x => { if (x.isMesh) { x.geometry?.dispose(); for (const m of Array.isArray(x.material) ? x.material : [x.material]) { for (const k of ["map", "normalMap", "roughnessMap"]) m?.[k]?.userData?.own && m[k].dispose(); m?.dispose(); } } }); }

// ---------------------------------------------------------------- time
export class Clockwork {
  constructor() { this.t = 0; this.jobs = new Set(); this.speed = 1; }
  // runs f(0…1) over d seconds; resolves at the end
  tween(d, f, ease = easeIO) { return new Promise(ok => { const j = { t: 0, d: Math.max(d, 1e-4), f, ease, ok }; f(ease(0)); this.jobs.add(j); }); }
  wait(d) { return this.tween(d, () => {}); }
  tick(dt) { dt *= this.speed; this.t += dt; for (const j of [...this.jobs]) { j.t += dt; const k = Math.min(1, j.t / j.d); j.f(j.ease(k)); if (k >= 1) { this.jobs.delete(j); j.ok(); } } }
  flush() { for (const j of [...this.jobs]) { j.f(j.ease(1)); this.jobs.delete(j); j.ok(); } }
}
