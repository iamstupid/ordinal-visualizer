import { CNF, CNFNotation } from "./cnf";

let passed = 0, failed = 0;
function assert(cond: boolean, msg: string) {
  if (!cond) { console.error(`  ✗ ${msg}`); failed++; }
  else { console.log(`  ✓ ${msg}`); passed++; }
}

function take<T>(iter: Iterable<T>, n: number): T[] {
  const out: T[] = [];
  for (const x of iter) { out.push(x); if (out.length >= n) break; }
  return out;
}

const O = CNF.ZERO;
const ONE = CNF.ONE;
const w = CNF.OMEGA;
const w2 = CNF.power(CNF.nat(2));       // ω^2
const ww = CNF.power(w);                // ω^ω
const www = CNF.power(ww);              // ω^ω^ω

console.log("=== CNF tests ===\n");

// ─── Kind classification ─────────────────────────────────────
console.log("Kind:");
assert(O.kind === "zero", "0 is zero");
assert(ONE.kind === "successor", "1 is successor");
assert(CNF.nat(5).kind === "successor", "5 is successor");
assert(w.kind === "limit", "ω is limit");
assert(w2.kind === "limit", "ω^2 is limit");
assert(ww.kind === "limit", "ω^ω is limit");

// ω + 1 is successor
const wp1 = new CNF([{ exp: ONE, coeff: 1 }, { exp: O, coeff: 1 }]);
assert(wp1.kind === "successor", "ω+1 is successor");

// ω·2 is limit
const w_2 = new CNF([{ exp: ONE, coeff: 2 }]);
assert(w_2.kind === "limit", "ω·2 is limit");

// ─── Comparison ──────────────────────────────────────────────
console.log("\nComparison:");
assert(O.lt(ONE), "0 < 1");
assert(ONE.lt(w), "1 < ω");
assert(w.lt(w2), "ω < ω^2");
assert(w2.lt(ww), "ω^2 < ω^ω");
assert(ww.lt(www), "ω^ω < ω^ω^ω");
assert(w.eq(w), "ω = ω");
assert(wp1.gt(w), "ω+1 > ω");
assert(wp1.lt(w_2), "ω+1 < ω·2");

// ─── toString ────────────────────────────────────────────────
console.log("\ntoString:");
assert(O.toString() === "0", `0: "${O}"`);
assert(ONE.toString() === "1", `1: "${ONE}"`);
assert(CNF.nat(5).toString() === "5", `5: "${CNF.nat(5)}"`);
assert(w.toString() === "ω", `ω: "${w}"`);
assert(w2.toString() === "ω^2", `ω^2: "${w2}"`);
assert(ww.toString() === "ω^ω", `ω^ω: "${ww}"`);
assert(www.toString() === "ω^ω^ω", `ω^ω^ω: "${www}"`);
assert(w_2.toString() === "ω·2", `ω·2: "${w_2}"`);
assert(wp1.toString() === "ω + 1", `ω+1: "${wp1}"`);

const complex = new CNF([
  { exp: w, coeff: 2 },
  { exp: CNF.nat(3), coeff: 1 },
  { exp: ONE, coeff: 5 },
  { exp: O, coeff: 7 },
]);
console.log(`  complex: "${complex}"`);
assert(complex.toString() === "ω^ω·2 + ω^3 + ω·5 + 7", `complex CNF`);

// ─── Predecessor ─────────────────────────────────────────────
console.log("\nPredecessor:");
assert(ONE.predecessor().eq(O), "1-1 = 0");
assert(CNF.nat(5).predecessor().eq(CNF.nat(4)), "5-1 = 4");
assert(wp1.predecessor().eq(w), "(ω+1)-1 = ω");

// ─── Fundamental sequence: ω ──────────────────────────────
console.log("\nFundamental sequence of ω:");
{
  const seq = take(w.fundamentalSequence(), 5);
  const strs = seq.map(s => s.toString());
  console.log(`  ω[0..4] = [${strs}]`);
  assert(strs[0] === "0", "ω[0] = 0");
  assert(strs[1] === "1", "ω[1] = 1");
  assert(strs[2] === "2", "ω[2] = 2");
  assert(strs[3] === "3", "ω[3] = 3");
}

// ─── ω·2: [0, 1, 2, ..., ω, ω+1, ω+2, ...] ─────────────
console.log("\nFundamental sequence of ω·2:");
{
  const seq = take(w_2.fundamentalSequence(), 6);
  const strs = seq.map(s => s.toString());
  console.log(`  (ω·2)[0..5] = [${strs}]`);
  assert(strs[0] === "ω", "(ω·2)[0] = ω");
  assert(strs[1] === "ω + 1", "(ω·2)[1] = ω+1");
  assert(strs[2] === "ω + 2", "(ω·2)[2] = ω+2");
}

// ─── ω^2: [0, ω, ω·2, ω·3, ...] ──────────────────────────
console.log("\nFundamental sequence of ω^2:");
{
  const seq = take(w2.fundamentalSequence(), 5);
  const strs = seq.map(s => s.toString());
  console.log(`  (ω^2)[0..4] = [${strs}]`);
  assert(strs[0] === "0", "(ω^2)[0] = 0");
  assert(strs[1] === "ω", "(ω^2)[1] = ω");
  assert(strs[2] === "ω·2", "(ω^2)[2] = ω·2");
  assert(strs[3] === "ω·3", "(ω^2)[3] = ω·3");
}

// ─── ω^ω: [1, ω, ω^2, ω^3, ...] ──────────────────────────
console.log("\nFundamental sequence of ω^ω:");
{
  const seq = take(ww.fundamentalSequence(), 5);
  const strs = seq.map(s => s.toString());
  console.log(`  (ω^ω)[0..4] = [${strs}]`);
  assert(strs[0] === "1", "(ω^ω)[0] = 1");
  assert(strs[1] === "ω", "(ω^ω)[1] = ω");
  assert(strs[2] === "ω^2", "(ω^ω)[2] = ω^2");
  assert(strs[3] === "ω^3", "(ω^ω)[3] = ω^3");
}

// ─── ω^ω^ω: [1, ω^ω, ω^ω^2, ω^ω^3, ...] ──────────────
// Wait - ω^ω is limit, so ω^ω^ω[n] = ω^(ω^ω[n])
console.log("\nFundamental sequence of ω^ω^ω:");
{
  const seq = take(www.fundamentalSequence(), 5);
  const strs = seq.map(s => s.toString());
  console.log(`  (ω^ω^ω)[0..4] = [${strs}]`);
  assert(strs[0] === "ω", "(ω^ω^ω)[0] = ω^1 = ω");
  assert(strs[1] === "ω^ω", "(ω^ω^ω)[1] = ω^ω");
  assert(strs[2] === "ω^ω^2", "(ω^ω^ω)[2] = ω^(ω^2)");
}

// ─── ω^(ω+1): ω^ω · ω, so [ω^ω, ω^ω·2, ω^ω·3, ...] ──
console.log("\nFundamental sequence of ω^(ω+1):");
{
  const wp1exp = new CNF([{ exp: ONE, coeff: 1 }, { exp: O, coeff: 1 }]); // ω+1
  const w_wp1 = CNF.power(wp1exp); // ω^(ω+1)
  const seq = take(w_wp1.fundamentalSequence(), 4);
  const strs = seq.map(s => s.toString());
  console.log(`  [${strs}]`);
  assert(strs[0] === "0", "ω^(ω+1)[0] = 0");
  assert(strs[1] === "ω^ω", "ω^(ω+1)[1] = ω^ω");
  assert(strs[2] === "ω^ω·2", "ω^(ω+1)[2] = ω^ω·2");
  assert(strs[3] === "ω^ω·3", "ω^(ω+1)[3] = ω^ω·3");
}

// ─── Monotonicity check ──────────────────────────────────────
console.log("\nMonotonicity:");
for (const [name, ord] of [["ω", w], ["ω^2", w2], ["ω^ω", ww], ["ω^ω^ω", www]] as const) {
  const seq = take((ord as CNF).fundamentalSequence(), 10);
  let mono = true;
  for (let i = 1; i < seq.length; i++) {
    if (!seq[i - 1].lt(seq[i])) { mono = false; break; }
  }
  assert(mono, `${name} fundamental sequence is strictly increasing`);
}

// ─── Convergence: each term < the limit ──────────────────────
console.log("\nBoundedness:");
for (const [name, ord] of [["ω", w], ["ω^2", w2], ["ω^ω", ww], ["ω^ω^ω", www]] as const) {
  const seq = take((ord as CNF).fundamentalSequence(), 10);
  let bounded = true;
  for (const s of seq) {
    if (!s.lt(ord as CNF)) { bounded = false; break; }
  }
  assert(bounded, `${name}[n] < ${name} for all n`);
}

// ─── ε₀ limital sequence ────────────────────────────────────
console.log("\nε₀ / CNFNotation limital sequence:");
{
  const notation = new CNFNotation();
  const seq = take(notation.limitalSequence(), 5);
  const strs = seq.map(s => s.toString());
  console.log(`  [${strs}]`);
  assert(strs[0] === "ω", "limital[0] = ω");
  assert(strs[1] === "ω^ω", "limital[1] = ω^ω");
  assert(strs[2] === "ω^ω^ω", "limital[2] = ω^ω^ω");
}

// ─── Parser ──────────────────────────────────────────────────
console.log("\nParser:");
{
  const notation = new CNFNotation();
  assert(notation.parse("0").eq(O), 'parse "0"');
  assert(notation.parse("5").eq(CNF.nat(5)), 'parse "5"');
  assert(notation.parse("w").eq(w), 'parse "w"');
  assert(notation.parse("w^2").eq(w2), 'parse "w^2"');
  assert(notation.parse("w^w").eq(ww), 'parse "w^w"');
  assert(notation.parse("w^w^w").eq(www), 'parse "w^w^w"');
  assert(notation.parse("w*2").eq(w_2), 'parse "w*2"');
  assert(notation.parse("w + 1").eq(wp1), 'parse "w + 1"');

  const parsed = notation.parse("w^w*2 + w^3 + w*5 + 7");
  assert(parsed.eq(complex), `parse complex: "${parsed}"`);
}

// ─── Deep recursive fundamental sequences ────────────────────
console.log("\nDeep recursion (ω^ω^ω → ω^ω → ω^2 → ω → 5):");
{
  // Take ω^ω^ω[2] = ω^(ω^2), then its [3] = ω^(ω·3), then ...
  const ww2 = take(www.fundamentalSequence(), 3)[2]; // ω^(ω^2)
  console.log(`  ω^ω^ω[2] = ${ww2}`);
  assert(ww2.toString() === "ω^ω^2", "correct");

  const ww2_seq = take(ww2.fundamentalSequence(), 4);
  console.log(`  ω^(ω^2)[0..3] = [${ww2_seq.map(s => s.toString())}]`);
  // β = ω^2 is limit, β[n] = ω·n, so ω^(ω^2)[n] = ω^(ω·n)
  assert(ww2_seq[0].toString() === "1", "ω^(ω^2)[0] = ω^0 = 1");
  assert(ww2_seq[1].toString() === "ω^ω", "ω^(ω^2)[1] = ω^ω");
  assert(ww2_seq[2].toString() === "ω^(ω·2)", "ω^(ω^2)[2] = ω^(ω·2)");
  assert(ww2_seq[3].toString() === "ω^(ω·3)", "ω^(ω^2)[3] = ω^(ω·3)");
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
