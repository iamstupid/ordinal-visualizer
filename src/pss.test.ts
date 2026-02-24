import { PSS, PSSNotation } from "./pss";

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

const p = PSS.of;
const Z = PSS.ZERO;

console.log("=== PSS tests ===\n");

// ─── Kind ────────────────────────────────────────────────────
console.log("Kind:");
assert(Z.kind === "zero", "∅ is zero");
assert(p([0,0]).kind === "successor", "(0,0) successor");
assert(p([0,0],[1,0]).kind === "limit", "(0,0)(1,0) limit");
assert(p([0,0],[1,1]).kind === "limit", "(0,0)(1,1) limit");
assert(p([0,0],[1,1],[0,0]).kind === "successor", "(0,0)(1,1)(0,0) successor");

// ─── Comparison ──────────────────────────────────────────────
console.log("\nComparison (lexicographic):");
assert(Z.lt(p([0,0])), "∅ < (0,0)");
assert(p([0,0]).lt(p([0,0],[0,0])), "1 < 2");
assert(p([0,0],[0,0]).lt(p([0,0],[1,0])), "2 < ω");
assert(p([0,0],[1,0]).lt(p([0,0],[1,1])), "ω < ε₀");
assert(p([0,0],[1,1]).lt(p([0,0],[1,1],[0,0])), "ε₀ < ε₀+1");
assert(p([0,0],[1,1],[0,0],[1,1]).lt(p([0,0],[1,1],[1,0])), "ε₀·2 < ε₀·ω");
assert(p([0,0],[1,1],[1,0]).lt(p([0,0],[1,1],[1,1])), "ε₀·ω < ε₁");
assert(p([0,0],[1,1],[2,0]).lt(p([0,0],[1,1],[2,1])), "ε_ω < ζ₀");

// ─── (0,0)(1,0) = ω ─────────────────────────────────────────
console.log("\n(0,0)(1,0) = ω:");
{
  const seq = take(p([0,0],[1,0]).fundamentalSequence(), 4);
  // badRoot: A-parent of col 1 (A=1): col 0 (A=0<1). root=0
  // B=0 → delta=(0,0). good=[], bad=[(0,0)].
  // ω[m] = (0,0)^m = m
  assert(seq[0].eq(Z), "ω[0] = 0");
  assert(seq[1].eq(p([0,0])), "ω[1] = 1");
  assert(seq[2].eq(p([0,0],[0,0])), "ω[2] = 2");
  assert(seq[3].eq(p([0,0],[0,0],[0,0])), "ω[3] = 3");
}

// ─── (0,0)(1,0)(2,0) = ω^ω ──────────────────────────────────
console.log("\n(0,0)(1,0)(2,0) = ω^ω:");
{
  const seq = take(p([0,0],[1,0],[2,0]).fundamentalSequence(), 4);
  // badRoot: A-parent of col 2 (A=2): col 1 (A=1<2). root=1
  // B=0 → delta=(0,0). good=[(0,0)], bad=[(1,0)]
  // ω^ω[m] = (0,0) + (1,0)^m
  assert(seq[0].eq(p([0,0])), "ω^ω[0] = 1");
  assert(seq[1].eq(p([0,0],[1,0])), "ω^ω[1] = ω");
  assert(seq[2].eq(p([0,0],[1,0],[1,0])), "ω^ω[2] = ω²");
  assert(seq[3].eq(p([0,0],[1,0],[1,0],[1,0])), "ω^ω[3] = ω³");
}

// ─── (0,0)(1,1) = ε₀ ────────────────────────────────────────
console.log("\n(0,0)(1,1) = ε₀:");
{
  const seq = take(p([0,0],[1,1]).fundamentalSequence(), 5);
  // badRoot: B-parent of col 1 (B=1): col 0 (B=0<1, ancestor ✓). root=0
  // B≠0 → delta=(1-0,0)=(1,0). good=[], bad=[(0,0)]
  // ε₀[m] = m copies of (0,0), copy c shifted by (c,0):
  //   c=0: (0,0), c=1: (1,0), c=2: (2,0), ...
  //   = (0,0)(1,0)(2,0)...(m-1,0)
  assert(seq[0].eq(Z), "ε₀[0] = 0");
  assert(seq[1].eq(p([0,0])), "ε₀[1] = 1");
  assert(seq[2].eq(p([0,0],[1,0])), "ε₀[2] = ω");
  assert(seq[3].eq(p([0,0],[1,0],[2,0])), "ε₀[3] = ω^ω");
  assert(seq[4].eq(p([0,0],[1,0],[2,0],[3,0])), "ε₀[4] = ω^ω^ω");
  console.log(`  ε₀[0..4] = [${seq.map(s=>s.toString()).join(", ")}]`);
}

// ─── (0,0)(1,1)(1,0) = ε₀·ω ─────────────────────────────────
console.log("\n(0,0)(1,1)(1,0) = ε₀·ω:");
{
  const seq = take(p([0,0],[1,1],[1,0]).fundamentalSequence(), 4);
  // badRoot: A-parent of col 2 (A=1): col 0 (A=0<1). root=0
  // B=0 → delta=(0,0). good=[], bad=[(0,0)(1,1)]
  // (ε₀·ω)[m] = [(0,0)(1,1)]^m
  assert(seq[0].eq(Z), "(ε₀·ω)[0] = 0");
  assert(seq[1].eq(p([0,0],[1,1])), "(ε₀·ω)[1] = ε₀");
  assert(seq[2].eq(p([0,0],[1,1],[0,0],[1,1])), "(ε₀·ω)[2] = ε₀·2");
  console.log(`  [${seq.map(s=>s.toString()).join(", ")}]`);
}

// ─── (0,0)(1,1)(1,0)(1,0) = ε₀·ω² (12.165) ────────────────
console.log("\n(0,0)(1,1)(1,0)(1,0) = ε₀·ω²:");
{
  const seq = take(p([0,0],[1,1],[1,0],[1,0]).fundamentalSequence(), 4);
  // badRoot: A-parent of col 3 (A=1): col 0 (A=0<1). root=0
  // B=0 → delta=(0,0). good=[], bad=[(0,0)(1,1)(1,0)]
  // (ε₀·ω²)[m] = [(0,0)(1,1)(1,0)]^m
  assert(seq[1].eq(p([0,0],[1,1],[1,0])), "(ε₀·ω²)[1] = ε₀·ω");
  console.log(`  [${seq.map(s=>s.toString()).join(", ")}]`);
}

// ─── (0,0)(1,1)(1,0)(2,0) = ε₀·ω^ω (12.166) ───────────────
console.log("\n(0,0)(1,1)(1,0)(2,0) = ε₀·ω^ω:");
{
  const seq = take(p([0,0],[1,1],[1,0],[2,0]).fundamentalSequence(), 4);
  // badRoot: A-parent of col 3 (A=2): col 2 (A=1<2). root=2
  // B=0 → delta=(0,0). good=[(0,0)(1,1)], bad=[(1,0)]
  assert(seq[0].eq(p([0,0],[1,1])), "(ε₀·ω^ω)[0] = ε₀");
  assert(seq[1].eq(p([0,0],[1,1],[1,0])), "(ε₀·ω^ω)[1] = ε₀·ω");
  assert(seq[2].eq(p([0,0],[1,1],[1,0],[1,0])), "(ε₀·ω^ω)[2] = ε₀·ω²");
  console.log(`  [${seq.map(s=>s.toString()).join(", ")}]`);
}

// ─── (0,0)(1,1)(1,0)(2,1) = ε₀² (12.167) ───────────────────
console.log("\n(0,0)(1,1)(1,0)(2,1) = ε₀²:");
{
  const seq = take(p([0,0],[1,1],[1,0],[2,1]).fundamentalSequence(), 4);
  // badRoot: B-parent of col 3. B[3]=1. Need j<3, B[j]<1, j ∈ A-ancestors(3).
  // A-ancestors of 3: A-parent(3)=col 2 (A=1<2), A-parent(2)=col 0 (A=0<1). ancestors={0,2}
  // j=2: B[2]=0<1 ✓, 2 ∈ ancestors ✓. B-parent=2. root=2
  // B≠0 → delta=(A[3]-A[2], 0)=(2-1, 0)=(1,0). good=[(0,0)(1,1)], bad=[(1,0)]
  // ε₀²[m] = (0,0)(1,1) + m copies of (1,0) shifted by c*(1,0):
  //   c=0: (1,0), c=1: (2,0), c=2: (3,0), ...
  //   = (0,0)(1,1)(1,0)(2,0)...(m,0)
  assert(seq[0].eq(p([0,0],[1,1])), "ε₀²[0] = ε₀");
  assert(seq[1].eq(p([0,0],[1,1],[1,0])), "ε₀²[1] = ε₀·ω");
  assert(seq[2].eq(p([0,0],[1,1],[1,0],[2,0])), "ε₀²[2] = ε₀·ω^ω");
  assert(seq[3].eq(p([0,0],[1,1],[1,0],[2,0],[3,0])), "ε₀²[3] = ε₀·ω^ω^ω");
  console.log(`  [${seq.map(s=>s.toString()).join(", ")}]`);
}

// ─── (0,0)(1,1)(1,1) = ε₁ (12.170) ─────────────────────────
console.log("\n(0,0)(1,1)(1,1) = ε₁:");
{
  const seq = take(p([0,0],[1,1],[1,1]).fundamentalSequence(), 4);
  // badRoot: B-parent of col 2. B[2]=1. A-ancestors(2)={0} (A-parent: A[1]=1≮1, A[0]=0<1)
  // j=1: B[1]=1, 1<1? No. j=0: B[0]=0<1 ✓, 0 ∈ {0} ✓. root=0
  // delta=(A[2]-A[0],0)=(1,0). good=[], bad=[(0,0)(1,1)].
  // ε₁[m] = m copies of [(0,0)(1,1)], copy c shifted by (c,0):
  //   c=0: (0,0)(1,1), c=1: (1,0)(2,1), c=2: (2,0)(3,1)
  assert(seq[0].eq(Z), "ε₁[0] = 0");
  assert(seq[1].eq(p([0,0],[1,1])), "ε₁[1] = ε₀");
  assert(seq[2].eq(p([0,0],[1,1],[1,0],[2,1])), "ε₁[2] = ε₀²");
  // ε₁[3] should be (0,0)(1,1)(1,0)(2,1)(2,0)(3,1) = ε₀^ε₀ (12.169)
  assert(seq[3].eq(p([0,0],[1,1],[1,0],[2,1],[2,0],[3,1])), "ε₁[3] = ε₀^ε₀");
  console.log(`  [${seq.map(s=>s.toString()).join(", ")}]`);
}

// ─── (0,0)(1,1)(2,0) = ε_ω (12.173) ────────────────────────
console.log("\n(0,0)(1,1)(2,0) = ε_ω:");
{
  const seq = take(p([0,0],[1,1],[2,0]).fundamentalSequence(), 4);
  // badRoot: A-parent of col 2 (A=2): col 1 (A=1<2). root=1
  // B=0 → delta=(0,0). good=[(0,0)], bad=[(1,1)]
  // ε_ω[m] = (0,0) + (1,1)^m
  assert(seq[0].eq(p([0,0])), "ε_ω[0] = 1");
  assert(seq[1].eq(p([0,0],[1,1])), "ε_ω[1] = ε₀");
  assert(seq[2].eq(p([0,0],[1,1],[1,1])), "ε_ω[2] = ε₁");
  assert(seq[3].eq(p([0,0],[1,1],[1,1],[1,1])), "ε_ω[3] = ε₂");
  console.log(`  [${seq.map(s=>s.toString()).join(", ")}]`);
}

// ─── (0,0)(1,1)(2,0)(3,1) = ε_{ε₀} (12.178) ───────────────
console.log("\n(0,0)(1,1)(2,0)(3,1) = ε_{ε₀}:");
{
  const seq = take(p([0,0],[1,1],[2,0],[3,1]).fundamentalSequence(), 4);
  // badRoot: B-parent of col 3 (B=1). A-ancestors(3): A-parent(3)=col 2 (A=2<3),
  //   A-parent(2)=col 1 (A=1<2), A-parent(1)=col 0 (A=0<1). ancestors={0,1,2}
  // j=2: B[2]=0<1 ✓, 2 ∈ ancestors ✓. root=2.
  // delta=(3-2,0)=(1,0). good=[(0,0)(1,1)], bad=[(2,0)]
  // ε_{ε₀}[m] = (0,0)(1,1) + m copies of (2,0), shifted by c*(1,0):
  //   c=0: (2,0), c=1: (3,0), c=2: (4,0)
  assert(seq[0].eq(p([0,0],[1,1])), "ε_{ε₀}[0] = ε₀");
  assert(seq[1].eq(p([0,0],[1,1],[2,0])), "ε_{ε₀}[1] = ε_ω");
  assert(seq[2].eq(p([0,0],[1,1],[2,0],[3,0])), "ε_{ε₀}[2] = ε_{ω^ω}");
  console.log(`  [${seq.map(s=>s.toString()).join(", ")}]`);
}

// ─── (0,0)(1,1)(2,1) = ζ₀ (12.180) ─────────────────────────
console.log("\n(0,0)(1,1)(2,1) = ζ₀:");
{
  const seq = take(p([0,0],[1,1],[2,1]).fundamentalSequence(), 4);
  // badRoot: B-parent of col 2 (B=1). A-ancestors(2): parent=col 1 (1<2), 
  //   parent of 1=col 0 (0<1). ancestors={0,1}
  // j=1: B[1]=1, 1<1? No. j=0: B[0]=0<1 ✓, 0 ∈ ancestors ✓. root=0
  // delta=(2-0,0)=(2,0). good=[], bad=[(0,0)(1,1)]
  // ζ₀[m] = m copies of [(0,0)(1,1)], copy c shifted by (2c,0):
  //   c=0: (0,0)(1,1), c=1: (2,0)(3,1), c=2: (4,0)(5,1)
  assert(seq[0].eq(Z), "ζ₀[0] = 0");
  assert(seq[1].eq(p([0,0],[1,1])), "ζ₀[1] = ε₀");
  assert(seq[2].eq(p([0,0],[1,1],[2,0],[3,1])), "ζ₀[2] = ε_{ε₀} (12.178)");
  assert(seq[3].eq(p([0,0],[1,1],[2,0],[3,1],[4,0],[5,1])), "ζ₀[3] = ε_{ε_{ε₀}} (12.179)");
  console.log(`  [${seq.map(s=>s.toString()).join(", ")}]`);
}

// ─── (0,0)(1,1)(2,1)(1,0) = ζ₀·ω (12.181) ─────────────────
console.log("\n(0,0)(1,1)(2,1)(1,0) = ζ₀·ω:");
{
  const seq = take(p([0,0],[1,1],[2,1],[1,0]).fundamentalSequence(), 3);
  // badRoot: A-parent of col 3 (A=1): col 0 (A=0<1). root=0
  // B=0 → delta=(0,0). good=[], bad=[(0,0)(1,1)(2,1)]
  assert(seq[1].eq(p([0,0],[1,1],[2,1])), "(ζ₀·ω)[1] = ζ₀");
  assert(seq[2].eq(p([0,0],[1,1],[2,1],[0,0],[1,1],[2,1])), "(ζ₀·ω)[2] = ζ₀·2");
  console.log(`  [${seq.map(s=>s.toString()).join(", ")}]`);
}

// ─── (0,0)(1,1)(2,1)(1,0)(2,1) = ζ₀·ε₀ (12.182) ───────────
console.log("\n(0,0)(1,1)(2,1)(1,0)(2,1) = ζ₀·ε₀:");
{
  const seq = take(p([0,0],[1,1],[2,1],[1,0],[2,1]).fundamentalSequence(), 3);
  console.log(`  [${seq.map(s=>s.toString()).join(", ")}]`);
  assert(seq[1].eq(p([0,0],[1,1],[2,1],[1,0])), "(ζ₀·ε₀)[1] = ζ₀·ω (12.181)");
}

// ─── (0,0)(1,1)(2,1)(1,0)(2,1)(3,1) = ζ₀² (12.183) ────────
console.log("\n(0,0)(1,1)(2,1)(1,0)(2,1)(3,1) = ζ₀²:");
{
  const seq = take(p([0,0],[1,1],[2,1],[1,0],[2,1],[3,1]).fundamentalSequence(), 3);
  console.log(`  [${seq.map(s=>s.toString()).join(", ")}]`);
  assert(seq[1].eq(p([0,0],[1,1],[2,1],[1,0],[2,1])), "ζ₀²[1] = ζ₀·ε₀ (12.182)");
}

// ─── (0,0)(1,1)(2,1)(1,1) = ε_{ζ₀+1} (12.185) ─────────────
console.log("\n(0,0)(1,1)(2,1)(1,1) = ε_{ζ₀+1}:");
{
  const seq = take(p([0,0],[1,1],[2,1],[1,1]).fundamentalSequence(), 4);
  console.log(`  [${seq.map(s=>s.toString()).join(", ")}]`);
  // badRoot: B-parent of col 3 (B=1). A-ancestors(3): A[2]=2>1, A[1]=1≮1, A[0]=0<1. 
  //   So A-parent(3)=col 0 (first j with A[j]<1). ancestors={0}
  //   Wait, let me reconsider. A-parent of col 3: scan left.
  //   A[3]=1. j=2: A[2]=2, 2<1? No. j=1: A[1]=1, 1<1? No. j=0: A[0]=0<1 ✓. parent=0
  //   ancestors: {0}. Then check B: j=0: B[0]=0<1 ✓, 0 ∈ {0} ✓. root=0
  // delta=(1-0,0)=(1,0). good=[], bad=[(0,0)(1,1)(2,1)]
  // c=0: (0,0)(1,1)(2,1), c=1: (1,0)(2,1)(3,1)
  assert(seq[1].eq(p([0,0],[1,1],[2,1])), "ε_{ζ₀+1}[1] = ζ₀");
  assert(seq[2].eq(p([0,0],[1,1],[2,1],[1,0],[2,1],[3,1])), "ε_{ζ₀+1}[2] = ζ₀²");
}

// ─── Monotonicity & boundedness ──────────────────────────────
console.log("\nMonotonicity & boundedness:");
const testCases: [string, PSS][] = [
  ["ω", p([0,0],[1,0])],
  ["ω^ω", p([0,0],[1,0],[2,0])],
  ["ε₀", p([0,0],[1,1])],
  ["ε₁", p([0,0],[1,1],[1,1])],
  ["ε_ω", p([0,0],[1,1],[2,0])],
  ["ζ₀", p([0,0],[1,1],[2,1])],
];
for (const [name, ord] of testCases) {
  const seq = take(ord.fundamentalSequence(), 8);
  let mono = true;
  for (let i = 1; i < seq.length; i++) {
    if (!seq[i - 1].lt(seq[i])) { mono = false; break; }
  }
  assert(mono, `${name}: strictly increasing`);
  let bounded = true;
  for (const s of seq) {
    if (!s.lt(ord)) { bounded = false; break; }
  }
  assert(bounded, `${name}: all terms < ${name}`);
}

// ─── Notation system ─────────────────────────────────────────
console.log("\nPSSNotation limital sequence:");
{
  const notation = new PSSNotation();
  const seq = take(notation.limitalSequence(), 4);
  console.log(`  [${seq.map(s=>s.toString()).join(", ")}]`);
  assert(seq[0].eq(p([0,0],[1,1])), "limital[0] = (0,0)(1,1)");
  assert(seq[1].eq(p([0,0],[1,1],[2,2])), "limital[1] = (0,0)(1,1)(2,2)");
}

// ─── Parser ──────────────────────────────────────────────────
console.log("\nParser:");
{
  const notation = new PSSNotation();
  assert(notation.parse("(0,0)(1,1)").eq(p([0,0],[1,1])), 'parse "(0,0)(1,1)"');
  assert(notation.parse("(0,0)(1,1)(2,1)").eq(p([0,0],[1,1],[2,1])), 'parse ζ₀');
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
