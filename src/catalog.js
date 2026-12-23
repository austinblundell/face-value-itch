// What a branch will hand over the counter, and what the person behind it says about it.
import { DENOMS, rng } from "./odds.js";

const BAG = { cent: 50, nickel: 200, dime: 1000, quarter: 1000, half: 1000, dollar: 2000 };     // Federal Reserve bag sizes, dollars
const WORD = { cent: "pennies", nickel: "nickels", dime: "dimes", quarter: "quarters", half: "halves", dollar: "dollar coins" };
export const FACE = [1, 2, 5, 10, 20, 50, 100];
const cap = s => s[0].toUpperCase() + s.slice(1), dollars = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: v % 1 ? 2 : 0 });

// the printed order slip
export const COIN_ROWS = Object.keys(DENOMS).map(den => {
  const d = DENOMS[den], roll = d.value * d.roll, box = roll * d.rolls, name = den === "half" ? "Half dollars" : d.plural;
  return { den, name, cells: [
    { id: den + "-rolls", den, form: "rolls", n: 5, cost: roll * 5, label: `five rolls of ${WORD[den]}`, title: `${cap(WORD[den])}, 5 rolls` },
    { id: den + "-box", den, form: "box", n: d.rolls, cost: box, order: den === "half" || den === "dollar", label: `a box of ${WORD[den]}`, title: `${cap(WORD[den])}, ${dollars(box)} box` },
    { id: den + "-bag", den, form: "bag", n: Math.round(BAG[den] / roll), cost: BAG[den], order: true, label: `a bag of ${WORD[den]}`, title: `${cap(WORD[den])}, ${dollars(BAG[den])} bag` },
  ] };
});
export const STRAPS = FACE.map(v => ({ id: "strap-" + v, form: "strap", face: v, n: 100, cost: v * 100, order: v === 2, label: `a strap of ${v === 1 ? "ones" : v === 2 ? "twos" : v === 5 ? "fives" : v === 10 ? "tens" : v === 20 ? "twenties" : v === 50 ? "fifties" : "hundreds"}`, title: `$${v} bills, ${dollars(v * 100)} strap` }));
export const ASKS = [
  { id: "ask-cwr", form: "cwr", name: "Customer-wrapped rolls", note: "whatever people turned in", label: "any customer rolls" },
  { id: "ask-tray", form: "tray", name: "Loose halves and big dollars", note: "from the drawer", label: "anything odd in the drawer" },
  { id: "ask-reject", form: "reject", name: "Coin counter reject tray", note: "what the machine spat out", label: "the reject tray" },
];
export const itemById = id => COIN_ROWS.flatMap(r => r.cells).concat(STRAPS, ASKS).find(i => i.id === id);

// what happens when you hand the slip over: { item } to buy now, { wait } if it has to be ordered, { none } if there is nothing today
export function fulfil(item, seed) {
  const R = rng(seed * 7919 + item.id.length * 131 + item.id.charCodeAt(0)); for (let i = 0; i < 3; i++) R();
  if (item.form === "cwr") {
    if (R.chance(.28)) return { none: 1 }; const den = ["cent", "nickel", "dime", "quarter", "half", "dollar"][R.weighted([30, 16, 20, 18, 12, 4])], n = den === "half" ? 1 + R.int(7) : 2 + R.int(9), d = DENOMS[den];
    return { item: { ...item, den, n, cost: d.value * d.roll * n, title: `${cap(WORD[den])}, ${n} customer ${n === 1 ? "roll" : "rolls"}`, what: `${n} ${n === 1 ? "roll" : "rolls"} of ${WORD[den]}` } };
  }
  if (item.form === "tray") { if (R.chance(.34)) return { none: 1 }; const den = R.chance(.72) ? "half" : "dollar", k = den === "half" ? 7 + R.int(24) : 5 + R.int(18); return { item: { ...item, den, n: 1, coins: k, ike: den === "dollar", cost: DENOMS[den].value * k, title: den === "half" ? `${k} loose halves` : `${k} loose dollars`, what: `${k} loose ${den === "half" ? "halves" : "dollars"}` } }; }
  if (item.form === "reject") { if (R.chance(.4)) return { none: 1 }; const den = ["cent", "nickel", "dime", "quarter"][R.weighted([4, 3, 4, 2])], k = 8 + R.int(26); return { item: { ...item, den, n: 1, coins: k, cost: DENOMS[den].value * k, title: `Reject tray, ${k} ${WORD[den]}`, what: `${k} ${WORD[den]}` } }; }
  const stock = item.form === "strap" ? { 50: .7, 100: .9 }[item.face] ?? 1 : item.form === "box" ? { cent: .55, nickel: .75, dime: .88, quarter: .95 }[item.den] ?? 0 : { half: .5, dollar: .55, cent: .9 }[item.den] ?? 1;
  return item.order || !R.chance(stock) ? { wait: 1, item } : { item };
}

// ---------------------------------------------------------------- lines for the teller
const pick = (a, k) => a[k % a.length];
export const LINES = {
  hello: k => pick(["Good morning. What can I get you?", "Morning! What'll it be today?", "Hi there. Change order?", "Back again. What are we hunting today?", "Good to see you. Same as last time, or something new?"], k ? 1 + k : 0),
  returned: k => pick(["You're all set, that's back in your savings. Anything else?", "Counted and credited. What's next?", "The machine agrees with you. Another one?"], k),
  got: (i, k) => i.form === "box" ? ({
    cent: pick(["A whole box of pennies. You know they stopped making these.", "Pennies. Careful, that box is about fourteen pounds."], k), nickel: pick(["Nickels, two thousand of them. Lift with your knees.", "One box of nickels. Nobody ever asks for nickels."], k),
    dime: pick(["Dimes, twenty-five hundred. Here you go.", "One box of dimes. Good luck with it."], k), quarter: pick(["Quarters. Doing laundry for the whole county?", "One box of quarters. Two thousand coins in there."], k),
    half: pick(["Your halves came in. I had to sign for these.", "One box of halves. You're the only one who asks."], k), dollar: pick(["Dollar coins. These have been in the vault a while.", "One box of dollars. Please don't bring them all back here."], k) }[i.den])
    : i.form === "bag" ? pick(["I'll need the cart for this one.", "That's the whole bag. Mind the seal."], k) : i.form === "strap" ? (i.face === 2 ? "Twos! They'd been sitting in the vault." : pick(["One strap, hundred notes. Count it if you like.", "Fresh strap. I counted it twice."], k))
    : i.form === "cwr" ? `I have ${i.what} somebody brought in. We don't open them, so no promises.` : i.form === "tray" ? `Let me see. ${cap(i.what)}. They just take up room in my drawer.` : i.form === "reject" ? `The machine kicked out ${i.what}. Face value and they're yours.` : pick(["Five rolls, coming up.", "Sure, five rolls. Here you are."], k),
  wait: (i, k) => i.form === "box" && i.den === "cent" ? "I'm out of penny boxes. They quit making them, so it's whatever comes back in. I can have one Thursday." : i.den === "half" ? "We don't keep halves on hand. I can put them on Thursday's order." : i.den === "dollar" ? "Dollar coins have to be ordered. Thursday's truck, if that works." : i.form === "bag" ? "A full bag comes from the Fed. I can have it Thursday." : i.face === 2 ? "Nobody stocks twos. I can order a strap for Thursday." : pick(["I'm out right now. I can have it Thursday.", "We ran through those yesterday. Thursday okay?"], k),
  none: (i, k) => i.form === "cwr" ? pick(["No customer rolls today. Try me tomorrow.", "Nobody's brought any in. Sorry."], k) : i.form === "tray" ? pick(["Nothing odd in the drawer today.", "Just checked. No halves, no big dollars."], k) : pick(["The tray's empty. Someone beat you to it.", "Machine's clean today."], k),
  arrived: i => `It's here. ${cap(i.label)}, just like you ordered.`,
  broke: () => "That's more than you have in savings.",
};
