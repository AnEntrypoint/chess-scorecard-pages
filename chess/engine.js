export const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
export const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const LETTER = ".pnbrqk";
const KNIGHT = [33, 31, 18, 14, -33, -31, -18, -14], KING = [1, -1, 16, -16, 17, 15, -17, -15];
const DIAG = [17, 15, -17, -15], LINE = [1, -1, 16, -16];
const CAP = 1, EP = 2, CASTLE = 4, DOUBLE = 8;
export const mFrom = (m) => m & 127, mTo = (m) => m >> 7 & 127, mPromo = (m) => m >> 14 & 7, mFlags = (m) => m >> 17 & 15;
const mv = (f, t, promo, flags) => f | t << 7 | promo << 14 | flags << 17;
export const sqName = (s) => "abcdefgh"[s & 7] + ((s >> 4) + 1);
export const sqOf = (name) => (name.charCodeAt(1) - 49) * 16 + (name.charCodeAt(0) - 97);
let seed = 2654435769;
const rnd = () => {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  return seed | 0;
};
const ZA = new Int32Array(16 * 128), ZB = new Int32Array(16 * 128);
for (let i = 0;i < ZA.length; i++) {
  ZA[i] = rnd();
  ZB[i] = rnd();
}
const ZSIDE_A = rnd(), ZSIDE_B = rnd(), ZC_A = new Int32Array(16), ZC_B = new Int32Array(16), ZE_A = new Int32Array(8), ZE_B = new Int32Array(8);
for (let i = 0;i < 16; i++) {
  ZC_A[i] = rnd();
  ZC_B[i] = rnd();
}
for (let i = 0;i < 8; i++) {
  ZE_A[i] = rnd();
  ZE_B[i] = rnd();
}
const KEEP = new Uint8Array(128).fill(15);
KEEP[0] = 15 & ~2;
KEEP[7] = 15 & ~1;
KEEP[4] = 15 & ~3;
KEEP[112] = 15 & ~8;
KEEP[119] = 15 & ~4;
KEEP[116] = 15 & ~12;

export class Position {
  constructor(fen = START) {
    this.b = new Int8Array(128);
    this.load(fen);
  }
  load(fen) {
    const parts = fen.trim().split(/\s+/);
    const rows = parts[0].split("/");
    if (rows.length !== 8)
      throw new Error("a FEN has 8 ranks");
    this.b.fill(0);
    this.king = [-1, -1];
    for (let r = 0;r < 8; r++) {
      let f = 0;
      for (const ch of rows[r]) {
        if (ch >= "1" && ch <= "8") {
          f += +ch;
          continue;
        }
        const t = LETTER.indexOf(ch.toLowerCase());
        if (t <= 0 || f > 7)
          throw new Error("bad piece " + ch);
        const sq = (7 - r) * 16 + f, p = t | (ch === ch.toLowerCase() ? 8 : 0);
        this.b[sq] = p;
        if (t === K)
          this.king[p >> 3] = sq;
        f++;
      }
      if (f !== 8)
        throw new Error("a rank of FEN covers 8 files");
    }
    if (this.king[0] < 0 || this.king[1] < 0)
      throw new Error("each side needs a king");
    this.side = parts[1] === "b" ? 1 : 0;
    const c = parts[2] || "-";
    this.castle = (c.includes("K") ? 1 : 0) | (c.includes("Q") ? 2 : 0) | (c.includes("k") ? 4 : 0) | (c.includes("q") ? 8 : 0);
    if (this.b[4] !== K || this.b[7] !== R)
      this.castle &= ~1;
    if (this.b[4] !== K || this.b[0] !== R)
      this.castle &= ~2;
    if (this.b[116] !== (K | 8) || this.b[119] !== (R | 8))
      this.castle &= ~4;
    if (this.b[116] !== (K | 8) || this.b[112] !== (R | 8))
      this.castle &= ~8;
    this.ep = parts[3] && parts[3] !== "-" ? sqOf(parts[3]) : -1;
    this.half = +(parts[4] || 0);
    this.full = +(parts[5] || 1);
    this.stack = [];
    this.hashes = [];
    this.rehash();
    if (this.attacked(this.king[this.side ^ 1], this.side))
      throw new Error("the side not to move is in check");
  }
  rehash() {
    let a = 0, h = 0;
    for (let s = 0;s < 128; s++)
      if (!(s & 136) && this.b[s]) {
        a ^= ZA[this.b[s] * 128 + s];
        h ^= ZB[this.b[s] * 128 + s];
      }
    if (this.side) {
      a ^= ZSIDE_A;
      h ^= ZSIDE_B;
    }
    a ^= ZC_A[this.castle];
    h ^= ZC_B[this.castle];
    if (this.ep >= 0) {
      a ^= ZE_A[this.ep & 7];
      h ^= ZE_B[this.ep & 7];
    }
    this.ha = a;
    this.hb = h;
  }
  fen() {
    let s = "";
    for (let r = 7;r >= 0; r--) {
      let e = 0;
      for (let f = 0;f < 8; f++) {
        const p = this.b[r * 16 + f];
        if (!p) {
          e++;
          continue;
        }
        if (e) {
          s += e;
          e = 0;
        }
        const l = LETTER[p & 7];
        s += p & 8 ? l : l.toUpperCase();
      }
      if (e)
        s += e;
      if (r)
        s += "/";
    }
    const c = (this.castle & 1 ? "K" : "") + (this.castle & 2 ? "Q" : "") + (this.castle & 4 ? "k" : "") + (this.castle & 8 ? "q" : "");
    return `${s} ${this.side ? "b" : "w"} ${c || "-"} ${this.ep >= 0 ? sqName(this.ep) : "-"} ${this.half} ${this.full}`;
  }
  clone() {
    const p = new Position(this.fen());
    p.hashes = this.hashes.slice();
    return p;
  }
  attacked(sq, by) {
    const b = this.b, o = by << 3;
    const pd = by ? 16 : -16;
    for (const d of [pd + 1, pd - 1]) {
      const s = sq + d;
      if (!(s & 136) && b[s] === (P | o))
        return true;
    }
    for (const d of KNIGHT) {
      const s = sq + d;
      if (!(s & 136) && b[s] === (N | o))
        return true;
    }
    for (const d of KING) {
      const s = sq + d;
      if (!(s & 136) && b[s] === (K | o))
        return true;
    }
    for (const d of DIAG) {
      let s = sq + d;
      while (!(s & 136)) {
        const p = b[s];
        if (p) {
          if (p === (B | o) || p === (Q | o))
            return true;
          break;
        }
        s += d;
      }
    }
    for (const d of LINE) {
      let s = sq + d;
      while (!(s & 136)) {
        const p = b[s];
        if (p) {
          if (p === (R | o) || p === (Q | o))
            return true;
          break;
        }
        s += d;
      }
    }
    return false;
  }
  inCheck(side = this.side) {
    return this.attacked(this.king[side], side ^ 1);
  }
  pseudo(out, caps) {
    const b = this.b, us = this.side, o = us << 3, them = (us ^ 1) << 3;
    const up = us ? -16 : 16, home = us ? 6 : 1, last = us ? 0 : 7;
    for (let s = 0;s < 120; s++) {
      if (s & 136) {
        s += 7;
        continue;
      }
      const p = b[s];
      if (!p || (p & 8) !== o)
        continue;
      const t = p & 7;
      if (t === P) {
        const one = s + up;
        if (!(one & 136) && !b[one]) {
          if (one >> 4 === last) {
            for (const pr of [Q, N, R, B])
              out.push(mv(s, one, pr, 0));
          } else if (!caps) {
            out.push(mv(s, one, 0, 0));
            const two = one + up;
            if (s >> 4 === home && !b[two])
              out.push(mv(s, two, 0, DOUBLE));
          }
        }
        for (const d of [up + 1, up - 1]) {
          const c = s + d;
          if (c & 136)
            continue;
          if (b[c] && (b[c] & 8) === them) {
            if (c >> 4 === last) {
              for (const pr of [Q, N, R, B])
                out.push(mv(s, c, pr, CAP));
            } else
              out.push(mv(s, c, 0, CAP));
          } else if (c === this.ep)
            out.push(mv(s, c, 0, CAP | EP));
        }
      } else if (t === N || t === K) {
        for (const d of t === N ? KNIGHT : KING) {
          const c = s + d;
          if (c & 136)
            continue;
          const q = b[c];
          if (!q) {
            if (!caps)
              out.push(mv(s, c, 0, 0));
          } else if ((q & 8) === them)
            out.push(mv(s, c, 0, CAP));
        }
        if (t === K && !caps) {
          const r0 = us ? 112 : 0;
          if (this.castle & (us ? 4 : 1) && !b[r0 + 5] && !b[r0 + 6] && !this.attacked(r0 + 4, us ^ 1) && !this.attacked(r0 + 5, us ^ 1))
            out.push(mv(s, r0 + 6, 0, CASTLE));
          if (this.castle & (us ? 8 : 2) && !b[r0 + 3] && !b[r0 + 2] && !b[r0 + 1] && !this.attacked(r0 + 4, us ^ 1) && !this.attacked(r0 + 3, us ^ 1))
            out.push(mv(s, r0 + 2, 0, CASTLE));
        }
      } else {
        const dirs = t === B ? DIAG : t === R ? LINE : KING;
        for (const d of dirs) {
          let c = s + d;
          while (!(c & 136)) {
            const q = b[c];
            if (!q) {
              if (!caps)
                out.push(mv(s, c, 0, 0));
            } else {
              if ((q & 8) === them)
                out.push(mv(s, c, 0, CAP));
              break;
            }
            c += d;
          }
        }
      }
    }
    return out;
  }
  make(m) {
    const b = this.b, f = mFrom(m), t = mTo(m), fl = mFlags(m), pr = mPromo(m), p = b[f], us = this.side;
    let cap = b[t], capSq = t;
    if (fl & EP) {
      capSq = t + (us ? 16 : -16);
      cap = b[capSq];
    }
    this.stack.push([m, cap, this.castle, this.ep, this.half, this.ha, this.hb]);
    this.hashes.push(this.ha ^ this.hb * 31);
    let a = this.ha, h = this.hb;
    a ^= ZC_A[this.castle];
    h ^= ZC_B[this.castle];
    if (this.ep >= 0) {
      a ^= ZE_A[this.ep & 7];
      h ^= ZE_B[this.ep & 7];
    }
    if (cap) {
      b[capSq] = 0;
      a ^= ZA[cap * 128 + capSq];
      h ^= ZB[cap * 128 + capSq];
    }
    b[f] = 0;
    a ^= ZA[p * 128 + f];
    h ^= ZB[p * 128 + f];
    const np = pr ? pr | us << 3 : p;
    b[t] = np;
    a ^= ZA[np * 128 + t];
    h ^= ZB[np * 128 + t];
    if (fl & CASTLE) {
      const r0 = us ? 112 : 0, rf = t > f ? r0 + 7 : r0, rt = t > f ? r0 + 5 : r0 + 3, rk = R | us << 3;
      b[rf] = 0;
      b[rt] = rk;
      a ^= ZA[rk * 128 + rf] ^ ZA[rk * 128 + rt];
      h ^= ZB[rk * 128 + rf] ^ ZB[rk * 128 + rt];
    }
    if ((p & 7) === K)
      this.king[us] = t;
    this.castle &= KEEP[f] & KEEP[t];
    this.ep = fl & DOUBLE ? f + t >> 1 : -1;
    this.half = cap || (p & 7) === P ? 0 : this.half + 1;
    if (us)
      this.full++;
    this.side ^= 1;
    a ^= ZSIDE_A;
    h ^= ZSIDE_B;
    a ^= ZC_A[this.castle];
    h ^= ZC_B[this.castle];
    if (this.ep >= 0) {
      a ^= ZE_A[this.ep & 7];
      h ^= ZE_B[this.ep & 7];
    }
    this.ha = a;
    this.hb = h;
    if (this.attacked(this.king[us], us ^ 1)) {
      this.unmake();
      return false;
    }
    return true;
  }
  unmake() {
    const [m, cap, castle, ep, half, a, h] = this.stack.pop();
    this.hashes.pop();
    const b = this.b, f = mFrom(m), t = mTo(m), fl = mFlags(m);
    this.side ^= 1;
    const us = this.side;
    if (us)
      this.full--;
    const p = mPromo(m) ? P | us << 3 : b[t];
    b[f] = p;
    b[t] = 0;
    if (fl & EP)
      b[t + (us ? 16 : -16)] = cap;
    else
      b[t] = cap;
    if (fl & CASTLE) {
      const r0 = us ? 112 : 0, rf = t > f ? r0 + 7 : r0, rt = t > f ? r0 + 5 : r0 + 3;
      b[rf] = b[rt];
      b[rt] = 0;
    }
    if ((p & 7) === K)
      this.king[us] = f;
    this.castle = castle;
    this.ep = ep;
    this.half = half;
    this.ha = a;
    this.hb = h;
  }
  nullMove() {
    this.stack.push([0, 0, this.castle, this.ep, this.half, this.ha, this.hb]);
    this.hashes.push(this.ha ^ this.hb * 31);
    if (this.ep >= 0) {
      this.ha ^= ZE_A[this.ep & 7];
      this.hb ^= ZE_B[this.ep & 7];
    }
    this.ep = -1;
    this.half = 0;
    this.side ^= 1;
    this.ha ^= ZSIDE_A;
    this.hb ^= ZSIDE_B;
  }
  unNull() {
    const [, , castle, ep, half, a, h] = this.stack.pop();
    this.hashes.pop();
    this.side ^= 1;
    this.castle = castle;
    this.ep = ep;
    this.half = half;
    this.ha = a;
    this.hb = h;
  }
  legal() {
    const out = [];
    for (const m of this.pseudo([], false))
      if (this.make(m)) {
        this.unmake();
        out.push(m);
      }
    return out;
  }
  repeats(times = 1) {
    const key = this.ha ^ this.hb * 31;
    let n = 0;
    for (let i = this.hashes.length - 2, k = 0;i >= 0 && k < this.half; i -= 2, k += 2)
      if (this.hashes[i] === key && ++n >= times)
        return true;
    return false;
  }
  bare() {
    let minor = 0;
    for (let s = 0;s < 120; s++) {
      if (s & 136) {
        s += 7;
        continue;
      }
      const t = this.b[s] & 7;
      if (!t || t === K)
        continue;
      if (t === N || t === B) {
        if (++minor > 1)
          return false;
      } else
        return false;
    }
    return true;
  }
  outcome() {
    if (!this.legal().length)
      return this.inCheck() ? this.side ? "white wins by checkmate" : "black wins by checkmate" : "draw by stalemate";
    if (this.half >= 100)
      return "draw by the fifty-move rule";
    if (this.repeats(2))
      return "draw by threefold repetition";
    if (this.bare())
      return "draw, not enough to mate";
    return "";
  }
  san(m, legal = this.legal()) {
    const f = mFrom(m), t = mTo(m), p = this.b[f] & 7, fl = mFlags(m);
    let s;
    if (fl & CASTLE)
      s = t > f ? "O-O" : "O-O-O";
    else {
      s = "";
      if (p === P) {
        if (fl & CAP)
          s = "abcdefgh"[f & 7] + "x";
        s += sqName(t);
        if (mPromo(m))
          s += "=" + "PNBRQK"[mPromo(m) - 1];
      } else {
        s = "PNBRQK"[p - 1];
        const twins = legal.filter((o) => o !== m && mTo(o) === t && (this.b[mFrom(o)] & 7) === p);
        if (twins.length) {
          const file = twins.some((o) => (mFrom(o) & 7) === (f & 7)), rank = twins.some((o) => mFrom(o) >> 4 === f >> 4);
          s += !file ? "abcdefgh"[f & 7] : !rank ? String((f >> 4) + 1) : sqName(f);
        }
        if (fl & CAP)
          s += "x";
        s += sqName(t);
      }
    }
    if (this.make(m)) {
      if (this.inCheck())
        s += this.legal().length ? "+" : "#";
      this.unmake();
    }
    return s;
  }
  parse(text) {
    const clean = text.replace(/[+#!?]+$/, "").replace(/^0-0-0$/, "O-O-O").replace(/^0-0$/, "O-O").trim();
    const legal = this.legal();
    for (const m of legal)
      if (this.san(m, legal).replace(/[+#]$/, "") === clean)
        return m;
    const lc = clean.toLowerCase();
    if (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(lc)) {
      for (const m of legal)
        if (sqName(mFrom(m)) + sqName(mTo(m)) === lc.slice(0, 4) && (!mPromo(m) || "pnbrqk"[mPromo(m) - 1] === (lc[4] || "q")))
          return m;
    }
    for (const m of legal)
      if (this.san(m, legal).replace(/[+#x]/g, "") === clean.replace(/x/g, ""))
        return m;
    return 0;
  }
}
const T = (rows) => Int16Array.from(rows);
const PST_MG = [
  null,
  T([0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0]),
  T([-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50]),
  T([-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20]),
  T([0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0]),
  T([-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20]),
  T([-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20])
];
const PST_EG = PST_MG.slice();
PST_EG[P] = T([0, 0, 0, 0, 0, 0, 0, 0, 80, 80, 80, 80, 80, 80, 80, 80, 50, 50, 50, 50, 50, 50, 50, 50, 30, 30, 30, 30, 30, 30, 30, 30, 20, 20, 20, 20, 20, 20, 20, 20, 10, 10, 10, 10, 10, 10, 10, 10, 5, 5, 5, 5, 5, 5, 5, 5, 0, 0, 0, 0, 0, 0, 0, 0]);
PST_EG[K] = T([-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50]);
export const VALUE_MG = [0, 82, 337, 365, 477, 1025, 0], VALUE_EG = [0, 94, 281, 297, 512, 936, 0];
const PHASE = [0, 0, 1, 1, 2, 4, 0];
const PASS_MG = [0, 5, 10, 15, 25, 40, 60, 0], PASS_EG = [0, 10, 20, 35, 60, 100, 150, 0];
const pawnsOn = [new Int8Array(8), new Int8Array(8)], mostBack = [new Int8Array(8), new Int8Array(8)], mostFwd = [new Int8Array(8), new Int8Array(8)];
export function evaluate(pos) {
  const b = pos.b;
  let mg0 = 0, eg0 = 0, mg1 = 0, eg1 = 0, phase = 0, bish0 = 0, bish1 = 0;
  for (let c = 0;c < 2; c++) {
    pawnsOn[c].fill(0);
    mostBack[c].fill(9);
    mostFwd[c].fill(-1);
  }
  for (let s = 0;s < 120; s++) {
    if (s & 136) {
      s += 7;
      continue;
    }
    const p = b[s];
    if (!p)
      continue;
    const t = p & 7, c = p >> 3, r = s >> 4, f = s & 7, idx = c ? r * 8 + f : (7 - r) * 8 + f;
    const mg = VALUE_MG[t] + PST_MG[t][idx], eg = VALUE_EG[t] + PST_EG[t][idx];
    if (c) {
      mg1 += mg;
      eg1 += eg;
    } else {
      mg0 += mg;
      eg0 += eg;
    }
    phase += PHASE[t];
    if (t === B) {
      if (c)
        bish1++;
      else
        bish0++;
    }
    if (t === P) {
      const rel = c ? 7 - r : r;
      pawnsOn[c][f]++;
      if (rel < mostBack[c][f])
        mostBack[c][f] = rel;
      if (rel > mostFwd[c][f])
        mostFwd[c][f] = rel;
    }
  }
  let smg = mg0 - mg1, seg = eg0 - eg1;
  if (bish0 >= 2) {
    smg += 30;
    seg += 50;
  }
  if (bish1 >= 2) {
    smg -= 30;
    seg -= 50;
  }
  for (let s = 0;s < 120; s++) {
    if (s & 136) {
      s += 7;
      continue;
    }
    const p = b[s], t = p & 7;
    if (t !== P && t !== R)
      continue;
    const c = p >> 3, them = c ^ 1, f = s & 7, rel = c ? 7 - (s >> 4) : s >> 4, sign = c ? -1 : 1;
    if (t === P) {
      let passed = true;
      for (let g = Math.max(0, f - 1);g <= Math.min(7, f + 1) && passed; g++)
        if (pawnsOn[them][g] && 7 - mostBack[them][g] > rel)
          passed = false;
      if (passed) {
        smg += sign * PASS_MG[rel];
        seg += sign * PASS_EG[rel];
      }
      if ((f === 0 || !pawnsOn[c][f - 1]) && (f === 7 || !pawnsOn[c][f + 1])) {
        smg -= sign * 12;
        seg -= sign * 15;
      }
      if (pawnsOn[c][f] > 1 && mostFwd[c][f] !== rel) {
        smg -= sign * 10;
        seg -= sign * 20;
      }
    } else {
      if (!pawnsOn[c][f]) {
        const open = pawnsOn[them][f] ? 10 : 25;
        smg += sign * open;
        seg += sign * (open >> 1);
      }
    }
  }
  if (phase > 24)
    phase = 24;
  const score = Math.round((smg * phase + seg * (24 - phase)) / 24);
  return (pos.side ? -score : score) + 12;
}
export const MATE = 30000;
const TT_BITS = 20, TT_SIZE = 1 << TT_BITS, TT_MASK = TT_SIZE - 1;
const EXACT = 1, LOWER = 2, UPPER = 3;
const ABORT = {};
const clock = () => Date.now();

export class Searcher {
  constructor() {
    this.ttKey = new Int32Array(TT_SIZE);
    this.ttMove = new Int32Array(TT_SIZE);
    this.ttScore = new Int32Array(TT_SIZE);
    this.ttDepth = new Int8Array(TT_SIZE);
    this.ttFlag = new Uint8Array(TT_SIZE);
    this.history = new Int32Array(16 * 128);
    this.killers = new Int32Array(128 * 2);
    this.pos = null;
    this.idle = true;
  }
  start(pos, lines = 3, most = 64) {
    this.pos = pos.clone();
    this.multi = lines;
    this.depth = 1;
    this.most = most;
    this.result = { depth: 0, lines: [], nodes: 0 };
    this.nodes = 0;
    this.idle = false;
    this.done = false;
    this.started = clock();
    this.rootMoves = this.pos.legal();
    this.rootScore = new Map;
    this.history.fill(0);
    this.killers.fill(0);
    if (!this.rootMoves.length) {
      this.done = true;
      this.idle = true;
    }
  }
  stop() {
    this.idle = true;
  }
  think(ms) {
    if (this.idle || this.done)
      return false;
    this.deadline = clock() + ms;
    this.nodeLimit = this.nodes + ms * 250;
    let grew = false;
    while (!this.done && clock() < this.deadline && this.nodes < this.nodeLimit) {
      try {
        this.root(this.depth);
      } catch (e) {
        if (e === ABORT)
          break;
        throw e;
      }
      grew = true;
      this.depth++;
      if (this.depth > this.most)
        this.done = true;
      const best = this.result.lines[0];
      if (best && Math.abs(best.score) > MATE - 200 && this.depth > MATE - Math.abs(best.score) + 2)
        this.done = true;
      if (this.rootMoves.length === 1 && this.depth > 6)
        this.done = true;
    }
    return grew;
  }
  root(depth) {
    const pos = this.pos, K = Math.min(this.multi, this.rootMoves.length);
    const prev = this.rootScore;
    const moves = this.rootMoves.slice().sort((a, b) => (prev.get(b) ?? -1e9) - (prev.get(a) ?? -1e9));
    const scored = [];
    const scores = new Map;
    for (const m of moves) {
      const floor = scored.length >= K ? scored[K - 1][0] : -MATE - 1;
      pos.make(m);
      let s;
      try {
        if (scored.length === 0)
          s = -this.search(depth - 1, -MATE - 1, MATE + 1, 1, true);
        else {
          s = -this.search(depth - 1, -floor - 1, -floor, 1, true);
          if (s > floor)
            s = -this.search(depth - 1, -MATE - 1, -floor, 1, true);
        }
      } finally {
        pos.unmake();
      }
      scores.set(m, s);
      if (s > floor || scored.length < K) {
        scored.push([s, m]);
        scored.sort((a, b) => b[0] - a[0]);
        if (scored.length > K)
          scored.length = K;
      }
    }
    this.rootScore = scores;
    this.result = { depth, nodes: this.nodes, ms: clock() - this.started, lines: scored.map(([score, m]) => ({ score, move: m, pv: this.pv(m) })) };
  }
  pv(first) {
    const pos = this.pos, line = [first];
    let n = 0;
    if (!pos.make(first))
      return line;
    n++;
    const seen = new Set;
    while (line.length < 12) {
      const i = pos.ha & TT_MASK;
      if (this.ttKey[i] !== pos.hb || !this.ttMove[i])
        break;
      const m = this.ttMove[i];
      const key = pos.ha + ":" + pos.hb;
      if (seen.has(key))
        break;
      seen.add(key);
      if (!pos.legal().includes(m))
        break;
      pos.make(m);
      n++;
      line.push(m);
    }
    while (n--)
      pos.unmake();
    return line;
  }
  order(moves, ttm, ply) {
    const b = this.pos.b, k0 = this.killers[ply * 2], k1 = this.killers[ply * 2 + 1];
    const keys = moves.map((m) => {
      if (m === ttm)
        return 1e9;
      const fl = mFlags(m);
      if (fl & CAP)
        return 1e8 + VALUE_MG[fl & EP ? P : b[mTo(m)] & 7] * 10 - (b[mFrom(m)] & 7);
      if (mPromo(m))
        return 90000000 + mPromo(m);
      if (m === k0)
        return 80000000;
      if (m === k1)
        return 70000000;
      return this.history[b[mFrom(m)] * 128 + mTo(m)];
    });
    const idx = moves.map((_, i) => i).sort((a, c) => keys[c] - keys[a]);
    return idx.map((i) => moves[i]);
  }
  search(depth, alpha, beta, ply, nullOk) {
    const pos = this.pos;
    if ((++this.nodes & 127) === 0 && (this.nodes >= this.nodeLimit || clock() > this.deadline))
      throw ABORT;
    if (pos.half >= 100 || pos.repeats(1) || pos.bare())
      return 0;
    const check = pos.inCheck();
    if (check)
      depth++;
    if (depth <= 0)
      return this.quiesce(alpha, beta, ply);
    const i = pos.ha & TT_MASK;
    let ttm = 0;
    if (this.ttKey[i] === pos.hb) {
      ttm = this.ttMove[i];
      if (this.ttDepth[i] >= depth) {
        let s = this.ttScore[i];
        if (s > MATE - 300)
          s -= ply;
        else if (s < -MATE + 300)
          s += ply;
        const fl = this.ttFlag[i];
        if (fl === EXACT || fl === LOWER && s >= beta || fl === UPPER && s <= alpha)
          return s;
      }
    }
    if (nullOk && !check && depth >= 3 && beta < MATE - 300 && this.material(pos.side) && evaluate(pos) >= beta) {
      pos.nullMove();
      let s;
      try {
        s = -this.search(depth - 3, -beta, -beta + 1, ply + 1, false);
      } finally {
        pos.unNull();
      }
      if (s >= beta)
        return beta;
    }
    const moves = this.order(pos.pseudo([], false), ttm, ply);
    const a0 = alpha;
    let best = -MATE - 1, bestMove = 0, played = 0;
    for (const m of moves) {
      if (!pos.make(m))
        continue;
      played++;
      let s;
      try {
        const quiet = !(mFlags(m) & CAP) && !mPromo(m);
        if (played === 1)
          s = -this.search(depth - 1, -beta, -alpha, ply + 1, true);
        else {
          const cut = played > 3 && depth >= 3 && quiet && !check && !pos.inCheck() ? 1 : 0;
          s = -this.search(depth - 1 - cut, -alpha - 1, -alpha, ply + 1, true);
          if (s > alpha && (cut || s < beta))
            s = -this.search(depth - 1, -beta, -alpha, ply + 1, true);
        }
      } finally {
        pos.unmake();
      }
      if (s > best) {
        best = s;
        bestMove = m;
      }
      if (s > alpha)
        alpha = s;
      if (alpha >= beta) {
        if (!(mFlags(m) & CAP)) {
          if (this.killers[ply * 2] !== m) {
            this.killers[ply * 2 + 1] = this.killers[ply * 2];
            this.killers[ply * 2] = m;
          }
          this.history[pos.b[mFrom(m)] * 128 + mTo(m)] += depth * depth;
        }
        break;
      }
    }
    if (!played)
      return check ? -MATE + ply : 0;
    let st = best;
    if (st > MATE - 300)
      st += ply;
    else if (st < -MATE + 300)
      st -= ply;
    this.ttKey[i] = pos.hb;
    this.ttMove[i] = bestMove;
    this.ttScore[i] = st;
    this.ttDepth[i] = depth;
    this.ttFlag[i] = best >= beta ? LOWER : best > a0 ? EXACT : UPPER;
    return best;
  }
  material(side) {
    const b = this.pos.b;
    for (let s = 0;s < 120; s++) {
      if (s & 136) {
        s += 7;
        continue;
      }
      const p = b[s];
      if (p && p >> 3 === side && (p & 7) !== P && (p & 7) !== K)
        return true;
    }
    return false;
  }
  quiesce(alpha, beta, ply) {
    const pos = this.pos;
    if ((++this.nodes & 127) === 0 && (this.nodes >= this.nodeLimit || clock() > this.deadline))
      throw ABORT;
    const stand = evaluate(pos);
    if (stand >= beta)
      return stand;
    if (stand > alpha)
      alpha = stand;
    if (ply > 60)
      return stand;
    const moves = this.order(pos.pseudo([], true), 0, Math.min(ply, 127));
    let best = stand;
    for (const m of moves) {
      if (!mPromo(m) && stand + VALUE_MG[mFlags(m) & EP ? P : pos.b[mTo(m)] & 7] + 200 < alpha)
        continue;
      if (!pos.make(m))
        continue;
      let s;
      try {
        s = -this.quiesce(-beta, -alpha, ply + 1);
      } finally {
        pos.unmake();
      }
      if (s > best)
        best = s;
      if (s > alpha)
        alpha = s;
      if (alpha >= beta)
        break;
    }
    return best;
  }
}
export function scoreText(score) {
  if (Math.abs(score) > MATE - 300) {
    const n = Math.ceil((MATE - Math.abs(score)) / 2);
    return (score > 0 ? "#" : "#-") + n;
  }
  const v = score / 100;
  return (v > 0 ? "+" : "") + v.toFixed(2);
}
