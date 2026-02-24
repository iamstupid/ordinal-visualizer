import { Ordinal, OrdinalNotation } from "./ordinal";
import { Real } from "./real";

/**
 * Skip elements <= lb from a monotonic ordinal generator.
 */
function filterGt<O extends Ordinal>(gen: Generator<O>, lb: O | null): Generator<O> {
  if (lb === null) return gen;
  let r = gen.next();
  while (!r.done && r.value.compare(lb) <= 0) r = gen.next();
  // Wrap: first call returns the saved element, subsequent calls forward to gen
  let first = true;
  return (function* () {
    if (!r.done) {
      yield r.value;
      yield* gen;
    }
  })();
}

/**
 * 16-ary computation tree caching the ordinal ↔ real bijection.
 *
 * Each node covers real interval [starting, ending) of width 2^{4-kLevel},
 * split into 16 children each of width 2^{-kLevel}.
 *
 * ordinals[0] = lower bound, ordinals[16] = upper bound (sentinels).
 * ordinals[1..15] = inner split points filled by binary subdivision.
 * generators[0..7] = cached generator continuations at odd leaf positions.
 * subtrees[0..15] = lazily created children.
 */
export class ComputationTree<O extends Ordinal> {
  readonly kLevel: number;
  readonly starting: Real;
  readonly ending: Real;
  readonly ordinals: (O | null)[];     // [17]
  readonly generators: (Generator<O> | null)[]; // [8]
  private readonly subtrees: (ComputationTree<O> | null)[]; // [16]

  constructor(
    ordLb: O | null,
    ordUb: O | null,
    numLb: Real,
    numUb: Real,
    k: number,
    gen: Generator<O> | null,
  ) {
    this.kLevel = k;
    this.starting = numLb;
    this.ending = numUb;
    this.ordinals = new Array(17).fill(null);
    this.generators = new Array(8).fill(null);
    this.subtrees = new Array(16).fill(null);

    this.ordinals[0] = ordLb;
    this.ordinals[16] = ordUb;

    if (!gen && ordUb && ordUb.kind === "limit") {
      gen = filterGt(
        ordUb.fundamentalSequence() as Generator<O>,
        ordLb,
      );
    }
    if (!gen) return;

    this.binaryFill(0, 16, gen);
  }

  /**
   * Binary subdivision filling ordinals[l+1..r-1].
   *
   * At each step, pull the next element as the midpoint.
   * Left half: new generator from fs(midpoint) filtered > ordinals[l].
   * Right half: continue current generator (already advanced past head).
   * Base case (l+1 >= r): store generator for odd-indexed subtree.
   */
  private binaryFill(l: number, r: number, gen: Generator<O>): void {
    const mid = (l + r) >> 1;
    if (l + 1 >= r) {
      this.generators[l >> 1] = gen;
      return;
    }
    const { value, done } = gen.next();
    if (done) return;
    this.ordinals[mid] = value;

    // Left [l, mid): subdivide with fs(ordinals[mid]) if there's room and it's a limit
    if (l + 1 < mid && value.kind === "limit") {
      this.binaryFill(l, mid, filterGt(
        value.fundamentalSequence() as Generator<O>,
        this.ordinals[l],
      ));
    }

    // Right [mid, r): continue with same gen (already tailed)
    this.binaryFill(mid, r, gen);
  }

  /**
   * Real boundary of the id-th sub-interval (0 ≤ id ≤ 16).
   * childBound(id) = starting + id · 2^{-kLevel}
   *
   * Since kLevel ≡ 0 (mod 4) and kLevel ≥ 4, the 4 bits always
   * land in the same 32-bit word. One setBitsLimb suffices.
   */
  childBound(id: number): Real {
    if (id === 0) return this.starting;
    if (id >= 16) return this.ending;
    const s = (this.kLevel - 1) & 31; // always ≥ 3
    const w = (this.kLevel - 1) >> 5;
    return this.starting.setBitsLimb((id << (31 - s)) >>> 0, w);
  }

  /**
   * Lazily create subtree for child id (0 ≤ id < 16).
   * Returns null if the child has no upper bound (dead interval).
   * Odd id reuses cached generator; even id creates fresh from ordinals[id+1].
   */
  access(id: number): ComputationTree<O> | null {
    if (this.ordinals[id + 1] === null) return null;
    if (this.subtrees[id]) return this.subtrees[id]!;
    const tree = new ComputationTree<O>(
      this.ordinals[id],
      this.ordinals[id + 1],
      this.childBound(id),
      this.childBound(id + 1),
      this.kLevel + 4,
      id & 1 ? this.generators[id >> 1] : null,
    );
    this.subtrees[id] = tree;
    return tree;
  }

  /** Iterate non-null (ordinal, real) pairs at this level. */
  *entries(): Generator<{ ordinal: O; real: Real }> {
    for (let i = 1; i < 16; i++) {
      if (this.ordinals[i] !== null) {
        yield { ordinal: this.ordinals[i]!, real: this.childBound(i) };
      }
    }
  }

  /**
   * Extract 4-bit child index from a Real at this node's kLevel.
   * Bits kLevel-3..kLevel of r encode which of the 16 children r falls in.
   */
  private childIndex(r: Real): number {
    const s = (this.kLevel - 1) & 31;
    const w = (this.kLevel - 1) >> 5;
    if (w >= r.words) return 0;
    return (r.decimal[w] >>> (31 - s)) & 0xF;
  }

  /**
   * Look up the ordinal at a given real value.
   *
   * Descends the tree up to maxK bit-depth. Returns the tightest
   * bounds found: { lower, upper, exact }.
   *   - exact: non-null if r exactly equals some childBound(i)
   *   - lower/upper: the bounding ordinals of the smallest interval containing r
   */
  lookup(r: Real, maxK: number): { lower: O | null; upper: O | null; exact: O | null } {
    const id = this.childIndex(r);
    // Check exact hit at split points
    if (id > 0 && this.ordinals[id] !== null && this.childBound(id).eq(r)) {
      return { lower: this.ordinals[id], upper: this.ordinals[id], exact: this.ordinals[id] };
    }
    // Find tightest non-null bounds around id
    let lower: O | null = null, upper: O | null = null;
    for (let i = id; i >= 0; i--) {
      if (this.ordinals[i] !== null) { lower = this.ordinals[i]; break; }
    }
    for (let i = id + 1; i <= 16; i++) {
      if (this.ordinals[i] !== null) { upper = this.ordinals[i]; break; }
    }
    if (this.kLevel >= maxK) return { lower, upper, exact: null };
    const child = this.access(id);
    if (!child) return { lower, upper, exact: null };
    return child.lookup(r, maxK);
  }
  /**
   * Look up the real value of a given ordinal.
   * Symmetric to lookup(). Scans ordinals instead of bits.
   */
  reverseLookup(o: O, maxK: number): { lower: Real; upper: Real; exact: Real | null } {
    // Check exact hit at split points
    for (let i = 1; i < 16; i++) {
      if (this.ordinals[i] !== null && this.ordinals[i]!.compare(o) === 0) {
        const r = this.childBound(i);
        return { lower: r, upper: r, exact: r };
      }
    }
    // Find which interval o falls in: last i where ordinals[i] <= o
    let id = 0;
    for (let i = 1; i <= 16; i++) {
      if (this.ordinals[i] === null) continue;
      if (this.ordinals[i]!.compare(o) <= 0) id = i;
      else break;
    }
    if (this.kLevel >= maxK) {
      return { lower: this.childBound(id), upper: this.childBound(id + 1), exact: null };
    }
    const child = this.access(id);
    if (!child) return { lower: this.childBound(id), upper: this.childBound(id + 1), exact: null };
    return child.reverseLookup(o, maxK);
  }
}

/**
 * Range query: collect leaf-level trees overlapping [left, right] at targetK.
 * Skips dead (null) children.
 */
export function rangeQuery<O extends Ordinal>(
  tree: ComputationTree<O>,
  left: Real,
  right: Real,
  targetK: number,
): ComputationTree<O>[] {
  if (tree.kLevel >= targetK) return [tree];
  const result: ComputationTree<O>[] = [];
  for (let i = 0; i < 16; i++) {
    const lo = tree.childBound(i);
    const hi = tree.childBound(i + 1);
    if (left.le(hi) && right.ge(lo)) {
      const child = tree.access(i);
      if (child) result.push(...rangeQuery(child, left, right, targetK));
    }
  }
  return result;
}

/**
 * Top-level ordinal map: manages integer intervals from the
 * notation's limital sequence, each backed by a ComputationTree.
 */
export class OrdinalMap<O extends Ordinal> {
  private readonly notation: OrdinalNotation;
  private readonly limGen: Generator<O>;
  private readonly intervals: ComputationTree<O>[] = [];
  private ordLb: O | null;

  constructor(notation: OrdinalNotation) {
    this.notation = notation;
    this.limGen = notation.limitalSequence() as Generator<O>;
    this.ordLb = notation.zero() as O;
  }

  /** Ensure integer intervals 0..n exist. */
  private ensureInterval(n: number): void {
    while (this.intervals.length <= n) {
      const { value, done } = this.limGen.next();
      if (done) break;
      const i = this.intervals.length;
      this.intervals.push(new ComputationTree<O>(
        this.ordLb,
        value,
        Real.integer(i),
        Real.integer(i + 1),
        4,
        null,
      ));
      this.ordLb = value;
    }
  }

  getTree(n: number): ComputationTree<O> | null {
    this.ensureInterval(n);
    return n < this.intervals.length ? this.intervals[n] : null;
  }

  /** Range query across integer intervals overlapping [left, right]. */
  query(left: Real, right: Real, targetK: number): ComputationTree<O>[] {
    const lo = Math.floor(left.toFloat());
    const hi = Math.floor(right.toFloat());
    const result: ComputationTree<O>[] = [];
    for (let i = lo; i <= hi; i++) {
      const tree = this.getTree(i);
      if (tree) {
        result.push(...rangeQuery(tree, left, right, targetK));
      }
    }
    return result;
  }

  /** Look up ordinal at a given real value, descending to maxK depth. */
  lookup(r: Real, maxK: number): { lower: O | null; upper: O | null; exact: O | null } {
    const i = Math.floor(r.toFloat());
    const tree = this.getTree(i);
    if (!tree) return { lower: null, upper: null, exact: null };
    return tree.lookup(r, maxK);
  }

  /** Look up real value of a given ordinal, descending to maxK depth. */
  reverseLookup(o: O, maxK: number): { lower: Real; upper: Real; exact: Real | null } | null {
    // Find the integer interval containing o
    for (let i = 0; ; i++) {
      const tree = this.getTree(i);
      if (!tree) return null;
      // o < upper bound of this interval?
      if (tree.ordinals[16] !== null && o.compare(tree.ordinals[16]!) < 0) {
        return tree.reverseLookup(o, maxK);
      }
      // o == upper bound? It's the boundary itself = integer i+1
      if (tree.ordinals[16] !== null && o.compare(tree.ordinals[16]!) === 0) {
        const r = Real.integer(i + 1);
        return { lower: r, upper: r, exact: r };
      }
    }
  }
}
