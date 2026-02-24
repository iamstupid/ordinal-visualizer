import { Ordinal, OrdinalKind, OrdinalNotation } from "./ordinal";

/**
 * Cantor Normal Form: finite sums of ω^α · c in decreasing exponent order.
 *
 * Representation: terms = [{exp, coeff}, ...] where exp is a CNF ordinal
 * and coeff is a positive integer. Terms are sorted by strictly decreasing exp.
 * Empty terms = 0.
 *
 * Examples:
 *   0           → []
 *   5           → [{exp:0, coeff:5}]
 *   ω           → [{exp:1, coeff:1}]
 *   ω·3 + 2     → [{exp:1, coeff:3}, {exp:0, coeff:2}]
 *   ω^ω         → [{exp:ω, coeff:1}]
 *   ω^(ω+1)·2   → [{exp:ω+1, coeff:2}]
 */

export interface CNFTerm {
  readonly exp: CNF;
  readonly coeff: number;
}

export class CNF implements Ordinal {
  readonly terms: readonly CNFTerm[];

  constructor(terms: readonly CNFTerm[]) {
    this.terms = terms;
  }

  // ─── Common constants ──────────────────────────────────────

  static ZERO = new CNF([]);
  static ONE = new CNF([{ exp: CNF.ZERO, coeff: 1 }]);

  static nat(n: number): CNF {
    return n === 0 ? CNF.ZERO : new CNF([{ exp: CNF.ZERO, coeff: n }]);
  }

  /** ω^exp · coeff */
  static power(exp: CNF, coeff: number = 1): CNF {
    return new CNF([{ exp, coeff }]);
  }

  static get OMEGA(): CNF {
    return CNF.power(CNF.ONE);
  }

  // ─── Ordinal interface ─────────────────────────────────────

  get kind(): OrdinalKind {
    if (this.terms.length === 0) return "zero";
    const last = this.terms[this.terms.length - 1];
    if (last.exp.isZero) return "successor";
    return "limit";
  }

  get isZero(): boolean { return this.terms.length === 0; }
  get isSuccessor(): boolean { return this.kind === "successor"; }
  get isLimit(): boolean { return this.kind === "limit"; }

  compare(other: Ordinal): -1 | 0 | 1 {
    return CNF.cmp(this, other as CNF);
  }

  static cmp(a: CNF, b: CNF): -1 | 0 | 1 {
    const len = Math.min(a.terms.length, b.terms.length);
    for (let i = 0; i < len; i++) {
      const ec = CNF.cmp(a.terms[i].exp, b.terms[i].exp);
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

  gt(other: CNF): boolean { return CNF.cmp(this, other) > 0; }
  lt(other: CNF): boolean { return CNF.cmp(this, other) < 0; }
  eq(other: CNF): boolean { return CNF.cmp(this, other) === 0; }

  // ─── Arithmetic helpers ────────────────────────────────────

  /** Return terms without the last one (the "prefix"). */
  get prefix(): readonly CNFTerm[] {
    return this.terms.slice(0, -1);
  }

  /** The last term's exponent, or null if zero. */
  get lastExp(): CNF | null {
    return this.terms.length > 0 ? this.terms[this.terms.length - 1].exp : null;
  }

  /** The last term's coefficient, or 0 if zero. */
  get lastCoeff(): number {
    return this.terms.length > 0 ? this.terms[this.terms.length - 1].coeff : 0;
  }

  /** Append a term (assumes exp is strictly less than all existing exponents' last). */
  appendTerm(exp: CNF, coeff: number): CNF {
    return new CNF([...this.terms, { exp, coeff }]);
  }

  /**
   * Natural sum: concatenate terms then re-sort / merge.
   * This is NOT ordinal addition (which is non-commutative).
   * Used only to build CNF terms from parts we know are ordered correctly.
   */
  static fromPrefix(prefix: readonly CNFTerm[], extra: CNFTerm[]): CNF {
    return new CNF([...prefix, ...extra]);
  }

  /**
   * Predecessor: for successor ordinals, returns this - 1.
   */
  predecessor(): CNF {
    if (!this.isSuccessor) throw new Error("predecessor of non-successor");
    const last = this.terms[this.terms.length - 1];
    if (last.coeff > 1) {
      return new CNF([...this.prefix, { exp: CNF.ZERO, coeff: last.coeff - 1 }]);
    }
    return new CNF([...this.prefix]);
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
  *fundamentalSequence(): Generator<CNF> {
    if (this.kind !== "limit") return;

    const last = this.terms[this.terms.length - 1];
    const β = last.exp;
    const c = last.coeff;

    // prefix + ω^β·(c-1)  (omitted if c=1)
    const base: CNFTerm[] = [
      ...this.prefix,
      ...(c > 1 ? [{ exp: β, coeff: c - 1 }] : []),
    ];

    if (β.isSuccessor) {
      // β = γ + 1
      const γ = β.predecessor();
      for (let n = 0; ; n++) {
        if (n === 0) {
          // ω^γ · 0 = 0, so just the base
          yield new CNF(base.length > 0 ? base : []);
        } else {
          yield CNF.fromPrefix(base, [{ exp: γ, coeff: n }]);
        }
      }
    } else {
      // β is limit
      const βSeq = β.fundamentalSequence();
      for (const βn of βSeq) {
        yield CNF.fromPrefix(base, [{ exp: βn, coeff: 1 }]);
      }
    }
  }

  // ─── Display ───────────────────────────────────────────────

  toString(): string {
    if (this.terms.length === 0) return "0";
    return this.terms.map(t => CNF.termToString(t)).join(" + ");
  }

  private static termToString(t: CNFTerm): string {
    if (t.exp.isZero) {
      return `${t.coeff}`;
    }
    const base = t.exp.eq(CNF.ONE) ? "ω" : `ω^${CNF.expToString(t.exp)}`;
    return t.coeff === 1 ? base : `${base}·${t.coeff}`;
  }

  private static expToString(exp: CNF): string {
    const s = exp.toString();
    // Wrap in parens if it contains + or ·
    if (s.includes("+") || s.includes("·")) return `(${s})`;
    return s;
  }
}

// ─── ε₀ sentinel ────────────────────────────────────────────

/**
 * ε₀ — the supremum of CNF. Not a CNF ordinal itself, but implements
 * the Ordinal interface so it can serve as the notation's supremum.
 * Its fundamental sequence is: 1, ω, ω^ω, ω^ω^ω, ...
 */
class Epsilon0 implements Ordinal {
  readonly kind: OrdinalKind = "limit";

  compare(other: Ordinal): -1 | 0 | 1 {
    if (other instanceof Epsilon0) return 0;
    return 1; // ε₀ > all CNF ordinals
  }

  *fundamentalSequence(): Generator<CNF> {
    // ε₀[0] = 1, ε₀[n+1] = ω^(ε₀[n])
    let prev = CNF.ONE;
    yield prev;
    while (true) {
      prev = CNF.power(prev);
      yield prev;
    }
  }

  toString(): string { return "ε₀"; }
}

// ─── Notation system ─────────────────────────────────────────

export class CNFNotation implements OrdinalNotation {
  readonly name = "Cantor Normal Form";
  readonly supremum = new Epsilon0();

  zero(): CNF { return CNF.ZERO; }

  /**
   * Limital sequence: ω, ω^ω, ω^ω^ω, ...
   * Skips the initial "1" from ε₀'s fundamental sequence since mapping
   * all of [0, ω) into a single integer interval is wasteful.
   */
  *limitalSequence(): Generator<CNF> {
    const seq = this.supremum.fundamentalSequence();
    seq.next(); // skip 1
    yield* seq;
  }

  /**
   * Parse a simple ordinal expression.
   * Supports: numbers, w (= ω), w^expr, +, *n (coefficient)
   *
   * Examples: "w^w*2 + w^3 + w*5 + 7"
   */
  parse(s: string): CNF {
    return parseCNF(s.trim());
  }
}

// ─── Parser ──────────────────────────────────────────────────

function parseCNF(s: string): CNF {
  if (s === "0" || s === "") return CNF.ZERO;

  // Split on top-level "+"
  const parts = splitTopLevel(s, "+");
  const terms: CNFTerm[] = parts.map(parseTerm);
  return new CNF(terms);
}

function parseTerm(s: string): CNFTerm {
  s = s.trim();

  // Pure number
  if (/^\d+$/.test(s)) {
    return { exp: CNF.ZERO, coeff: parseInt(s) };
  }

  // Split on top-level "*" or "·" for coefficient
  let body = s;
  let coeff = 1;
  const mulParts = splitTopLevel(s, "*");
  if (mulParts.length === 1) {
    const mulParts2 = splitTopLevel(s, "·");
    if (mulParts2.length === 2) {
      body = mulParts2[0].trim();
      coeff = parseInt(mulParts2[1].trim());
    }
  } else if (mulParts.length === 2) {
    body = mulParts[0].trim();
    coeff = parseInt(mulParts[1].trim());
  }

  // "w" or "ω" alone
  if (body === "w" || body === "ω") {
    return { exp: CNF.ONE, coeff };
  }

  // "w^expr" or "ω^expr"
  const m = body.match(/^[wω]\^(.+)$/);
  if (m) {
    let expStr = m[1].trim();
    // Strip outer parens
    if (expStr.startsWith("(") && expStr.endsWith(")")) {
      expStr = expStr.slice(1, -1);
    }
    return { exp: parseCNF(expStr), coeff };
  }

  throw new Error(`Cannot parse CNF term: "${s}"`);
}

/** Split string by delimiter, respecting parentheses nesting. */
function splitTopLevel(s: string, delim: string): string[] {
  const parts: string[] = [];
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
  return parts.filter(p => p.trim() !== "");
}
