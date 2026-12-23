// What is inside a box, bag or roll.
//
// Within a class of coins (say, clad quarters) the date and mint mark are drawn in proportion to the real mintage of
// every issue, thinned by age because coins leave circulation over time. How often the collectable classes turn up at all
// (silver, wheat cents, buffalo nickels ...) is calibrated to what coin roll hunters report, because collectors have been
// pulling those for sixty years and mintage alone would say there are far more of them left than there are.
import MINTAGE from "../data/mintage.json";

export const NOW = 2026;

// ---------------------------------------------------------------- random numbers
export function rng(seed) {                       // sfc32, seeded from one integer
  let a = 0x9e3779b9 ^ seed, b = 0x243f6a88 ^ Math.imul(seed, 2654435761), c = 0xb7e15162 ^ (seed >>> 7), d = 1;
  const f = () => {
    a |= 0; b |= 0; c |= 0; d |= 0;
    const t = (((a + b) | 0) + d) | 0; d = (d + 1) | 0; a = b ^ (b >>> 9); b = (c + (c << 3)) | 0; c = (c << 21) | (c >>> 11); c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 12; i++) f();
  f.int = n => Math.floor(f() * n);
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.chance = p => f() < p;
  f.pick = a => a[Math.floor(f() * a.length)];
  f.normal = () => Math.sqrt(-2 * Math.log(1 - f())) * Math.cos(2 * Math.PI * f());
  f.gamma = k => {                                // Marsaglia-Tsang, mean k
    if (k < 1) return f.gamma(k + 1) * Math.pow(1 - f(), 1 / k);
    const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
    for (;;) { const x = f.normal(), v = (1 + c * x) ** 3; if (v > 0 && Math.log(1 - f()) < .5 * x * x + d - d * v + d * Math.log(v)) return d * v; }
  };
  f.poisson = m => {
    if (m > 40) return Math.max(0, Math.round(m + Math.sqrt(m) * f.normal()));
    const L = Math.exp(-m); let k = 0, p = 1; do { k++; p *= f(); } while (p > L); return k - 1;
  };
  f.weighted = w => { let s = 0; for (const x of w) s += x; let u = f() * s; for (let i = 0; i < w.length; i++) if ((u -= w[i]) < 0) return i; return w.length - 1; };
  return f;
}

// ---------------------------------------------------------------- denominations
export const DENOMS = {
  cent:    { name: "Penny",       plural: "Pennies",      value: .01, roll: 50, rolls: 50, dia: 19.05, thick: 1.52 },
  nickel:  { name: "Nickel",      plural: "Nickels",      value: .05, roll: 40, rolls: 50, dia: 21.21, thick: 1.95 },
  dime:    { name: "Dime",        plural: "Dimes",        value: .10, roll: 50, rolls: 50, dia: 17.91, thick: 1.35 },
  quarter: { name: "Quarter",     plural: "Quarters",     value: .25, roll: 40, rolls: 50, dia: 24.26, thick: 1.75 },
  half:    { name: "Half dollar", plural: "Half dollars", value: .50, roll: 20, rolls: 50, dia: 30.61, thick: 2.15 },
  dollar:  { name: "Dollar coin", plural: "Dollar coins", value: 1,   roll: 25, rolls: 40, dia: 26.49, thick: 2.00 },
};

// Yearly loss from circulation. The cent rate reproduces the age mix of a fully sorted $25 box published by CoinWeek
// (336 copper 1959-81, 1,294 zinc 1983-2008 and about 816 dated 2009 or later out of 2,500); the others are set so that
// typical counts per box come out right (about 15 bicentennial quarters in a $500 box, for instance).
const LOSS = { cent: .0265, nickel: .021, dime: .025, quarter: .020, half: .012, dollar: .004 };

// coins struck in the last few years are still mostly sitting in vaults in fresh rolls
const RECENT = { 2026: .25, 2025: .5, 2024: .7, 2023: .85 };

// Collectable classes: average finds per box of circulated coins, and how unevenly they are spread between boxes
// (k of a gamma distribution; small k = long dry spells broken by lucky boxes).
export const CLASSES = {
  cent: {
    wheat:  { mean: 7.2,  k: 3.5, loss: .05 },
    steel:  { mean: .035, k: 1 },
    indian: { mean: .028, k: .5, loss: .045 },
  },
  nickel: {
    war:     { mean: .78, k: 1.3, loss: .02 },
    buffalo: { mean: .42, k: .8, loss: .03 },
    vnick:   { mean: .020, k: .4, loss: .03 },
  },
  dime: {
    roosevelt_silver: { mean: .74, k: 1.1, loss: .03 },
    mercury:          { mean: .11, k: .7, loss: .05 },
    barber:           { mean: .003, k: .3, loss: .03 },
  },
  quarter: {
    washington_silver: { mean: .18, k: .8, loss: .035 },
    slq:               { mean: .004, k: .3, loss: .04 },
    barber:            { mean: .002, k: .3, loss: .03 },
    west_point:        { mean: .22, k: .35 },
  },
  half: {
    kennedy_40: { mean: 1.0, k: .6 },
    kennedy_90: { mean: .29, k: .5 },
    franklin:   { mean: .05, k: .35, loss: .03 },
    walker:     { mean: .015, k: .3, loss: .05 },
    barber:     { mean: .0008, k: .3 },
    nifc:       { mean: .50, k: 1 },              // struck only for collectors, then spent
    proof:      { mean: .10, k: .6 },
  },
  dollar: {
    proof:      { mean: .05, k: .6 },
  },
};

// The Mint's circulating privy marks: V75 on every 2020-W quarter, and two 2026 issues of 250,000 coins each that it
// mixed into ordinary shipments, a Declaration quarter marked July 4th and a West Point half marked 9-11-01.
export const privyOf = c => c.den === "quarter" && c.y === 2020 && c.m === "W" ? "v75" : c.d === "2026_declaration" && !c.m ? "july4" : c.d === "2026_enduring" && c.m === "W" ? "r911" : "";

const NIFC_HALF = (y, m) => (y === 1970 && m === "D") || y === 1987 || (y >= 2002 && y <= 2020);

// ---------------------------------------------------------------- issue tables
const tables = {};
function classOf(den, r) {
  const [d, y, m] = r;
  if (den === "cent") return d === "wheat" || d === "steel" || d === "indian" ? d : "base";
  if (den === "nickel") return d === "war" || d === "buffalo" || d === "vnick" ? d : "base";
  if (den === "dime") return d === "roosevelt_silver" || d === "mercury" || d === "barber" ? d : "base";
  if (den === "quarter") return d === "washington_silver" || d === "slq" || d === "barber" ? d : m === "W" ? "west_point" : "base";
  if (den === "half") return d === "kennedy_40" && y === 1970 ? "nifc" : CLASSES.half[d] ? d : NIFC_HALF(y, m) ? "nifc" : "base";
  return "base";
}
export function issues(den) {
  if (tables[den]) return tables[den];
  const t = { base: [] }; for (const c in CLASSES[den]) t[c] = [];
  for (const r of MINTAGE[den]) { const c = classOf(den, r); (t[c] ||= []).push({ d: r[0], y: r[1], m: r[2], n: r[3] }); }
  // proofs broken out of sets: S mint, recent clad years
  if (t.proof) for (let y = den === "half" ? 1971 : 1979; y <= (den === "half" ? 2025 : 1981); y++) if (y !== 1975) t.proof.push({ d: den === "half" ? (y === 1976 ? "kennedy_bicentennial" : "kennedy") : "sba", y, m: "S", n: 3e6, proof: 1 });
  return (tables[den] = t);
}
const survive = (rate, y) => Math.exp(-rate * (NOW - y)) * (RECENT[y] ?? 1);
function cdf(list, rate, tilt = 0) {
  let s = 0; const c = new Float64Array(list.length);
  list.forEach((r, i) => { s += r.n * survive(rate, r.y) * Math.exp(tilt * (r.y - 2000) / 15); c[i] = s; });
  return c;
}
function draw(R, list, c) {
  const u = R() * c[c.length - 1]; let a = 0, b = c.length - 1;
  while (a < b) { const m = (a + b) >> 1; if (c[m] > u) b = m; else a = m + 1; }
  return list[a];
}
// Dollar coins do not circulate, so what a bank hands out is whatever the Fed has in the vault. Roll hunters report
// mixes near 15 percent Anthony, 30 percent Sacagawea / Native American, 55 percent Presidential.
const DOLLAR_MIX = [["sba", .15], ["sac", .30], ["pres", .55]];
const dollarKind = d => d === "sba" ? "sba" : d.startsWith("pres") ? "pres" : d.startsWith("ike") ? "ike" : d === "2026_trump" ? "trump" : "sac";

// ---------------------------------------------------------------- one coin
// wear 0 = as struck ... 1 = nearly smooth; tone = how far the metal has darkened; grime = dirt in the recesses
function condition(R, den, r, how = "circ") {
  const age = Math.max(0, NOW - r.y); let wear, tone, grime, luster;
  if (r.proof) return { wear: .04 + R() * .12, tone: .05 + R() * .1, grime: .08 + R() * .1, luster: .7 };
  if (how === "fresh") return { wear: 0, tone: Math.min(.35, age * .012) * R(), grime: R() * .05, luster: 1 };
  const speed = { cent: .016, nickel: .013, dime: .02, quarter: .021, half: .006, dollar: .012 }[den];
  wear = 1 - Math.exp(-age * speed * Math.exp(.45 * R.normal()));
  if (r.d === "wheat" || r.d === "mercury" || r.d === "walker") wear = Math.min(.92, .32 + .5 * wear + .08 * R.normal());
  if (r.d === "steel") wear = .3 + .3 * R();
  if (r.d === "buffalo" || r.d === "slq" || r.d === "barber" || r.d === "vnick" || r.d === "indian") wear = .62 + .33 * R();
  wear = Math.max(.02, Math.min(.95, wear));
  tone = den === "cent" ? 1 - Math.exp(-age * .075 * Math.exp(.5 * R.normal())) : 1 - Math.exp(-age * .02 * Math.exp(.5 * R.normal()));
  grime = Math.min(1, .12 + .75 * wear * Math.exp(.35 * R.normal()));
  luster = Math.max(0, 1 - wear * 5) * Math.exp(-age * .03);
  return { wear, tone, grime, luster };
}
let serial = 0;
export function makeCoin(R, den, r, how) {
  const c = { id: ++serial, den, d: r.d, y: r.y, m: r.m, up: R.chance(.5) ? 1 : 0, rot: R() * Math.PI * 2, seed: R() * 1000, ...condition(R, den, r, how) };
  if (r.proof) c.proof = 1;
  if (r.d === "buffalo" && R.chance(.42)) { c.nodate = 1; c.wear = .86 + .09 * R(); }     // the date sits high and wears off first
  if (den === "cent" && r.y === 1982) c.metal = R.chance(.68) ? "copper" : "zinc";
  // zinc cents rot once the copper skin is broken
  if (den === "cent" && r.y >= 1983 && how !== "fresh" && R.chance(.022)) { c.rot_zinc = .4 + .6 * R(); c.tone = Math.max(c.tone, .6); }
  // gold-plated souvenir coins: about a dozen halves per hundred boxes, some state quarters
  if (how !== "fresh" && (den === "half" && r.y >= 1971 && R.chance(.00012) || den === "quarter" && r.y >= 1999 && r.y <= 2009 && R.chance(.00012))) { c.plated = 1; c.wear *= .4; c.tone = .1; }
  const v = variety(R, den, r); if (v) c.v = v;
  return c;
}
// Famous doubled dies, at the share of that year's mintage usually estimated for them
const VARIETIES = [
  ["cent", "wheat", 1955, "", "ddo", 22000 / 330958200 * 4], ["cent", "memorial", 1972, "", "ddo", 50000 / 2933255000],
  ["cent", "memorial", 1995, "", "ddo", 500000 / 6411440000], ["cent", "memorial", 1969, "S", "ddo", 60 / 544375000],
];
function variety(R, den, r) { if (den !== "cent") return; for (const v of VARIETIES) if (v[1] === r.d && v[2] === r.y && v[3] === r.m && R.chance(v[5])) return v[4]; }

// ---------------------------------------------------------------- box, roll, bag
// kind: "bwr" machine-wrapped for the bank, "cwr" rolled by a customer, "mint" fresh from the Mint, "bag", "tray", "reject"
const FRESH_BOX = { cent: .03, nickel: .07, dime: .08, quarter: .09, half: .16, dollar: .06 };
const FRESH_ROLL = { cent: .03, nickel: .03, dime: .03, quarter: .035, half: .03, dollar: .05 };

export function boxProfile(den, seed, opt = {}) {
  const R = rng(seed), p = { den, seed, kind: opt.kind || "bwr", rates: {}, tilt: .22 * R.normal(), fresh: null, dump: null, coins: opt.coins, ike: opt.ike };
  const size = DENOMS[den].roll * DENOMS[den].rolls;
  if (p.kind === "bwr" && !opt.noFresh && R.chance(FRESH_BOX[den])) { p.fresh = freshIssue(R, den); p.salt = salt(R, den, p.fresh); p.kind = "mint"; return p; }
  for (const [c, q] of Object.entries(CLASSES[den])) p.rates[c] = q.mean / size * R.gamma(q.k) / q.k;
  // somebody's collection went to the bank: once in fifty-odd boxes of halves, rarer for the rest
  const dump = { half: .018, quarter: .0012, dime: .002, nickel: .0015, cent: .02, dollar: 0 }[den];
  if (p.kind === "bwr" && R.chance(dump)) p.dump = { count: Math.round(Math.exp(Math.log(den === "cent" ? 160 : 45) + .8 * R.normal())), at: R.int(DENOMS[den].rolls), kind: dumpKind(R, den) };
  return p;
}
function dumpKind(R, den) { return den === "half" ? (R.chance(.7) ? "kennedy_40" : R.chance(.6) ? "kennedy_90" : R.chance(.7) ? "franklin" : "walker") : den === "quarter" ? "washington_silver" : den === "dime" ? (R.chance(.8) ? "roosevelt_silver" : "mercury") : den === "nickel" ? (R.chance(.6) ? "war" : "buffalo") : "wheat"; }
export function freshIssue(R, den) {
  const t = issues(den).base.filter(r => r.y >= (den === "half" ? 2022 : den === "dollar" ? 2024 : den === "cent" ? 2023 : 2024) && !privyOf({ den, ...r }));
  return t[R.weighted(t.map(r => r.n * (r.y === 2026 ? 3 : 1)))];
}
// Most new boxes hold none of the specially marked coins; one that left the Mint in the right weeks holds several.
const SALT = { "2026_declaration P": { m: "", boxes: .35, rate: .0066 }, "2026_enduring P": { m: "W", boxes: .45, rate: .011 }, "2026_enduring D": { m: "W", boxes: .45, rate: .011 } };
function salt(R, den, r) { const s = SALT[r.d + " " + r.m]; return s && R.chance(s.boxes) ? { r: issues(den).base.find(q => q.d === r.d && q.m === s.m), rate: s.rate * R.gamma(1.1) / 1.1 } : null; }
const newCoin = (R, den, r, s) => makeCoin(R, den, s && R.chance(s.rate) ? s.r : r, "fresh");
const cache = new Map();
function baseTable(p) {
  const k = p.den + "|" + p.tilt.toFixed(2); let t = cache.get(k); if (t) return t;
  const list = issues(p.den).base; let c;
  if (p.den === "dollar") {
    const sum = {}; for (const r of list) { const q = dollarKind(r.d); sum[q] = (sum[q] || 0) + r.n * (q === "sac" && r.y < 2012 ? 1 : q === "sac" ? .25 : 1); }
    const mix = Object.fromEntries(DOLLAR_MIX); mix.trump = .004; let s = 0; c = new Float64Array(list.length);
    list.forEach((r, i) => { const q = dollarKind(r.d); s += (mix[q] || 0) * r.n * (q === "sac" && r.y >= 2012 ? .25 : 1) / sum[q]; c[i] = s; });
  } else c = cdf(list, LOSS[p.den], p.tilt);
  t = { list, c }; if (cache.size > 60) cache.clear(); cache.set(k, t); return t;
}
const classTables = {};
function classTable(den, c) { return classTables[den + c] ||= { list: issues(den)[c], c: cdf(issues(den)[c], CLASSES[den][c].loss ?? LOSS[den]) }; }

export function drawCoin(R, p, rich = 1) {
  if (p.fresh) return newCoin(R, p.den, p.fresh, p.salt);
  let u = R();
  for (const c in p.rates) { const q = Math.min(.9, p.rates[c] * (typeof rich === "number" ? rich : rich[c] || 1)); if (u < q) { const t = classTable(p.den, c); return makeCoin(R, p.den, draw(R, t.list, t.c)); } u -= q; }
  const t = baseTable(p), r = draw(R, t.list, t.c); return makeCoin(R, p.den, r, r.y >= NOW - 1 && R.chance(.6) ? "fresh" : "circ");
}
export function rollOf(p, i) {
  const den = p.den, R = rng((p.seed * 131 + i * 7919 + 17) | 0); let n = DENOMS[den].roll; const roll = { den, kind: p.kind, i, coins: [] };
  if (p.kind === "tray" || p.kind === "reject") {       // odds and ends from the counter
    n = p.coins || 16; for (let k = 0; k < n; k++) { const c = p.ike ? ikeCoin(R) : drawCoin(R, p, p.kind === "tray" ? 12 : REJECT); if (p.kind === "reject" && !silverOz(c)) { c.grime = Math.min(1, c.grime + .35 * R()); c.tone = Math.min(1, c.tone + .4 * R()); } roll.coins.push(c); } return done();
  }
  if (p.kind === "cwr") {
    // people's own rolls: sometimes a coin short or over, and much more likely to come out of a jar or an estate
    const o = R(); if (o < .035) { n--; roll.off = -1; } else if (o < .05) { n++; roll.off = 1; }
    const s = R(), solid = den === "cent" ? .022 : .012;
    if (s < solid && den !== "dollar") { roll.theme = dumpKind(R, den); const t = classTable(den, roll.theme); for (let k = 0; k < n; k++) roll.coins.push(makeCoin(R, den, draw(R, t.list, t.c))); return done(); }
    if (s >= solid && s < solid + .02) { const r = oldFresh(R, den); for (let k = 0; k < n; k++) roll.coins.push(makeCoin(R, den, r, "fresh")); roll.theme = "bu"; return done(); }
    const rich = R.chance(.16) ? 18 * R.gamma(1.2) : 1.3; for (let k = 0; k < n; k++) roll.coins.push(drawCoin(R, p, rich));
    return done();
  }
  if (!p.fresh && R.chance(FRESH_ROLL[den])) { const r = freshIssue(R, den), s = salt(R, den, r); for (let k = 0; k < n; k++) roll.coins.push(newCoin(R, den, r, s)); return done(); }
  for (let k = 0; k < n; k++) roll.coins.push(drawCoin(R, p));
  if (p.dump) {                                   // consecutive rolls that came out of the same hoard
    const per = Math.round(n * .8), from = p.dump.at, k0 = i - from;
    if (k0 >= 0 && k0 * per < p.dump.count) { const t = classTable(den, p.dump.kind), m = Math.min(per, p.dump.count - k0 * per); for (let k = 0; k < m; k++) roll.coins[R.int(n)] = makeCoin(R, den, draw(R, t.list, t.c)); }
  }
  if (p.kind === "bwr" && R.chance(.004)) { roll.coins.pop(); roll.off = -1; }
  if (p.kind === "bwr" && (den === "half") && R.chance(.03)) roll.sharpie = 1;        // another hunter has been through it
  return done();
  function done() { return roll; }
}
function oldFresh(R, den) { const t = issues(den).base.filter(r => r.y < 2022 && r.y > 1958); return t[R.int(t.length)]; }
// counting machines spit out what weighs or conducts wrong: silver, steel, war nickels
const REJECT = { steel: 260, war: 30, roosevelt_silver: 55, mercury: 70, washington_silver: 60, slq: 60, barber: 60, indian: 12, buffalo: 10, vnick: 10, wheat: 2 };
function ikeCoin(R) { const t = issues("dollar").base.filter(r => r.d.startsWith("ike")); return makeCoin(R, "dollar", t[R.weighted(t.map(r => r.n))]); }

// ---------------------------------------------------------------- what a coin is worth
export const SPOT = { silver: 42.5, copper: 4.9 };                // $/troy oz, $/lb (December 2026)
const OZ = { war: .05626, roosevelt_silver: .07234, mercury: .07234, barber_dime: .07234, washington_silver: .18084, slq: .18084, barber_quarter: .18084, kennedy_40: .1479, kennedy_90: .36169, franklin: .36169, walker: .36169, barber_half: .36169 };
export const silverOz = c => OZ[c.d] ?? OZ[c.d + "_" + c.den] ?? 0;
export const fineness = c => c.d === "kennedy_40" ? 40 : c.d === "war" ? 35 : silverOz(c) ? 90 : 0;
export const isCopper = c => c.den === "cent" && (c.metal === "copper" || c.y < 1982) && c.d !== "steel";
// rough retail for a typical worn example pulled from a roll, not for a graded one
const KEYS = {
  "cent wheat 1909S": 95, "cent wheat 1914D": 165, "cent wheat 1931S": 75, "cent wheat 1911S": 45, "cent wheat 1912S": 28, "cent wheat 1913S": 18, "cent wheat 1914S": 22, "cent wheat 1915S": 20, "cent wheat 1924D": 28, "cent wheat 1926S": 9, "cent wheat 1922D": 18, "cent wheat 1933D": 4, "cent wheat 1932": 2, "cent wheat 1910S": 16, "cent wheat 1931D": 5, "cent indian 1877": 700, "cent indian 1908S": 90, "cent indian 1909S": 450,
  "nickel jefferson 1950D": 8, "nickel jefferson 1939D": 8, "nickel jefferson 1938D": 2, "nickel jefferson 1938S": 3, "nickel buffalo 1913S": 60, "nickel buffalo 1921S": 60, "nickel buffalo 1924S": 25, "nickel buffalo 1926S": 25, "nickel vnick 1885": 350, "nickel vnick 1886": 180, "nickel vnick 1912S": 140,
  "dime mercury 1916D": 700, "dime mercury 1921": 45, "dime mercury 1921D": 60, "dime mercury 1926S": 10, "dime barber 1895O": 350,
  "quarter washington_silver 1932D": 110, "quarter washington_silver 1932S": 110, "quarter slq 1916": 3000, "quarter barber 1901S": 4000,
  "half kennedy_40 1970D": 18, "half walker 1921": 130, "half walker 1921D": 220, "half walker 1921S": 45, "half walker 1916S": 100, "half walker 1938D": 70, "half franklin 1949S": 18,
};
const CLASSVAL = { wheat: .04, steel: .12, indian: 1.75, buffalo: .75, vnick: 1.25 };
export function worth(c) {
  const f = DENOMS[c.den].value, oz = silverOz(c), k = KEYS[`${c.den} ${c.d} ${c.y}${c.m}`];
  let v = Math.max(f, oz * SPOT.silver * .93);
  if (CLASSVAL[c.d]) v = Math.max(v, CLASSVAL[c.d]); if (c.nodate) return .35;
  if (c.d === "wheat" && c.y < 1930) v = Math.max(v, c.y < 1920 ? .3 : .15);
  if (c.den === "quarter" && c.m === "W") v = Math.max(v, c.wear < .06 ? 15 : 8);
  const pm = privyOf(c); if (pm === "july4") v = c.wear < .06 ? 150 : 110; if (pm === "r911") v = c.wear < .06 ? 35 : 28;
  if (c.den === "half" && c.proof) v = Math.max(v, 4);
  if (c.den === "half" && !oz && NIFC_HALF(c.y, c.m)) v = Math.max(v, c.y === 1987 ? 1 : 1.5);
  if (c.den === "nickel" && c.y === 2009) v = Math.max(v, .25);
  if (c.v === "ddo") v = Math.max(v, { 1955: 1100, 1972: 250, 1995: 25, 1969: 20000 }[c.y] || 0);
  if (k) v = Math.max(v, k);
  return Math.round(v * 100) / 100;
}
// A short reason a hunter would keep it; empty for a coin that goes back to the bank
export function keeper(c) {
  if (c.v === "ddo") return "Doubled die!";
  const key = !c.nodate && KEYS[`${c.den} ${c.d} ${c.y}${c.m}`];
  const oz = fineness(c);
  const n = { indian: "Indian Head cent", wheat: "Wheat cent", steel: "1943 steel cent", buffalo: "Buffalo nickel", vnick: "Liberty \"V\" nickel", war: "War nickel, 35% silver", mercury: "Mercury dime, 90% silver", roosevelt_silver: "Silver Roosevelt dime", washington_silver: "Silver quarter", slq: "Standing Liberty quarter", kennedy_40: "40% silver Kennedy", kennedy_90: "90% silver Kennedy", franklin: "Franklin half, 90% silver", walker: "Walking Liberty half, 90% silver" }[c.d] || (c.d === "barber" ? "Barber " + c.den + ", 90% silver" : "");
  if (key) return (n || "") + (n ? ", " : "") + "key date";
  if (n) return n;
  const pm = privyOf(c); if (pm === "july4") return "July 4th privy mark"; if (pm === "r911") return "West Point half, 9/11 mark";
  if (c.den === "quarter" && c.m === "W") return pm ? "West Point quarter, V75 mark" : "West Point quarter";
  if (c.proof) return "Proof";
  if (c.plated) return "Gold-plated";
  if (c.den === "half" && NIFC_HALF(c.y, c.m)) return "Collector-only (NIFC) half";
  if (c.den === "nickel" && c.y === 2009 || c.den === "dime" && c.y === 2009) return "2009 low mintage";
  return "";
}
export const mintageOf = c => { const r = MINTAGE[c.den]?.find(r => r[0] === c.d && r[1] === c.y && r[2] === c.m); return r ? r[3] : 0; };
