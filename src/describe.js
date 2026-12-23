import { coinFinish } from "./finish.js";
// Puts a coin or a bill into words: for the caption, the tally pad, the report and the album.
import { DENOMS, keeper, worth, silverOz, mintageOf, privyOf } from "./odds.js";
import { nameOf, dateText, metalOf } from "./faces.js";
import { BANKS, serial, digits, fancy, twin, noteKeeper, noteWorth } from "./cash.js";

const METAL = { copper: "95% copper", zinc: "Copper-plated zinc", steel: "Zinc-coated steel", nickel: "Copper-nickel", war: "35% silver", clad: "Clad", silver: "90% silver", silver40: "40% silver", brass: "Manganese brass", gold: "Gold-plated" };
const NOUN = { cent: "cent", nickel: "nickel", dime: "dime", quarter: "quarter", half: "half", dollar: "dollar" };
const many = n => n >= 1e9 ? `${(n / 1e9).toFixed(2)} billion` : n >= 1e7 ? `${Math.round(n / 1e6)} million` : n >= 1e6 ? `${(n / 1e6).toFixed(1)} million` : n.toLocaleString("en-US");
const grade = w => w < .03 ? "fresh from the Mint" : w < .12 ? "barely worn" : w < .32 ? "light wear" : w < .58 ? "worn" : w < .9 ? "well worn" : "worn nearly smooth";
const cap = s => s[0].toUpperCase() + s.slice(1);

export const reason = c => c.note ? noteKeeper(c) : keeper(c);
export const valueOf = c => c.note ? noteWorth(c) : worth(c);
export const faceValue = c => c.note ? c.face : DENOMS[c.den].value;
export const silver = c => c.note ? 0 : silverOz(c);

// the few words a hunter would write on a cardboard flip
function tag(c) {
  if (c.note) {
    if (c.type[0] === "s" && c.type[1] === "c") return `$${c.face} Silver issue`; if (c.type.startsWith("us")) return `Ruby issue $${c.face}`; if (c.type === "s20" || c.type === "s100") return `${c.series} Archive issue $${c.face}`;
    const f = fancy(c); if (twin(c)) return "2013-B twin star $1"; if (c.suf === "*") return `$${c.face} star note`; return f ? `$${c.face} ${f[0].split(",")[0].toLowerCase()}` : `${c.series} $${c.face}`;
  }
  const y = c.nodate ? "No-date" : c.y + (c.m ? "-" + c.m : ""); if (c.v === "ddo") return `${y} doubled die`; if (c.plated) return `${y} gold-plated`;
  const n = { wheat: "wheat", steel: "steel cent", indian: "Indian Head", buffalo: "Buffalo", vnick: "V nickel", war: "war nickel", mercury: "Mercury", roosevelt_silver: "silver dime", washington_silver: "silver quarter", slq: "Standing Liberty", kennedy_40: "40% half", kennedy_90: "90% half", franklin: "Franklin", walker: "Walker", barber: "Barber " + c.den }[c.d];
  const pm = { july4: "July 4th quarter", r911: "9/11 half" }[privyOf(c)]; if (pm) return `${y} ${pm}`;
  if (n) return `${y} ${n}`; if (c.proof) return `${y} proof`; return `${y} ${NOUN[c.den]}`;
}
export function describe(c) {
  if (c.note) {
    const [city] = BANKS[c.pre.at(-1)] || [], frn = /^[bms]\d/.test(c.type), kind = (c.type.startsWith("sc") ? "Silver" : c.type.startsWith("us") ? "Ruby" :
      c.type.startsWith("s") ? "Archive" : c.type.startsWith("m") ? "Heritage" : "Landscape") + " scrip";
    return { note: true, date: serial(c), name: `$${c.face} ${kind}, series ${c.series}`, facts: [frn && city, c.run ? `${many(c.run)} printed in this ${c.suf === "*" ? "star run" : "run"}` : "", c.wear < .05 ? "crisp" : c.wear < .25 ? "light folds" : c.wear < .55 ? "circulated" : "soft and worn"].filter(Boolean).join(", "), why: noteKeeper(c), short: tag(c) };
  }
  const n = mintageOf(c), metal = METAL[metalOf(c)]; return { date: dateText(c), name: nameOf(c), facts: [metal, c.proof ? "proof, sold to collectors" : n ? `${many(n)} struck` : "", c.proof ? "" : grade(coinFinish(c)?.wear ?? c.wear)].filter(Boolean).join(", "), why: keeper(c), short: tag(c) };
}
