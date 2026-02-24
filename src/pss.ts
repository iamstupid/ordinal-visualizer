import { Ordinal, OrdinalKind, OrdinalNotation } from "./ordinal";
import { Vec } from "./vec";

export class PSS implements Ordinal {
  readonly pairs: Uint32Array;

  constructor(pairs: Uint32Array) {
    this.pairs = pairs;
  }

  static ZERO = new PSS(new Uint32Array(0));

  static of(...pairs: [number, number][]): PSS {
    let arr = new Uint32Array(pairs.length * 2);
    let q = 0;
    for(let [i,j] of pairs){
        arr[q] = i;
        arr[q+1] = j;
        q+=2;
    }
    return new PSS(arr);
  }

  get kind(): OrdinalKind {
    if (this.pairs.length === 0) return "zero";
    const a = this.pairs[this.pairs.length - 2];
    const b = this.pairs[this.pairs.length - 1];
    if (a === 0 && b === 0) return "successor";
    return "limit";
  }

  get isZero(): boolean { return this.pairs.length === 0; }
  get isSuccessor(): boolean { return this.kind === "successor"; }
  get isLimit(): boolean { return this.kind === "limit"; }

  compare(other: Ordinal): -1 | 0 | 1 {
    return PSS.cmp(this, other as PSS);
  }

  static cmp(a: PSS, b: PSS): -1 | 0 | 1 {
    const len = Math.min(a.pairs.length, b.pairs.length);
    for (let i = 0; i < len; i++) {
      if (a.pairs[i] !== b.pairs[i])
        return a.pairs[i] < b.pairs[i] ? -1 : 1;
    }
    if (a.pairs.length !== b.pairs.length)
      return a.pairs.length < b.pairs.length ? -1 : 1;
    return 0;
  }

  gt(other: PSS): boolean { return PSS.cmp(this, other) > 0; }
  lt(other: PSS): boolean { return PSS.cmp(this, other) < 0; }
  eq(other: PSS): boolean { return PSS.cmp(this, other) === 0; }

  private badRoot(): number | null {
    const n = this.pairs.length - 2;
    if (n < 0) return null;
    let ai = this.pairs[n], bi = this.pairs[n+1];
    for(let j = n-2; j>=0; j-=2){
        if(this.pairs[j] < ai){
            ai = this.pairs[j];
            if(!bi || this.pairs[j+1] < bi)
                return j;
        }
    }
    return null;
  }

  *fundamentalSequence(): Generator<PSS> {
    if (this.kind !== "limit") return;

    const n = this.pairs.length - 2;
    const root = this.badRoot()!;
    const aLast = this.pairs[n], bLast = this.pairs[n+1];
    const deltaA = bLast !== 0 ? aLast - this.pairs[root] : 0;
    let bad = new Uint32Array(this.pairs.slice(root, n));
    let ref = Vec.from(Uint32Array, this.pairs.slice(0, root), n*2);

    for (let m = 0; ; m++) {
      yield new PSS(ref.view());
      ref.extend(bad);
      for(let i=0;i<bad.length;i+=2)
        bad[i] += deltaA;
    }
  }

  predecessor(): PSS {
    if (this.kind !== "successor") throw new Error("not a successor");
    return new PSS(this.pairs.slice(0, -2));
  }

  toString(): string {
    if (this.pairs.length === 0) return "∅";
    return Array.from(this.pairs, (v, i) => i & 1 ? `,${v})` : `(${v}`).join("");
  }
}

class PSSLimit implements Ordinal {
  readonly kind: OrdinalKind = "limit";
  compare(other: Ordinal): -1 | 0 | 1 {
    if (other instanceof PSSLimit) return 0;
    return 1;
  }
  *fundamentalSequence(): Generator<PSS> {
    let pairs = Vec.from(Uint32Array, [0,0], 16);
    for (let n = 1; ; n++) {
      yield new PSS(pairs.view());
      pairs.extend([n,n]);
    }
  }
  toString(): string { return "lim(PSS)"; }
}

export class PSSNotation implements OrdinalNotation {
  readonly name = "Pair Sequence System";
  readonly supremum = new PSSLimit();
  zero(): PSS { return PSS.ZERO; }
  *limitalSequence(): Generator<PSS> {
    const seq = this.supremum.fundamentalSequence();
    seq.next();
    yield* seq;
  }
  parse(s: string): PSS {
    s = s.trim();
    if (s === "" || s === "∅") return PSS.ZERO;
    const pairs = Vec.from(Uint32Array, [], 16);
    const re = /\(\s*(\d+)\s*,\s*(\d+)\s*\)/g;
    let match;
    while ((match = re.exec(s)) !== null) {
      pairs.extend([parseInt(match[1]), parseInt(match[2])]);
    }
    return new PSS(pairs.view());
  }
}
