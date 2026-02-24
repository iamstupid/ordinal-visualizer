/**
 * Real — a dyadic rational number for ordinal-to-real bijection mapping.
 *
 * Represents numbers of the form:  integral + Σ a_i · 2^{-i}
 * where the fractional part is stored as a bit array in Uint32Array (MSB-first).
 *
 * Bit indexing (1-based):
 *   k=1 → 2^{-1} = 0.5    (word 0, bit 31)
 *   k=2 → 2^{-2} = 0.25   (word 0, bit 30)
 *   ...
 *   k=32 → 2^{-32}         (word 0, bit 0)
 *   k=33 → 2^{-33}         (word 1, bit 31)
 *
 * The algorithm invariant guarantees that addPow2(k) never needs carry
 * propagation: when we call nxt_lb = num_lb.addPow2(k), bit k in num_lb
 * is always 0.
 */
export class Real {
  readonly integral: number;
  readonly decimal: Uint32Array;

  private constructor(integral: number, decimal: Uint32Array) {
    this.integral = integral;
    this.decimal = decimal;
  }

  // ─── Construction ──────────────────────────────────────────────

  /** Zero with given fractional precision (in 32-bit words). */
  static zero(words: number = 4): Real {
    return new Real(0, new Uint32Array(words));
  }

  /** Integer value with given fractional precision. */
  static integer(n: number, words: number = 4): Real {
    return new Real(n, new Uint32Array(words));
  }

  /** Parse hex string like "3.DEADBEEF114514". Case-insensitive. */
  static fromHex(s: string, words: number = 4): Real {
    const dot = s.indexOf(".");
    if (dot === -1) {
      return new Real(parseInt(s, 16), new Uint32Array(words));
    }
    const integral = parseInt(s.slice(0, dot), 16);
    const fracHex = s.slice(dot + 1).toUpperCase();
    const decimal = new Uint32Array(words);
    const padded = fracHex.padEnd(words * 8, "0");
    for (let i = 0; i < words; i++) {
      decimal[i] = parseInt(padded.slice(i * 8, (i + 1) * 8), 16) >>> 0;
    }
    return new Real(integral, decimal);
  }

  /** Approximate construction from float64. Precision limited to ~53 bits. */
  static fromFloat(value: number, words: number = 4): Real {
    const integral = Math.floor(value);
    let frac = value - integral;
    const decimal = new Uint32Array(words);
    for (let i = 0; i < words; i++) {
      frac *= 0x100000000; // 2^32
      const word = Math.floor(frac);
      decimal[i] = word >>> 0;
      frac -= word;
    }
    return new Real(integral, decimal);
  }

  // ─── Accessors ─────────────────────────────────────────────────

  get words(): number {
    return this.decimal.length;
  }

  get bits(): number {
    return this.decimal.length * 32;
  }

  clone(): Real {
    return new Real(this.integral, new Uint32Array(this.decimal));
  }

  // ─── Bit Operations ────────────────────────────────────────────

  /**
   * Get fractional bit at position k (1-indexed).
   * k=1 is the 2^{-1} place.
   */
  getBit(k: number): 0 | 1 {
    const wordIdx = (k - 1) >> 5;
    const bitIdx = 31 - ((k - 1) & 31);
    if (wordIdx >= this.decimal.length) return 0;
    return ((this.decimal[wordIdx] >>> bitIdx) & 1) as 0 | 1;
  }

  /**
   * Bit-depth: smallest k such that this is a multiple of 2^{-k}.
   * Returns 0 for integers.
   * Scans from least-significant word, finds the trailing set bit.
   */
  bitDepth(): number {
    for (let i = this.decimal.length - 1; i >= 0; i--) {
      const w = this.decimal[i] >>> 0;
      if (w === 0) continue;
      // ctz: count trailing zeros
      const ctz = 31 - Math.clz32(w & (-w >>> 0));
      return (i + 1) * 32 - ctz;
    }
    return 0;
  }

  /** Clone with at least `n` words. Always allocates. */
  private ensureClone(n: number): Real {
    const len = Math.max(this.decimal.length, n);
    const dec = new Uint32Array(len);
    dec.set(this.decimal);
    return new Real(this.integral, dec);
  }

  /**
   * Return a new Real with bit k set in the fractional part.
   * Assumes the bit is currently 0 (no carry propagation).
   * Auto-enlarges if k exceeds current precision.
   */
  withBitSet(k: number): Real {
    const wordIdx = (k - 1) >> 5;
    const bitIdx = 31 - ((k - 1) & 31);
    const result = this.ensureClone(wordIdx + 1);
    result.decimal[wordIdx] = (result.decimal[wordIdx] | (1 << bitIdx)) >>> 0;
    return result;
  }

  /**
   * Return a new Real with decimal[i] |= t.
   * Auto-enlarges if i exceeds current word count.
   */
  setBitsLimb(t: number, i: number): Real {
    const result = this.ensureClone(i + 1);
    result.decimal[i] = (result.decimal[i] | t) >>> 0;
    return result;
  }

  /**
   * Return a new Real = this + 2^{-k}.
   *
   * Under the recursive_map invariant, bit k is guaranteed to be 0,
   * so this is equivalent to withBitSet(k). Provided as semantic alias.
   */
  addPow2(k: number): Real {
    return this.withBitSet(k);
  }

  // ─── Comparison ────────────────────────────────────────────────

  /** -1, 0, or 1 */
  compare(other: Real): -1 | 0 | 1 {
    if (this.integral !== other.integral) {
      return this.integral < other.integral ? -1 : 1;
    }
    const len = Math.max(this.decimal.length, other.decimal.length);
    for (let i = 0; i < len; i++) {
      const a = i < this.decimal.length ? this.decimal[i] >>> 0 : 0;
      const b = i < other.decimal.length ? other.decimal[i] >>> 0 : 0;
      if (a !== b) return a < b ? -1 : 1;
    }
    return 0;
  }

  lt(other: Real): boolean { return this.compare(other) < 0; }
  le(other: Real): boolean { return this.compare(other) <= 0; }
  gt(other: Real): boolean { return this.compare(other) > 0; }
  ge(other: Real): boolean { return this.compare(other) >= 0; }
  eq(other: Real): boolean { return this.compare(other) === 0; }

  // ─── Compute K ─────────────────────────────────────────────────

  /**
   * Given lb and ub where ub = lb + 2^{-k} (same integral part),
   * recover k by finding the single differing bit position.
   */
  static computeK(lb: Real, ub: Real): number {
    // In the outer loop, ub.integral = lb.integral + 1 and decimals are all zero.
    // In that case, k = 0 conventionally (the "integer boundary" level).
    if (lb.integral !== ub.integral) return 0;

    const len = Math.min(lb.decimal.length, ub.decimal.length);
    for (let i = 0; i < len; i++) {
      const xor = (lb.decimal[i] ^ ub.decimal[i]) >>> 0;
      if (xor !== 0) {
        // Position of highest set bit in xor word → the differing bit
        return i * 32 + Math.clz32(xor) + 1;
      }
    }
    return 0; // identical — shouldn't happen under invariants
  }

  // ─── Float Conversion ──────────────────────────────────────────

  /**
   * Convert to float64. Precision limited to ~53 significant bits
   * from the most significant position.
   */
  toFloat(): number {
    let result = this.integral;
    // Only first 2 words contribute meaningfully to float64
    const n = Math.min(this.decimal.length, 2);
    for (let i = 0; i < n; i++) {
      result += (this.decimal[i] >>> 0) * 2 ** (-32 * (i + 1));
    }
    return result;
  }

  // ─── Hex String ────────────────────────────────────────────────

  /** Format as "A.DEADBEEF", trimming trailing zeros. */
  toHex(): string {
    const intPart = this.integral.toString(16).toUpperCase();
    let fracHex = "";
    for (let i = 0; i < this.decimal.length; i++) {
      fracHex += (this.decimal[i] >>> 0).toString(16).toUpperCase().padStart(8, "0");
    }
    fracHex = fracHex.replace(/0+$/, "");
    return fracHex === "" ? intPart : `${intPart}.${fracHex}`;
  }

  toString(): string {
    return this.toHex();
  }

  // ─── Diff Extraction ─────────────────────────────────────────

  /**
   * Compute (ub - lb) as (mantissa, k) where the difference ≈ mantissa * 2^{-k}.
   *
   * Forward-scans from the integral part through fractional words,
   * accumulating into a float64 mantissa. Stops once we have ≥53 bits
   * of precision (mantissa ≥ 2^53) so the result is maximally accurate.
   *
   * Assumes ub >= lb.
   */
  static computeDiff(lb: Real, ub: Real): [number, number] {
    let decs = ub.integral - lb.integral;
    let k = 0;
    const len = Math.min(lb.decimal.length, ub.decimal.length);
    for (let i = 0; i < len; i++) {
      // Stop before shifting if the next shift would exceed float64 precision
      if (decs * 0x100000000 >= 2 ** 53) return [decs, k];
      decs *= 0x100000000; // 2^32
      k += 32;
      decs += (ub.decimal[i] >>> 0) - (lb.decimal[i] >>> 0);
      if (decs >= 2 ** 53) return [decs, k];
    }
    return [decs, k];
  }

  // ─── Interpolation / Decimation ────────────────────────────────

  /**
   * Linearly interpolate:  lb + (ub - lb) * a.
   *
   * Supports a outside [0,1]: a > 1 for extrapolation,
   * a < 0 for subtraction (panning left).
   */
  static interpolate(lb: Real, ub: Real, a: number): Real {
    if (a === 0) return lb.clone();
    if (a === 1) return ub.clone();
    // Normalize: if ub < lb, swap and transform a
    if (ub.compare(lb) < 0) return Real.interpolate(ub, lb, 1 - a);
    const [ul, ulk] = Real.computeDiff(lb, ub);
    if (ulk === 0 && ul === 0) return lb.clone();
    const uln = (ulk >>> 5) - 1;
    if (uln < 0) {
      // Purely integral diff that didn't need fractional scanning
      const ret = lb.clone();
      (ret as { integral: number }).integral += Math.round(a * ul);
      return ret;
    }

    if (a < 0) {
      // lb - diff * |a|: subtraction with borrow
      let ult = Math.floor((-a) * ul);
      const ret = lb.clone();
      // Decompose ult into lo (mod 2^32) and hi (borrow)
      const lo = ult % 0x100000000;
      let borrow = Math.floor(ult / 0x100000000);
      let v = ret.decimal[uln] >>> 0;
      let diff = v - lo;
      if (diff < 0) { diff += 0x100000000; borrow++; }
      ret.decimal[uln] = diff >>> 0;
      for (let i = uln - 1; borrow > 0 && i >= 0; i--) {
        v = ret.decimal[i] >>> 0;
        diff = v - borrow;
        borrow = diff < 0 ? 1 : 0;
        if (diff < 0) diff += 0x100000000;
        ret.decimal[i] = diff >>> 0;
      }
      (ret as { integral: number }).integral -= borrow;
      return ret;
    }

    // a > 0: addition with carry (works for a > 1 too)
    let ult = Math.floor(a * ul);
    const ret = lb.clone();
    // Decompose ult into lo word and carry
    let lo = ult % 0x100000000;
    let carry = Math.floor(ult / 0x100000000);
    let v = ret.decimal[uln] >>> 0;
    ret.decimal[uln] = (v + lo) >>> 0;
    if (v > (ret.decimal[uln] >>> 0)) carry++;
    for (let i = uln - 1; carry > 0 && i >= 0; i--) {
      v = ret.decimal[i] >>> 0;
      ret.decimal[i] = (v + carry) >>> 0;
      carry = v > (ret.decimal[i] >>> 0) ? 1 : 0;
    }
    (ret as { integral: number }).integral += carry;
    return ret;
  }

  /**
   * Inverse of interpolate:  (x - lb) / (ub - lb).
   * Returns a float64 in [0, 1].
   *
   * Both diffs are extracted as mantissa × 2^{-k}. The 2^{-k} factors
   * cancel (with correction for differing k values).
   */
  static decimate(lb: Real, ub: Real, x: Real): number {
    const [numDecs, numK] = Real.computeDiff(lb, x);
    const [denDecs, denK] = Real.computeDiff(lb, ub);
    if (denDecs === 0) return 0;
    return (numDecs / denDecs) * 2 ** (denK - numK);
  }
}
