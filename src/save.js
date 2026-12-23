// Progress, kept in this browser only.
const KEY = "face-value-v1";
const fresh = () => ({
  savings: 12500, day: 0, visits: 0,
  finds: [],                                         // coins and notes you kept
  stats: { lots: 0, coins: 0, notes: 0, rolls: 0, silver: 0, seconds: 0, above: 0 },
  opts: { sound: true, voices: true, captions: true, blur: true },
  lot: null,                                         // what is on the desk: { item, seed, done: [], kept: [], started }
  tips: {},
});
function load() {
  const s = fresh(); try { const d = JSON.parse(localStorage.getItem(KEY) || "null"); if (d) { for (const k in s) if (d[k] !== undefined) s[k] = typeof s[k] === "object" && s[k] && !Array.isArray(s[k]) ? { ...s[k], ...d[k] } : d[k]; } } catch {} return s;
}
export const state = load();
let timer = 0;
export function save() { clearTimeout(timer); timer = setTimeout(write, 250); }
export function write() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} }
export function reset() { const o = state.opts; Object.assign(state, fresh(), { opts: o }); write(); }

// day 0 is Wednesday, December 16, 2026; the bank is closed on Sundays
const START = Date.UTC(2026, 11, 16);
export const dateOf = day => new Date(START + day * 864e5);
export const weekday = day => dateOf(day).getUTCDay();
export const dayText = day => dateOf(day).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
export const nextDay = (day, until) => { do day++; while (until === undefined ? weekday(day) === 0 : weekday(day) !== until); return day; };
export const money = (v, cents = v % 1 !== 0) => (v < 0 ? "−$" : "$") + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
export const count = (n, one, many = one + "s") => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
