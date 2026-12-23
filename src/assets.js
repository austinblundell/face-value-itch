// Binary assets live in small script files (base64) so the game also runs from a double-clicked index.html,
// where browsers refuse fetch(). Each file calls CRH_PACK(name, { key: "mime;base64" }).
const packs = new Map(), bins = new Map(); let base = "assets/";
window.CRH_PACK = (name, items) => { for (const k in items) bins.set(k, items[k]); packs.get(name)?.ok(); };
export const INDEX = () => window.CRH_INDEX || {};

export function loadPack(name) {
  let p = packs.get(name); if (p) return p.done;
  p = {}; p.done = new Promise((ok, no) => {
    p.ok = ok; const s = document.createElement("script"); s.src = base + name + ".js"; s.async = true; s.onerror = () => { packs.delete(name); s.remove(); no(new Error("Could not load " + name)); };
    s.onload = () => s.remove(); document.head.append(s);
  });
  packs.set(name, p); return p.done;
}
export async function blob(key) {
  if (!bins.has(key)) { const pack = INDEX()[key]; if (!pack) throw new Error("Unknown asset " + key); await loadPack(pack); }
  const v = bins.get(key); if (v instanceof Blob) return v;
  const i = v.indexOf(";"), bin = atob(v.slice(i + 1)), a = new Uint8Array(bin.length); for (let j = 0; j < a.length; j++) a[j] = bin.charCodeAt(j);
  const b = new Blob([a], { type: v.slice(0, i) }); bins.set(key, b); return b;
}
export const has = key => bins.has(key) || key in INDEX();
export async function bitmap(key, opt) { return createImageBitmap(await blob(key), { colorSpaceConversion: "none", premultiplyAlpha: "none", ...opt }); }
const urls = new Map();
export async function url(key) { if (!urls.has(key)) urls.set(key, URL.createObjectURL(await blob(key))); return urls.get(key); }
