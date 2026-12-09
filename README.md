# I-Chess (static port)

Playable chess in the browser — quick games against the computer or a friend,
puzzle rush and streak, openings, endgames, lessons, board vision, and an
analysis board where a built-in engine grades every move. Multiplayer runs
peer to peer over WebRTC (Nostr signaling), so games work with no server.

This folder is the GitHub Pages build of the Spawn game
`@lanmower/chess-scorecard`. It runs entirely in the browser: no server
accounts, nothing sent anywhere except peer-to-peer game traffic.

## Play

Open `index.html` through any static server (for example
`python3 -m http.server` in this folder), or use the published GitHub Pages
site for this repository.

Useful URL options:

- `?name=YourName` sets your lobby display name (kept in this browser).
- `?hostonly` skips STUN and uses host-only ICE candidates. Handy for
  same-machine testing; not needed for normal play.

## Develop

- Edit the game in the `chess-scorecard` clone, never the generated files
  here, then regenerate: `scripts/sync.sh /path/to/chess-scorecard`.
  `board.js` and `chess/*.js` are generated (comments stripped).
- Validate the whole port (syntax, engine perft, puzzle and book data,
  sync drift): `scripts/validate.sh`.
- Rebuild the multiplayer bundle after changing wireweave:
  `scripts/build-net.sh /path/to/wireweave`.

`runtime.js` supplies the Spawn globals (`spawn`, `on`, `canvas`,
`pointer`) on the DOM, `lib/sound.js` synthesizes move sounds, and
`net/sync.js` stands in for Spawn shared state over wireweave. Spawn server
features (per-player trophy records) are not ported.

Licensed under the MIT License (see LICENSE).
