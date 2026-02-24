import { Real } from "./real";

let passed = 0, failed = 0;
function assert(cond: boolean, msg: string) {
  if (!cond) { console.error(`  ✗ ${msg}`); failed++; }
  else { console.log(`  ✓ ${msg}`); passed++; }
}
function approx(a: number, b: number, eps = 1e-10) { return Math.abs(a - b) < eps; }

console.log("=== Real type tests ===\n");

// ─── Hex round-trip ──────────────────────────────────────────
console.log("Hex round-trip:");
assert(Real.fromHex("3.DEADBEEF", 4).toHex() === "3.DEADBEEF", "3.DEADBEEF");
assert(Real.fromHex("0.8", 2).toHex() === "0.8", "0.8");
assert(Real.fromHex("A", 2).toHex() === "A", "integer only");
assert(approx(Real.fromHex("0.8", 2).toFloat(), 0.5), "0.8h = 0.5");

// ─── Bit ops ─────────────────────────────────────────────────
console.log("\nBit ops:");
const z = Real.zero(4);
assert(z.withBitSet(1).toHex() === "0.8", "bit 1");
assert(z.withBitSet(2).toHex() === "0.4", "bit 2");
assert(z.withBitSet(5).toHex() === "0.08", "bit 5");
assert(z.withBitSet(33).getBit(33) === 1, "bit 33 set");
assert(z.withBitSet(33).getBit(32) === 0, "bit 32 unset");

// ─── Comparison ──────────────────────────────────────────────
console.log("\nComparison:");
assert(Real.integer(3).lt(Real.integer(5)), "3 < 5");
assert(Real.fromHex("0.4").lt(Real.fromHex("0.8")), "0.25 < 0.5");
assert(Real.integer(3).eq(Real.integer(3)), "3 = 3");

// ─── computeK ────────────────────────────────────────────────
console.log("\ncomputeK:");
assert(Real.computeK(Real.zero(), Real.zero().addPow2(1)) === 1, "k=1");
assert(Real.computeK(Real.zero(), Real.zero().addPow2(3)) === 3, "k=3");
assert(Real.computeK(Real.integer(0), Real.integer(1)) === 0, "integer boundary");
assert(Real.computeK(Real.zero(), Real.zero().addPow2(100)) === 100, "k=100");

// ─── computeDiff ─────────────────────────────────────────────
console.log("\ncomputeDiff:");
{
  // 0.75 - 0.25 = 0.5
  const lb = Real.fromHex("0.4"); // 0.25
  const ub = Real.fromHex("0.C"); // 0.75
  const [d, k] = Real.computeDiff(lb, ub);
  const realDiff = d * 2 ** -k;
  assert(approx(realDiff, 0.5), `frac diff: ${d}*2^-${k} = ${realDiff}`);
}
{
  // diff of 2^{-33}
  const lb = Real.zero().withBitSet(1); // 0.5
  const ub = lb.addPow2(33);            // 0.5 + 2^{-33}
  const [d, k] = Real.computeDiff(lb, ub);
  const realDiff = d * 2 ** -k;
  assert(approx(realDiff, 2 ** -33), `cross-word diff: ${d}*2^-${k} = ${realDiff}`);
}

// ─── Interpolation: shallow ──────────────────────────────────
console.log("\nInterpolation (shallow):");
{
  const lb = Real.integer(0);
  const ub = Real.integer(1);
  const mid = Real.interpolate(lb, ub, 0.5);
  assert(mid.toHex() === "0.8", `interp(0,1,0.5) = ${mid.toHex()}`);
}
{
  const lb = Real.integer(2);
  const ub = Real.integer(4);
  const mid = Real.interpolate(lb, ub, 0.25);
  assert(mid.toHex() === "2.8", `interp(2,4,0.25) = ${mid.toHex()}`);
}

// ─── Decimate: shallow ──────────────────────────────────────
console.log("\nDecimate (shallow):");
{
  const lb = Real.integer(0);
  const ub = Real.integer(1);
  const x = Real.fromHex("0.8");
  const t = Real.decimate(lb, ub, x);
  assert(approx(t, 0.5), `decimate(0,1,0.5) = ${t}`);
}
{
  const lb = Real.integer(2);
  const ub = Real.integer(4);
  const x = Real.fromHex("2.8");
  const t = Real.decimate(lb, ub, x);
  assert(approx(t, 0.25), `decimate(2,4,2.5) = ${t}`);
}

// ─── DEEP: beyond float64 ───────────────────────────────────
console.log("\n=== Deep precision ===");

{
  console.log("Interval at bit 100:");
  const base = Real.fromHex("0.DEADBEEF");
  const lb = base.withBitSet(80).withBitSet(90);
  const ub = lb.addPow2(100);

  // Identical as float64
  assert(lb.toFloat() === ub.toFloat(), "identical as float64");
  assert(lb.lt(ub), "distinct in exact comparison");
  assert(Real.computeK(lb, ub) === 100, "computeK=100");

  // Interpolate midpoint
  const mid = Real.interpolate(lb, ub, 0.5);
  assert(mid.gt(lb), "mid > lb");
  assert(mid.lt(ub), "mid < ub");

  // Round-trip
  const t = Real.decimate(lb, ub, mid);
  assert(approx(t, 0.5, 1e-4), `decimate recovers 0.5: ${t}`);
}

{
  console.log("\nRound-trip at depth 80:");
  const lb = Real.zero().withBitSet(50).withBitSet(60);
  const ub = lb.addPow2(80);

  for (const a of [0.0, 0.1, 0.25, 0.5, 0.75, 0.9, 1.0]) {
    const x = Real.interpolate(lb, ub, a);
    const rec = Real.decimate(lb, ub, x);
    assert(approx(rec, a, 1e-4), `a=${a} → ${rec.toFixed(6)}`);
  }
}

{
  console.log("\nrecursive_map simulation to depth 120:");
  let num_lb = Real.integer(0);
  const num_ub = Real.integer(1);

  // Always take right half
  for (let k = 1; k <= 120; k++) {
    const nxt = num_lb.addPow2(k);
    assert(nxt.gt(num_lb), `k=${k}: nxt > lb`);
    assert(nxt.lt(num_ub), `k=${k}: nxt < ub`);
    num_lb = nxt;
  }

  const hex = num_lb.toHex();
  console.log(`  final: ${hex}`);
  assert(hex.startsWith("0.FFFFFFFFFFFFFFFFFFFFFFFFFFFFFF"), "120 bits of 1s");

  // Interval is [1-2^{-120}, 1), width 2^{-120}.
  // computeK returns 0 here (different integrals), which is expected:
  // the outer loop handles integer boundaries. Within recursive_map,
  // we use computeDiff directly for interpolation.
  const [d, dk] = Real.computeDiff(num_lb, num_ub);
  console.log(`  diff: ${d} * 2^{-${dk}}`);
  assert(d > 0, "diff is nonzero");

  const mid = Real.interpolate(num_lb, num_ub, 0.5);
  assert(mid.gt(num_lb), "mid > lb at depth 120");
  assert(mid.lt(num_ub), "mid < ub at depth 120");
  const t = Real.decimate(num_lb, num_ub, mid);
  assert(approx(t, 0.5, 1e-4), `decimate at depth 120: ${t}`);
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
