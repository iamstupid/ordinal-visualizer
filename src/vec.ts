/**
 * Vec<T> — a growable typed array, analogous to C++ std::vector.
 *
 * Wraps an ArrayBuffer with a length <= capacity. Grows by 2x on overflow.
 * Supports Uint8, Uint16, Uint32, Int32, Float32, Float64 element types.
 *
 * Key operations:
 *   push(...values)     — append elements
 *   extend(src)         — append from TypedArray or Vec
 *   view()              — return a TypedArray view of [0, length) (no copy)
 *   slice(start?, end?) — copy a range into a new Vec
 *   freeze()            — return an immutable TypedArray snapshot
 */

type TypedArrayCtor<T extends TypedArray> = {
  new (buffer: ArrayBuffer, byteOffset: number, length: number): T;
  new (length: number): T;
  BYTES_PER_ELEMENT: number;
};

type TypedArray =
  | Uint8Array
  | Uint16Array
  | Uint32Array
  | Int8Array
  | Int16Array
  | Int32Array
  | Float32Array
  | Float64Array;

export class Vec<T extends TypedArray> {
  private buf: ArrayBuffer;
  private len: number;
  private readonly ctor: TypedArrayCtor<T>;
  private readonly bpe: number; // bytes per element

  constructor(ctor: TypedArrayCtor<T>, initialCapacity: number = 16) {
    this.ctor = ctor;
    this.bpe = ctor.BYTES_PER_ELEMENT;
    this.buf = new ArrayBuffer(initialCapacity * this.bpe);
    this.len = 0;
  }

  get length(): number { return this.len; }

  get capacity(): number { return this.buf.byteLength / this.bpe; }

  /** Writable view of [0, length). */
  view(): T {
    return new this.ctor(this.buf, 0, this.len);
  }

  /** Immutable snapshot — copies into a right-sized buffer. */
  freeze(): T {
    const out = new this.ctor(this.len);
    out.set(this.view());
    return out;
  }

  /** Element access. */
  get(i: number): number {
    return this.view()[i];
  }

  set(i: number, v: number): void {
    this.view()[i] = v;
  }

  // ─── Growth ──────────────────────────────────────────────

  private grow(needed: number): void {
    let cap = this.capacity;
    while (cap < needed) cap *= 2;
    if (cap === this.capacity) return;
    const newBuf = new ArrayBuffer(cap * this.bpe);
    new this.ctor(newBuf, 0, this.len).set(this.view());
    this.buf = newBuf;
  }

  // ─── Mutators ────────────────────────────────────────────

  push(...values: number[]): void {
    this.grow(this.len + values.length);
    const v = this.view();
    // view() is stale after grow — re-create
    const dst = new this.ctor(this.buf, 0, this.len + values.length);
    for (let i = 0; i < values.length; i++) {
      dst[this.len + i] = values[i];
    }
    this.len += values.length;
  }

  /** Append from a TypedArray, Vec, or plain array. */
  extend(src: T | Vec<T> | ArrayLike<number>): void {
    const srcArr = src instanceof Vec ? src.view() : src;
    const n = srcArr.length;
    this.grow(this.len + n);
    new this.ctor(this.buf, 0, this.len + n).set(srcArr as any, this.len);
    this.len += n;
  }

  /** Truncate to length n (no realloc). */
  truncate(n: number): void {
    if (n < this.len) this.len = n;
  }

  clear(): void { this.len = 0; }

  // ─── Copying ─────────────────────────────────────────────

  /** Copy a range into a new Vec. */
  slice(start: number = 0, end: number = this.len): Vec<T> {
    const out = new Vec<T>(this.ctor, end - start);
    out.extend(new this.ctor(this.buf, start * this.bpe, end - start));
    return out;
  }

  /** Clone entire vec. */
  clone(): Vec<T> { return this.slice(); }

  // ─── Static constructors ─────────────────────────────────

  /** Wrap an existing TypedArray (copies data). */
  static from<T extends TypedArray>(ctor: TypedArrayCtor<T>, src: ArrayLike<number>, initialCapacity?: number): Vec<T> {
    const v = new Vec<T>(ctor, Math.max(src.length, initialCapacity ?? 16));
    v.extend(src as any);
    return v;
  }
}
