// Face Value: ask a bank for coins, take them home, look at every one.
import * as THREE from "three";
import { makeRenderer, Clockwork, clamp, RoundedBoxGeometry, Film, canvas, canvasTex, paperGrain, footprint, rad } from "./gfx.js";
import { loadPack, blob } from "./assets.js";
import { Mint, initWheat } from "./coins.js";
import { Bank } from "./bank.js";
import { Desk, STAGE } from "./desk.js";
import { Cover, Booth, coin } from "./cover.js";
import { Sound } from "./audio.js";
import { UI, h, money, count } from "./ui.js";
import { state, save, write, reset, dayText, nextDay } from "./save.js";
import { fulfil, LINES } from "./catalog.js";
import { DENOMS, boxProfile, isCopper, issues } from "./odds.js";
import { describe, faceValue, reason, valueOf as worth, silver as silverOz } from "./describe.js";

import { createHouse } from "./house.js";
import { createAlbumHunt } from "./hunt.js";
import { nameOf } from "./faces.js";
import { wrapperMaterial } from "./props.js";
import credits from "../LICENSES.txt";

const root = document.getElementById("game"), ui = new UI(root), sound = new Sound(), clock = new Clockwork();
let renderer, mint, bank, desk, cover, booth, scene = null, place = "title", slip = null, auto = null, busy = false;
sound.set(state.opts.sound);
const dialogue = window.createFaceValueVoices(sound, state.opts, blob);

// ================================================================ frame loop
function resize() { const w = root.clientWidth, t = root.clientHeight, most = 3.8e6 * quality.scale; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2, Math.sqrt(most / Math.max(1, w * t)))); renderer.setSize(w, t, false); if (place === "desk") desk.reframe(); }
// steps down on machines that cannot keep up
const quality = { scale: 1, level: 0, slow: 0, n: 0 };
function watch(ms) { if (document.hidden || ms > 400) return; quality.n++; quality.slow = quality.slow * .97 + ms * .03; if (quality.n < 90 || quality.slow < 30 || quality.level > 2) return; quality.n = 0; quality.level++; if (quality.level === 1) desk.soft(false); else { quality.scale *= .55; resize(); } }
let last = 0;
function frame(now) { requestAnimationFrame(frame); const ms = now - last; last = now; if (!scene || document.hidden) return; const dt = Math.min(.05, Math.max(.001, ms / 1000)); if (place !== "shelf") clock.tick(dt); scene.update(dt, clock.t); scene.render(); watch(ms); if (place === "desk") ui.caption.classList.toggle("near", desk.zoomTo > .35); if (place === "desk" && state.lot && !ui.busy) state.lot.seconds = (state.lot.seconds || 0) + dt; }

// ================================================================ start
async function boot() {
  await Promise.all(["400 20px 'Goudy Bookletter 1911'", "400 20px 'League Gothic'", "600 20px 'Libre Franklin'", "400 20px 'Reenie Beanie'"].map(f => document.fonts.load(f).catch(() => {})));
  ui.title({ ready: false, resume: !!state.lot, start, openShelf: house.open, options });
  try { renderer = makeRenderer(); } catch { return ui.fail("This game draws with WebGL, and this browser has it switched off or does not support it."); }
  initWheat(renderer, () => desk, STAGE);
  root.prepend(renderer.domElement); const cv = renderer.domElement; cv.tabIndex = 0; cv.setAttribute("aria-label", "Game view"); resize(); addEventListener("resize", resize); controls(cv); requestAnimationFrame(frame);
  let done = 0; const part = async (p, w) => { await p; done += w; ui.loading(done); };
  mint = new Mint(renderer); await part(mint.init(), .1); cover = new Cover(renderer, mint); await part(cover.init(), .2); scene = cover; ui.fadeIn();
  bank = new Bank(renderer, clock, dialogue); desk = new Desk(renderer, clock, mint, sound); hookDesk(); if (!state.opts.blur) desk.soft(false);
  await Promise.all([part(bank.init(), .35), part(desk.init(), .35)]); booth = new Booth(renderer, mint, desk.scene.environment); ui.titleReady();
}
async function start() {
  sound.wake(); sound.bell(.1); if (state.lot) return goHome(null); await ui.fadeOut(dayText(state.day), 1); leaveTitle(); await goBank(true);
}

const leaveTitle = () => { ui.titleBox.hidden = true; cover.dispose(); desk.lampKey(); };

// ================================================================ the bank
async function goBank(first) {
  place = "bank"; scene = bank; ui.setBar(); ui.setCaption(null); bank.clearCounter(); sound.ambience("bank"); bankHud(); renderer.domElement.style.cursor = ""; await ui.fadeIn(); const k = state.visits++; save();
  speak(k && !first ? LINES.returned(k) : LINES.hello(k)); openSlip();
}
function bankHud() { ui.setHud({ title: dayText(state.day), amount: money(state.savings, true), label: "in savings", buttons: common() }); }
const common = () => [house.shortcut(), { label: "Options", act: options }];
function speak(text, replies, gesture) { bank.say(text, gesture); return ui.say(text, replies); }
function openSlip() { slip?.close(); slip = ui.slip({ savings: state.savings, date: dayText(state.day).split(", ")[1], give: hand, sound }); }
async function hand(item) {
  sound.paper(.8); const r = fulfil(item, state.day * 17 + 5), k = state.visits + state.day;
  if (r.none) { await speak(LINES.none(item, k), null, "shake"); slip?.back(); return; }
  if (r.wait) return speak(LINES.wait(item, k), [{ label: "Order it for Thursday", act: () => wait(item) }, { label: "Something else", act: () => slip?.back() }], "shake");
  buy(r.item);
}
async function wait(item) {
  speak("Done. See you Thursday."); await clock.wait(1.5); state.day = nextDay(state.day, 4); await ui.fadeOut(dayText(state.day), 1.1); bankHud(); dialogue.stop(); ui.hush(); bank.hush(); await ui.fadeIn(); speak(LINES.arrived(item)); await clock.wait(.6); buy(item, true);
}
async function buy(item, ordered) {
  if (item.cost > state.savings) { await speak(LINES.broke(), null, "shake"); slip?.back(); return; }
  const seed = (Math.random() * 2 ** 31) | 0; state.savings -= item.cost; state.lot = { item, seed, done: [], kept: [], missed: [], seconds: 0 }; save(); slip?.close(); slip = null; bankHud(); sound.stamp();
  const put = bank.setOnCounter(lotOf(state.lot), mint, sound); if (!ordered) speak(LINES.got(item, state.visits), null, "present"); await put; await clock.wait(ordered ? .3 : .6); ui.speech.querySelector(".reply")?.replaceChildren(h("button.btn.main", { onclick: () => goHome("bank") }, "Take it home"));
}

// ================================================================ the desk
const KIND = { box: "bwr", rolls: "bwr", cwr: "cwr", bag: "bag", tray: "tray", reject: "reject" };
function lotOf(l) { const i = l.item; if (i.form === "strap") return { form: "strap", face: i.face, n: 1, seed: l.seed, at: l.at }; return { form: i.form, den: i.den, n: i.n, kind: KIND[i.form], profile: boxProfile(i.den, l.seed, { kind: KIND[i.form], coins: i.coins, ike: i.ike, noFresh: i.form !== "box" }) }; }
const DRIVES = ["Eleven minutes later.", "Home by way of Main Street.", "Nine minutes later, kettle on.", "It rode home on the passenger seat, belted in."];
async function goHome(from) {
  dialogue.stop();
  if (from) { sound.steps(4, .48); sound.bell(1.4); } const l = state.lot; await ui.fadeOut(from ? DRIVES[(state.visits + state.day) % DRIVES.length] : "Right where you left it.", from ? 1.8 : .8); ui.hush(); ui.hideHud(); leaveTitle(); place = "desk"; scene = desk;
  await desk.setLot(lotOf(l), l.done, l.kept); sound.ambience("home"); sound.thud(.5); tally(); await ui.fadeIn(); deskUi();
}
const lotWord = () => ({ bag: "Handful", strap: "Strap" })[state.lot.item.form] || "Roll";
function deskHud() {
  const l = state.lot, i = l.item, n = desk.lot.n, done = l.done.length, c = desk.count, found = new Set(l.kept.filter(x => x.ri !== undefined && good(x)).map(x => x.ri)); let sub = "";
  if (c) sub = n > 1 ? `${lotWord()} ${done + 1} of ${n}, coin ${c[0]} of ${c[1]}` : `${i.form === "strap" ? "Note" : "Coin"} ${c[0]} of ${c[1]}`; else if (n > 1) sub = i.form === "bag" ? `${count(done, "handful")} of ${n} searched` : `${done} of ${n} rolls searched`;
  const sum = l.kept.reduce((s, x) => s + worth(x), 0); ui.setHud({ title: i.title, sub, map: n > 1 && n <= 60 ? Array.from({ length: n }, (_, k) => found.has(k) ? "found" : desk.ri === k && desk.phase !== "box" && !l.done.includes(k) ? "now" : l.done.includes(k) ? "done" : "") : null, meter: n > 60 ? done / n : undefined, amount: l.kept.length ? `${l.kept.length} kept` : "Nothing yet", label: l.kept.length ? `worth about ${money(sum, true)}` : null, buttons: [{ label: "Back to the bank", short: "Bank", act: report }, ...common()] });
}
const good = c => !!reason(c);
const albumHunt = createAlbumHunt(state, issues, good);
function deskUi() { deskHud(); deskBar(); }
const touch = () => matchMedia("(hover: none)").matches;
const ENDERS = { cent: "wheat backs", nickel: "war nickels and Buffaloes", dime: "silver", quarter: "silver", half: "silver", dollar: "anything odd" };
// a tip is shown the first two times you get to a stage
let tip = null;
function once(k, text) { if (tip?.k === k) return tip.text; const n = state.tips[k] || 0; tip = { k, text: n < 2 ? text : "" }; if (n < 2) { state.tips[k] = n + 1; save(); } return tip.text; }
function deskBar() {
  const p = desk.phase, l = state.lot, i = l.item, loose = i.form === "bag" || i.form === "tray" || i.form === "reject", next = () => desk.takeRoll(desk.next());
  if (busy) return ui.setBar("Keeping special finds and filling empty album slots.", [{ label: "Stop", act: () => { busy = false; }, main: true, key: "Space" }]);
  if (p === "closed") return ui.setBar("", [{ label: { box: "Slit the tape", bag: "Cut the seal", strap: "Slide the band off", tray: "Tip it out", reject: "Tip it out" }[i.form] || "Have a look", main: true, key: "Space", act: () => desk.openBox() }]);
  if (p === "box") {
    const nu = desk.lot.profile?.fresh;
    if (i.form === "tray" || i.form === "reject") return next(); const left = desk.lot.n - l.done.length;
    return ui.setBar(nu ? `New coins, all alike. ${nu.d === "2026_enduring" ? "This year some boxes hide West Point halves with a 9/11 mark." : nu.d === "2026_declaration" && nu.m === "P" ? "Some of these boxes hide quarters marked July 4th." : "Nothing old ever turns up in a box like this."}` : once("box", loose ? "Grab a handful. Nobody has searched a sealed bag before you." : i.form === "cwr" ? "Rolled by hand at somebody’s kitchen table. These are the ones with stories." : `The coins showing at the ends are called enders. Check them for ${ENDERS[i.den]}, then pick a roll.`), [{ label: loose ? "Grab a handful" : "Next roll", main: true, key: "Space", act: next }, { label: left > 1 ? "Search the rest for me" : "Search it for me", act: searchRest }]);
  }
  if (p === "roll") return ui.setBar(desk.roll.sharpie ? "Pen marks on the wrapper. Another hunter has been through this one." : once("roll", `${desk.coins.length} coins. Rap it on the desk to split the paper.`), [{ label: "Crack it open", main: true, key: "Space", act: () => desk.crack() }]);
  if (p === "stack") {
    const edge = ["dime", "quarter", "half"].includes(desk.den); if (!edge) return desk.spreadOut(0);
    return ui.setBar(once("stack", desk.den === "half" ? "Read the edges. Clad shows a copper stripe, 90% silver shows none, 40% shows a faint brown one." : "Read the edges. Clad shows a copper stripe. Silver shows none."), [{ label: "Spread them out", main: true, key: "Space", act: () => desk.spreadOut(0) }, { label: "Edges look clean, dump it", key: "X", act: () => desk.finishRoll() }]);
  }
  if (p === "row") return ui.setBar(auto === "hunt" && i.form !== "strap" ? "Filling empty album slots and pausing on special finds." : once("row", touch() ? `Swipe to thumb through them. Drag the ${i.form === "strap" ? "bill" : "coin"} to tilt it, flick it up to keep it.` : `Scroll, drag or use the arrow keys. Drag the ${i.form === "strap" ? "bill" : "coin"} to tilt it.`), [{ label: "Previous", key: "←", act: () => desk.step(-1), hold: on => riffle(on ? -1 : 0) }, { label: "Next", key: "→", act: () => desk.step(1), hold: on => riffle(on ? 1 : 0) }, "gap", { label: "Keep it", key: "K", main: true, act: keepIt }, { label: "Turn over", key: "F", act: () => desk.turn() }, { label: "Closer", key: "L", pressed: !!desk.zoomTo, act: closer }, "gap", { label: "Hunt for me", key: "H", pressed: !!auto, act: hunt }, { label: "Done", key: "Enter", act: finish }]);
  if (p === "empty") return ui.setBar(i.form === "strap" ? "That was the last note." : "That was the last of it.", [{ label: "Add it up", main: true, key: "Space", act: report }]);
  ui.setBar();
}
function hookDesk() {
  const on = desk.on;
  on.phase = p => { tip = null; if (p !== "row") { ui.setCaption(null); auto = null; } if (place === "desk" && state.lot) deskUi(); };
  on.coin = (c, i, n) => { const fast = !!desk.autoRate; if (c.note) state.lot.at = i; if (state.opts.captions) ui.setCaption(describe(c), fast); const s = ui.hud.querySelector(".hud-sub"); if (s) s.textContent = s.textContent.replace(/\d[\d,]* of [\d,]+$/, `${i + 1} of ${n}`); };
  on.kept = c => { c.ri = desk.ri; state.lot.kept.push(c); sound.found(worth(c) > 3); save(); tally(); deskHud(); };
  on.rollDone = (ri, coins, left, missed) => { const l = state.lot; l.done.push(ri); for (const c of missed) if (l.missed.length < 40) l.missed.push({ ...c, ri }); l.miss = (l.miss || 0) + missed.length; l.coins = (l.coins || 0) + coins.length; l.silver = (l.silver || 0) + coins.filter(c => silverOz(c) > 0).length; if (l.item.den === "cent") l.copper = (l.copper || 0) + coins.filter(isCopper).length; save(); tally(); };
  on.autoKeep = c => auto === "hunt" && albumHunt.missing(c);
  on.uiBusy = () => ui.busy;
  on.place = house.place;
  on.auto = c => { if (auto !== "hunt" || !good(c)) return false; auto = null; sound.found(worth(c) > 3); return true; };
  on.autoStop = () => deskBar(); on.autoEnd = () => { const was = auto; auto = null; if (was === "hunt") finish(); else deskBar(); };
}
function keepIt() { desk.keep(); }
function finish() { auto = null; desk.autoRate = 0; desk.finishRoll(); }
function closer() { desk.zoomTo = desk.zoomTo ? 0 : 1; deskBar(); }
function riffle(dir) { desk.autoDir = dir; desk.autoRate = dir ? 13 : 0; auto = dir ? "hold" : null; }
function hunt() { if (auto) { auto = null; desk.autoRate = 0; } else { auto = "hunt"; desk.autoDir = 1; desk.autoRate = desk.lot.form === "strap" ? 9 : 15; } deskBar(); }
// goes through everything that is left, pulling whatever a careful hunter would pull
async function searchRest() {
  if (busy || desk.phase !== "box") return; busy = true; const l = state.lot, left = []; for (let i = 0; i < desk.lot.n; i++) if (!l.done.includes(i)) left.push(i); deskBar(); const gap = clamp(7 / left.length, .035, .16);
  for (const i of left) {
    if (!busy) break; const coins = desk.skim(i), hits = albumHunt.collect(coins, i); desk.ri = i; l.seconds = (l.seconds || 0) + coins.length * 2; desk.on.rollDone(i, coins, coins, []); for (const c of hits) { sound.found(worth(c) > 3); await desk.toss(c); } deskHud(); await clock.wait(hits.length ? Math.max(gap, .3) : gap);
  }
  busy = false; save(); tally(); await desk.restock(); deskUi();
}
// coins or notes seen so far, with the ones already turned in the roll or strap on the desk
const looked = () => { const l = state.lot; return (l.coins || 0) + (desk.phase === "row" && !l.done.includes(desk.ri) ? desk.cur + 1 + l.kept.filter(c => c.ri === desk.ri).length : 0); };
// handwriting on the legal pad
function tally() {
  const l = state.lot; if (!l) return; const by = new Map(); for (const c of l.kept) { const t = describe(c).short; by.set(t, (by.get(t) || 0) + 1); }
  desk.tally([l.item.title.split(",")[0], `${looked().toLocaleString("en-US")} looked at`, ...[...by].slice(-9).map(([t, n]) => `${t}${n > 1 ? "  x" + n : ""}`)]);
}

// ================================================================ adding it up
const TYPICAL = {
  cent: "Boxes average about nine wheat cents, and one cent in six is still copper.", nickel: "Boxes average not quite one war nickel, and there is a Buffalo for every two or three boxes.", dime: "Boxes average about one silver dime, and more than half of them have none.",
  quarter: "Expect a silver quarter for every four boxes or so, and a West Point quarter for every five.", half: "Boxes average one or two silver halves, and half of them have none.", dollar: "Dollar boxes never held silver. People open them for errors and for the fun of it.",
};
function report() {
  const l = state.lot; if (!l || busy) return; if (!l.coins && !l.kept.length) return giveBack(); const i = l.item, strap = i.form === "strap", kept = l.kept, face = kept.reduce((s, c) => s + faceValue(c), 0), sum = kept.reduce((s, c) => s + worth(c), 0), sil = kept.filter(c => !c.note && silverOz(c) > 0), oz = sil.reduce((s, c) => s + silverOz(c), 0), gain = sum - face, min = Math.max(1, Math.round(l.seconds / 60)), rest = desk.lot.n - l.done.length;
  const row = (a, b, cls) => h("tr" + (cls ? "." + cls : ""), h("td", a), h("td", b)), missed = l.missed.slice(0, 4).map(c => describe(c).short).join(", ");
  ui.open(h("section.sheet", h("h2", i.title), h("p", `${count(looked(), strap ? "note" : "coin")} looked at in ${count(min, "minute")}.`),
    kept.length || l.miss || l.copper ? h("table.ledger", h("tbody", kept.length ? row("Kept, at face value", money(face, true)) : null, kept.length ? row("Worth about", money(sum, true)) : null, l.copper ? row("Copper cents, 1982 and older", l.copper.toLocaleString("en-US")) : null, sil.length ? row("Silver", `${sil.length} for ${oz.toFixed(2)} oz`) : null, l.miss ? row(`Slipped past you: ${missed}${l.miss > 4 ? ` and ${l.miss - 4} more` : ""}`, String(l.miss), "missed") : null)) : null,
    h("p", !kept.length ? "Skunked. That is what hunters call it, and it happens to the best of them." : gain > 0 ? `${money(gain, true)} over face${min > 4 ? `, or ${money(gain / (min / 60), true)} an hour` : ""}.` : "Nothing over face value, but they are yours now."), !strap && i.form === "box" ? h("p", TYPICAL[i.den]) : null,
    h("div.row", h("button.btn.main", { onclick: () => { ui.close(); giveBack(); } }, "Take the rest back"), rest && desk.phase !== "empty" ? h("button.btn", { onclick: () => ui.close() }, "Keep looking") : null)));
}
async function giveBack() {
  const l = state.lot, kept = l.kept, s = state.stats; busy = false; auto = null; desk.autoRate = 0; ui.setBar(); ui.setCaption(null); const back = l.item.cost - kept.reduce((a, c) => a + faceValue(c), 0);
  s.lots++; s[l.item.form === "strap" ? "notes" : "coins"] += looked(); s.silver += kept.filter(c => !c.note && silverOz(c) > 0).length; s.seconds += l.seconds; s.above += kept.reduce((a, c) => a + worth(c) - faceValue(c), 0); for (const c of kept) { c.day = state.day; delete c.ri; } state.finds.push(...kept); state.savings = Math.round((state.savings + back) * 100) / 100; state.lot = null; state.day = nextDay(state.day); write();
  if (l.item.form === "strap") sound.paper(1); else sound.counter(2.6); await ui.fadeOut(`${money(back, true)} back in the bank. ${dayText(state.day)}.`, 2); ui.hideHud(); await desk.clearLot(); await goBank(false);
}

// ================================================================ album and options
const house = createHouse({
  ui, el: h, state, sound, save: write, money, plural: count,
  describe, worth, silver: silverOz, photo: (item, side) => booth.shot(item, side),
  issues, designName: nameOf, desk: () => desk, start, takeHome: goHome,
  here: () => place, scene: () => scene,
  move: (nextPlace, nextScene) => { place = nextPlace; scene = nextScene; },
  hush: () => dialogue.stop(),
  refresh: previous => {
    if (previous === "desk") deskHud();
    if (previous === "bank") {
      bankHud();
      if (!state.lot && ui.slipBox.querySelector(".slip:not(.away)")) openSlip();
    }
  },
  three: {
    Scene: THREE.Scene, Group: THREE.Group, Mesh: THREE.Mesh, Material: THREE.MeshStandardMaterial,
    RoundedBox: RoundedBoxGeometry, Plane: THREE.PlaneGeometry, Cylinder: THREE.CylinderGeometry,
    Circle: THREE.CircleGeometry, Ring: THREE.TorusGeometry, Light: THREE.SpotLight,
    Camera: THREE.PerspectiveCamera, Vector: THREE.Vector3, Film,
    canvas, texture: canvasTex, grain: paperGrain, shadow: footprint, radians: rad,
    wrapper: wrapperMaterial, exampleCoin: coin
  }
});

function options() {
  function syncAudio() {
    if (!state.opts.sound || !state.opts.voices) dialogue.stop();
  }
  syncAudio();
  const o = state.opts, set = (k, f) => v => { o[k] = v; save(); f?.(v); };
  let sure = false;
  const over = h("button.btn", { style: "margin-left:auto", onclick: () => {
    if (!sure) { sure = true; over.textContent = "Erase savings and album?"; return; }
    reset();
    location.reload();
  } }, "Start over");
  ui.open(h("section.sheet", h("h2", "Options"), ui.toggle("Sound", "Silver rings longer than clad, if you listen.", o.sound, set("sound", v => { sound.set(v); if (v) sound.wake(); syncAudio(); })),
    ui.toggle("Voices", "Play spoken dialogue when Sound is on.", o.voices, set("voices", syncAudio)),
    ui.toggle("Captions", "Off means you read every date yourself.", o.captions, set("captions", v => { if (!v) ui.setCaption(null); else if (desk?.coin) ui.setCaption(describe(desk.coin)); })), ui.toggle("Soft focus", "Turn off if the game runs slowly.", o.blur, set("blur", v => desk?.soft(v))),
    h("p", { style: "margin-top:22px" }, "Every coin’s date and mint mark is drawn from the real mintage of its series, thinned by age. How often silver, wheat cents and other keepers turn up follows the counts coin roll hunters post after searching thousands of boxes. A long dry spell is normal."), h("details.fv-credits", h("summary", "Credits and licenses"),
      h("pre", { style: "white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.45 monospace" }, credits)),
    h("div.row", over)));
}

// ================================================================ hands
function controls(cv) {
  const at = e => { const r = cv.getBoundingClientRect(); return new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); }; let down = null;
  const live = () => place === "desk" && state.lot && !busy && !ui.busy;
  cv.addEventListener("pointerdown", e => { cv.focus({ preventScroll: true }); sound.wake(); if (!live()) return; desk.mouse.copy(at(e)); down = { x: e.clientX, y: e.clientY, far: 0, hero: desk.phase === "row" && desk.overHero(), cur: desk.cur, tilt: desk.tiltTo.clone() }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener("pointermove", e => {
    const m = at(e); if (place === "title") cover?.mouse.copy(m); if (place === "bank") bank?.mouse.copy(m); if (!live()) return; desk.mouse.copy(m);
    if (down) { const dx = e.clientX - down.x, dy = e.clientY - down.y; down.far = Math.max(down.far, Math.hypot(dx, dy)); if (desk.phase === "row" && down.far > 6) { if (down.hero && !(e.pointerType === "touch" && Math.abs(dx) > 90)) { desk.dragging = true; desk.tiltTo.set(clamp(down.tilt.x + dx * .007, -1.25, 1.25), clamp(down.tilt.y + dy * .007, -1.1, 1.1)); } else { auto = null; desk.autoRate = 0; desk.goTo(down.cur - Math.round((down.hero ? dx - Math.sign(dx) * 66 : dx) / 30)); } } }
    cv.style.cursor = down && down.hero ? "grabbing" : desk.hot() ? "pointer" : "";
  });
  const up = e => {
    const d = down; down = null; desk && (desk.dragging = false); if (!d || !live()) return; desk.mouse.copy(at(e)); if (e.pointerType === "touch" && d.hero && d.y - e.clientY > 110) return keepIt(); if (d.far > 6) return;
    const p = desk.phase; if (p === "closed") desk.openBox(); else if (p === "box") { const i = desk.pick(); if (i >= 0) desk.takeRoll(i); } else if (p === "roll") desk.crack(); else if (p === "stack") { const i = desk.pickStack(); if (i >= 0) desk.spreadOut(i); } else if (p === "row") { if (desk.overHero()) desk.turn(); else { const j = desk.pickRow(); if (j >= 0) desk.goTo(j); } } if (e.pointerType === "touch") desk.mouse.set(9, 9);
  };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", () => { down = null; desk.dragging = false; }); cv.addEventListener("pointerleave", () => { if (!down) desk?.mouse.set(9, 9); });
  let wheel = 0; cv.addEventListener("wheel", e => { e.preventDefault(); if (!live() || desk.phase !== "row") return; if (e.ctrlKey) { desk.zoomTo = clamp(desk.zoomTo - e.deltaY * .01); return; } wheel += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 33 : 1); const k = Math.trunc(wheel / 50); if (k) { wheel -= k * 50; auto = null; desk.autoRate = 0; desk.step(clamp(k, -4, 4)); } }, { passive: false });
  addEventListener("keydown", e => {
    if (e.defaultPrevented || ui.busy || e.ctrlKey || e.metaKey || e.altKey) return; sound.wake(); if (busy) { if (e.code === "Space" || e.key === "Escape") { e.preventDefault(); busy = false; } return; } if (place === "title" && (e.key === "Enter" || e.code === "Space") && document.activeElement?.tagName !== "BUTTON") { const b = ui.titleBox.querySelector(".btn.main"); if (b) { e.preventDefault(); b.click(); } return; } if (place !== "desk" || !state.lot) return; const k = e.key.toLowerCase(), row = desk.phase === "row", onBtn = document.activeElement?.tagName === "BUTTON"; let hit = true;
    if (row && (k === "arrowright" || k === "d")) desk.step(1); else if (row && (k === "arrowleft" || k === "a")) desk.step(-1); else if (e.repeat) hit = k === " " && !onBtn; else if (row && (k === "k" || k === "arrowup")) keepIt(); else if (row && (k === "f" || k === "arrowdown")) desk.turn(); else if (row && k === "l") closer(); else if (row && k === "h") hunt(); else if (row && k === "enter" && !onBtn) finish(); else if (desk.phase === "stack" && k === "x") desk.finishRoll(); else if (k === " " && !(onBtn && document.activeElement.closest(".hud"))) { const m = ui.bar.querySelector(".btn.main"); row ? desk.step(1) : m?.click(); } else hit = false;
    if (hit) e.preventDefault();
  });
  addEventListener("visibilitychange", () => { if (document.hidden) write(); }); addEventListener("pagehide", write);
}

boot().catch(e => { console.error(e); ui.fail(e?.name === "InvalidStateError" ? "This browser cannot open the game’s pictures, which are AVIF files. A current Chrome, Edge, Firefox or Safari can." : "Something did not load. Keep index.html next to its assets folder and try again."); });
// handy in the console, and for automated checks
window.faceValue = { state, ui, sound, clock, get desk() { return desk; }, get bank() { return bank; }, get scene() { return scene; }, get place() { return place; }, hand, goHome, loadPack, DENOMS };
