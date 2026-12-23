// Every sound is synthesised here: coins are a few bell-like partials, paper and cardboard are shaped noise.
import { silverOz } from "./odds.js";
import { metalOf } from "./faces.js";

// partials of a struck disc, relative to its lowest mode
const MODES = [1, 1.73, 2.33, 3.91, 4.11, 6.3];
// lowest mode in Hz, ring time in seconds, brightness. Silver rings on; copper-nickel clad goes "clack".
const VOICE = { silver: [1, .95, 1], silver40: [1, .34, .8], war: [1, .30, .7], clad: [.94, .085, .62], nickel: [.97, .12, .7], copper: [1.02, .16, .9], zinc: [.86, .045, .4], steel: [1.06, .10, .9], brass: [.95, .13, .8], gold: [.94, .09, .6], token: [.9, .1, .6], plate: [.94, .09, .6] };
const PITCH = { cent: 5200, nickel: 4900, dime: 6400, quarter: 4300, half: 3300, dollar: 3900 };

export class Sound {
  constructor() { this.on = true; this.vol = .8; }
  // browsers only allow sound after a click or key press
  wake() {
    if (this.cx) { if (this.cx.state === "suspended") this.cx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const cx = (this.cx = new C()), n = cx.sampleRate * 2, b = (this.noiseBuf = cx.createBuffer(1, n, cx.sampleRate)), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.out = cx.createGain(); this.out.gain.value = this.on ? this.vol : 0; const lim = cx.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 6; this.out.connect(lim).connect(cx.destination);
    // a small room
    const r = (this.room = cx.createConvolver()), L = cx.sampleRate * .5, ir = cx.createBuffer(2, L, cx.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < L; i++) q[i] = (Math.random() * 2 - 1) * Math.exp(-i / cx.sampleRate * 13); } r.buffer = ir; const w = cx.createGain(); w.gain.value = .12; r.connect(w).connect(this.out); this.dry = cx.createGain(); this.dry.connect(this.out); this.dry.connect(r); this.last = 0; if (this.want) this.ambience(this.want);
  }
  set(on) { this.on = on; if (this.cx) this.out.gain.setTargetAtTime(on ? this.vol : 0, this.cx.currentTime, .03); }
  get t() { return this.cx.currentTime; }
  ready() { return this.cx && this.on && this.cx.state === "running"; }
  env(v, at, attack, decay) { const g = this.cx.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + attack); g.gain.exponentialRampToValueAtTime(1e-4, at + attack + decay); g.connect(this.dry); return g; }
  noise(v, at, attack, decay, type, f, q = .8, f2) { const s = this.cx.createBufferSource(), b = this.cx.createBiquadFilter(); s.buffer = this.noiseBuf; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, at); if (f2) b.frequency.exponentialRampToValueAtTime(f2, at + attack + decay); s.connect(b).connect(this.env(v, at, attack, decay)); s.start(at, Math.random() * 1.5); s.stop(at + attack + decay + .05); }
  ring(den, metal, v, at, hard = 1) {
    const [p, T, br] = VOICE[metal] || VOICE.clad, f0 = PITCH[den] * p * (.97 + Math.random() * .06); for (let i = 0; i < (T > .3 ? 5 : 3); i++) { const o = this.cx.createOscillator(); o.frequency.value = Math.min(17000, f0 * MODES[i] * (.995 + Math.random() * .01)); o.connect(this.env(v * br ** i * [.5, .34, .3, .18, .14][i] * (.7 + .6 * Math.random()), at, .0012, T * (1.15 - i * .16) * hard)); o.start(at); o.stop(at + T * 1.3 * hard + .1); }
    this.noise(v * .5, at, .0008, .012, "highpass", 5200);
  }
  // one coin passing through your fingers
  clink(c) { if (!this.ready() || this.t - this.last < .028) return; this.last = this.t; const m = metalOf(c), s = silverOz(c) > 0; this.ring(c.den, m, s ? .085 : .06, this.t, s ? 1 : .8); this.noise(.02, this.t, .004, .03, "bandpass", 2600); }
  keep(c) { if (this.ready()) this.ring(c.den, metalOf(c), .16, this.t + .02, 1.5); }
  drop(c) { if (!this.ready()) return; this.ring(c.den, metalOf(c), .05, this.t, .5); this.thump(.12, 150, .05); }
  flip() { if (this.ready()) this.noise(.05, this.t, .02, .07, "bandpass", 3000, .7, 5200); }
  thump(v, f, d) { const t = this.t, o = this.cx.createOscillator(); o.frequency.setValueAtTime(f * 1.6, t); o.frequency.exponentialRampToValueAtTime(f, t + d); o.connect(this.env(v, t, .002, d * 2)); o.start(t); o.stop(t + d * 3); this.noise(v * .5, t, .002, d, "lowpass", f * 6); }
  thud(v = .4) { if (this.ready()) this.thump(v, 105, .07); }
  many(n, dur, v, den = "quarter", metal = "clad", from = 0) { for (let i = 0; i < n; i++) this.ring(den, metal, v * (.4 + .6 * Math.random()), this.t + from + dur * Math.random() ** .8, .7); }
  spread(n, den) { if (!this.ready()) return; this.noise(.09, this.t, .05, .5, "bandpass", 3600, .6); this.many(Math.min(26, n), .6, .035, den, den === "cent" ? "copper" : "clad"); }
  pour(k = 1) { if (!this.ready()) return; this.noise(.14 * k, this.t, .12, .9, "bandpass", 4200, .5); this.many(Math.round(46 * k), .95, .05); }
  crack(den) { if (!this.ready()) return; this.thump(.6, 130, .06); this.noise(.5, this.t, .001, .05, "bandpass", 1800, .5); this.many(12, .10, .07, den, "clad", .01); }
  tear() { if (!this.ready()) return; for (let i = 0; i < 26; i++) this.noise(.05 + .16 * Math.random(), this.t + i * .017 + Math.random() * .01, .003, .016 + .03 * Math.random(), "bandpass", 1500 + 3800 * Math.random(), 1.1); this.noise(.10, this.t, .1, .45, "highpass", 2600); }
  paper(v = .5) { if (this.ready()) { this.noise(.16 * v, this.t, .03, .12, "bandpass", 2300, .6, 3600); this.noise(.12 * v, this.t + .09, .03, .16, "bandpass", 3200, .6, 1900); } }
  tape() { if (!this.ready()) return; for (let i = 0; i < 46; i++) this.noise(.12 + .10 * Math.random(), this.t + i * .013, .001, .012, "bandpass", 1500 + i * 40 + 500 * Math.random(), 2.2); }
  card() { if (this.ready()) { this.thump(.24, 170, .05); this.noise(.12, this.t + .03, .01, .1, "bandpass", 900, .7); } }
  note() { if (!this.ready() || this.t - this.last < .03) return; this.last = this.t; this.noise(.10, this.t, .008, .05, "bandpass", 3400 + 900 * Math.random(), .7, 2200); this.noise(.05, this.t + .03, .004, .03, "highpass", 5200); }
  pen() { if (!this.ready()) return; for (let i = 0; i < 2; i++) this.noise(.05, this.t + i * .10, .02, .06, "bandpass", 3300 + i * 700, 1.4, 2400); }
  stamp() { if (this.ready()) { this.thump(.5, 95, .05); this.noise(.18, this.t, .001, .03, "bandpass", 1300); } }
  click() { if (this.ready()) this.noise(.07, this.t, .001, .014, "bandpass", 2400, 1.2); }
  slide() { if (this.ready()) { this.noise(.16, this.t, .12, .75, "lowpass", 700, .5, 420); this.many(7, .7, .016); } }
  steps(n = 5, gap = .52, from = 0) { if (!this.ready()) return; for (let i = 0; i < n; i++) { const a = this.t + from + i * gap; this.noise(.20, a, .002, .05, "lowpass", 480); this.noise(.07, a + .07, .004, .04, "bandpass", 1500); } }
  bell(from = 0) { if (!this.ready()) return; [[2093, 0], [1661, .16]].forEach(([f, d]) => { for (const k of [1, 2.76, 5.4]) { const o = this.cx.createOscillator(); o.frequency.value = f * k; o.connect(this.env(.10 / k, this.t + from + d, .002, 1.1 / k)); o.start(this.t + from + d); o.stop(this.t + from + d + 1.4); } }); }
  // the counting machine at the bank swallowing a box of coins
  counter(dur = 2.4) { if (!this.ready()) return; this.noise(.10, this.t, .25, dur, "bandpass", 620, 1.4); this.many(70, dur, .035); }
  found(big) { if (!this.ready()) return; (big ? [880, 1108.7, 1318.5, 1760] : [1174.7, 1568]).forEach((f, i) => { const o = this.cx.createOscillator(); o.type = "triangle"; o.frequency.value = f; const a = this.t + .05 + i * .085; o.connect(this.env(.07, a, .01, .5)); o.start(a); o.stop(a + .7); }); }
  // quiet background: a murmur in the lobby, the mantel clock at home
  ambience(where) {
    this.want = where; if (!this.cx) return; if (this.amb) { const a = this.amb; a.g.gain.setTargetAtTime(0, this.t, .5); clearInterval(a.timer); setTimeout(() => { try { a.s?.stop(); } catch {} a.g.disconnect(); }, 2500); } this.amb = null; if (!where) return; const g = this.cx.createGain(); g.gain.value = 0; g.connect(this.out); const a = (this.amb = { g });
    if (where === "bank") { a.timer = setInterval(() => { if (this.ready() && Math.random() < .4) this.noise(.012, this.t, .02, .05, "bandpass", 2000 + 1500 * Math.random(), 1.5); }, 900); }
    else { g.gain.value = 1; let k = 0; a.timer = setInterval(() => { if (!this.ready() || document.hidden) return; k ^= 1; this.noise(.028, this.t, .001, .012, "bandpass", k ? 2500 : 1900, 3.2); this.noise(.016, this.t + .012, .001, .03, "bandpass", k ? 900 : 760, 4); }, 1000); }
  }
}
