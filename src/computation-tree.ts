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
  readonly parent: ComputationTree<O> | null;
  readonly indexInParent: number;

  constructor(
    ordLb: O | null,
    ordUb: O | null,
    numLb: Real,
    numUb: Real,
    k: number,
    gen: Generator<O> | null,
    parent: ComputationTree<O> | null = null,
    indexInParent: number = -1,
  ) {
    this.parent = parent;
    this.indexInParent = indexInParent;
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
      this,
      id,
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

  // ─── Navigation (for incremental cursor) ──────────────────────

  /** Find the leftmost non-null descendant at the given target depth. */
  leftmostDescendant(targetK: number): ComputationTree<O> | null {
    if (this.kLevel >= targetK) return this;
    for (let i = 0; i < 16; i++) {
      const child = this.access(i);
      if (child) {
        const d = child.leftmostDescendant(targetK);
        if (d) return d;
      }
    }
    return null;
  }

  /** Find the rightmost non-null descendant at the given target depth. */
  rightmostDescendant(targetK: number): ComputationTree<O> | null {
    if (this.kLevel >= targetK) return this;
    for (let i = 15; i >= 0; i--) {
      const child = this.access(i);
      if (child) {
        const d = child.rightmostDescendant(targetK);
        if (d) return d;
      }
    }
    return null;
  }

  /**
   * Walk to the next leaf at targetK depth via parent pointers.
   * Tries right siblings, then ascends. Returns null at root boundary.
   */
  nextLeaf(targetK: number): ComputationTree<O> | null {
    if (!this.parent) return null;
    for (let i = this.indexInParent + 1; i < 16; i++) {
      const sib = this.parent.access(i);
      if (sib) {
        const d = sib.leftmostDescendant(targetK);
        if (d) return d;
      }
    }
    return this.parent.nextLeaf(targetK);
  }

  /**
   * Walk to the previous leaf at targetK depth via parent pointers.
   * Tries left siblings, then ascends. Returns null at root boundary.
   */
  prevLeaf(targetK: number): ComputationTree<O> | null {
    if (!this.parent) return null;
    for (let i = this.indexInParent - 1; i >= 0; i--) {
      const sib = this.parent.access(i);
      if (sib) {
        const d = sib.rightmostDescendant(targetK);
        if (d) return d;
      }
    }
    return this.parent.prevLeaf(targetK);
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

  // ─── Cross-interval navigation (for TreeCursor) ──────────────

  /** Navigate to next leaf across integer interval boundaries. */
  nextLeaf(leaf: ComputationTree<O>, targetK: number): ComputationTree<O> | null {
    const next = leaf.nextLeaf(targetK);
    if (next) return next;
    // Walk up to root to find interval index
    let root: ComputationTree<O> = leaf;
    while (root.parent) root = root.parent;
    const nextTree = this.getTree(root.starting.integral + 1);
    if (!nextTree) return null;
    return nextTree.leftmostDescendant(targetK);
  }

  /** Navigate to previous leaf across integer interval boundaries. */
  prevLeaf(leaf: ComputationTree<O>, targetK: number): ComputationTree<O> | null {
    const prev = leaf.prevLeaf(targetK);
    if (prev) return prev;
    let root: ComputationTree<O> = leaf;
    while (root.parent) root = root.parent;
    const idx = root.starting.integral;
    if (idx <= 0) return null;
    const prevTree = this.getTree(idx - 1);
    if (!prevTree) return null;
    return prevTree.rightmostDescendant(targetK);
  }
}

/**
 * Incremental cursor for efficient viewport-based tree queries.
 *
 * Maintains a set of leaf-level nodes and updates them incrementally
 * on pan (extend/trim edges) and zoom (ascend/descend). Avoids
 * re-traversing from root on every frame.
 */
export class TreeCursor<O extends Ordinal> {
  private ordMap: OrdinalMap<O>;
  private leaves: ComputationTree<O>[] = [];
  private _targetK: number = 0;
  private _allNodes: ComputationTree<O>[] | null = null;
  private readonly _toStringCache = new Map<O, string>();

  constructor(ordMap: OrdinalMap<O>) {
    this.ordMap = ordMap;
  }

  invalidate(): void {
    this.leaves = [];
    this._allNodes = null;
    this._toStringCache.clear();
  }

  /** Cached toString for ordinals. Only computes on first access. */
  cachedToString(o: O): string {
    let s = this._toStringCache.get(o);
    if (s === undefined) {
      s = o.toString();
      this._toStringCache.set(o, s);
    }
    return s;
  }

  /**
   * Update the cursor for the given viewport [left, right] at depth targetK.
   * Returns all unique tree nodes from leaves up to roots in the visible range.
   *
   * On small pans: extends/trims leaf edges — O(new leaves).
   * On zoom: ascends or descends existing leaves — O(leaves × depth delta).
   * On large jumps: falls back to full range query from root.
   */
  update(left: Real, right: Real, targetK: number): ComputationTree<O>[] {
    const prevNodes = this._allNodes;
    this._allNodes = null;

    if (this.leaves.length === 0) {
      // Full recompute when no cached state
      this.leaves = this.ordMap.query(left, right, targetK);
      this._targetK = targetK;
    } else {
      // Handle depth change first
      if (targetK > this._targetK) {
        this.descendLeaves(targetK);
      } else if (targetK < this._targetK) {
        this.ascendLeaves(targetK);
      }
      this._targetK = targetK;

      // Trim leaves outside viewport
      this.leaves = this.leaves.filter(l =>
        right.ge(l.starting) && left.le(l.ending)
      );

      if (this.leaves.length === 0) {
        // View jumped completely, fall back to full query
        this.leaves = this.ordMap.query(left, right, targetK);
      } else {
        // Extend left edge
        while (this.leaves[0].starting.gt(left)) {
          const prev = this.ordMap.prevLeaf(this.leaves[0], targetK);
          if (!prev) break;
          this.leaves.unshift(prev);
        }

        // Extend right edge
        while (this.leaves[this.leaves.length - 1].ending.lt(right)) {
          const next = this.ordMap.nextLeaf(
            this.leaves[this.leaves.length - 1], targetK,
          );
          if (!next) break;
          this.leaves.push(next);
        }
      }
    }

    const result = this.collectNodes();
    this.evictCache(prevNodes, result);
    return result;
  }

  /** Evict toString cache entries for ordinals in nodes that left the active set. */
  private evictCache(
    prevNodes: ComputationTree<O>[] | null,
    currentNodes: ComputationTree<O>[],
  ): void {
    if (!prevNodes || this._toStringCache.size === 0) return;
    const currentSet = new Set(currentNodes);
    for (const node of prevNodes) {
      if (!currentSet.has(node)) {
        for (let i = 0; i <= 16; i++) {
          const o = node.ordinals[i];
          if (o) this._toStringCache.delete(o);
        }
      }
    }
  }

  /**
   * Collect all unique nodes from leaves up to roots.
   * These are all the tree nodes whose entries() should be rendered.
   */
  private collectNodes(): ComputationTree<O>[] {
    if (this._allNodes) return this._allNodes;
    const seen = new Set<ComputationTree<O>>();
    const result: ComputationTree<O>[] = [];
    for (const leaf of this.leaves) {
      let node: ComputationTree<O> | null = leaf;
      while (node && !seen.has(node)) {
        seen.add(node);
        result.push(node);
        node = node.parent;
      }
    }
    this._allNodes = result;
    return result;
  }

  /** Zoom in: replace each leaf with its descendants at the new depth. */
  private descendLeaves(targetK: number): void {
    const newLeaves: ComputationTree<O>[] = [];
    for (const leaf of this.leaves) {
      this.collectAtDepth(leaf, targetK, newLeaves);
    }
    this.leaves = newLeaves;
  }

  private collectAtDepth(
    node: ComputationTree<O>, targetK: number, out: ComputationTree<O>[],
  ): void {
    if (node.kLevel >= targetK) { out.push(node); return; }
    for (let i = 0; i < 16; i++) {
      const child = node.access(i);
      if (child) this.collectAtDepth(child, targetK, out);
    }
  }

  /** Zoom out: walk up from each leaf to the ancestor at the new depth. */
  private ascendLeaves(targetK: number): void {
    const seen = new Set<ComputationTree<O>>();
    const newLeaves: ComputationTree<O>[] = [];
    for (const leaf of this.leaves) {
      let node: ComputationTree<O> | null = leaf;
      while (node && node.kLevel > targetK && node.parent) node = node.parent;
      if (node && !seen.has(node)) {
        seen.add(node);
        newLeaves.push(node);
      }
    }
    this.leaves = newLeaves;
  }
}
