#!/usr/bin/env bash
set -euo pipefail
ww="${1:?usage: build-net.sh <wireweave checkout>}"
dst="$(cd "$(dirname "$0")/.." && pwd)"
build="$dst/scripts/net-build"
cat > "$build/entry.js" <<EOF
export * as NostrTools from "nostr-tools";
export * as xstate from "xstate";
export { NostrAuth } from "$ww/src/auth.js";
export { RelayPool } from "$ww/src/relay-pool.js";
export { DataSession } from "$ww/src/data.js";
export { createFSM } from "$ww/src/fsm.js";
EOF
(cd "$build" && bun install --silent)
bun build "$build/entry.js" --target browser --format esm --minify --outfile "$dst/net/wireweave.bundle.js"
rm -f "$build/entry.js"
