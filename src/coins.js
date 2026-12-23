// Coins: geometry, the struck-metal shader, and the "press" that bakes each coin's own date and mint mark into its faces.
import * as THREE from "three";
import { bitmap, has } from "./assets.js";
import { facesOf, stamps, metalOf, METALS, reedsOf } from "./faces.js";
import { coinFinish } from "./finish.js";
import { createWheat } from "./wheat.js";
import { DENOMS } from "./odds.js";

// ---------------------------------------------------------------- geometry: radius 1, axis +Y, obverse up
export function coinGeometry(t, seg = 128) {
  const h = t / 2, pos = [], nor = [], idx = []; let v = 0; const bev = .016, rf = 1 - bev, yb = h - bev * .75;
  const ring = (r, y, nr, ny) => { const s = v; for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); pos.push(r * c, y, r * q); nor.push(nr * c, ny, nr * q); v++; } return s; };
  const quad = (a, b, flip) => { for (let i = 0; i < seg; i++) { const p = a + i, q = b + i; flip ? idx.push(p, p + 1, q, q, p + 1, q + 1) : idx.push(p, q, p + 1, q, q + 1, p + 1); } };
  for (const s of [1, -1]) {
    const c = v; pos.push(0, s * h, 0); nor.push(0, s, 0); v++;
    const a = ring(rf, s * h, 0, s); for (let i = 0; i < seg; i++) s > 0 ? idx.push(c, a + i + 1, a + i) : idx.push(c, a + i, a + i + 1);
    const b0 = ring(rf, s * h, .2, s * .98), b1 = ring(1 - bev * .3, s * (h - bev * .22), .7, s * .714), b2 = ring(1, s * yb, .995, s * .1); quad(b0, b1, s < 0); quad(b1, b2, s < 0);
  }
  const s0 = ring(1, yb, 1, 0), s1 = ring(1, -yb, 1, 0); quad(s0, s1, true);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}

// ---------------------------------------------------------------- tiling wear map: RG scratch slope, B blotches, A grain
export function wearTexture(n = 1024) {
  const c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#000"; g.fillRect(0, 0, n, n);
  let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; g.globalCompositeOperation = "lighter";
  const wrap = (x, y, l, f) => { for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { if (x + ox < -l || x + ox > n + l || y + oy < -l || y + oy > n + l) continue; f(x + ox, y + oy); } };
  // a mark is a thin leaf: pointed at both ends, a little curved
  const mark = (x, y, a, l, w, b, k) => wrap(x, y, l + 2, (X, Y) => { const c = Math.cos(a), q = Math.sin(a), mx = X + c * l / 2 - q * b, my = Y + q * l / 2 + c * b; g.fillStyle = `rgba(255,255,255,${k})`; g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(mx - q * w, my + c * w, X + c * l, Y + q * l); g.quadraticCurveTo(mx + q * w, my - c * w, X, Y); g.fill(); });
  for (let i = 0; i < 6500; i++) { const l = 6 + 80 * R() ** 2.5; mark(R() * n, R() * n, R() * 6.283, l, .7 + .7 * R(), (R() - .5) * l * .16, .05 + .17 * R() ** 2); }                             // hairlines
  for (let i = 0; i < 620; i++) { const l = 3 + 13 * R() ** 2; mark(R() * n, R() * n, R() * 6.283, l, 1 + 2.2 * R() ** 2, (R() - .5) * l * .6, .12 + .34 * R() ** 2); }                              // nicks
  for (let i = 0; i < 26; i++) { const l = 10 + 26 * R(); mark(R() * n, R() * n, R() * 6.283, l, 1.4 + 1.8 * R(), (R() - .5) * l * .4, .2 + .22 * R()); }                                            // knocks from a rim
  for (let i = 0; i < 20; i++) { let x = R() * n, y = R() * n, a = R() * 6.283; const m = 2 + R() * 4 | 0, l = 4 + 6 * R(), k = .14 + .2 * R(), b = (R() - .5) * .24; for (let j = 0; j < m; j++) { mark(x, y, a + 1.571, l * (.7 + .6 * R()), 1.8, 0, k * (.6 + .6 * R())); x += Math.cos(a) * 23; y += Math.sin(a) * 23; a += b; } } // a row of nicks where another coin's reeded edge hit
  for (let i = 0; i < 520; i++) { const x = R() * n, y = R() * n, q = .8 + 3.2 * R() ** 3; wrap(x, y, q * 2, (X, Y) => { const d = g.createRadialGradient(X, Y, 0, X, Y, q); d.addColorStop(0, `rgba(255,255,255,${.10 + .34 * R() ** 2})`); d.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = d; g.fillRect(X - q, Y - q, q * 2, q * 2); }); }
  const h = g.getImageData(0, 0, n, n).data, out = new Uint8Array(n * n * 4), H = (x, y) => h[(((y + n) % n) * n + (x + n) % n) * 4];
  const fb = []; for (let o = 0; o < 6; o++) { const q = 4 << o, a = new Float32Array(q * q); for (let i = 0; i < q * q; i++) a[i] = R(); fb.push([q, a]); }
  const N = (x, y, o) => { const [q, a] = fb[o], fx = x / n * q, fy = y / n * q, ix = fx | 0, iy = fy | 0, u = fx - ix, w = fy - iy, U = u * u * (3 - 2 * u), W = w * w * (3 - 2 * w), p = (i, j) => a[((j + q) % q) * q + (i + q) % q]; return (p(ix, iy) * (1 - U) + p(ix + 1, iy) * U) * (1 - W) + (p(ix, iy + 1) * (1 - U) + p(ix + 1, iy + 1) * U) * W; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; out[i] = Math.max(0, Math.min(255, 128 + (H(x + 1, y) - H(x - 1, y)) * .5)); out[i + 1] = Math.max(0, Math.min(255, 128 + (H(x, y + 1) - H(x, y - 1)) * .5)); let f = 0, w = 0; for (let o = 0; o < 6; o++) { const a = 1 / (1 << o) ** .75; f += N(x, y, o) * a; w += a; } out[i + 2] = f / w * 255; out[i + 3] = R() * 255; }
  const t = new THREE.DataTexture(out, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

// ---------------------------------------------------------------- metals: fresh colour, aged colour, dirt, core seen on the edge (w: 1 = clad sandwich)
const METAL = {
  copper:   [[.93, .50, .33], [.25, .115, .060], [.045, .028, .018], [.93, .50, .33, 0]],
  zinc:     [[.95, .52, .345], [.34, .165, .090], [.050, .032, .022], [.95, .52, .345, 0]],
  steel:    [[.60, .61, .63], [.30, .30, .31], [.055, .050, .046], [.60, .61, .63, 0]],
  nickel:   [[.70, .68, .645], [.46, .435, .395], [.075, .066, .055], [.70, .68, .645, 0]],
  war:      [[.74, .72, .67], [.36, .345, .30], [.055, .050, .038], [.74, .72, .67, 0]],
  clad:     [[.735, .72, .695], [.50, .478, .438], [.066, .058, .048], [.80, .40, .25, 1]],
  silver:   [[.96, .94, .895], [.62, .59, .525], [.060, .052, .045], [.96, .94, .895, 0]],
  silver40: [[.93, .91, .865], [.60, .575, .515], [.060, .052, .045], [.76, .655, .57, 1]],
  brass:    [[.88, .70, .38], [.46, .335, .165], [.060, .044, .026], [.80, .46, .28, 1]],
  gold:     [[1.0, .77, .34], [.80, .58, .24], [.070, .050, .024], [1.0, .77, .34, 0]],
  token:    [[.80, .62, .34], [.40, .30, .16], [.050, .038, .024], [.80, .62, .34, 0]],
  plate:    [[.90, .88, .84], [.60, .58, .54], [.060, .052, .045], [.80, .40, .25, 1]],
};
const metalUniforms = () => { const pick = i => ({ value: METALS.map(m => new THREE.Vector4(...METAL[m][i], METAL[m][i].length < 4 ? 0 : undefined)) }); const u = { uM0: pick(0), uM1: pick(1), uM2: pick(2), uM3: pick(3) }; METALS.forEach((m, i) => { u.uM3.value[i].w = METAL[m][3][3]; }); return u; };

// ---------------------------------------------------------------- shader
// dies are ground slightly hollow, so a coin's field is a very flat dome and picks up light unevenly
export const BASIN = { value: .10 };
const HEAD = (hero, n) => /* glsl */`
#define NMET ${n}
${hero ? "uniform sampler2D uFaceO,uFaceR; uniform vec4 uA,uB,uC;" : "uniform highp sampler2DArray uFaces; flat varying vec4 uA,uB,uC;"}
uniform vec4 uM0[NMET],uM1[NMET],uM2[NMET],uM3[NMET]; uniform sampler2D uWear; uniform vec3 uKeyDir,uKeyCol; uniform vec4 uSet; uniform float uBasin;
varying vec3 vLoc,vLNor,vAx,vAy,vAz;
float sat(float x){return clamp(x,0.,1.);}
float hash1(float n){return fract(sin(n*127.1)*43758.5453);}
// In the strike texture RG is slope, B is height, A is photographic contrast.
// A rubbed surface must lose all three signals together. p is die-local and
// points down the page on each face, even on a rotated or inverted coin.
float contactOval(vec2 p, vec2 center, vec2 radii) {
  vec2 q=(p-center)/radii;
  return 1.-smoothstep(.12,1.,dot(q,q));
}
vec3 centOxide(float tone, float hue, bool steel) {
  if(steel) return mix(vec3(.455,.474,.496),vec3(.082,.088,.098),tone);
  vec3 light=mix(vec3(.36,.226,.153),vec3(.416,.183,.100),hue);
  vec3 deep=mix(vec3(.089,.067,.050),vec3(.119,.063,.042),hue);
  return mix(light,deep,smoothstep(-.09,1.12,tone));
}

const float LIBERTY_NICKEL=5.0;
const float BUFFALO=6.0;
const float JEFFERSON=7.0;
const float WAR_NICKEL=8.0;
const float NEW_NICKEL=9.0;
const float BARBER_DIME=10.0;
const float MERCURY=11.0;
const float ROOSEVELT=12.0;
const float BARBER_QUARTER=13.0;
const float STANDING=14.0;
const float WASHINGTON=15.0;
const float DRUMMER=16.0;
const float STATE_QUARTER=17.0;
const float BARBER_HALF=18.0;
const float WALKER=19.0;
const float FRANKLIN=20.0;
const float KENNEDY=21.0;
const float HALL=22.0;
const float IKE=23.0;
const float IKE_BELL=24.0;
const float ANTHONY=25.0;
const float SACAGAWEA=26.0;
const float PRESIDENT=27.0;
const float NATIVE=28.0;
const float WOMEN_QUARTER=29.0;
// Wear is evaluated in the die's coordinates. The regions below weight real
// relief samples, never paint a mark onto a flat part of a coin. Legends and
// the existing date, mint and privy glyphs retain most of their edge contrast.
float spot(vec2 p, float x, float y, float w, float h) {
  return contactOval(p,vec2(x,y),vec2(w,h));
}

void contactZones(float die, vec2 p, float up, float r,
                  out float high, out float design, out float identity) {
  bool barber=die==BARBER_DIME || die==BARBER_QUARTER || die==BARBER_HALF;
  vec2 fold=vec2(abs(p.x),p.y);
  design=1.-smoothstep(.57,.85,r);
  high=0.;
  identity=smoothstep(.73,.91,r)*.12;

  if (up>.5) {
    // Portraits, raised dates and mint marks.
    identity=max(identity,spot(p,0.,.85,.58,.17));
    if (barber || die==LIBERTY_NICKEL) {
      vec2 head=barber?p:vec2(-p.x,p.y);
      high=max(spot(head,.09,-.32,.48,.36),spot(head,.13,-.015,.35,.33));
    } else if (die==BUFFALO) {
      high=max(max(spot(p,-.19,-.42,.53,.48),spot(p,.28,-.05,.32,.36)),
               spot(p,-.06,.46,.22,.48));
      design=1.-smoothstep(.75,.97,r);
      identity=max(identity,spot(p,-.415,.72,.37,.16));
    } else if (die==JEFFERSON || die==WAR_NICKEL) {
      high=max(max(spot(p,-.28,-.12,.29,.30),spot(p,.15,-.39,.43,.38)),
               spot(p,-.04,.48,.39,.28));
      identity=max(identity,spot(p,.72,.35,.27,.49));
    } else if (die==NEW_NICKEL) {
      high=max(spot(p,-.07,-.44,.52,.30),spot(p,-.03,-.08,.41,.25));
      identity=max(identity,spot(p,.42,.63,.39,.28));
    } else if (die==MERCURY) {
      // Cap, wing tips, brow, cheek and the fold at the back of the neck.
      high=max(max(spot(p,-.12,-.42,.45,.29),spot(p,.26,-.27,.36,.38)),
               max(spot(p,-.24,-.045,.26,.26),spot(p,.18,.20,.27,.22)));
      identity=max(identity,spot(p,.35,.735,.37,.16));
    } else if (die==ROOSEVELT) {
      high=max(max(spot(p,.10,-.46,.46,.32),spot(p,-.16,-.03,.28,.29)),
                spot(p,-.1,.22,.27,.24));
      identity=max(identity,spot(p,.47,.61,.36,.31));
    } else if (die==STANDING) {
      // Shield, leading knee and the high folds. Retain the recessed date.
      high=max(max(spot(p,.23,-.39,.31,.32),spot(p,-.09,.015,.26,.40)),
               spot(p,.08,.39,.18,.32));
      design=1.-smoothstep(.52,.83,abs(p.x));
      identity=max(identity,max(spot(p,0.,.82,.39,.15),spot(p,-.437,.71,.115,.12)));
    } else if (die==WASHINGTON || die==DRUMMER || die==STATE_QUARTER || die==WOMEN_QUARTER) {
      vec2 head=die==WOMEN_QUARTER?vec2(-p.x,p.y):p;
      high=max(max(spot(head,-.22,-.07,.29,.32),spot(head,.08,-.40,.44,.37)),
               spot(head,.28,.14,.31,.30));
      identity=max(identity,spot(p,.69,.365,.21,.20));
      if (die==WOMEN_QUARTER) identity=max(identity,spot(p,.47,.63,.36,.25));
    } else if (die==WALKER) {
      high=max(max(spot(p,.035,.035,.29,.35),spot(p,-.08,.424,.31,.32)),
               max(spot(p,.12,-.50,.26,.37),spot(p,-.41,-.36,.33,.28)));
      identity=max(identity,spot(p,.66,.412,.12,.12));
    } else if (die==FRANKLIN) {
      high=max(spot(p,-.21,-.13,.34,.49),spot(p,.135,-.07,.28,.26));
      identity=max(identity,spot(p,.495,.32,.36,.15));
    } else if (die==KENNEDY || die==HALL || die==IKE || die==IKE_BELL) {
      high=max(max(spot(p,.06,-.49,.44,.34),spot(p,-.23,-.03,.27,.26)),
               spot(p,-.11,.23,.31,.22));
      identity=max(identity,spot(p,.093,.68,.29,.15));
    } else if (die==ANTHONY) {
      high=max(spot(p,-.09,-.36,.49,.32),spot(p,.19,-.08,.26,.25));
      identity=max(identity,spot(p,-.54,.39,.14,.13));
    } else if (die==SACAGAWEA || die==NATIVE) {
      high=max(spot(p,.02,-.33,.33,.37),spot(p,.16,-.045,.27,.28));
      high=max(high,spot(p,-.31,.20,.29,.24));
      if (die==SACAGAWEA) identity=max(identity,spot(p,.58,.33,.34,.21));
    } else {
      high=spot(p,0.,-.17,.48,.53);
    }
  } else {
    // Reverse devices have separate contact patterns from the portraits.
    if (die==LIBERTY_NICKEL || die==BARBER_DIME) {
      high=smoothstep(.28,.54,r)*(1.-smoothstep(.74,.89,r));
      design=high;
      identity=max(identity,die==LIBERTY_NICKEL?spot(p,-.50,.664,.12,.12):spot(p,0.,.86,.13,.115));
    } else if (die==BUFFALO) {
      high=max(max(spot(p,-.58,-.12,.30,.28),spot(p,-.22,-.32,.38,.35)),
               max(spot(p,-.05,.067,.38,.43),spot(p,.57,-.055,.33,.31)));
      design=spot(p,0.,-.06,1.3,1.);
      identity=max(identity,spot(p,0.,.905,.14,.075));
    } else if (die==JEFFERSON || die==WAR_NICKEL || die==NEW_NICKEL) {
      high=max(spot(p,0.,-.30,.32,.24),spot(p,0.,.01,.87,.29));
      design=spot(p,0.,-.07,1.18,.61);
      if (die==WAR_NICKEL) identity=max(identity,spot(p,0.,-.655,.23,.18));
    } else if (die==MERCURY || die==ROOSEVELT) {
      // The horizontal bands on the fasces and the torch go first.
      high=max(spot(p,0.,0.,.215,1.1),spot(p,0.,-.37,.38,.26));
      identity=max(identity,die==ROOSEVELT?spot(p,-.115,.47,.13,.13):spot(p,-.28,.83,.13,.11));
    } else if (barber || die==STANDING || die==WASHINGTON || die==KENNEDY) {
      high=max(spot(p,0.,.025,.30,.47),spot(fold,.435,-.235,.34,.43));
      if (die==KENNEDY) identity=max(identity,spot(p,-.262,.57,.12,.12));
      if (barber || die==WASHINGTON) identity=max(identity,spot(p,0.,.71,.165,.145));
    } else if (die==WALKER) {
      high=max(max(spot(p,-.11,-.06,.325,.48),spot(p,.32,-.31,.53,.36)),
               spot(p,.41,.20,.32,.42));
      identity=max(identity,spot(p,-.752,.478,.13,.13));
    } else if (die==FRANKLIN || die==IKE_BELL) {
      high=max(spot(p,0.,.04,.37,.46),spot(p,0.,.39,.52,.17));
      identity=max(identity,spot(p,0.,-.735,.14,.14));
    } else if (die==IKE || die==ANTHONY || die==SACAGAWEA) {
      high=max(spot(p,0.,.076,.365,.32),spot(p,.20,-.21,.35,.38));
    } else {
      // Drummer, Independence Hall and changing commemorative reverses.
      // Leave peripheral lettering, including the state quarter year, clear.
      high=spot(p,0.,-.03,.52,.58);
    }
  }
}

// Linear reflectance. Retain cooler rubbed silver against darker recesses.
// The game supplies the original metal and core, even on clad issues.
vec3 circulatedMetal(vec3 clean, float tone, float hue, bool war, bool brass, bool silver) {
  vec3 dark=mix(vec3(.096,.089,.073),vec3(.096,.104,.116),hue);
  if (silver) dark=mix(vec3(.143,.115,.082),vec3(.105,.117,.145),hue);
  if (war) dark=mix(vec3(.098,.095,.081),vec3(.086,.10,.091),hue);
  if (brass) dark=mix(vec3(.139,.079,.039),vec3(.141,.110,.055),hue);
  return mix(clean*.84,dark,smoothstep(-.05,1.,tone));
}

vec2 rot2(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
${hero ? "vec4 faceT(float up,vec2 uv){return up>.5?texture2D(uFaceO,uv):texture2D(uFaceR,uv);} vec4 faceL(float up,vec2 uv,float l){l=max(0.,l+uSet.w);return up>.5?textureLod(uFaceO,uv,l):textureLod(uFaceR,uv,l);}"
       : "vec4 faceT(float up,vec2 uv){return texture(uFaces,vec3(uv,up>.5?uB.z:uB.w));} vec4 faceL(float up,vec2 uv,float l){l=max(0.,l+uSet.w);return textureLod(uFaces,vec3(uv,up>.5?uB.z:uB.w),l);}"}
`;
// uA: wear, grime, tone, luster   uB: seed, metal, layers   uC: reeds, zinc rot, half thickness, finish type   uSet: bump, detail gamma, detail mix, lod shift
const BODY = /* glsl */`
vec3 cN=normalize(vLNor); float cRough=.35, cLus=0., cFlow=0.; int mi=int(uB.y+.5); vec3 mMetal=uM0[mi].rgb,mAged=uM1[mi].rgb,mGunk=uM2[mi].rgb,mCore=uM3[mi].rgb; vec3 cCol=mMetal; vec2 cP=vec2(0.); float cFace=0.; float cMetal=1.;
{
  float wear=uA.x,grime=uA.y,tone=uA.z,lus=uA.w,seed=uB.x; float s1,s2,s3; if(uC.w>.5){vec3 phase=mod(floor(vec3(seed)/vec3(1.,256.,65536.)),256.)/256.;s1=phase.x;s2=phase.y;s3=phase.z;}else{s1=hash1(seed+1.3);s2=hash1(seed+2.7);s3=hash1(seed+5.1);}
  float up=step(0.,vLNor.y); bool face=abs(vLNor.y)>.99;
  vec2 p=up>.5?vLoc.xz:vec2(vLoc.x,-vLoc.z); cP=p; vec2 uv=p*.5+.5; float r=length(p);
  vec2 wuv=rot2(p,s1*6.28)*.46+vec2(s2,s3)+up*.37; vec4 W=texture2D(uWear,wuv),W2=texture2D(uWear,rot2(p,s3*6.28)*.17+vec2(s3,s1)+up*.21);
  float blotch=W2.b, spots=texture2D(uWear,wuv*2.3+.17).b;
  if(face){
    cFace=1.; vec4 n=faceT(up,uv); float h=n.b, det=n.a*2.; float hs=faceL(up,uv,4.2).b, hm=faceL(up,uv,2.4).b;
    vec2 s=(n.rg*2.-1.)*2.; vec2 sb=faceL(up,uv,3.2).rg*4.-2.;
    float hN=sat((h-.17)/.5), cav=sat((hs-h)*9.+(hm-h)*6.), top=sat((h-hs)*7.);
    vec2 sc;
if(uC.w>.5){

bool cent=uC.w<5.;
bool indian=uC.w==3., steel=uC.w==2., memorial=uC.w==4.;
float ax=abs(p.x);
float high, identity, design;
if (!cent) {
  contactZones(uC.w,p,up,r,high,design,identity);
} else if (up>.5) {
  if(indian) {
    high=max(contactOval(p,vec2(-.16,-.04),vec2(.36,.46)),
             contactOval(p,vec2(.18,-.23),vec2(.51,.61)));
    identity=contactOval(p,vec2(0.,.81),vec2(.55,.20));
    design=1.-smoothstep(.63,.80,r);
  } else {
    float temple=contactOval(p,vec2(-.065,-.42),vec2(.43,.40));
    float cheek=contactOval(p,vec2(.128,-.18),vec2(.265,.25));
    float jaw=contactOval(p,vec2(.17,.013),vec2(.29,.20));
    float shoulder=contactOval(p,vec2(-.235,.535),vec2(.36,.37));
    high=max(max(cheek,jaw),max(temple,shoulder));
    identity=contactOval(p,vec2(.59,.375),vec2(.375,.26));
    design=max(contactOval(p,vec2(0.,-.32),vec2(.66,.66)),
               contactOval(p,vec2(-.01,.485),vec2(.78,.61)));
  }
} else if (indian) {
  high=smoothstep(.39,.60,r)*(1.-smoothstep(.80,.92,r))*
       (1.-.84*contactOval(p,vec2(0.,-.69),vec2(.26,.25)));
  design=high;
  identity=contactOval(p,vec2(0.,.84),vec2(.16,.13));
} else if (memorial) {
  high=(1.-smoothstep(.63,.78,ax))*(1.-smoothstep(.24,.43,abs(p.y-.045)));
  design=high;
  identity=0.;
} else {
  // The ears lose their raised grains, then their fine parallel lines.
  float stalk=smoothstep(.54,.75,ax+.57*p.y*p.y)*(1.-smoothstep(.53,.74,abs(p.y)));
  high=stalk*(1.-.38*smoothstep(.11,.43,-p.y));
  design=stalk;
  identity=0.;
}
float safe=smoothstep(.045,.42,identity);
float peak=smoothstep(.23,.54,max(h,hm));
float raised=smoothstep(.19,.55,.45*h+.55*hs);
// Plane raised metal before reducing slopes. Preserve an imperfect shallow
// relief even in G, especially across outlines, recessed hair and lettering.
float level=.94-.595*wear-.12*high+.12*(blotch-.5);
float rubbed=smoothstep(level-.17,level+.135,.52*h+.28*hm+.20*hs);
float contact=rubbed*(.58+.42*design)+high*.18*raised;
float plane=min(.962,contact*(.115+.96*wear))*smoothstep(.22,.49,hm);
// Grooves at the tips still peek through in Fine. They merge into smooth
// outlines at the worn end of the scale.
if (cent && up<.5 && !indian && !memorial) {
  plane*=1.-design*(.16+.16*smoothstep(.05,.40,-p.y))*(1.-smoothstep(.62,.87,wear));
}
// Shallow feather/wreath engraving on the Indian Head die starts flatter.
plane*=(indian?.68:1.)*(1.-safe*.97);
if (!cent) {
  // Liberty and Barber dies have very shallow, photograph-derived relief.
  bool shallow=uC.w==LIBERTY_NICKEL || uC.w==BARBER_DIME ||
               uC.w==BARBER_QUARTER || uC.w==BARBER_HALF ||
               (up<.5 && (uC.w==WASHINGTON || uC.w==STANDING));
  // The Buffalo die already has broad high areas on both sides. Keep
  // valleys in the braid, eye, muzzle and foreleg until the latest wear.
  float depth=shallow?.71:.90;
  if (uC.w==BUFFALO) depth=.52+.13*high+.09*smoothstep(.78,.96,wear);
  if (uC.w==MERCURY || uC.w==STANDING) depth=.76+.10*high;
  if (uC.w==JEFFERSON || uC.w==WAR_NICKEL) depth=.76+.12*high;
  plane*=depth;
}
float relief=sat(.035+.23*wear+plane*.65+.09*design*wear)*(1.-.81*safe);
float polish=sat(plane*.90+peak*.15)*(.4+.6*wear);
vec2 rawSlope=(n.rg*2.-1.)*2.;
vec2 slopes=mix(rawSlope,sb*.77,relief);
s=slopes*(1.-.88*plane)*mix(1.,.62,wear*(1.-safe))*uSet.x;
float detailGain=mix(.9,.55,wear)*(1.-.86*plane);
detailGain=mix(detailGain,1.14,safe);
float imprint=clamp((n.a*2.-1.)*detailGain,-.73,.50);

// Layer broad oxide islands, small flecks and fine grain on the existing
// deterministic wear atlas. Rubbed copper burnishes to muted tan, never pink.
// Fine and medium-scale oxide follow the die rather than the screen.
vec2 grainUV=rot2(p,s3*6.28)*.053+vec2(s1,s2)+up*.27;
float tooth=texture2D(uWear,grainUV).a-.5;
float pit=texture2D(uWear,grainUV*2.71+.17).a-.5;
float island=texture2D(uWear,grainUV*.218).a-.5;
float cloud=(blotch-.5)*.81+(W.b-.5)*.63+(spots-.5)*.42;
float textureStrength=(.22+.54*s3+.17*grime)*mix(1.,.56,safe);
if (!cent) textureStrength*=.64+.45*wear;
float field=cloud+(.22*island+.15*tooth+.12*pit)*textureStrength;
float fleck=smoothstep(.275,.49,tooth*.45+pit*.38+island*.35+cloud*.35)*textureStrength;
float rub=polish*(.70+.45*W.b);
float oxide=sat(tone+.52*field+fleck*.30-.105*rub);
float channel=cav*(1.-.94*plane);
float dirt=sat(grime*(.19+.92*channel+.38*fleck+.32*field))*(1.-.75*plane);
// Metal numbers are the game's original Io indices.
bool war=mi==4, silver=mi==6 || mi==7, brass=mi==8;
vec3 patina=centOxide(oxide,s2,steel);
vec3 rubbedMetal=steel?vec3(.38,.393,.403):mix(vec3(.325,.211,.135),vec3(.385,.202,.122),s2);
patina=mix(patina,rubbedMetal,rub*(steel?.56:.35));
vec3 recess=steel?vec3(.042,.039,.034):vec3(.042,.026,.016);
if (!cent) {
  // A struck silver high point is usually a little lighter than the field.
  // Brown brass patina and the sooty surface of war nickels darken faster.
  oxide=sat(tone+(.34+.34*wear+.12*tone)*field+.23*fleck-.09*rub);
  patina=circulatedMetal(mMetal,oxide,s2,war,brass,silver);
  vec3 rubbed=mMetal*(brass?.58:war?.50:silver?.65:.68);
  patina=mix(patina,rubbed,rub*(war?.39:.28));
  recess=brass?vec3(.079,.048,.024):vec3(.038,.036,.033);
  dirt=sat(dirt+.13*grime*channel+.075*grime*fleck);
}
cCol=mix(patina,recess,dirt*.59);
cCol*=(1.+imprint)*(1.-channel*(.26+.18*grime))*(1.-.21*fleck);
cCol*=1.+.18*(W.a-.5)-(.28*tooth+.19*pit+.12*island)*textureStrength+.095*raised;
cCol*=1.+safe*(.12+.17*peak);
cCol=mix(cCol,cCol*vec3(.56,.68,.75),sat(fleck*grime*.77));
cRough=clamp(.39+.17*tone+.10*wear+.11*dirt-.115*rub+.095*field,.32,.78);
cMetal=mix(.91,.64,sat(oxide*.72+dirt*.48));
if (!cent) {
  cCol*=1.+.125*plane-(.07+.12*wear)*(1.-raised)*(1.-safe);
  cRough=clamp(.315+.16*tone+.145*wear+.11*dirt-.095*rub+.095*field,.27,.78);
  cMetal=mix(.97,.64,sat(oxide*.64+dirt*.62));
}
cLus=lus*(1.-dirt)*(1.-polish);
cFlow=(.08+.55*lus)*(1.-dirt)*(1.-.74*polish)*smoothstep(.04,.36,r);
sc=(W.rg*2.-1.)*(.41+.68*wear)*(1.-.42*channel);
sc+=(W.ba-.5)*(.055+.07*wear+fleck*.15);
sc+=vec2(tooth,pit)*(.052+.073*grime)*textureStrength;

}else{
float wm=sat((hN+top*.35-(1.05-wear*1.15))*3.2)*wear;
    s=mix(s,sb*.8,wm*.85)*mix(1.,.80,wear)*uSet.x; det=mix(pow(max(det,.02),mix(uSet.y,uSet.y*.75,wear)),1.,wm*.6);
    float g=grime*sat(cav*1.25+(1.-hN)*.30*grime+(blotch-.5)*.5*grime); g=sat(g*(1.-wm));
    vec3 aged=mix(mMetal,mAged,sat(tone+(blotch-.5)*.55*step(.02,tone)+(spots-.5)*.25*tone)); aged=mix(aged,mix(aged,mMetal,.55),wm*.7);
    cCol=mix(aged,mGunk,g*.74); cCol*=mix(1.,min(det,1.7),uSet.z); cCol*=1.-.42*cav*(.35+.65*grime);
    float zr=uC.y>0.?smoothstep(.62-uC.y*.30,.70-uC.y*.30,spots*.55+blotch*.55+(W.b-.5)*.2):0.;
    sc=(W.rg*2.-1.)*(.16+1.05*wear*(1.-.35*wear))*mix(1.,.35,cav); cRough=mix(.24,.40,sat(wear*1.6))+.16*g+.10*tone-.07*wm+(W.a-.5)*.03; cLus=lus*(1.-g)*(1.-.5*cav); cFlow=(1.-g)*(1.-.7*cav)*mix(.50,.92,lus)*smoothstep(.03,.30,r);
    if(zr>0.){ vec3 rotc=mix(vec3(.11,.10,.095),vec3(.46,.45,.43),sat((W.b-.42)*3.)); cCol=mix(cCol,rotc,zr); cRough=mix(cRough,.82,zr); cMetal=mix(1.,.25,zr); sc+=(W.ba-.5)*zr*1.4; cLus*=1.-zr; cFlow*=1.-zr; }
    }
    s-=p*uBasin; cN=up>.5?vec3(-s.x-sc.x,1.,-s.y-sc.y):vec3(-s.x-sc.x,-1.,s.y+sc.y); cN=normalize(cN);
  } else {
    float a=atan(vLoc.z,vLoc.x), side=1.-sat((abs(vLNor.y)-.02)*8.); vec3 rad=normalize(vec3(vLoc.x,0.,vLoc.z)),tan=vec3(-rad.z,0.,rad.x);
    vec3 aged=mix(mMetal,mAged,sat(tone*.9+(blotch-.5)*.5*step(.02,tone)));
    if(uC.w>.5){
      float eTone=sat(tone+.3*(blotch-.5));
      aged=uC.w<5.?centOxide(eTone,s2,uC.w==2.):
        circulatedMetal(mMetal,eTone,s2,mi==4,mi==8,mi==6||mi==7);
      cMetal=.79;
    }
    float y=vLoc.y/uC.z, edge=sat((.54+.12*(texture2D(uWear,vec2(a*.9,seed)).b-.5)-abs(y))*14.)*uM3[mi].w; cCol=mix(aged,mix(mCore,mCore*.62,sat(tone+grime*.7)),edge*side);
    if(uC.x>.5){ float f=a*uC.x, w=fwidth(f), k=1.-sat(w*.45); float c=cos(f); float sl=sin(f)*.46*k*side; cN=normalize(cN+tan*sl); cCol*=1.-.38*side*k*sat(.5-.5*c)*(.45+.55*grime)-.10*side*(1.-k); }
    cCol*=1.-.35*grime*side; cRough=mix(.26,.42,sat(wear+grime*.5)); cN=normalize(cN+tan*(W.r-.5)*.25*(.2+wear)+vec3(0.,(W.g-.5)*.25*(.2+wear),0.));
  }
  diffuseColor.rgb=cCol;
}
`;
// mint luster: flow lines run outward, so a light paints two opposite wedges that wheel round as the coin tilts
const CARTWHEEL = /* glsl */`
if(cLus>.001&&cFace>.5){ vec3 L=normalize((viewMatrix*vec4(uKeyDir,0.)).xyz),V=normalize(vViewPosition),H=normalize(L+V); vec3 ax=vLNor.y>0.?vAy:-vAy; vec3 rd=normalize(vAx*vLoc.x+vAz*vLoc.z+1e-4*vAx),tg=normalize(cross(ax,rd));
  float hn=max(dot(H,normal),.05),hr=dot(H,rd),ht=dot(H,tg); float e=exp(-(hr*hr/.0049+ht*ht/.16)/(hn*hn)); reflectedLight.directSpecular+=uKeyCol*cCol*e*cLus*smoothstep(.02,.25,length(cP)); }
`;
// the same flow lines smear the room's reflection sideways: bright bow-ties that turn with the coin. Only worth it at full size.
const FLOW = /* glsl */`
if(cFlow>.01){ vec3 ax=vLNor.y>0.?vAy:-vAy,rd=normalize(vAx*vLoc.x+vAz*vLoc.z+1e-4*vAx),tg=normalize(cross(ax,rd)),acc=vec3(0.); float sum=0.;
  for(int i=-3;i<=3;i++){ float k=float(i)/3.,w=exp(-k*k*1.4); acc+=w*getIBLRadiance(geometryViewDir,normalize(geometryNormal+tg*k*.30),material.roughness*.8); sum+=w; } radiance=mix(radiance,acc/sum,cFlow); }
`;
const VERT_DECL = inst => `varying vec3 vLoc,vLNor,vAx,vAy,vAz;${inst ? "\nattribute vec4 iA,iB,iC; flat varying vec4 uA,uB,uC;" : ""}`;
const VERT_BODY = inst => `vLoc=position;vLNor=normal;${inst ? "uA=iA;uB=iB;uC=iC;mat3 cm=normalMatrix*mat3(instanceMatrix);" : "mat3 cm=normalMatrix;"}vAx=normalize(cm*vec3(1.,0.,0.));vAy=normalize(cm*vec3(0.,1.,0.));vAz=normalize(cm*vec3(0.,0.,1.));`;

function coinMaterial(hero, u) {
  const m = new THREE.MeshStandardMaterial({ metalness: 1, roughness: .3, color: 0xffffff }); m.userData.u = u;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\n" + VERT_DECL(!hero)).replace("#include <begin_vertex>", "#include <begin_vertex>\n" + VERT_BODY(!hero));
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\n" + HEAD(hero, METALS.length)).replace("#include <map_fragment>", BODY).replace("#include <roughnessmap_fragment>", "float roughnessFactor=cRough;").replace("#include <metalnessmap_fragment>", "float metalnessFactor=cMetal;")
      .replace("#include <normal_fragment_maps>", "normal=normalize(vAx*cN.x+vAy*cN.y+vAz*cN.z);").replace("#include <lights_fragment_maps>", "#include <lights_fragment_maps>\n" + (hero ? FLOW : "")).replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n" + CARTWHEEL);
  };
  m.customProgramCacheKey = () => hero ? "coin-hero" : "coin-row"; return m;
}

// ---------------------------------------------------------------- the press
const MAXG = 18;
export class Mint {
  constructor(renderer) {
    this.r = renderer; this.faces = new Map(); this.order = []; this.wear = wearTexture();
    this.key = { uKeyDir: { value: new THREE.Vector3(.2, .8, -.5).normalize() }, uKeyCol: { value: new THREE.Color(1, .95, .86) } };
    this.mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      uniforms: { tFace: { value: null }, tGlyph: { value: null }, uN: { value: 0 }, uG: { value: Array.from({ length: MAXG }, () => new THREE.Vector4()) }, uC: { value: Array.from({ length: MAXG }, () => new THREE.Vector4()) }, uGrid: { value: new THREE.Vector4() }, uHalf: { value: 1 / 2048 } },
      vertexShader: "in vec3 position;out vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: `precision highp float;in vec2 v;out vec4 o;uniform sampler2D tFace,tGlyph;uniform int uN;uniform vec4 uG[${MAXG}],uC[${MAXG}],uGrid;uniform float uHalf;
      void main(){ float x=clamp(v.x*.5,uHalf,.5-uHalf); vec3 n=texture(tFace,vec2(x,v.y)).rgb; float d=texture(tFace,vec2(x+.5,v.y)).r; vec2 p=v*2.-1.;
        for(int i=0;i<${MAXG};i++){ if(i>=uN)break; vec4 g=uG[i]; vec2 q=p-g.xy; if(dot(q,q)>g.z*g.z*1.2)continue; float c=cos(g.w),s=sin(g.w); q=vec2(c*q.x+s*q.y,-s*q.x+c*q.y)/g.z; vec2 e=q*uGrid.zw+.5; if(e.x<=.01||e.y<=.01||e.x>=.99||e.y>=.99)continue;
          vec2 t=(uC[i].xy+e)/uGrid.xy; vec3 k=textureGrad(tGlyph,vec2(t.x*.5,t.y),dFdx(p)/g.z*uGrid.zw/uGrid.xy*vec2(.5,1.),dFdy(p)/g.z*uGrid.zw/uGrid.xy*vec2(.5,1.)).rgb; float kd=textureGrad(tGlyph,vec2(.5+t.x*.5,t.y),dFdx(p)/g.z*uGrid.zw/uGrid.xy*vec2(.5,1.),dFdy(p)/g.z*uGrid.zw/uGrid.xy*vec2(.5,1.)).r*2.;
          vec2 l=k.rg-.5; n.rg+=vec2(c*l.x-s*l.y,s*l.x+c*l.y); n.b+=k.b-8./48.; d*=kd; }
        o=vec4(n,d); }` });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.quad = new THREE.Mesh(g, this.mat); this.quad.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.quad); this.cam = new THREE.Camera();
    this.geo = {}; for (const d in DENOMS) this.geo[d] = coinGeometry(DENOMS[d].thick / DENOMS[d].dia * 2);
    this.geo.ike = coinGeometry(2.58 / 38.1 * 2);
  }
  async init() {
    const a = window.CRH_GLYPHS; this.atlas = a; const t = this.tex(await bitmap("glyphs")); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; this.mat.uniforms.tGlyph.value = t;
    this.mat.uniforms.uGrid.value.set(a.cols, a.rows, a.glyph / a.cell[0], a.glyph / a.cell[1]);
  }
  tex(bm) { const t = new THREE.Texture(bm); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
  // face image -> texture, with a small least-recently-used cache
  async face(id, q) {
    const k = q + "/" + id; let e = this.faces.get(k);
    if (!e) { e = { p: bitmap(has(k) ? k : q + "/q_obv99").then(b => { e.w = b.width; return (e.t = this.tex(b)); }) }; this.faces.set(k, e); e.p.catch(() => this.faces.delete(k)); }
    e.at = performance.now(); return e.p;
  }
  trim(hi = 14, lo = 130) {
    for (const [q, max] of [["hi/", hi], ["lo/", lo]]) { const L = [...this.faces].filter(([k, e]) => k.startsWith(q) && e.t).sort((a, b) => a[1].at - b[1].at); while (L.length > max) { const [k, e] = L.shift(); e.t.image.close?.(); e.t.dispose(); this.faces.delete(k); } }
  }
  strike(coin, side, tex, target, layer = 0, last = true) {
    const u = this.mat.uniforms, S = stamps(coin, side, this.atlas), a = this.atlas; u.tFace.value = tex; u.uHalf.value = .5 / tex.image.width; let n = 0;
    for (const s of S) { const m = a.map[s.g]; if (!m || n >= MAXG) continue; u.uG.value[n].set(s.x, s.y, s.h, s.rot * Math.PI / 180); u.uC.value[n].set(m[0], m[1], 0, 0); n++; }
    u.uN.value = n; target.texture.mipmapsAutoUpdate = last; const r = this.r, old = r.getRenderTarget(), x = r.xr.enabled; r.setRenderTarget(target, layer); r.render(this.scene, this.cam); r.setRenderTarget(old); r.xr.enabled = x;
  }
  target(size, layers) {
    const o = { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, colorSpace: THREE.NoColorSpace, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: Math.min(8, this.r.capabilities.getMaxAnisotropy()) };
    const t = layers ? new THREE.WebGLArrayRenderTarget(size, size, layers, o) : new THREE.WebGLRenderTarget(size, size, o); Object.assign(t.texture, { generateMipmaps: true, minFilter: o.minFilter, magFilter: o.magFilter, anisotropy: o.anisotropy, colorSpace: THREE.NoColorSpace }); return t;
  }
  uniforms(extra, size) { return { ...metalUniforms(), uWear: { value: this.wear }, ...this.key, uBasin: BASIN, uSet: { value: new THREE.Vector4(.24, .9, .92, Math.log2(size / 1024)) }, ...extra }; }
}
export function params(c, la = 0, lb = 0) {
  const mi = METALS.indexOf(metalOf(c)), big = c.den === "dollar" && c.d.startsWith("ike"), d = big ? { thick: 2.58, dia: 38.1 } : DENOMS[c.den];
  const finish = coinFinish(c), surface = finish || c;
  return [[surface.wear, surface.grime, surface.tone, surface.luster],
    [finish?.pattern ?? c.seed, mi, la, lb],
    [reedsOf(c), c.rot_zinc || 0, d.thick / d.dia, finish?.type ?? 0]];
}

// ---------------------------------------------------------------- a roll's worth of coins
const GONE = new THREE.Matrix4().makeScale(1e-4, 1e-4, 1e-4), ATTR = ["iA", "iB", "iC"];
export let wheat;
export function initWheat(renderer, getDesk, stage) {
  wheat = createWheat(renderer, getDesk, stage, coinMaterial, GONE);
}

export class CoinRow {
  // max = different coins it can hold; shown = how many may be drawn (a heap repeats the same faces)
  constructor(mint, max = 64, size = 320, shown = max) {
    this.mint = mint; this.max = max; this.shown = shown; this.size = size; this.rt = mint.target(size, max * 2); this.u = mint.uniforms({ uFaces: { value: this.rt.texture } }, size); this.mat = coinMaterial(false, this.u); this.meshes = {}; this.group = new THREE.Group(); this.coins = [];
  }
  mesh(den, big) {
    const key = big ? "ike" : den; if (this.meshes[key]) return this.meshes[key];
    const g = this.mint.geo[key].clone(); for (const k of ATTR) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(this.shown * 4), 4).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.InstancedMesh(g, this.mat, this.shown); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.visible = false; this.group.add(m); return (this.meshes[key] = m);
  }
  setParams(m, i, c, la, lb) { const P = params(c, la, lb); ATTR.forEach((a, j) => m.geometry.attributes[a].setXYZW(i, ...P[j])); }
  async load(den, coins, onStep, count = coins.length) {
    const token = (this.token = (this.token || 0) + 1), ids = new Set(); for (const c of coins) { const f = facesOf(c); ids.add(f.o); ids.add(f.r); }
    const T = {}; let k = 0; await Promise.all([...ids].map(async id => { T[id] = await this.mint.face(id, "lo"); onStep?.(++k / ids.size); })); if (token !== this.token) return this.cur;
    for (const q in this.meshes) this.meshes[q].visible = false; const m = this.mesh(den, coins[0]?.d.startsWith("ike")); this.coins = coins;
    coins.forEach((c, i) => { const f = facesOf(c); this.mint.strike(c, "o", T[f.o], this.rt, i * 2, false); this.mint.strike(c, "r", T[f.r], this.rt, i * 2 + 1, i === coins.length - 1); this.setParams(m, i, c, i * 2, i * 2 + 1); });
    if (count > coins.length) for (const a of ATTR) { const t = m.geometry.attributes[a]; for (let i = coins.length; i < count; i++) { const q = i % coins.length; t.setXYZW(i, t.getX(q), t.getY(q), t.getZ(q), t.getW(q)); } }
    for (const a of ATTR) m.geometry.attributes[a].needsUpdate = true; m.count = count; m.visible = true; this.cur = m; this.mint.trim(); wheat.batch(this); return m;
  }
  // strikes one more coin into place i
  async put(i, c) {
    const f = facesOf(c), [a, b] = await Promise.all([this.mint.face(f.o, "lo"), this.mint.face(f.r, "lo")]), m = this.mesh(c.den, c.d.startsWith("ike")); this.mint.strike(c, "o", a, this.rt, i * 2, false); this.mint.strike(c, "r", b, this.rt, i * 2 + 1, true); this.setParams(m, i, c, i * 2, i * 2 + 1); for (const k of ATTR) m.geometry.attributes[k].needsUpdate = true;
    if (i >= m.count) { for (let q = m.count; q <= i; q++) m.setMatrixAt(q, GONE); m.count = i + 1; } this.coins[i] = c; m.visible = true; this.cur = m; wheat.batch(this); return m;
  }
  hide(i) { if (!this.cur) return; this.cur.setMatrixAt(i, GONE); this.cur.instanceMatrix.needsUpdate = true; }
  clear() { wheat.hideNearRow(this); for (const k in this.meshes) { this.meshes[k].visible = false; this.meshes[k].count = 0; } this.cur = null; this.coins = []; this.token = (this.token || 0) + 1; }
  dispose() { wheat.dispose(this); this.rt.dispose(); this.mat.dispose(); for (const k in this.meshes) { this.meshes[k].geometry.dispose(); this.meshes[k].dispose(); } this.group.removeFromParent(); }
}
// ---------------------------------------------------------------- the coin in your fingers, at full resolution
export class HeroCoin {
  constructor(mint, size = 1024) {
    this.mint = mint; this.size = size; this.o = mint.target(size); this.r = mint.target(size); const v = () => ({ value: new THREE.Vector4() });
    this.u = mint.uniforms({ uFaceO: { value: this.o.texture }, uFaceR: { value: this.r.texture }, uA: v(), uB: v(), uC: v() }, size); this.mesh = new THREE.Mesh(mint.geo.quarter, coinMaterial(true, this.u)); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.visible = false; this.token = 0;
  }
  // shows the low-resolution faces at once, then swaps in the sharp ones
  async set(c) {
    const t = ++this.token, f = facesOf(c); this.coin = c;
    if (this.size === 512 && wheat.issue(c) && wheat.waiting()) {
      await wheat.preparePhoto();
      if (t !== this.token) return false;
    }
    if (wheat.select(this, c, t)) return true;
    this.mesh.geometry = c.den === "dollar" && c.d.startsWith("ike") ? this.mint.geo.ike : this.mint.geo[c.den]; const P = params(c); this.u.uA.value.set(...P[0]); this.u.uB.value.set(...P[1]); this.u.uC.value.set(...P[2]);
    const put = (a, b) => { this.mint.strike(c, "o", a, this.o); this.mint.strike(c, "r", b, this.r); };
    const lo = [this.mint.faces.get("lo/" + f.o)?.t, this.mint.faces.get("lo/" + f.r)?.t]; if (lo[0] && lo[1]) { put(...lo); this.mesh.visible = true; }
    const hi = await Promise.all([this.mint.face(f.o, "hi"), this.mint.face(f.r, "hi")]); if (t !== this.token) return false; put(...hi); this.mesh.visible = true; this.mint.trim(); return true;
  }
  prefetch(c) { if (!c) return; if (wheat.issue(c)) { wheat.prepare(); return; } const f = facesOf(c); this.mint.face(f.o, "hi").catch(() => {}); this.mint.face(f.r, "hi").catch(() => {}); }
}
