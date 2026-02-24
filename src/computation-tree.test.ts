import { ComputationTree, OrdinalMap, rangeQuery } from "./computation-tree";
import { PSS, PSSNotation } from "./pss";
import { CNF, CNFNotation } from "./cnf";
import { Real } from "./real";

let passed = 0, failed = 0;
function assert(cond: boolean, msg: string) {
  if (!cond) { console.error(`  ✗ ${msg}`); failed++; }
  else { console.log(`  ✓ ${msg}`); passed++; }
}

// ─── CNF: [0,1) below ω ─────────────────────────────────────

console.log("=== CNF tree [0,1) → below ω ===\n");
{
  const map = new OrdinalMap<CNF>(new CNFNotation());
  const tree = map.getTree(0)!;

  // ω.fs > zero = 1,2,3,4,... (all successors → right-path only)
  assert(tree.ordinals[8]?.toString() === "1", "ordinals[8] = 1");
  assert(tree.ordinals[12]?.toString() === "2", "ordinals[12] = 2");
  assert(tree.ordinals[14]?.toString() === "3", "ordinals[14] = 3");
  assert(tree.ordinals[15]?.toString() === "4", "ordinals[15] = 4");
  assert(tree.ordinals[4] === null, "ordinals[4] = null (no fs from successor)");

  const entries = [...tree.entries()];
  console.log("  " + entries.map(e => `${e.real.toHex()}→${e.ordinal}`).join(", "));
  assert(entries.length === 4, `4 entries`);
  assert(entries[0].real.toHex() === "0.8" && entries[0].ordinal.toString() === "1", "0.8→1");
  assert(entries[1].real.toHex() === "0.C" && entries[1].ordinal.toString() === "2", "0.C→2");
  assert(entries[2].real.toHex() === "0.E" && entries[2].ordinal.toString() === "3", "0.E→3");
  assert(entries[3].real.toHex() === "0.F" && entries[3].ordinal.toString() === "4", "0.F→4");
}

// ─── CNF: [1,2) below ω^ω ───────────────────────────────────

console.log("\n=== CNF tree [1,2) → below ω^ω ===\n");
{
  const map = new OrdinalMap<CNF>(new CNFNotation());
  const tree = map.getTree(1)!;

  // ω^ω.fs > ω: ω^2, ω^3, ω^4, ... (all limits → deep left recursion)
  // ordinals[8] = ω^2 (first from gen)
  assert(tree.ordinals[8]?.toString() === "ω^2", `ordinals[8] = ${tree.ordinals[8]}`);
  assert(tree.ordinals[12]?.toString() === "ω^3", `ordinals[12] = ${tree.ordinals[12]}`);

  // Left of ω^2: fs(ω^2) > ω = ω·2, ω·3, ... (ω^2[n] = ω·n)
  assert(tree.ordinals[4]?.toString() === "ω·2", `ordinals[4] = ${tree.ordinals[4]}`);

  // Left of ω·2: fs(ω·2) > ω = ω+1, ω+2, ... (ω·2[n] = ω+n)
  assert(tree.ordinals[2]?.toString() === "ω + 1", `ordinals[2] = ${tree.ordinals[2]}`);

  const entries = [...tree.entries()];
  console.log("  " + entries.map(e => `${e.real.toHex()}→${e.ordinal}`).join(", "));
  // Full 14 entries from the rich left-recursion structure
  assert(entries.length === 14, `14 entries (got ${entries.length})`);
}

// ─── PSS: [0,1) below ε₀ ────────────────────────────────────

console.log("\n=== PSS tree [0,1) → below ε₀ ===\n");
{
  const map = new OrdinalMap<PSS>(new PSSNotation());
  const tree = map.getTree(0)!;

  assert(tree.ordinals[16]?.toString() === "(0,0)(1,1)", "ub = ε₀");
  assert(tree.ordinals[8]?.toString() === "(0,0)", "ordinals[8] = 1");
  assert(tree.ordinals[4] === null, "ordinals[4] = null (1 is successor)");
  assert(tree.ordinals[12]?.toString() === "(0,0)(1,0)", "ordinals[12] = ω");
  // Left of ω: fs(ω)>(0,0) = (0,0)(0,0)=2, (0,0)(0,0)(0,0)=3, ...
  assert(tree.ordinals[10]?.toString() === "(0,0)(0,0)", "ordinals[10] = 2");
  assert(tree.ordinals[11]?.toString() === "(0,0)(0,0)(0,0)", "ordinals[11] = 3");
  // Left of ω^ω: fs(ω^ω)>ω = ω², ω³, ...
  assert(tree.ordinals[13]?.toString() === "(0,0)(1,0)(1,0)", "ordinals[13] = ω²");
  assert(tree.ordinals[14]?.toString() === "(0,0)(1,0)(2,0)", "ordinals[14] = ω^ω");
  assert(tree.ordinals[15]?.toString() === "(0,0)(1,0)(2,0)(3,0)", "ordinals[15] = ω^ω^ω");

  const entries = [...tree.entries()];
  console.log("  " + entries.map(e => `${e.real.toHex()}→${e.ordinal}`).join(", "));
}

// ─── childBound ──────────────────────────────────────────────

console.log("\n=== childBound ===\n");
{
  const map = new OrdinalMap<CNF>(new CNFNotation());
  const tree = map.getTree(0)!;

  assert(tree.childBound(0).toHex() === "0", "bound(0)");
  assert(tree.childBound(1).toFloat() === 1/16, "bound(1)");
  assert(tree.childBound(8).toFloat() === 0.5, "bound(8)");
  assert(tree.childBound(15).toFloat() === 15/16, "bound(15)");
  assert(tree.childBound(16).toFloat() === 1.0, "bound(16)");

  // Use tree[1] (below ω^ω) child 2: between ω+1 and ω+2
  const tree1 = map.getTree(1)!;
  const sub = tree1.access(2);
  assert(sub !== null, "tree[1].access(2) non-null (ω+1 → ω+2)");
  assert(sub!.kLevel === 8, `sub.kLevel = ${sub!.kLevel}`);

  // Null access: CNF [0,1) child 0 has no ordinals[1] → null
  assert(tree.access(0) === null, "dead child returns null");
}

// ─── Subtree access ──────────────────────────────────────────

console.log("\n=== Subtree access ===\n");
{
  const map = new OrdinalMap<PSS>(new PSSNotation());
  const tree = map.getTree(0)!;

  // child 12: between ω=(0,0)(1,0) and ω²=(0,0)(1,0)(1,0)
  const c12 = tree.access(12)!;
  assert(c12 !== null, "c12 non-null");
  assert(c12.starting.toHex() === "0.C", `c12 starting = ${c12.starting.toHex()}`);
  assert(c12.ordinals[0]?.toString() === "(0,0)(1,0)", "c12 lb = ω");
  assert(c12.ordinals[16]?.toString() === "(0,0)(1,0)(1,0)", "c12 ub = ω²");
  // ω².fs > ω = ω·2, ω·3, ... (bad part copies)
  const c12_8 = c12.ordinals[8];
  console.log(`  c12 ordinals[8] = ${c12_8}`);
  assert(c12_8?.toString() === "(0,0)(1,0)(0,0)(1,0)", "c12[8] = ω·2");

  // Caching
  assert(tree.access(12) === c12, "access is cached");

  // child 13 (odd): reuses cached generator. Between ω² and ω^ω.
  const c13 = tree.access(13)!;
  assert(c13 !== null, "c13 non-null");
  assert(c13.ordinals[0]?.toString() === "(0,0)(1,0)(1,0)", "c13 lb = ω²");
  assert(c13.ordinals[16]?.toString() === "(0,0)(1,0)(2,0)", "c13 ub = ω^ω");
  // ω^ω.fs > ω²: ω³, ω⁴, ...
  console.log(`  c13 ordinals[8] = ${c13.ordinals[8]}`);
}

// ─── Range query ─────────────────────────────────────────────

console.log("\n=== Range query ===\n");
{
  const map = new OrdinalMap<CNF>(new CNFNotation());
  const tree = map.getTree(0)!;

  // Full range at root level
  const all = rangeQuery(tree, Real.integer(0), Real.integer(1), 4);
  assert(all.length === 1 && all[0] === tree, "full range at root → root");

  // targetK=8 → only non-null children (CNF [0,1): children 7,11,13,14,15)
  const depth1 = rangeQuery(tree, Real.integer(0), Real.integer(1), 8);
  assert(depth1.length === 5, `depth 1: ${depth1.length} trees (5 non-null children)`);

  // Narrow: use tree[1] which has all 16 children filled
  const tree1 = map.getTree(1)!;
  const narrow = rangeQuery(tree1, Real.fromHex("1.4"), Real.fromHex("1.8"), 8);
  console.log(`  [1.4, 1.8) at k=8: ${narrow.length} trees`);
  assert(narrow.length >= 3, `narrow range: ${narrow.length} >= 3`);
}

// ─── Cross-interval query ────────────────────────────────────

console.log("\n=== Cross-interval query ===\n");
{
  const map = new OrdinalMap<CNF>(new CNFNotation());
  const cross = map.query(Real.fromFloat(0.5), Real.fromFloat(1.5), 4);
  assert(cross.length === 2, `cross-interval: ${cross.length} trees`);
}

// ─── Deep mapping: verify against show-mappings ──────────────

console.log("\n=== Deep mapping verification ===\n");
{
  const map = new OrdinalMap<CNF>(new CNFNotation());

  function collectEntries(tree: ComputationTree<CNF>, depth: number): { ord: string; real: string }[] {
    const result: { ord: string; real: string }[] = [];
    for (const e of tree.entries()) {
      result.push({ ord: e.ordinal.toString(), real: e.real.toHex() });
    }
    if (depth > 0) {
      for (let i = 0; i < 16; i++) {
        const child = tree.access(i);
        if (child) result.push(...collectEntries(child, depth - 1));
      }
    }
    return result;
  }

  const root = map.getTree(0)!;
  const entries = collectEntries(root, 1);
  entries.sort((a, b) => Real.fromHex(a.real).compare(Real.fromHex(b.real)));

  // Known from show-mappings
  const known: [string, string][] = [
    ["0.8", "1"], ["0.C", "2"], ["0.E", "3"], ["0.F", "4"],
    ["0.F8", "5"], ["0.FC", "6"], ["0.FE", "7"], ["0.FF", "8"],
  ];
  for (const [hex, ord] of known) {
    const found = entries.find(e => e.real === hex);
    assert(found !== undefined && found.ord === ord, `${hex} → ${found?.ord} (expect ${ord})`);
  }

  console.log("  first 12:");
  for (const e of entries.slice(0, 12)) {
    console.log(`    ${e.real} → ${e.ord}`);
  }
}

// ─── Deep mapping: CNF [1,2) ─────────────────────────────────

console.log("\n=== Deep mapping [1,2) ===\n");
{
  const map = new OrdinalMap<CNF>(new CNFNotation());
  const root = map.getTree(1)!;

  // From show-mappings: 1.2→ω+1, 1.4→ω·2, 1.8→ω^2, 1.C→ω^3
  const entries = [...root.entries()];
  const find = (hex: string) => entries.find(e => e.real.toHex() === hex);

  assert(find("1.8")?.ordinal.toString() === "ω^2", "1.8 → ω^2");
  assert(find("1.C")?.ordinal.toString() === "ω^3", "1.C → ω^3");
  assert(find("1.4")?.ordinal.toString() === "ω·2", "1.4 → ω·2");
  assert(find("1.2")?.ordinal.toString() === "ω + 1", "1.2 → ω+1");
}

// ─── Lookup ──────────────────────────────────────────────────

console.log("\n=== Lookup ===\n");
{
  const map = new OrdinalMap<CNF>(new CNFNotation());

  // Exact hits from show-mappings
  const r1 = map.lookup(Real.fromHex("0.8"), 8);
  assert(r1.exact?.toString() === "1", `lookup 0.8 → ${r1.exact} (expect 1)`);

  const r2 = map.lookup(Real.fromHex("0.C"), 8);
  assert(r2.exact?.toString() === "2", `lookup 0.C → ${r2.exact} (expect 2)`);

  const r5 = map.lookup(Real.fromHex("0.F8"), 12);
  assert(r5.exact?.toString() === "5", `lookup 0.F8 → ${r5.exact} (expect 5)`);

  // Deeper: 1.8 → ω^2
  const rw2 = map.lookup(Real.fromHex("1.8"), 8);
  assert(rw2.exact?.toString() === "ω^2", `lookup 1.8 → ${rw2.exact} (expect ω^2)`);

  // 1.4 → ω·2
  const rwm2 = map.lookup(Real.fromHex("1.4"), 8);
  assert(rwm2.exact?.toString() === "ω·2", `lookup 1.4 → ${rwm2.exact} (expect ω·2)`);

  // Between split points: 0.9 is between 1 (0.8) and 2 (0.C)
  const rbetween = map.lookup(Real.fromHex("0.9"), 8);
  assert(rbetween.exact === null, "lookup 0.9 → no exact match");
  assert(rbetween.lower?.toString() === "1", `lookup 0.9 lower = ${rbetween.lower} (expect 1)`);
  assert(rbetween.upper?.toString() === "2", `lookup 0.9 upper = ${rbetween.upper} (expect 2)`);

  // Deep lookup: 0.FF → 8 (at k=8 level)
  const r8 = map.lookup(Real.fromHex("0.FF"), 12);
  assert(r8.exact?.toString() === "8", `lookup 0.FF → ${r8.exact} (expect 8)`);
}

// ─── Lookup with PSS ─────────────────────────────────────────

console.log("\n=== Lookup (PSS) ===\n");
{
  const map = new OrdinalMap<PSS>(new PSSNotation());

  // 0.8 → (0,0) = 1
  const r1 = map.lookup(Real.fromHex("0.8"), 8);
  assert(r1.exact?.toString() === "(0,0)", `PSS lookup 0.8 → ${r1.exact}`);

  // 0.C → (0,0)(1,0) = ω
  const rw = map.lookup(Real.fromHex("0.C"), 8);
  assert(rw.exact?.toString() === "(0,0)(1,0)", `PSS lookup 0.C → ${rw.exact}`);

  // 0.E → (0,0)(1,0)(2,0) = ω^ω
  const rww = map.lookup(Real.fromHex("0.E"), 8);
  assert(rww.exact?.toString() === "(0,0)(1,0)(2,0)", `PSS lookup 0.E → ${rww.exact}`);
}

// ─── Reverse Lookup ──────────────────────────────────────────

console.log("\n=== Reverse Lookup (CNF) ===\n");
{
  const map = new OrdinalMap<CNF>(new CNFNotation());
  const parse = (s: string) => new CNFNotation().parse(s);

  // Known: 1 ↔ 0.8, 2 ↔ 0.C, 3 ↔ 0.E, 4 ↔ 0.F
  const r1 = map.reverseLookup(parse("1"), 8);
  assert(r1?.exact?.toHex() === "0.8", `reverse 1 → ${r1?.exact?.toHex()} (expect 0.8)`);

  const r2 = map.reverseLookup(parse("2"), 8);
  assert(r2?.exact?.toHex() === "0.C", `reverse 2 → ${r2?.exact?.toHex()} (expect 0.C)`);

  const r3 = map.reverseLookup(parse("3"), 8);
  assert(r3?.exact?.toHex() === "0.E", `reverse 3 → ${r3?.exact?.toHex()} (expect 0.E)`);

  // Deeper: 5 ↔ 0.F8
  const r5 = map.reverseLookup(parse("5"), 12);
  assert(r5?.exact?.toHex() === "0.F8", `reverse 5 → ${r5?.exact?.toHex()} (expect 0.F8)`);

  // Cross-interval: ω ↔ 1.0 (boundary of interval 0 and 1)
  const rw = map.reverseLookup(parse("w"), 8);
  assert(rw?.exact?.toHex() === "1", `reverse ω → ${rw?.exact?.toHex()} (expect 1)`);

  // ω^2 ↔ 1.8
  const rw2 = map.reverseLookup(parse("w^2"), 8);
  assert(rw2?.exact?.toHex() === "1.8", `reverse ω^2 → ${rw2?.exact?.toHex()} (expect 1.8)`);

  // ω·2 ↔ 1.4
  const rwm2 = map.reverseLookup(parse("w*2"), 8);
  assert(rwm2?.exact?.toHex() === "1.4", `reverse ω·2 → ${rwm2?.exact?.toHex()} (expect 1.4)`);
}

console.log("\n=== Reverse Lookup (PSS) ===\n");
{
  const map = new OrdinalMap<PSS>(new PSSNotation());

  // (0,0) = 1 ↔ 0.8
  const r1 = map.reverseLookup(PSS.of([0,0]), 8);
  assert(r1?.exact?.toHex() === "0.8", `PSS reverse (0,0) → ${r1?.exact?.toHex()}`);

  // (0,0)(1,0) = ω ↔ 0.C
  const rw = map.reverseLookup(PSS.of([0,0],[1,0]), 8);
  assert(rw?.exact?.toHex() === "0.C", `PSS reverse ω → ${rw?.exact?.toHex()}`);

  // (0,0)(1,1) = ε₀ ↔ 1.0 (interval boundary)
  const re0 = map.reverseLookup(PSS.of([0,0],[1,1]), 8);
  assert(re0?.exact?.toHex() === "1", `PSS reverse ε₀ → ${re0?.exact?.toHex()}`);
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
