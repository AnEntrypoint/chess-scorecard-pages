#!/usr/bin/env bash
set -euo pipefail
cd "$(cd "$(dirname "$0")/.." && pwd)"
for f in board.js chess/engine.js chess/openings.js chess/tactics.js runtime.js main.js lib/sound.js net/sync.js; do
  node --check "$f"
done
echo "syntax ok"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cat > "$tmp/check.mjs" <<EOF
import { Position, START } from "$(pwd)/chess/engine.js";
import { TACTICS, HANGING } from "$(pwd)/chess/tactics.js";
import { BOOK } from "$(pwd)/chess/openings.js";
let bad = 0;
function perft(fen, d) {
  const p = new Position(fen);
  const rec = (n) => { if (n === 1) return p.legal().length; let t = 0; for (const m of p.legal()) { p.make(m); t += rec(n - 1); p.unmake(); } return t; };
  return rec(d);
}
const cases = [
  [START, [20, 400, 8902]],
  ["r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1", [48, 2039, 97862]],
  ["8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1", [14, 191, 2812, 43238]],
  ["r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1", [6, 264, 9467]],
  ["r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10", [46, 2079, 89890]],
];
for (const [fen, exp] of cases) exp.forEach((want, i) => { const got = perft(fen, i + 1); if (got !== want) { console.log("PERFT FAIL", fen, "depth", i + 1, "got", got, "want", want); bad++; } });
let puzzles = 0;
for (const [theme, list] of Object.entries(TACTICS)) for (const [fen, line] of list) {
  puzzles++;
  const p = new Position(fen);
  for (const s of String(line).split(" ").filter(Boolean)) { const m = p.parse(s); if (typeof m !== "number") { console.log("BAD SAN", theme, s, p.fen()); bad++; break; } p.make(m); }
  if (theme === "mate1" && p.legal().length !== 0) { console.log("MATE1 NOT MATE", fen, line); bad++; }
  if (theme === "mate2") for (const r of p.legal()) { p.make(r); const mates = p.legal().some((m) => { p.make(m); const done = p.legal().length === 0 && p.inCheck(p.side); p.unmake(); return done; }); p.unmake(); if (!mates) { console.log("MATE2 ESCAPES", fen, line); bad++; } }
}
let book = 0;
for (const [name, line] of BOOK) { book++; const p = new Position(); for (const s of String(line).split(" ").filter(Boolean)) { const m = p.parse(s); if (typeof m !== "number") { console.log("BAD BOOK SAN", name, s, p.fen()); bad++; break; } p.make(m); } }
for (const h of HANGING) { try { new Position(Array.isArray(h) ? h[0] : h.fen); } catch (e) { console.log("BAD HANGING", e.message); bad++; } }
console.log("perft cases", cases.length, "puzzles", puzzles, "book lines", book, "hanging", HANGING.length, "bad", bad);
if (bad) process.exit(1);
EOF
node "$tmp/check.mjs"
if command -v bun >/dev/null 2>&1; then
  mkdir -p "$tmp/mirror/chess" "$tmp/mirror/scripts"
  cp scripts/sync.sh "$tmp/mirror/scripts/sync.sh"
  bash "$tmp/mirror/scripts/sync.sh" "$(cd ../chess-scorecard 2>/dev/null && pwd || echo /data/workspace/chess-scorecard)"
  drift=0
  for f in board.js chess/engine.js chess/openings.js chess/tactics.js; do
    if ! cmp -s "$tmp/mirror/$f" "$f"; then echo "SYNC DRIFT $f"; drift=1; fi
  done
  if [ "$drift" = 1 ]; then echo "run scripts/sync.sh and commit the result"; exit 1; fi
  echo "sync ok"
else
  echo "bun not found: sync drift not checked"
fi
echo "validate ok"
