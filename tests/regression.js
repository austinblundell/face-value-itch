// Run via build.py --test. Expected digests were computed with the shipped 0.1.0
// functions on these inputs. The tests exercise source modules independently.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { issues, boxProfile, rollOf } from "../src/odds.js";
import { facesOf, stamps } from "../src/faces.js";
import { strapOf } from "../src/cash.js";
import { params } from "../src/coins.js";
import { describe, valueOf as worth, reason } from "../src/describe.js";
import { layoutCoinAlbum } from "../src/catalogue.js";
import { createAlbumHunt } from "../src/hunt.js";
import { coinFinish } from "../src/finish.js";

const expected = {
  "cent": "3fee155e6f1afd9116c365af9c3062c660f205050d993cc09a813034035d8ff9",
  "nickel": "6339aa02ac174086c349065392c6ebdc24f01d8f3952919fbdcbaf8550e6c680",
  "dime": "b70aa8b7cd5e9605e8725675362ae1ee46955fd4a22ca845b4cd21e16c3fbb96",
  "quarter": "96ba5a0cea1c9b62cf7ef2a3e6450cd5fb0afff63252a7c58a5d10612938f3b8",
  "half": "53ebb3eb1c5c81d3e834890e1c1fa41c969a3a4815e854f8ffe4b8b08c0fbc71",
  "dollar": "8ca0275fec4ba214112369dc5375524f395ad9ad22c1d27cd9e436e96b727390",
  "customer dollars": "4add77565bba890182963aee5891212485df549eb5e109d2a514f947fecf07e7",
  "notes": "ee0748ee010a8e306ea3e3a4df96ed174b01c2d16efaa5b0e63cbd70422eb1a3"
};
const index = readFileSync("assets/index.js", "utf8");
const atlas = JSON.parse(index.split("window.CRH_GLYPHS=")[1].split(";")[0]);
function check(name, sample) {
  const hash = createHash("sha256");
  sample(value => hash.update(JSON.stringify(value) + "\n"));
  const digest = hash.digest("hex");
  assert.equal(digest, expected[name], name);
  console.log("Passed", name);
}

let records = 0;
for (const den of ["cent", "nickel", "dime", "quarter", "half", "dollar"]) {
  check(den, record => {
    const pools = issues(den);
    record(pools);
    for (const row of Object.values(pools).flat()) {
      const c = { den, ...row, seed: 1234, wear: .62, grime: .3, tone: .47, luster: .3 };
      record([facesOf(c), stamps(c, "o", atlas), stamps(c, "r", atlas),
        params(c), coinFinish(c), describe(c), worth(c)]);
      records++;
    }
    const sample = [];
    for (const kind of ["bwr", "cwr"]) {
      for (let seed = 1; seed <= 10; seed++) {
        const profile = boxProfile(den, seed, { kind });
        for (let i = 0; i < 50; i++) {
          const roll = rollOf(profile, i);
          record([roll, roll.coins.map(c => [params(c), coinFinish(c), describe(c), worth(c)])]);
          if (i === 0) sample.push(...roll.coins.slice(0, 5));
        }
      }
    }
    record(layoutCoinAlbum(den, pools, sample.slice(0, 25)));
    const state = { finds: sample.slice(0, 10), lot: { item: { den }, kept: [] } };
    const hunt = createAlbumHunt(state, issues, c => !!reason(c));
    record(hunt.collect(sample.slice(10), 3));
  });
}
assert.equal(records, 1983);
check("customer dollars", record => {
  for (let seed = 1; seed <= 2000; seed++) {
    record(rollOf(boxProfile("dollar", seed, { kind: "cwr", noFresh: true }), 0));
  }
});
check("notes", record => {
  for (const face of [1, 2, 5, 10, 20, 50, 100]) {
    for (let seed = 1; seed <= 20; seed++) {
      record(strapOf(face, seed).map(n => [n, describe(n), worth(n), reason(n)]));
    }
  }
});
