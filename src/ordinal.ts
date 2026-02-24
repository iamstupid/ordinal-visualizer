/**
 * Ordinal — interface for ordinal notations.
 *
 * Different ordinal notations (Cantor Normal Form, Veblen, Bachmann-Howard, etc.)
 * implement this interface. The visualizer algorithm only depends on:
 *   1. fundamentalSequence() — for limit ordinals, yield the canonical sequence converging to it
 *   2. compare() — total ordering
 *   3. kind — zero / successor / limit classification
 *
 * The notation system itself provides a `limitalSequence()` which gives the
 * top-level sequence of limit ordinals that partition the ordinal space
 * for the outer loop of the visualizer.
 */

export type OrdinalKind = "zero" | "successor" | "limit";

export interface Ordinal {
  readonly kind: OrdinalKind;

  /**
   * For limit ordinals: yields the fundamental sequence ω[0], ω[1], ω[2], ...
   * converging to this ordinal. The sequence should be strictly increasing.
   *
   * For successor/zero ordinals: yields nothing (or throws).
   *
   * Returns an iterable (can be a generator) to support lazy evaluation / streaming.
   */
  fundamentalSequence(): Iterable<Ordinal>;

  /**
   * Total ordering on ordinals within the same notation system.
   * Returns -1, 0, or 1.
   */
  compare(other: Ordinal): -1 | 0 | 1;

  /** Human-readable representation (e.g., "ω^ω·2 + ω·3 + 5") */
  toString(): string;
}

/**
 * An ordinal notation system.
 *
 * Provides the limital sequence — the top-level partitioning of the ordinal
 * space into integer-length intervals for the visualizer.
 *
 * For CNF, this might be:  1, ω, ω^ω, ω^ω^ω, ... (fundamental seq of ε₀)
 * For Veblen, this extends further.
 *
 * The `supremum` is the limit ordinal whose fundamental sequence is the
 * limital sequence. For CNF this is ε₀.
 */
export interface OrdinalNotation {
  readonly name: string;
  readonly supremum: Ordinal;

  /**
   * The limital sequence: a stream of ordinals that serve as integer-boundary
   * milestones. Each consecutive pair (prev, next) maps to a [i, i+1) interval
   * on the real line.
   *
   * Typically this is just supremum.fundamentalSequence(), but the notation
   * may choose to prepend/skip entries for better visualization (e.g., skipping
   * the initial "1" to avoid wasting a whole integer interval on [0, 1)).
   */
  limitalSequence(): Iterable<Ordinal>;

  /** Parse a string into an ordinal (for user input). */
  parse(s: string): Ordinal;

  /** The zero ordinal. */
  zero(): Ordinal;
}
