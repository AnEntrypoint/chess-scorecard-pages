# Chess Scorecard, static port

Licensed under the MIT License (see LICENSE).

This folder is the GitHub Pages build of @lanmower/chess-scorecard. It runs entirely in the browser: no server, no Spawn runtime, nothing sent anywhere.

- board.js, chess/engine.js and chess/openings.js and chess/tactics.js are generated from the game clone by scripts/sync.sh (comments stripped). Edit the game, then run the script; do not edit these files by hand.
- runtime.js supplies the globals the game uses (spawn, on, canvas, pointer) on top of the DOM. Boxes are absolutely positioned divs in #glass, styled from the same CSS strings the game writes.
- lib/sound.js replaces the Spawn sound library with short synthesized tones; the Spawn CDN sound files are not used.
- assets/ holds the piece sheet and paper texture copied from Spawn's store (https://www.spawn.co/cdn/<name>); runtime.js maps the game's cdn/ paths to assets/.
- fan.js, fan.yml, milestone.js, trophy.js and trophies/ are Spawn server features (achievements, per-player records). They are not ported: having() returns no records and me is null, so trophies are simply not recorded here.
- Multiplayer runs on AnEntrypoint/wireweave (DataSession over Nostr signaling, WebRTC data channels). net/sync.js is the port's stand-in for Spawn's shared state: spawn({seek|seat|fan}) creates a record that is sent to every peer in the lobby, having(kind) lists records from everyone, destroy(record) removes your own, and writes to a record's fields are re-sent. Each peer owns only its own records; remote copies are replaced when the owner sends an update and dropped when the owner's peer closes.
- net/wireweave.bundle.js is built by scripts/build-net.sh <path to a wireweave checkout>. It bundles wireweave's auth, relay pool, data session and fsm with nostr-tools and xstate (scripts/net-build holds those dependencies).
- Lobby namespace "chesshelper", room "lobby", default public relays and ICE from wireweave. Add ?hostonly to the URL to use host-only ICE (no STUN/TURN); used for same-machine tests in sandboxes where STUN gathering stalls.
- Identity is a Nostr key kept in localStorage per browser; the display name is localStorage "chesshelper.name" (default "guest xxxx").
- Limits: connections take roughly 10-60 seconds to establish, and a peer behind a strict NAT may not connect without TURN. The Spawn server features (achievements, trophies stored per player) are not ported; trophy.js, milestone.js and fan.yml are not copied.
- view.js (the camera) is not ported: it has no effect on a flat page.
- Serve the folder root over http(s). For GitHub Pages, publish this folder as the root of the gh-pages branch (.nojekyll is present so files are served as written).
- The display name can also be set with ?name=... in the URL (kept in localStorage). Run scripts/validate.sh to check syntax, engine perft, puzzle and book data, and sync drift in one pass.
