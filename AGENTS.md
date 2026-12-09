# Chess Scorecard, static port

This folder is the GitHub Pages build of @lanmower/chess-scorecard. It runs entirely in the browser: no server, no Spawn runtime, nothing sent anywhere.

- board.js, chess/engine.js and chess/openings.js and chess/tactics.js are generated from the game clone by scripts/sync.sh (comments stripped). Edit the game, then run the script; do not edit these files by hand.
- runtime.js supplies the globals the game uses (spawn, on, canvas, pointer) on top of the DOM. Boxes are absolutely positioned divs in #glass, styled from the same CSS strings the game writes.
- lib/sound.js replaces the Spawn sound library with short synthesized tones; the Spawn CDN sound files are not used.
- assets/ holds the piece sheet and paper texture copied from Spawn's store (https://www.spawn.co/cdn/<name>); runtime.js maps the game's cdn/ paths to assets/.
- fan.js, fan.yml, milestone.js, trophy.js and trophies/ are Spawn server features (achievements, per-player records). They are not ported: having() returns no records and me is null, so trophies are simply not recorded here.
- view.js (the camera) is not ported: it has no effect on a flat page.
- Serve the folder root over http(s). For GitHub Pages, publish this folder as the root of the gh-pages branch (.nojekyll is present so files are served as written).
