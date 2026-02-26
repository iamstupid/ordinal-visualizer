(() => {
  var __defProp = Object.defineProperty;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

  // src/cnf.ts
  var _CNF = class _CNF {
    constructor(terms) {
      __publicField(this, "terms");
      this.terms = terms;
    }
    static nat(n) {
      return n === 0 ? _CNF.ZERO : new _CNF([{ exp: _CNF.ZERO, coeff: n }]);
    }
    /** ω^exp · coeff */
    static power(exp, coeff = 1) {
      return new _CNF([{ exp, coeff }]);
    }
    static get OMEGA() {
      return _CNF.power(_CNF.ONE);
    }
    // ─── Ordinal interface ─────────────────────────────────────
    get kind() {
      if (this.terms.length === 0) return "zero";
      const last = this.terms[this.terms.length - 1];
      if (last.exp.isZero) return "successor";
      return "limit";
    }
    get isZero() {
      return this.terms.length === 0;
    }
    get isSuccessor() {
      return this.kind === "successor";
    }
    get isLimit() {
      return this.kind === "limit";
    }
    compare(other) {
      return _CNF.cmp(this, other);
    }
    static cmp(a, b) {
      const len = Math.min(a.terms.length, b.terms.length);
      for (let i = 0; i < len; i++) {
        const ec = _CNF.cmp(a.terms[i].exp, b.terms[i].exp);
        if (ec !== 0) return ec;
        if (a.terms[i].coeff !== b.terms[i].coeff) {
          return a.terms[i].coeff < b.terms[i].coeff ? -1 : 1;
        }
      }
      if (a.terms.length !== b.terms.length) {
        return a.terms.length < b.terms.length ? -1 : 1;
      }
      return 0;
    }
    gt(other) {
      return _CNF.cmp(this, other) > 0;
    }
    lt(other) {
      return _CNF.cmp(this, other) < 0;
    }
    eq(other) {
      return _CNF.cmp(this, other) === 0;
    }
    // ─── Arithmetic helpers ────────────────────────────────────
    /** Return terms without the last one (the "prefix"). */
    get prefix() {
      return this.terms.slice(0, -1);
    }
    /** The last term's exponent, or null if zero. */
    get lastExp() {
      return this.terms.length > 0 ? this.terms[this.terms.length - 1].exp : null;
    }
    /** The last term's coefficient, or 0 if zero. */
    get lastCoeff() {
      return this.terms.length > 0 ? this.terms[this.terms.length - 1].coeff : 0;
    }
    /** Append a term (assumes exp is strictly less than all existing exponents' last). */
    appendTerm(exp, coeff) {
      return new _CNF([...this.terms, { exp, coeff }]);
    }
    /**
     * Natural sum: concatenate terms then re-sort / merge.
     * This is NOT ordinal addition (which is non-commutative).
     * Used only to build CNF terms from parts we know are ordered correctly.
     */
    static fromPrefix(prefix, extra) {
      return new _CNF([...prefix, ...extra]);
    }
    /**
     * Predecessor: for successor ordinals, returns this - 1.
     */
    predecessor() {
      if (!this.isSuccessor) throw new Error("predecessor of non-successor");
      const last = this.terms[this.terms.length - 1];
      if (last.coeff > 1) {
        return new _CNF([...this.prefix, { exp: _CNF.ZERO, coeff: last.coeff - 1 }]);
      }
      return new _CNF([...this.prefix]);
    }
    // ─── Fundamental sequence ──────────────────────────────────
    /**
     * For a limit ordinal α with last term ω^β · c:
     *
     *   If β is successor γ+1:
     *     α[n] = prefix + ω^β·(c-1) + ω^γ · (n+1)
     *
     *   If β is limit:
     *     α[n] = prefix + ω^β·(c-1) + ω^(β[n])
     *
     * Yields n = 0, 1, 2, ...
     */
    *fundamentalSequence() {
      if (this.kind !== "limit") return;
      const last = this.terms[this.terms.length - 1];
      const \u03B2 = last.exp;
      const c = last.coeff;
      const base = [
        ...this.prefix,
        ...c > 1 ? [{ exp: \u03B2, coeff: c - 1 }] : []
      ];
      if (\u03B2.isSuccessor) {
        const \u03B3 = \u03B2.predecessor();
        for (let n = 0; ; n++) {
          if (n === 0) {
            yield new _CNF(base.length > 0 ? base : []);
          } else {
            yield _CNF.fromPrefix(base, [{ exp: \u03B3, coeff: n }]);
          }
        }
      } else {
        const \u03B2Seq = \u03B2.fundamentalSequence();
        for (const \u03B2n of \u03B2Seq) {
          yield _CNF.fromPrefix(base, [{ exp: \u03B2n, coeff: 1 }]);
        }
      }
    }
    // ─── Display ───────────────────────────────────────────────
    toString() {
      if (this.terms.length === 0) return "0";
      return this.terms.map((t) => _CNF.termToString(t)).join(" + ");
    }
    static termToString(t) {
      if (t.exp.isZero) {
        return `${t.coeff}`;
      }
      const base = t.exp.eq(_CNF.ONE) ? "\u03C9" : `\u03C9^${_CNF.expToString(t.exp)}`;
      return t.coeff === 1 ? base : `${base}\xB7${t.coeff}`;
    }
    static expToString(exp) {
      const s = exp.toString();
      if (s.includes("+") || s.includes("\xB7")) return `(${s})`;
      return s;
    }
  };
  // ─── Common constants ──────────────────────────────────────
  __publicField(_CNF, "ZERO", new _CNF([]));
  __publicField(_CNF, "ONE", new _CNF([{ exp: _CNF.ZERO, coeff: 1 }]));
  var CNF = _CNF;
  var Epsilon0 = class _Epsilon0 {
    constructor() {
      __publicField(this, "kind", "limit");
    }
    compare(other) {
      if (other instanceof _Epsilon0) return 0;
      return 1;
    }
    *fundamentalSequence() {
      let prev = CNF.ONE;
      yield prev;
      while (true) {
        prev = CNF.power(prev);
        yield prev;
      }
    }
    toString() {
      return "\u03B5\u2080";
    }
  };
  var CNFNotation = class {
    constructor() {
      __publicField(this, "name", "Cantor Normal Form");
      __publicField(this, "supremum", new Epsilon0());
    }
    zero() {
      return CNF.ZERO;
    }
    /**
     * Limital sequence: ω, ω^ω, ω^ω^ω, ...
     * Skips the initial "1" from ε₀'s fundamental sequence since mapping
     * all of [0, ω) into a single integer interval is wasteful.
     */
    *limitalSequence() {
      const seq = this.supremum.fundamentalSequence();
      seq.next();
      yield* seq;
    }
    /**
     * Parse a simple ordinal expression.
     * Supports: numbers, w (= ω), w^expr, +, *n (coefficient)
     *
     * Examples: "w^w*2 + w^3 + w*5 + 7"
     */
    parse(s) {
      return parseCNF(s.trim());
    }
  };
  function parseCNF(s) {
    if (s === "0" || s === "") return CNF.ZERO;
    const parts = splitTopLevel(s, "+");
    const terms = parts.map(parseTerm);
    return new CNF(terms);
  }
  function parseTerm(s) {
    s = s.trim();
    if (/^\d+$/.test(s)) {
      return { exp: CNF.ZERO, coeff: parseInt(s) };
    }
    let body = s;
    let coeff = 1;
    const mulParts = splitTopLevel(s, "*");
    if (mulParts.length === 1) {
      const mulParts2 = splitTopLevel(s, "\xB7");
      if (mulParts2.length === 2) {
        body = mulParts2[0].trim();
        coeff = parseInt(mulParts2[1].trim());
      }
    } else if (mulParts.length === 2) {
      body = mulParts[0].trim();
      coeff = parseInt(mulParts[1].trim());
    }
    if (body === "w" || body === "\u03C9") {
      return { exp: CNF.ONE, coeff };
    }
    const m = body.match(/^[wω]\^(.+)$/);
    if (m) {
      let expStr = m[1].trim();
      if (expStr.startsWith("(") && expStr.endsWith(")")) {
        expStr = expStr.slice(1, -1);
      }
      return { exp: parseCNF(expStr), coeff };
    }
    throw new Error(`Cannot parse CNF term: "${s}"`);
  }
  function splitTopLevel(s, delim) {
    const parts = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < s.length; i++) {
      if (s[i] === "(") depth++;
      else if (s[i] === ")") depth--;
      else if (depth === 0 && s.startsWith(delim, i)) {
        parts.push(s.slice(start, i));
        start = i + delim.length;
      }
    }
    parts.push(s.slice(start));
    return parts.filter((p) => p.trim() !== "");
  }

  // src/vec.ts
  var Vec = class _Vec {
    // bytes per element
    constructor(ctor, initialCapacity = 16) {
      __publicField(this, "buf");
      __publicField(this, "len");
      __publicField(this, "ctor");
      __publicField(this, "bpe");
      this.ctor = ctor;
      this.bpe = ctor.BYTES_PER_ELEMENT;
      this.buf = new ArrayBuffer(initialCapacity * this.bpe);
      this.len = 0;
    }
    get length() {
      return this.len;
    }
    get capacity() {
      return this.buf.byteLength / this.bpe;
    }
    /** Writable view of [0, length). */
    view() {
      return new this.ctor(this.buf, 0, this.len);
    }
    /** Immutable snapshot — copies into a right-sized buffer. */
    freeze() {
      const out = new this.ctor(this.len);
      out.set(this.view());
      return out;
    }
    /** Element access. */
    get(i) {
      return this.view()[i];
    }
    set(i, v) {
      this.view()[i] = v;
    }
    // ─── Growth ──────────────────────────────────────────────
    grow(needed) {
      let cap = this.capacity;
      while (cap < needed) cap *= 2;
      if (cap === this.capacity) return;
      const newBuf = new ArrayBuffer(cap * this.bpe);
      new this.ctor(newBuf, 0, this.len).set(this.view());
      this.buf = newBuf;
    }
    // ─── Mutators ────────────────────────────────────────────
    push(...values) {
      this.grow(this.len + values.length);
      const v = this.view();
      const dst = new this.ctor(this.buf, 0, this.len + values.length);
      for (let i = 0; i < values.length; i++) {
        dst[this.len + i] = values[i];
      }
      this.len += values.length;
    }
    /** Append from a TypedArray, Vec, or plain array. */
    extend(src) {
      const srcArr = src instanceof _Vec ? src.view() : src;
      const n = srcArr.length;
      this.grow(this.len + n);
      new this.ctor(this.buf, 0, this.len + n).set(srcArr, this.len);
      this.len += n;
    }
    /** Truncate to length n (no realloc). */
    truncate(n) {
      if (n < this.len) this.len = n;
    }
    clear() {
      this.len = 0;
    }
    // ─── Copying ─────────────────────────────────────────────
    /** Copy a range into a new Vec. */
    slice(start = 0, end = this.len) {
      const out = new _Vec(this.ctor, end - start);
      out.extend(new this.ctor(this.buf, start * this.bpe, end - start));
      return out;
    }
    /** Clone entire vec. */
    clone() {
      return this.slice();
    }
    // ─── Static constructors ─────────────────────────────────
    /** Wrap an existing TypedArray (copies data). */
    static from(ctor, src, initialCapacity) {
      const v = new _Vec(ctor, Math.max(src.length, initialCapacity ?? 16));
      v.extend(src);
      return v;
    }
  };

  // src/pss.ts
  var _PSS = class _PSS {
    constructor(pairs) {
      __publicField(this, "pairs");
      this.pairs = pairs;
    }
    static of(...pairs) {
      let arr = new Uint32Array(pairs.length * 2);
      let q = 0;
      for (let [i, j] of pairs) {
        arr[q] = i;
        arr[q + 1] = j;
        q += 2;
      }
      return new _PSS(arr);
    }
    get kind() {
      if (this.pairs.length === 0) return "zero";
      const a = this.pairs[this.pairs.length - 2];
      const b = this.pairs[this.pairs.length - 1];
      if (a === 0 && b === 0) return "successor";
      return "limit";
    }
    get isZero() {
      return this.pairs.length === 0;
    }
    get isSuccessor() {
      return this.kind === "successor";
    }
    get isLimit() {
      return this.kind === "limit";
    }
    compare(other) {
      return _PSS.cmp(this, other);
    }
    static cmp(a, b) {
      const len = Math.min(a.pairs.length, b.pairs.length);
      for (let i = 0; i < len; i++) {
        if (a.pairs[i] !== b.pairs[i])
          return a.pairs[i] < b.pairs[i] ? -1 : 1;
      }
      if (a.pairs.length !== b.pairs.length)
        return a.pairs.length < b.pairs.length ? -1 : 1;
      return 0;
    }
    gt(other) {
      return _PSS.cmp(this, other) > 0;
    }
    lt(other) {
      return _PSS.cmp(this, other) < 0;
    }
    eq(other) {
      return _PSS.cmp(this, other) === 0;
    }
    badRoot() {
      const n = this.pairs.length - 2;
      if (n < 0) return null;
      let ai = this.pairs[n], bi = this.pairs[n + 1];
      for (let j = n - 2; j >= 0; j -= 2) {
        if (this.pairs[j] < ai) {
          ai = this.pairs[j];
          if (!bi || this.pairs[j + 1] < bi)
            return j;
        }
      }
      return null;
    }
    *fundamentalSequence() {
      if (this.kind !== "limit") return;
      const n = this.pairs.length - 2;
      const root = this.badRoot();
      const aLast = this.pairs[n], bLast = this.pairs[n + 1];
      const deltaA = bLast !== 0 ? aLast - this.pairs[root] : 0;
      let bad = new Uint32Array(this.pairs.slice(root, n));
      let ref = Vec.from(Uint32Array, this.pairs.slice(0, root), n * 2);
      for (let m = 0; ; m++) {
        yield new _PSS(ref.view());
        ref.extend(bad);
        for (let i = 0; i < bad.length; i += 2)
          bad[i] += deltaA;
      }
    }
    predecessor() {
      if (this.kind !== "successor") throw new Error("not a successor");
      return new _PSS(this.pairs.slice(0, -2));
    }
    toString() {
      if (this.pairs.length === 0) return "\u2205";
      return Array.from(this.pairs, (v, i) => i & 1 ? `,${v})` : `(${v}`).join("");
    }
  };
  __publicField(_PSS, "ZERO", new _PSS(new Uint32Array(0)));
  var PSS = _PSS;
  var PSSLimit = class _PSSLimit {
    constructor() {
      __publicField(this, "kind", "limit");
    }
    compare(other) {
      if (other instanceof _PSSLimit) return 0;
      return 1;
    }
    *fundamentalSequence() {
      let pairs = Vec.from(Uint32Array, [0, 0], 16);
      for (let n = 1; ; n++) {
        yield new PSS(pairs.view());
        pairs.extend([n, n]);
      }
    }
    toString() {
      return "lim(PSS)";
    }
  };
  var PSSNotation = class {
    constructor() {
      __publicField(this, "name", "Pair Sequence System");
      __publicField(this, "supremum", new PSSLimit());
    }
    zero() {
      return PSS.ZERO;
    }
    *limitalSequence() {
      const seq = this.supremum.fundamentalSequence();
      seq.next();
      yield* seq;
    }
    parse(s) {
      s = s.trim();
      if (s === "" || s === "\u2205") return PSS.ZERO;
      const pairs = Vec.from(Uint32Array, [], 16);
      const re = /\(\s*(\d+)\s*,\s*(\d+)\s*\)/g;
      let match;
      while ((match = re.exec(s)) !== null) {
        pairs.extend([parseInt(match[1]), parseInt(match[2])]);
      }
      return new PSS(pairs.view());
    }
  };

  // src/real.ts
  var Real = class _Real {
    constructor(integral, decimal) {
      __publicField(this, "integral");
      __publicField(this, "decimal");
      this.integral = integral;
      this.decimal = decimal;
    }
    // ─── Construction ──────────────────────────────────────────────
    /** Zero with given fractional precision (in 32-bit words). */
    static zero(words = 4) {
      return new _Real(0, new Uint32Array(words));
    }
    /** Integer value with given fractional precision. */
    static integer(n, words = 4) {
      return new _Real(n, new Uint32Array(words));
    }
    /** Parse hex string like "3.DEADBEEF114514". Case-insensitive. */
    static fromHex(s, words = 4) {
      const dot = s.indexOf(".");
      if (dot === -1) {
        return new _Real(parseInt(s, 16), new Uint32Array(words));
      }
      const integral = parseInt(s.slice(0, dot), 16);
      const fracHex = s.slice(dot + 1).toUpperCase();
      const decimal = new Uint32Array(words);
      const padded = fracHex.padEnd(words * 8, "0");
      for (let i = 0; i < words; i++) {
        decimal[i] = parseInt(padded.slice(i * 8, (i + 1) * 8), 16) >>> 0;
      }
      return new _Real(integral, decimal);
    }
    /** Approximate construction from float64. Precision limited to ~53 bits. */
    static fromFloat(value, words = 4) {
      const integral = Math.floor(value);
      let frac = value - integral;
      const decimal = new Uint32Array(words);
      for (let i = 0; i < words; i++) {
        frac *= 4294967296;
        const word = Math.floor(frac);
        decimal[i] = word >>> 0;
        frac -= word;
      }
      return new _Real(integral, decimal);
    }
    // ─── Accessors ─────────────────────────────────────────────────
    get words() {
      return this.decimal.length;
    }
    get bits() {
      return this.decimal.length * 32;
    }
    clone() {
      return new _Real(this.integral, new Uint32Array(this.decimal));
    }
    // ─── Bit Operations ────────────────────────────────────────────
    /**
     * Get fractional bit at position k (1-indexed).
     * k=1 is the 2^{-1} place.
     */
    getBit(k) {
      const wordIdx = k - 1 >> 5;
      const bitIdx = 31 - (k - 1 & 31);
      if (wordIdx >= this.decimal.length) return 0;
      return this.decimal[wordIdx] >>> bitIdx & 1;
    }
    /**
     * Bit-depth: smallest k such that this is a multiple of 2^{-k}.
     * Returns 0 for integers.
     * Scans from least-significant word, finds the trailing set bit.
     */
    bitDepth() {
      for (let i = this.decimal.length - 1; i >= 0; i--) {
        const w = this.decimal[i] >>> 0;
        if (w === 0) continue;
        const ctz = 31 - Math.clz32(w & -w >>> 0);
        return (i + 1) * 32 - ctz;
      }
      return 0;
    }
    /** Clone with at least `n` words. Always allocates. */
    ensureClone(n) {
      const len = Math.max(this.decimal.length, n);
      const dec = new Uint32Array(len);
      dec.set(this.decimal);
      return new _Real(this.integral, dec);
    }
    /**
     * Return a new Real with bit k set in the fractional part.
     * Assumes the bit is currently 0 (no carry propagation).
     * Auto-enlarges if k exceeds current precision.
     */
    withBitSet(k) {
      const wordIdx = k - 1 >> 5;
      const bitIdx = 31 - (k - 1 & 31);
      const result = this.ensureClone(wordIdx + 1);
      result.decimal[wordIdx] = (result.decimal[wordIdx] | 1 << bitIdx) >>> 0;
      return result;
    }
    /**
     * Return a new Real with decimal[i] |= t.
     * Auto-enlarges if i exceeds current word count.
     */
    setBitsLimb(t, i) {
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
    addPow2(k) {
      return this.withBitSet(k);
    }
    // ─── Comparison ────────────────────────────────────────────────
    /** -1, 0, or 1 */
    compare(other) {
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
    lt(other) {
      return this.compare(other) < 0;
    }
    le(other) {
      return this.compare(other) <= 0;
    }
    gt(other) {
      return this.compare(other) > 0;
    }
    ge(other) {
      return this.compare(other) >= 0;
    }
    eq(other) {
      return this.compare(other) === 0;
    }
    // ─── Compute K ─────────────────────────────────────────────────
    /**
     * Given lb and ub where ub = lb + 2^{-k} (same integral part),
     * recover k by finding the single differing bit position.
     */
    static computeK(lb, ub) {
      if (lb.integral !== ub.integral) return 0;
      const len = Math.min(lb.decimal.length, ub.decimal.length);
      for (let i = 0; i < len; i++) {
        const xor = (lb.decimal[i] ^ ub.decimal[i]) >>> 0;
        if (xor !== 0) {
          return i * 32 + Math.clz32(xor) + 1;
        }
      }
      return 0;
    }
    // ─── Float Conversion ──────────────────────────────────────────
    /**
     * Convert to float64. Precision limited to ~53 significant bits
     * from the most significant position.
     */
    toFloat() {
      let result = this.integral;
      const n = Math.min(this.decimal.length, 2);
      for (let i = 0; i < n; i++) {
        result += (this.decimal[i] >>> 0) * 2 ** (-32 * (i + 1));
      }
      return result;
    }
    // ─── Hex String ────────────────────────────────────────────────
    /** Format as "A.DEADBEEF", trimming trailing zeros. */
    toHex() {
      const intPart = this.integral.toString(16).toUpperCase();
      let fracHex = "";
      for (let i = 0; i < this.decimal.length; i++) {
        fracHex += (this.decimal[i] >>> 0).toString(16).toUpperCase().padStart(8, "0");
      }
      fracHex = fracHex.replace(/0+$/, "");
      return fracHex === "" ? intPart : `${intPart}.${fracHex}`;
    }
    toString() {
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
    static computeDiff(lb, ub) {
      let decs = ub.integral - lb.integral;
      let k = 0;
      const len = Math.min(lb.decimal.length, ub.decimal.length);
      for (let i = 0; i < len; i++) {
        if (decs * 4294967296 >= 2 ** 53) return [decs, k];
        decs *= 4294967296;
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
    static interpolate(lb, ub, a) {
      if (a === 0) return lb.clone();
      if (a === 1) return ub.clone();
      if (ub.compare(lb) < 0) return _Real.interpolate(ub, lb, 1 - a);
      const [ul, ulk] = _Real.computeDiff(lb, ub);
      if (ulk === 0 && ul === 0) return lb.clone();
      const uln = (ulk >>> 5) - 1;
      if (uln < 0) {
        const ret2 = lb.clone();
        ret2.integral += Math.round(a * ul);
        return ret2;
      }
      if (a < 0) {
        let ult2 = Math.floor(-a * ul);
        const ret2 = lb.clone();
        const lo2 = ult2 % 4294967296;
        let borrow = Math.floor(ult2 / 4294967296);
        let v2 = ret2.decimal[uln] >>> 0;
        let diff = v2 - lo2;
        if (diff < 0) {
          diff += 4294967296;
          borrow++;
        }
        ret2.decimal[uln] = diff >>> 0;
        for (let i = uln - 1; borrow > 0 && i >= 0; i--) {
          v2 = ret2.decimal[i] >>> 0;
          diff = v2 - borrow;
          borrow = diff < 0 ? 1 : 0;
          if (diff < 0) diff += 4294967296;
          ret2.decimal[i] = diff >>> 0;
        }
        ret2.integral -= borrow;
        return ret2;
      }
      let ult = Math.floor(a * ul);
      const ret = lb.clone();
      let lo = ult % 4294967296;
      let carry = Math.floor(ult / 4294967296);
      let v = ret.decimal[uln] >>> 0;
      ret.decimal[uln] = v + lo >>> 0;
      if (v > ret.decimal[uln] >>> 0) carry++;
      for (let i = uln - 1; carry > 0 && i >= 0; i--) {
        v = ret.decimal[i] >>> 0;
        ret.decimal[i] = v + carry >>> 0;
        carry = v > ret.decimal[i] >>> 0 ? 1 : 0;
      }
      ret.integral += carry;
      return ret;
    }
    /**
     * Inverse of interpolate:  (x - lb) / (ub - lb).
     * Returns a float64 in [0, 1].
     *
     * Both diffs are extracted as mantissa × 2^{-k}. The 2^{-k} factors
     * cancel (with correction for differing k values).
     */
    static decimate(lb, ub, x) {
      const [numDecs, numK] = _Real.computeDiff(lb, x);
      const [denDecs, denK] = _Real.computeDiff(lb, ub);
      if (denDecs === 0) return 0;
      return numDecs / denDecs * 2 ** (denK - numK);
    }
  };

  // src/computation-tree.ts
  function filterGt(gen, lb) {
    if (lb === null) return gen;
    let r = gen.next();
    while (!r.done && r.value.compare(lb) <= 0) r = gen.next();
    let first = true;
    return (function* () {
      if (!r.done) {
        yield r.value;
        yield* gen;
      }
    })();
  }
  var ComputationTree = class _ComputationTree {
    constructor(ordLb, ordUb, numLb, numUb, k, gen, parent = null, indexInParent = -1) {
      __publicField(this, "kLevel");
      __publicField(this, "starting");
      __publicField(this, "ending");
      __publicField(this, "ordinals");
      // [17]
      __publicField(this, "generators");
      // [8]
      __publicField(this, "subtrees");
      // [16]
      __publicField(this, "parent");
      __publicField(this, "indexInParent");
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
          ordUb.fundamentalSequence(),
          ordLb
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
    binaryFill(l, r, gen) {
      const mid = l + r >> 1;
      if (l + 1 >= r) {
        this.generators[l >> 1] = gen;
        return;
      }
      const { value, done } = gen.next();
      if (done) return;
      this.ordinals[mid] = value;
      if (l + 1 < mid && value.kind === "limit") {
        this.binaryFill(l, mid, filterGt(
          value.fundamentalSequence(),
          this.ordinals[l]
        ));
      }
      this.binaryFill(mid, r, gen);
    }
    /**
     * Real boundary of the id-th sub-interval (0 ≤ id ≤ 16).
     * childBound(id) = starting + id · 2^{-kLevel}
     *
     * Since kLevel ≡ 0 (mod 4) and kLevel ≥ 4, the 4 bits always
     * land in the same 32-bit word. One setBitsLimb suffices.
     */
    childBound(id) {
      if (id === 0) return this.starting;
      if (id >= 16) return this.ending;
      const s = this.kLevel - 1 & 31;
      const w = this.kLevel - 1 >> 5;
      return this.starting.setBitsLimb(id << 31 - s >>> 0, w);
    }
    /**
     * Lazily create subtree for child id (0 ≤ id < 16).
     * Returns null if the child has no upper bound (dead interval).
     * Odd id reuses cached generator; even id creates fresh from ordinals[id+1].
     */
    access(id) {
      if (this.ordinals[id + 1] === null) return null;
      if (this.subtrees[id]) return this.subtrees[id];
      const tree = new _ComputationTree(
        this.ordinals[id],
        this.ordinals[id + 1],
        this.childBound(id),
        this.childBound(id + 1),
        this.kLevel + 4,
        id & 1 ? this.generators[id >> 1] : null,
        this,
        id
      );
      this.subtrees[id] = tree;
      return tree;
    }
    /** Iterate non-null (ordinal, real) pairs at this level. */
    *entries() {
      for (let i = 1; i < 16; i++) {
        if (this.ordinals[i] !== null) {
          yield { ordinal: this.ordinals[i], real: this.childBound(i) };
        }
      }
    }
    /**
     * Extract 4-bit child index from a Real at this node's kLevel.
     * Bits kLevel-3..kLevel of r encode which of the 16 children r falls in.
     */
    childIndex(r) {
      const s = this.kLevel - 1 & 31;
      const w = this.kLevel - 1 >> 5;
      if (w >= r.words) return 0;
      return r.decimal[w] >>> 31 - s & 15;
    }
    /**
     * Look up the ordinal at a given real value.
     *
     * Descends the tree up to maxK bit-depth. Returns the tightest
     * bounds found: { lower, upper, exact }.
     *   - exact: non-null if r exactly equals some childBound(i)
     *   - lower/upper: the bounding ordinals of the smallest interval containing r
     */
    lookup(r, maxK) {
      const id = this.childIndex(r);
      if (id > 0 && this.ordinals[id] !== null && this.childBound(id).eq(r)) {
        return { lower: this.ordinals[id], upper: this.ordinals[id], exact: this.ordinals[id] };
      }
      let lower = null, upper = null;
      for (let i = id; i >= 0; i--) {
        if (this.ordinals[i] !== null) {
          lower = this.ordinals[i];
          break;
        }
      }
      for (let i = id + 1; i <= 16; i++) {
        if (this.ordinals[i] !== null) {
          upper = this.ordinals[i];
          break;
        }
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
    reverseLookup(o, maxK) {
      for (let i = 1; i < 16; i++) {
        if (this.ordinals[i] !== null && this.ordinals[i].compare(o) === 0) {
          const r = this.childBound(i);
          return { lower: r, upper: r, exact: r };
        }
      }
      let id = 0;
      for (let i = 1; i <= 16; i++) {
        if (this.ordinals[i] === null) continue;
        if (this.ordinals[i].compare(o) <= 0) id = i;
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
    leftmostDescendant(targetK2) {
      if (this.kLevel >= targetK2) return this;
      for (let i = 0; i < 16; i++) {
        const child = this.access(i);
        if (child) {
          const d = child.leftmostDescendant(targetK2);
          if (d) return d;
        }
      }
      return null;
    }
    /** Find the rightmost non-null descendant at the given target depth. */
    rightmostDescendant(targetK2) {
      if (this.kLevel >= targetK2) return this;
      for (let i = 15; i >= 0; i--) {
        const child = this.access(i);
        if (child) {
          const d = child.rightmostDescendant(targetK2);
          if (d) return d;
        }
      }
      return null;
    }
    /**
     * Walk to the next leaf at targetK depth via parent pointers.
     * Tries right siblings, then ascends. Returns null at root boundary.
     */
    nextLeaf(targetK2) {
      if (!this.parent) return null;
      for (let i = this.indexInParent + 1; i < 16; i++) {
        const sib = this.parent.access(i);
        if (sib) {
          const d = sib.leftmostDescendant(targetK2);
          if (d) return d;
        }
      }
      return this.parent.nextLeaf(targetK2);
    }
    /**
     * Walk to the previous leaf at targetK depth via parent pointers.
     * Tries left siblings, then ascends. Returns null at root boundary.
     */
    prevLeaf(targetK2) {
      if (!this.parent) return null;
      for (let i = this.indexInParent - 1; i >= 0; i--) {
        const sib = this.parent.access(i);
        if (sib) {
          const d = sib.rightmostDescendant(targetK2);
          if (d) return d;
        }
      }
      return this.parent.prevLeaf(targetK2);
    }
  };
  function rangeQuery(tree, left, right, targetK2) {
    if (tree.kLevel >= targetK2) return [tree];
    const result = [];
    for (let i = 0; i < 16; i++) {
      const lo = tree.childBound(i);
      const hi = tree.childBound(i + 1);
      if (left.le(hi) && right.ge(lo)) {
        const child = tree.access(i);
        if (child) result.push(...rangeQuery(child, left, right, targetK2));
      }
    }
    return result;
  }
  var OrdinalMap = class {
    constructor(notation2) {
      __publicField(this, "notation");
      __publicField(this, "limGen");
      __publicField(this, "intervals", []);
      __publicField(this, "ordLb");
      this.notation = notation2;
      this.limGen = notation2.limitalSequence();
      this.ordLb = notation2.zero();
    }
    /** Ensure integer intervals 0..n exist. */
    ensureInterval(n) {
      while (this.intervals.length <= n) {
        const { value, done } = this.limGen.next();
        if (done) break;
        const i = this.intervals.length;
        this.intervals.push(new ComputationTree(
          this.ordLb,
          value,
          Real.integer(i),
          Real.integer(i + 1),
          4,
          null
        ));
        this.ordLb = value;
      }
    }
    getTree(n) {
      this.ensureInterval(n);
      return n < this.intervals.length ? this.intervals[n] : null;
    }
    /** Range query across integer intervals overlapping [left, right]. */
    query(left, right, targetK2) {
      const lo = Math.floor(left.toFloat());
      const hi = Math.floor(right.toFloat());
      const result = [];
      for (let i = lo; i <= hi; i++) {
        const tree = this.getTree(i);
        if (tree) {
          result.push(...rangeQuery(tree, left, right, targetK2));
        }
      }
      return result;
    }
    /** Look up ordinal at a given real value, descending to maxK depth. */
    lookup(r, maxK) {
      const i = Math.floor(r.toFloat());
      const tree = this.getTree(i);
      if (!tree) return { lower: null, upper: null, exact: null };
      return tree.lookup(r, maxK);
    }
    /** Look up real value of a given ordinal, descending to maxK depth. */
    reverseLookup(o, maxK) {
      for (let i = 0; ; i++) {
        const tree = this.getTree(i);
        if (!tree) return null;
        if (tree.ordinals[16] !== null && o.compare(tree.ordinals[16]) < 0) {
          return tree.reverseLookup(o, maxK);
        }
        if (tree.ordinals[16] !== null && o.compare(tree.ordinals[16]) === 0) {
          const r = Real.integer(i + 1);
          return { lower: r, upper: r, exact: r };
        }
      }
    }
    // ─── Cross-interval navigation (for TreeCursor) ──────────────
    /** Navigate to next leaf across integer interval boundaries. */
    nextLeaf(leaf, targetK2) {
      const next = leaf.nextLeaf(targetK2);
      if (next) return next;
      let root = leaf;
      while (root.parent) root = root.parent;
      const nextTree = this.getTree(root.starting.integral + 1);
      if (!nextTree) return null;
      return nextTree.leftmostDescendant(targetK2);
    }
    /** Navigate to previous leaf across integer interval boundaries. */
    prevLeaf(leaf, targetK2) {
      const prev = leaf.prevLeaf(targetK2);
      if (prev) return prev;
      let root = leaf;
      while (root.parent) root = root.parent;
      const idx = root.starting.integral;
      if (idx <= 0) return null;
      const prevTree = this.getTree(idx - 1);
      if (!prevTree) return null;
      return prevTree.rightmostDescendant(targetK2);
    }
  };
  var TreeCursor = class {
    constructor(ordMap2) {
      __publicField(this, "ordMap");
      __publicField(this, "leaves", []);
      __publicField(this, "_targetK", 0);
      __publicField(this, "_allNodes", null);
      __publicField(this, "_toStringCache", /* @__PURE__ */ new Map());
      this.ordMap = ordMap2;
    }
    invalidate() {
      this.leaves = [];
      this._allNodes = null;
      this._toStringCache.clear();
    }
    /** Cached toString for ordinals. Only computes on first access. */
    cachedToString(o) {
      let s = this._toStringCache.get(o);
      if (s === void 0) {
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
    update(left, right, targetK2) {
      const prevNodes = this._allNodes;
      this._allNodes = null;
      if (this.leaves.length === 0) {
        this.leaves = this.ordMap.query(left, right, targetK2);
        this._targetK = targetK2;
      } else {
        if (targetK2 > this._targetK) {
          this.descendLeaves(targetK2);
        } else if (targetK2 < this._targetK) {
          this.ascendLeaves(targetK2);
        }
        this._targetK = targetK2;
        this.leaves = this.leaves.filter(
          (l) => right.ge(l.starting) && left.le(l.ending)
        );
        if (this.leaves.length === 0) {
          this.leaves = this.ordMap.query(left, right, targetK2);
        } else {
          while (this.leaves[0].starting.gt(left)) {
            const prev = this.ordMap.prevLeaf(this.leaves[0], targetK2);
            if (!prev) break;
            this.leaves.unshift(prev);
          }
          while (this.leaves[this.leaves.length - 1].ending.lt(right)) {
            const next = this.ordMap.nextLeaf(
              this.leaves[this.leaves.length - 1],
              targetK2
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
    evictCache(prevNodes, currentNodes) {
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
    collectNodes() {
      if (this._allNodes) return this._allNodes;
      const seen = /* @__PURE__ */ new Set();
      const result = [];
      for (const leaf of this.leaves) {
        let node = leaf;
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
    descendLeaves(targetK2) {
      const newLeaves = [];
      for (const leaf of this.leaves) {
        this.collectAtDepth(leaf, targetK2, newLeaves);
      }
      this.leaves = newLeaves;
    }
    collectAtDepth(node, targetK2, out) {
      if (node.kLevel >= targetK2) {
        out.push(node);
        return;
      }
      for (let i = 0; i < 16; i++) {
        const child = node.access(i);
        if (child) this.collectAtDepth(child, targetK2, out);
      }
    }
    /** Zoom out: walk up from each leaf to the ancestor at the new depth. */
    ascendLeaves(targetK2) {
      const seen = /* @__PURE__ */ new Set();
      const newLeaves = [];
      for (const leaf of this.leaves) {
        let node = leaf;
        while (node && node.kLevel > targetK2 && node.parent) node = node.parent;
        if (node && !seen.has(node)) {
          seen.add(node);
          newLeaves.push(node);
        }
      }
      this.leaves = newLeaves;
    }
  };

  // src/visualizer.ts
  var $ = (id) => document.getElementById(id);
  var canvas = $("c");
  var ctx = canvas.getContext("2d");
  var tooltip = $("tooltip");
  var info = $("info");
  var searchInput = $("search");
  var inLeft = $("in-left");
  var inRight = $("in-right");
  var lblLeft = $("lbl-left");
  var lblRight = $("lbl-right");
  var viewLeft = Real.fromHex("0", 8);
  var viewRight = Real.fromHex("3", 8);
  var notation = new PSSNotation();
  var ordMap = new OrdinalMap(notation);
  var cursor = new TreeCursor(ordMap);
  var dpr = window.devicePixelRatio || 1;
  var W;
  var H;
  function resize() {
    dpr = window.devicePixelRatio || 1;
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    render();
  }
  window.addEventListener("resize", resize);
  function realToX(r) {
    return Real.decimate(viewLeft, viewRight, r) * W;
  }
  function xToReal(x) {
    return Real.interpolate(viewLeft, viewRight, x / W);
  }
  function getLog2span() {
    const [m, k] = Real.computeDiff(viewLeft, viewRight);
    if (m <= 0) return -100;
    return k - Math.log2(m);
  }
  function targetK() {
    const [m, k] = Real.computeDiff(viewLeft, viewRight);
    if (m <= 0) return 4;
    const tK = k - Math.log2(3 * m / W);
    const clamped = Math.min(Math.max(Math.ceil(tK), 4), 256);
    return clamped + 3 & ~3;
  }
  var KAPPA = Math.LN2 * 0.45;
  var MAX_H_FRAC = 0.62;
  var MIN_H_FRAC = 0.015;
  function tickHeight(l2s, depth) {
    const maxH = H * MAX_H_FRAC;
    const minH = H * MIN_H_FRAC;
    const h = maxH * Math.exp(KAPPA * (l2s - depth));
    return Math.max(minH, Math.min(maxH, h));
  }
  var STOPS = [
    [30, 30, 42],
    // 0.0  near-invisible
    [61, 61, 86],
    // 0.1  muted slate
    [91, 106, 138],
    // 0.25 steel blue
    [110, 158, 197],
    // 0.5  sky
    [232, 180, 110],
    // 0.75 warm gold
    [240, 130, 80]
    // 1.0  amber
  ];
  function lerpColor(t) {
    t = Math.max(0, Math.min(1, t));
    const n = STOPS.length - 1;
    const i = Math.min(Math.floor(t * n), n - 1);
    const f = t * n - i;
    const a = STOPS[i], b = STOPS[i + 1];
    const r = Math.round(a[0] + (b[0] - a[0]) * f);
    const g = Math.round(a[1] + (b[1] - a[1]) * f);
    const bl = Math.round(a[2] + (b[2] - a[2]) * f);
    return `rgb(${r},${g},${bl})`;
  }
  function getLabel(t) {
    if (t.label !== null) return t.label;
    if (!t.ordinal) return "";
    t.label = cursor.cachedToString(t.ordinal);
    return t.label;
  }
  var lastTicks = [];
  var lastAxisY = 0;
  function gatherTicks() {
    const tK = targetK();
    const l2s = getLog2span();
    const maxH = H * MAX_H_FRAC;
    const minH = H * MIN_H_FRAC;
    const ticks = [];
    const loF = viewLeft.toFloat();
    const hiF = viewRight.toFloat();
    const lo = Math.max(0, Math.floor(loF));
    const hi = Math.ceil(hiF) + 1;
    function push(x, ordinal, depth, fixedLabel) {
      const h = tickHeight(l2s, depth);
      const t = (h - minH) / (maxH - minH);
      ticks.push({ x, label: fixedLabel ?? null, ordinal, depth, h, color: lerpColor(t) });
    }
    for (let i = lo; i <= hi; i++) {
      const tree = ordMap.getTree(i);
      if (!tree) break;
      if (i >= 0) {
        const r = Real.integer(i, 8);
        const x = realToX(r);
        if (x >= -80 && x <= W + 80) {
          if (i === 0) push(x, null, 0, "0");
          else push(x, tree.ordinals[0], 0);
        }
      }
    }
    const nodes = cursor.update(viewLeft, viewRight, tK);
    for (const node of nodes) {
      for (const e of node.entries()) {
        const x = realToX(e.real);
        if (x >= -80 && x <= W + 80)
          push(x, e.ordinal, e.real.bitDepth());
      }
    }
    return ticks;
  }
  var BG = "#0a0b10";
  var AXIS = "#252535";
  var GRID = "#12121c";
  var LABEL = "#d8d0c0";
  var LDIM = "#7a7a8a";
  var HI = "#f0c860";
  var highlightReal = null;
  var hoveredTick = null;
  function isHovered(t) {
    return hoveredTick !== null && Math.abs(t.x - hoveredTick.x) < 0.5 && t.depth === hoveredTick.depth;
  }
  function render() {
    const t0 = performance.now();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);
    const axisY = H * 0.78;
    lastAxisY = axisY;
    const maxH = H * MAX_H_FRAC;
    const loF = viewLeft.toFloat();
    const hiF = viewRight.toFloat();
    ctx.strokeStyle = GRID;
    ctx.lineWidth = 1;
    for (let i = Math.max(0, Math.floor(loF)); i <= Math.ceil(hiF); i++) {
      const x = realToX(Real.integer(i, 8));
      if (x < 0 || x > W) continue;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    ctx.strokeStyle = AXIS;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, axisY);
    ctx.lineTo(W, axisY);
    ctx.stroke();
    const ticks = gatherTicks();
    lastTicks = ticks;
    for (const t of ticks) {
      const lit = isHovered(t);
      ctx.strokeStyle = lit ? "#ffffff" : t.color;
      ctx.lineWidth = lit ? 3.5 : t.h >= maxH * 0.5 ? 1.8 : 1;
      ctx.globalAlpha = lit ? 1 : Math.max(0.12, Math.min(1, t.h / (maxH * 0.25)));
      ctx.beginPath();
      ctx.moveTo(t.x, axisY);
      ctx.lineTo(t.x, axisY - t.h);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (highlightReal !== null) {
      const hx = realToX(highlightReal);
      ctx.save();
      ctx.strokeStyle = HI;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(hx, 0);
      ctx.lineTo(hx, H);
      ctx.stroke();
      ctx.restore();
    }
    const half = maxH * 0.5;
    const labelSlots = [];
    const cands = ticks.filter((t) => t.h >= half);
    cands.sort((a, b) => b.h - a.h);
    ctx.textBaseline = "bottom";
    ctx.textAlign = "center";
    for (const t of cands) {
      const lbl = getLabel(t);
      const fs = t.h >= maxH * 0.85 ? 13 : t.h >= maxH * 0.65 ? 11 : 10;
      const estW = lbl.length * fs * 0.52 + 12;
      if (labelSlots.some((sx) => Math.abs(sx - t.x) < estW * 0.55)) continue;
      labelSlots.push(t.x);
      ctx.font = `${t.h >= maxH * 0.85 ? "600" : "400"} ${fs}px 'JetBrains Mono','Fira Code',monospace`;
      ctx.fillStyle = t.h >= maxH * 0.65 ? LABEL : LDIM;
      ctx.fillText(lbl, t.x, axisY - t.h - 3);
    }
    ctx.font = "10px 'JetBrains Mono',monospace";
    ctx.fillStyle = "#3a4050";
    ctx.textBaseline = "top";
    for (let i = Math.max(0, Math.floor(loF)); i <= Math.ceil(hiF); i++) {
      const x = realToX(Real.integer(i, 8));
      if (x > 10 && x < W - 10) ctx.fillText(String(i), x, axisY + 6);
    }
    const dt = performance.now() - t0;
    info.textContent = `${ticks.length} ticks \xB7 log\u2082\u0394=${getLog2span().toFixed(1)} \xB7 ${dt.toFixed(1)}ms`;
    if (document.activeElement !== inLeft) inLeft.value = viewLeft.toHex();
    if (document.activeElement !== inRight) inRight.value = viewRight.toHex();
    const tK2 = Math.min(targetK() + 8, 256);
    const oL = ordMap.lookup(viewLeft, tK2);
    const oR = ordMap.lookup(viewRight, tK2);
    lblLeft.textContent = oL.exact ? oL.exact.toString() : oL.lower && oL.upper ? `(${oL.lower}, ${oL.upper})` : "";
    lblRight.textContent = oR.exact ? oR.exact.toString() : oR.lower && oR.upper ? `(${oR.lower}, ${oR.upper})` : "";
  }
  function updateHover(cx, cy) {
    const rect = canvas.getBoundingClientRect();
    const mx = cx - rect.left;
    const my = cy - rect.top;
    if (mx < 0 || mx > W || my < 0 || my > H || lastTicks.length === 0) {
      if (hoveredTick) {
        hoveredTick = null;
        render();
      }
      tooltip.style.display = "none";
      return;
    }
    const thresh = H * MAX_H_FRAC / 8;
    let best = null;
    let bestD = Infinity;
    for (const t of lastTicks) {
      if (t.h < thresh) continue;
      const d = Math.abs(t.x - mx);
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    }
    if (best && bestD < 60) {
      const changed = !hoveredTick || Math.abs(best.x - hoveredTick.x) > 0.5 || best.depth !== hoveredTick.depth;
      if (changed) {
        hoveredTick = { x: best.x, depth: best.depth };
        render();
      }
      tooltip.innerHTML = `<b>${getLabel(best)}</b>`;
      tooltip.style.display = "block";
      tooltip.style.left = `${cx + 14}px`;
      tooltip.style.top = `${cy - 30}px`;
    } else {
      if (hoveredTick) {
        hoveredTick = null;
        render();
      }
      tooltip.style.display = "none";
    }
  }
  var dragging = false;
  var dragX0 = 0;
  var dragVL;
  var dragVR;
  canvas.addEventListener("mousedown", (e) => {
    dragging = true;
    dragX0 = e.clientX;
    dragVL = viewLeft;
    dragVR = viewRight;
    canvas.style.cursor = "grabbing";
  });
  window.addEventListener("mousemove", (e) => {
    if (dragging) {
      const f = -(e.clientX - dragX0) / W;
      viewLeft = Real.interpolate(dragVL, dragVR, f);
      viewRight = Real.interpolate(dragVL, dragVR, 1 + f);
      if (viewLeft.integral < 0) {
        const span = viewRight.toFloat() - viewLeft.toFloat();
        viewLeft = Real.integer(0, 8);
        viewRight = Real.fromFloat(span, 8);
      }
      render();
    }
    updateHover(e.clientX, e.clientY);
  });
  window.addEventListener("mouseup", () => {
    dragging = false;
    canvas.style.cursor = "crosshair";
  });
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const pivot = xToReal(e.clientX - rect.left);
    const f = e.deltaY > 0 ? 1.18 : 1 / 1.18;
    const nL = Real.interpolate(pivot, viewLeft, f);
    const nR = Real.interpolate(pivot, viewRight, f);
    if (nR.compare(nL) <= 0) return;
    viewLeft = nL;
    viewRight = nR;
    if (viewLeft.integral < 0) {
      const span = viewRight.toFloat() - viewLeft.toFloat();
      viewLeft = Real.integer(0, 8);
      viewRight = Real.fromFloat(span, 8);
    }
    render();
  }, { passive: false });
  window.addEventListener("keydown", (e) => {
    if (document.activeElement?.tagName === "INPUT") return;
    const oL = viewLeft, oR = viewRight;
    if (e.key === "ArrowLeft") {
      viewLeft = Real.interpolate(oL, oR, -0.1);
      viewRight = Real.interpolate(oL, oR, 0.9);
    } else if (e.key === "ArrowRight") {
      viewLeft = Real.interpolate(oL, oR, 0.1);
      viewRight = Real.interpolate(oL, oR, 1.1);
    } else if (e.key === "ArrowUp" || e.key === "=") {
      const m = xToReal(W / 2);
      viewLeft = Real.interpolate(m, oL, 0.8);
      viewRight = Real.interpolate(m, oR, 0.8);
    } else if (e.key === "ArrowDown" || e.key === "-") {
      const m = xToReal(W / 2);
      viewLeft = Real.interpolate(m, oL, 1.25);
      viewRight = Real.interpolate(m, oR, 1.25);
    } else if (e.key === "Home") {
      viewLeft = Real.fromHex("0", 8);
      viewRight = Real.fromHex("3", 8);
    } else return;
    render();
  });
  function setNotation(name) {
    document.querySelectorAll(".tab").forEach((el) => el.classList.remove("active"));
    $("btn-" + name).classList.add("active");
    notation = name === "cnf" ? new CNFNotation() : new PSSNotation();
    ordMap = new OrdinalMap(notation);
    cursor = new TreeCursor(ordMap);
    highlightReal = null;
    hoveredTick = null;
    render();
  }
  $("btn-cnf").addEventListener("click", () => setNotation("cnf"));
  $("btn-pss").addEventListener("click", () => setNotation("pss"));
  $("search-go").addEventListener("click", doSearch);
  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") doSearch();
  });
  function doSearch() {
    const s = searchInput.value.trim();
    if (!s) return;
    try {
      const ord = notation.parse(s);
      const res = ordMap.reverseLookup(ord, 64);
      if (res && res.exact) {
        highlightReal = res.exact;
        const r = res.exact.toFloat();
        const span = viewRight.toFloat() - viewLeft.toFloat();
        const ns = Math.min(span, 1);
        viewLeft = Real.fromFloat(r - ns * 0.4, 8);
        viewRight = Real.fromFloat(r + ns * 0.6, 8);
      } else if (res) {
        const lo = res.lower.toFloat(), hi = res.upper.toFloat();
        highlightReal = Real.fromFloat((lo + hi) / 2, 8);
        viewLeft = Real.fromFloat(lo - 0.1, 8);
        viewRight = Real.fromFloat(hi + 0.1, 8);
      }
      render();
    } catch (e) {
      console.error("Parse error:", e);
    }
  }
  var touchDragId = null;
  var touchDragX0 = 0;
  var touchDragVL = viewLeft;
  var touchDragVR = viewRight;
  var pinchDist0 = 0;
  var pinchMidX0 = 0;
  var pinchPivot = viewLeft;
  var pinchVL = viewLeft;
  var pinchVR = viewRight;
  var touchMoved = false;
  var touchStartTime = 0;
  canvas.addEventListener("touchstart", (e) => {
    e.preventDefault();
    tooltip.style.display = "none";
    if (hoveredTick) {
      hoveredTick = null;
    }
    if (e.touches.length === 1) {
      touchDragId = e.touches[0].identifier;
      touchDragX0 = e.touches[0].clientX;
      touchDragVL = viewLeft;
      touchDragVR = viewRight;
      touchMoved = false;
      touchStartTime = performance.now();
    } else if (e.touches.length >= 2) {
      touchDragId = null;
      const a = e.touches[0], b = e.touches[1];
      pinchDist0 = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      const rect = canvas.getBoundingClientRect();
      pinchMidX0 = (a.clientX + b.clientX) / 2 - rect.left;
      pinchPivot = xToReal(pinchMidX0);
      pinchVL = viewLeft;
      pinchVR = viewRight;
      touchMoved = true;
    }
  }, { passive: false });
  canvas.addEventListener("touchmove", (e) => {
    e.preventDefault();
    if (e.touches.length >= 2) {
      const a = e.touches[0], b = e.touches[1];
      const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (dist < 1) return;
      const scale = pinchDist0 / dist;
      const sL = Real.interpolate(pinchPivot, pinchVL, scale);
      const sR = Real.interpolate(pinchPivot, pinchVR, scale);
      if (sR.compare(sL) <= 0) return;
      const rect = canvas.getBoundingClientRect();
      const midX = (a.clientX + b.clientX) / 2 - rect.left;
      const panF = -(midX - pinchMidX0) / W;
      viewLeft = Real.interpolate(sL, sR, panF);
      viewRight = Real.interpolate(sL, sR, 1 + panF);
      if (viewLeft.integral < 0) {
        const span = viewRight.toFloat() - viewLeft.toFloat();
        viewLeft = Real.integer(0, 8);
        viewRight = Real.fromFloat(span, 8);
      }
      render();
    } else if (e.touches.length === 1 && touchDragId !== null) {
      const dx = e.touches[0].clientX - touchDragX0;
      if (Math.abs(dx) > 3) touchMoved = true;
      const f = -dx / W;
      viewLeft = Real.interpolate(touchDragVL, touchDragVR, f);
      viewRight = Real.interpolate(touchDragVL, touchDragVR, 1 + f);
      if (viewLeft.integral < 0) {
        const span = viewRight.toFloat() - viewLeft.toFloat();
        viewLeft = Real.integer(0, 8);
        viewRight = Real.fromFloat(span, 8);
      }
      render();
    }
  }, { passive: false });
  canvas.addEventListener("touchend", (e) => {
    e.preventDefault();
    if (e.touches.length === 0) {
      if (!touchMoved && performance.now() - touchStartTime < 300) {
        const t = e.changedTouches[0];
        updateHover(t.clientX, t.clientY);
      }
      touchDragId = null;
    } else if (e.touches.length === 1) {
      touchDragId = e.touches[0].identifier;
      touchDragX0 = e.touches[0].clientX;
      touchDragVL = viewLeft;
      touchDragVR = viewRight;
      touchMoved = true;
    }
  }, { passive: false });
  canvas.addEventListener("touchcancel", () => {
    touchDragId = null;
    tooltip.style.display = "none";
  });
  inLeft.addEventListener("change", () => {
    try {
      viewLeft = Real.fromHex(inLeft.value.trim(), 8);
      render();
    } catch {
    }
  });
  inRight.addEventListener("change", () => {
    try {
      viewRight = Real.fromHex(inRight.value.trim(), 8);
      render();
    } catch {
    }
  });
  resize();
})();
