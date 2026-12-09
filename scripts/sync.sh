#!/usr/bin/env bash
set -euo pipefail
src="${1:-/data/workspace/chess-scorecard}"
dst="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$dst/chess"
SRC="$src" DST="$dst" bun -e '
const fs = require("fs");
const transpiler = new Bun.Transpiler({ loader: "js" });
for (const file of ["board.js", "chess/engine.js", "chess/openings.js", "chess/tactics.js"]) {
  const code = fs.readFileSync(process.env.SRC + "/" + file, "utf8");
  fs.writeFileSync(process.env.DST + "/" + file, transpiler.transformSync(code));
}
'
