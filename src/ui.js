import { version } from "../version.json";
// Everything drawn in HTML on top of the scenes: the order slip, captions, action bar, black fades and paper panels.
import { COIN_ROWS, STRAPS, ASKS, itemById } from "./catalog.js";
import { BANK } from "./bank.js";
import { money, count } from "./save.js";

// h("div.class", { attrs, onclick }, children…)
export function h(tag, attrs, ...kids) {
  const [name, ...cls] = tag.split("."), e = document.createElement(name || "div"); if (cls.length) e.className = cls.join(" "); if (attrs && (attrs.nodeType || typeof attrs !== "object" || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
  for (const k in attrs || {}) { const v = attrs[k]; if (v === undefined || v === null || v === false) continue; if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (k === "html") e.innerHTML = v; else e.setAttribute(k, v === true ? "" : v); }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) e.append(c); return e;
}
const sleep = s => new Promise(r => setTimeout(r, s * 1000));
const PEN = '<svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M60 3C32 0 5 8 4 20c-1 13 26 18 50 17 26-1 43-9 42-19C95 7 68 1 40 5"/></svg>';
const TICK = '<svg viewBox="0 0 24 22" aria-hidden="true"><path pathLength="1" d="M4 12c2 2 4 4 5 8C12 12 16 6 22 2"/></svg>';

export class UI {
  constructor(root) {
    this.root = root; const add = e => (root.append(e), e);
    this.hud = add(h("div.hud", { hidden: true })); this.caption = add(h("div.caption", { hidden: true, "aria-live": "polite" })); this.bar = add(h("div.bar", { hidden: true })); this.speech = add(h("div.speech", { hidden: true })); this.slipBox = add(h("div"));
    this.titleBox = add(h("div.title")); this.veil = add(h("div.veil", { hidden: true, onpointerdown: e => { if (e.target === this.veil && this.canClose) this.close(); } })); this.black = add(h("div.fade.on", h("p", { "aria-live": "polite" })));
    addEventListener("keydown", e => { if (!this.veil.hidden) { if (e.key === "Escape" && this.canClose) { e.preventDefault(); e.stopImmediatePropagation(); this.close(); } else if (e.key === "Tab") this.trap(e); } }, true);
  }

  // ---------------------------------------------------------------- black screen with a line of text
  async fadeOut(text, hold = 1.6) { const p = this.black.firstChild; p.className = ""; this.black.classList.add("on"); await sleep(.95); if (text) { p.textContent = text; void p.offsetWidth; p.className = "on"; await sleep(.5 + hold); } }
  async fadeIn() { const p = this.black.firstChild; if (p.className) { p.className = ""; await sleep(.55); } this.black.classList.remove("on"); await sleep(.5); p.textContent = ""; }

  // ---------------------------------------------------------------- first screen
  title({ ready, resume, start, openShelf, options }) {
    const b = this.titleBox;
    b.hidden = false;
    b.classList.remove("off");
    b.replaceChildren(
      h("h1", "Face", h("br"), "Value"),
      h("p", "Hunt rolls and fill your albums. A compass stands in for Sacagawea on two dollar series. Prairie & Main bills are fictional."),
      (this.go = h("div.go", h("span.load", "Opening the bank"))),
      h("small.game-version", { style: "position:absolute;left:max(7vw,24px);bottom:max(3vh,env(safe-area-inset-bottom));font-size:clamp(13px,1vw,16px);font-variant-numeric:tabular-nums;letter-spacing:.03em;opacity:.78;text-shadow:0 1px 4px #000" }, "Version " + version)
    );
    this.titleReady = () => this.go.replaceChildren(h("button.btn.main", { onclick: start }, resume ? "Back to your desk" : "Walk in"), h("button.btn", { onclick: openShelf }, "Album shelf"), h("button.btn", { onclick: options }, "Options")); if (ready) this.titleReady();
  }
  loading(k) { const s = this.go?.querySelector(".load"); if (s) s.textContent = `Opening the bank, ${Math.round(k * 100)}%`; }
  async endTitle() { this.titleBox.classList.add("off"); await sleep(.8); this.titleBox.hidden = true; this.titleBox.replaceChildren(); }

  // ---------------------------------------------------------------- top line
  setHud({ title, sub, map, meter, amount, label, buttons }) {
    this.hud.hidden = false; const left = h("div", h("div.hud-lot", title), sub ? h("div.hud-sub", sub) : null);
    if (map) left.append((this.mapBox = h("div.map", { role: "img", "aria-label": "Rolls searched" }, map.map(c => h("i" + (c ? "." + c : "")))))); if (meter !== undefined) left.append(h("div.meter", h("i", { style: `width:${meter * 100}%` })));
    this.hud.replaceChildren(left, h("div.hud-right", h("div.hud-money", amount, label ? h("small", label) : null), h("div.hud-btns", buttons.map(b => h("button.btn", { onclick: b.act }, b.short ? [h("span.long", b.label), h("span.short", b.short)] : b.label)))));
  }
  hideHud() { this.hud.hidden = true; }

  // ---------------------------------------------------------------- action bar. buttons: { label, key, main, act, hold, pressed, off } or "gap"
  setBar(hint, buttons) {
    if (!hint && !buttons?.length) { this.bar.hidden = true; return; } this.bar.hidden = false; const had = this.bar.contains(document.activeElement) ? document.activeElement.dataset.k : null;
    const row = h("div.bar-row", (buttons || []).map(b => {
      if (b === "gap") return h("span.gap"); const e = h("button.btn" + (b.main ? ".main" : ""), { disabled: b.off, "data-k": b.label, "aria-pressed": b.pressed === undefined ? undefined : String(b.pressed) }, b.label, b.key ? h("kbd", b.key) : null);
      if (b.hold) { let held = 0; e.addEventListener("pointerdown", () => { held = setTimeout(() => { held = -1; b.hold(true); }, 260); }); const up = () => { if (held === -1) { b.hold(false); held = -2; } else clearTimeout(held); }; for (const t of ["pointerup", "pointerleave", "pointercancel"]) e.addEventListener(t, up); e.addEventListener("click", () => { if (held === -2) { held = 0; return; } b.act(); }); } else e.addEventListener("click", b.act); return e;
    })); this.bar.replaceChildren(...(hint ? [h("p.bar-hint", hint)] : []), row); if (had) [...row.children].find(e => e.dataset.k === had)?.focus({ preventScroll: true }); this.root.style.setProperty("--bar", this.bar.offsetHeight - 60 + "px");
  }
  hint(text) { const p = this.bar.querySelector(".bar-hint"); if (p) p.textContent = text; }

  // ---------------------------------------------------------------- what is in your hand
  setCaption(c, quiet) {
    const b = this.caption; if (!c) { b.hidden = true; return; } b.hidden = false; b.classList.toggle("note", !!c.note); b.setAttribute("aria-live", quiet ? "off" : "polite");
    b.replaceChildren(h("div.date", c.date), h("div.name", c.name), h("div.facts", c.facts), ...(c.why ? [h("div.why", h("span", c.why))] : []));
  }

  // ---------------------------------------------------------------- the teller
  async say(text, replies) {
    const id = (this.line = (this.line || 0) + 1); this.speech.hidden = false; const p = h("p", { "aria-label": text }), box = h("div.reply"); this.speech.replaceChildren(p, box); const words = text.split(" ");
    for (let i = 0; i < words.length; i++) { if (this.line !== id) return; p.append((i ? " " : "") + words[i]); await sleep(.055 + words[i].length * .011 + (/[.?!,]$/.test(words[i]) ? .16 : 0)); }
    if (this.line === id && replies) box.append(...replies.map((r, i) => h("button.btn" + (i ? "" : ".main"), { onclick: () => { box.replaceChildren(); r.act(); } }, r.label)));
  }
  hush() { this.line = (this.line || 0) + 1; this.speech.hidden = true; }

  // ---------------------------------------------------------------- order slip
  slip({ savings, date, give, sound }) {
    let sel = null; const picks = new Map(), total = h("b", ""), go = h("button.give", { disabled: true, onclick: () => { el.classList.add("away"); give(itemById(sel)); } }, "Hand it over");
    const choose = id => { sel = sel === id ? null : id; sound?.pen(); for (const [k, e] of picks) e.setAttribute("aria-pressed", String(k === sel)); const i = sel && itemById(sel); total.textContent = !i ? "" : i.cost ? money(i.cost, true) : "whatever you have"; go.disabled = !sel; };
    const cell = i => { const b = h("button.pick", { "data-id": i.id, "aria-pressed": "false", "aria-label": `${i.title}, ${money(i.cost)}${i.order ? ", by order" : ""}`, disabled: i.cost > savings, title: i.cost > savings ? "More than your savings" : undefined, onclick: () => choose(i.id) }, money(i.cost), i.order ? h("sup", "†") : null); b.insertAdjacentHTML("beforeend", PEN); picks.set(i.id, b); return b; };
    const strap = i => { const b = cell(i); b.firstChild.textContent = "$" + i.face; return b; };
    const ask = i => { const box = h("span.box", { html: TICK }), b = h("button.pick", { "data-id": i.id, "aria-pressed": "false", onclick: () => choose(i.id) }, box, h("span", i.name), h("small", i.note)); picks.set(i.id, b); return b; };
    const el = h("section.slip.away", { "aria-label": "Change order slip" }, h("h2", BANK), h("div.form", "Coin and currency order, " + date),
      h("table", h("thead", h("tr", h("th", "Coin"), h("th", "5 rolls"), h("th", "Box"), h("th", "Bag"))), h("tbody", COIN_ROWS.map(r => h("tr", h("th", { scope: "row" }, r.name), r.cells.map(c => h("td", cell(c))))))),
      h("h3", "Collector scrip, strap of 100 notes"), h("div.straps", STRAPS.map(strap)), h("h3", "Or ask at the window"), h("div.asks", ASKS.map(ask)),
      h("p.note", h("sup", "†"), " Comes with Thursday’s delivery."), h("div.foot", h("div.total", "Total", total), go));
    this.slipBox.replaceChildren(el); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove("away"))); return { close: () => { el.classList.add("away"); setTimeout(() => el.remove(), 600); }, back: () => el.classList.remove("away") };
  }

  // ---------------------------------------------------------------- paper panels
  open(sheet, { closable = true, onclose } = {}) {
    this.onclose = onclose; this.canClose = closable; this.before = document.activeElement; if (closable) sheet.prepend(h("button.close", { "aria-label": "Close", onclick: () => this.close() }, "×")); sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true"); sheet.tabIndex = -1; this.veil.replaceChildren(sheet); this.veil.hidden = false; sheet.focus({ preventScroll: true }); return sheet;
  }
  close() { if (this.veil.hidden) return; this.veil.hidden = true; this.veil.replaceChildren(); const f = this.onclose; this.onclose = null; this.before?.focus?.({ preventScroll: true }); f?.(); }
  get busy() { return !this.veil.hidden; }
  trap(e) { const f = [...this.veil.querySelectorAll("button:not(:disabled),select:not(:disabled),a[href]")]; if (!f.length) return; const a = document.activeElement, i = f.indexOf(a); if (e.shiftKey && i <= 0) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }
  toggle(label, note, value, set) { const b = h("button.opt", { role: "switch", "aria-checked": String(value), onclick: () => { value = !value; b.setAttribute("aria-checked", String(value)); set(value); } }, h("span", label, h("small", note)), h("i")); return b; }
  fail(text) { this.root.append(h("div.fail", h("p", text))); this.black.classList.remove("on"); }
}
export { money, count };
