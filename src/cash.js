// What is inside a strap of 100 bills.
//
// The branch names on the scrip are fictional. Series and serial numbers come from the Bureau of Engraving and Printing's real runs, thinned by how long bills of
// that value last. Star notes turn up at the rate strap searchers report. Fancy serial numbers are not planted: numbers
// are drawn at random from the real ranges, so a radar or a repeater is exactly as unlikely as it is at your bank.
import NOTES from "../data/notes.json";
import { rng, NOW } from "./odds.js";

export const SUFFIX = "ABCDEFGHIJKLMNPQRSTUVWXY";                            // O and Z are never used
export const BANKS = { "A":["Ashford"],"B":["Birch Crossing"],"C":["Cedar Vale"],"D":["Dry Creek"],"E":["Elk River"],"F":["Fox Hollow"],"G":["Granite Bay"],"H":["Haven"],"I":["Ironwood"],"J":["Junction"],"K":["Kingston"],"L":["Lakeview"] };
const LIFE = { 1: 7.2, 2: 12, 5: 5.8, 10: 5.7, 20: 11.1, 50: 14.9, 100: 24 };       // years a bill lasts, Federal Reserve estimate ($2: a guess, they mostly sit)
const PER_BLOCK = s => { const y = +s.slice(0, 4); return y < 1974 ? 99999999 : y < 1981 ? 99840000 : y < 1988 ? 99200000 : 96000000; };
// The published tables stop in 2020. Later runs are estimated from yearly print orders: billions of notes, first letter of the serial.
const LATER = { "2017A": { p: "P", 1: 5.8, 2: .35, 5: 2.4, 10: 1.0, 20: 6.0, 50: .9, 100: 3.5 }, 2021: { p: "Q", 1: 5.2, 2: .15, 5: 1.9, 10: .9, 20: 3.2, 50: .6, 100: 2.6 }, 2025: { p: "R", 100: .12 } };
const MID = { "2017A": 2021, 2021: 2024.4, 2025: 2026.4, 2017: 2018.6, 2013: 2015.5, 2009: 2011, "2009A": 2012.5, 2006: 2008, "2006A": 2010 };
const yearOf = s => MID[s] ?? +s.slice(0, 4) + (s.length > 4 ? 2 : 1);
// designs: which picture of the note a series uses. Old designs are pulled when they pass through a Fed sorting machine.
const TYPE = (v, s) => v === 1 || v === 2 || v === 5 || v === 10 || v === 50 ? ["b" + v, 1] : v === 20 ? (s >= "2004" ? ["b20", 1] : s >= "1996" ? ["m20", .22] : ["s20", .05]) : s >= "2009" ? ["b100", 1] : s >= "1996" ? ["m100", .3] : ["s100", .06];
const alive = (v, s) => { const a = Math.max(.2, NOW + .9 - yearOf(s)), L = LIFE[v] / .917; return Math.exp(-((a / L) ** 1.35)) + (a > 25 ? .0002 : 0); };

const tables = {};
function table(v) {
  if (tables[v]) return tables[v]; const runs = { ...NOTES.runs[v] }, shares = {}; let n = 0;
  for (const s in runs) for (const [p, lo, hi] of runs[s]) if (s >= "2006") { const b = p.at(-1); shares[b] = (shares[b] || 0) + hi - lo; n += hi - lo; }
  for (const [s, o] of Object.entries(LATER)) if (o[v]) runs[s] = Object.entries(shares).map(([b, k]) => [(v > 2 ? o.p : "") + b, 1, Math.max(6.4e6, Math.round(k / n * o[v] * 1e9 / 3.2e6) * 3.2e6)]);
  const list = []; for (const s in runs) { const [type, keep] = TYPE(v, s), q = alive(v, s) * keep; for (const [p, lo, hi] of runs[s]) list.push({ s, p, lo, hi, type, q: (hi - lo + 1) * q }); }
  return (tables[v] = { list, w: list.map(r => r.q) });
}
const FIXED = { s20: ["1995", "E"], s100: ["1990", "F"], m20: ["1996", null] };                // scans whose series is part of the picture
let id = 0;
function wearOf(R, v, s) { const a = Math.max(0, NOW + .9 - yearOf(s)); return Math.min(1, Math.max(.03, (1 - Math.exp(-a / LIFE[v] * 1.1)) * (.55 + .9 * R()))); }
const make = (R, v, o) => ({ id: ++id, note: true, face: v, seed: Math.floor(R() * 1e6), up: 1, ...o });

function star(R, v, r) {                                                    // replacement notes, numbered in short runs of their own
  const L = NOTES.stars[v].filter(x => x[0] === r.s), k = L.length ? L[R.weighted(L.map(x => x[3] - x[2] + 1))] : null;
  const lo = k ? k[2] : 3200000 * R.int(3) + 1, hi = k ? k[3] : lo + 3199999; return { pre: k ? k[1] : r.p, num: lo + R.int(hi - lo + 1), suf: "*", run: hi - lo + 1 };
}
export function drawNote(R, v) {
  if (v === 1 && R.chance(1 / 26000)) return make(R, 1, { type: "sc1", series: "1935A", pre: R.pick("ABCDEFGH"), num: 1 + R.int(99999999), suf: R.pick("ABC"), wear: .45 + .45 * R() });
  if (v === 2 && R.chance(1 / 700)) return make(R, 2, { type: "us2", series: "1953A", pre: "A", num: 45360001 + R.int(18000000), suf: "A", wear: .35 + .5 * R() });
  if (v === 5 && R.chance(1 / 60000)) return R.chance(.75) ? make(R, 5, { type: "sc5", series: "1953", pre: R.pick("ABC"), num: 1 + R.int(99999999), suf: "A", wear: .5 + .4 * R() }) : make(R, 5, { type: "us5", series: "1928", pre: R.pick("ABCD"), num: 1 + R.int(99999999), suf: "A", wear: .6 + .35 * R() });
  const t = table(v); let r = t.list[R.weighted(t.w)], s = r.s, pre = r.p; const fix = FIXED[r.type], B = PER_BLOCK(s), n = r.lo + Math.floor(R() * (r.hi - r.lo + 1));
  if (fix) { s = fix[0]; if (fix[1]) pre = fix[1]; else pre = "A" + pre.at(-1); } const o = { type: r.type, series: s, pre, num: (n - 1) % B + 1, suf: SUFFIX[Math.floor((n - 1) / B) % 24], wear: wearOf(R, v, s), run: r.hi - r.lo + 1 };
  if (R.chance(1 / 330) && !fix) Object.assign(o, star(R, v, r)); return make(R, v, o);
}
// 100 bills. About one strap in nine is new: a hundred numbers in a row, straight from the printer.
export function strapOf(v, seed) {
  const R = rng(seed * 61 + v * 977); for (let i = 0; i < 3; i++) R();
  if (R.chance(.11)) {
    const s = v === 2 ? "2017A" : "2021", L = table(v).list.filter(r => r.s === s), r = L[R.weighted(L.map(r => r.hi))], st = R.chance(1 / 260), B = PER_BLOCK(s), at = st ? 100 * R.int(32000) : 100 * Math.floor(R() * Math.floor(r.hi / 100));
    return Array.from({ length: 100 }, (_, i) => make(R, v, { type: r.type, series: s, pre: r.p, num: at % B + i + 1, suf: st ? "*" : SUFFIX[Math.floor(at / B) % 24], wear: .02, run: st ? 3200000 : r.hi }));
  }
  return Array.from({ length: 100 }, () => drawNote(R, v));
}

// ---------------------------------------------------------------- what makes a number worth keeping
export const digits = c => String(c.num).padStart(8, "0");
export const serial = c => `${c.pre} ${digits(c)} ${c.suf === "*" ? "★" : c.suf}`;
const run = d => [...d].reduce(([best, n, p], x) => (n = x === p ? n + 1 : 1, [Math.max(best, n), n, x]), [0, 0, ""])[0];
export function fancy(c) {
  const d = digits(c), set = new Set(d), n = +d;
  if (set.size === 1) return ["Solid number, all " + d[0] + "s", 1500]; if (d === "12345678" || d === "87654321" || d === "01234567" || d === "76543210") return ["Ladder number", 1200]; if (n <= 99) return ["Two-digit number", 250];
  if (n <= 999) return ["Low number, five leading zeros", 60]; if (d.slice(0, 4) === d.slice(4)) return set.size === 2 ? ["Super repeater", 90] : ["Repeater", 28]; if (d === [...d].reverse().join("")) return set.size === 2 ? ["Binary radar", 45] : ["Radar, same forwards and backwards", 18];
  if (run(d) >= 7) return ["Seven of a kind in a row", 120]; if (run(d) === 6) return ["Six of a kind in a row", 25]; if (set.size === 2) return /^[01]+$/.test(d) ? ["True binary, only 0s and 1s", 35] : ["Binary, only two digits", 15]; if (n <= 9999) return ["Low number, four leading zeros", 15]; if (d.endsWith("000000")) return ["Six trailing zeros", 60];
  const m = +d.slice(0, 2), q = +d.slice(2, 4), y = +d.slice(4); if (m >= 1 && m <= 12 && q >= 1 && q <= [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1] && (y >= 1900 && y <= NOW || y === 1776)) return [d === "07041776" ? "July 4, 1776" : `Birthday note, ${["Jan.", "Feb.", "March", "April", "May", "June", "July", "Aug.", "Sept.", "Oct.", "Nov.", "Dec."][m - 1]} ${q}, ${y}`, d === "07041776" ? 400 : 3]; return null;
}
export const twin = c => c.face === 1 && c.series === "2013" && c.pre === "B" && c.suf === "*" && (c.num <= 250000 || c.num > 3200000 && c.num <= 9600000);
const OLD = { sc1: ["Silver issue, blue serial",2.5],sc5:["Silver issue, blue serial",8.5],us2:["Ruby issue, red serial",3.5],us5:["Ruby issue, red serial",11],s20:["Archive issue, Old Stone Mill",0],s100:["Archive issue, Twilight Basin",0] };
export function noteKeeper(c) {
  const f = fancy(c), o = OLD[c.type]; if (o) return f ? `${o[0]}. ${f[0]}` : o[0]; if (twin(c)) return "Twin star from the 2013 Birch Crossing run"; if (c.suf === "*") return f ? `Star note. ${f[0]}` : "Star note"; if (f) return f[0];
  return c.face === 1 && c.series < "1981" && c.series ? "Printed before 1981" : "";
}
export function noteWorth(c) {
  const f = fancy(c); let v = c.face + (OLD[c.type]?.[1] || 0) + (f ? f[1] : 0); if (c.suf === "*") v += twin(c) ? 25 : { 1: 1.5, 2: 4, 5: 3, 10: 4, 20: 4, 50: 10, 100: 12 }[c.face] * (c.wear < .1 ? 2 : 1); if (c.face === 1 && c.series < "1981" && c.type === "b1") v += .5; return v;
}
