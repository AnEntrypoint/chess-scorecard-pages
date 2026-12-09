import { Position, Searcher, START, MATE, scoreText, mFrom, mTo, mPromo, sqName, sqOf } from "./chess/engine.js";
import { sound } from "lib/sound";
import { BOOK } from "./chess/openings.js";
import { TACTICS, HANGING } from "./chess/tactics.js";
const PAPER = "#edebe9", RULE = "#d9d7d4", INK = "#333333", INK_SOFT = "rgba(0,0,0,.42)", TURMERIC = "#d9a800", PENCIL = "#cc3333", BROWN = "#787878", PLUM = "#1b78d0", GREEN = "#629924", ORANGE = "#c06a18";
const WALNUT = "rgba(0,0,0,0)";
const SANS = `"cdn/value.29160a80ff49ddcab2c97711247e08b1fab27a484a329ce8b813d820dc559031.ttf", system-ui, sans-serif`;
const SANS_ITALIC = `"cdn/value.acd98e64795781b2058f07b18475e0ecee2a0fe2b42a49e2f9e37d0d6bf66ce6.ttf", system-ui, sans-serif`;
const PIECES = "cdn/value.5e82dc23c41055c670fe5707afe7edf622710322d7f263c3bb938fd74f6565e9.png";
const SFX_MOVE = "cdn/sfx-wooden-chess-piece-set-down-on-a-wooden-board.mp3";
const SFX_TAKE = "cdn/sfx-wooden-chess-piece-knocks-another-off-the-board-capture.mp3";
const SFX_CHECK = "cdn/sfx-two-sharp-wooden-taps-on-a-chessboard.mp3";
const SFX_TICK = "cdn/sfx-pencil-tick-on-thick-paper.mp3";
const SFX_END = "cdn/sfx-small-brass-bell-single-ring.mp3";
const play = (name, gain = 0.8) => {
  if (muted)
    return;
  try {
    sound(name, undefined, { gain });
  } catch (e) {}
};
let startFen = START, line = [], cursor = 0, pos = new Position(START);
let evals = [];
let flipped = false, selected = -1, dragging = false, dragFrom = -1, promo = null, wasDown = false, downAt = -1;
let engineSide = -1, engineSince = 0;
let note = "", noteUntil = 0;
let tabsOpen = false;
let mode = "lobby", strength = 3, peek = false, guess = null, drill = -1, puzzles = [], puzzleAt = -1;
const MODES = [["lobby", "quick game"], ["learn", "learn"], ["basics", "basics"], ["mates", "mates"], ["tactics", "puzzles"], ["lessons", "ideas"], ["analyze", "analysis"], ["play", "board"], ["openings", "openings"], ["guess", "guess"], ["puzzles", "your slips"], ["endgame", "endgames"], ["vision", "vision"], ["blind", "blindfold"], ["setup", "editor"], ["judge", "judge it"], ["words", "words"]];
let branches = [], judge = null;
let playOver = "", hintsLeft = 3, persona = 0, adaptive = false, friend = false, youSide = 0, premove = null, premoveFrom = -1, gameScored = false, lowTick = -1;
let preview = null, showControl = false, coords = true, theme = 0, focus = false, studies = [], repertoire = new Set, mineOnly = false, bookSeen = new Set;
let tactic = null, tacRating = 1200, tacBest = { rush: 0, streak: 0 }, tacSeen = 0, tacAgain = [], basics = null, insight = "", mateAt = 0;
const PERSONAS = ["balanced", "aggressive", "solid"];
const THEMES = [
  ["brown", "#f0d9b5", "#b58863"],
  ["sage", "#eee6cf", "#7e9373"],
  ["slate", "#e3e8ea", "#8ea4b0"],
  ["stone", "#ebe9e4", "#a8a49b"],
  ["ocean", "#dfe8f1", "#4f7bb3", "board_ocean"],
  ["forest", "#eeeed2", "#769656", "board_forest"],
  ["royal", "#efe7f4", "#8b68b0", "board_royal"]
];
const owns = (k) => !k || (me?.owns || []).includes(k);
let shopOpen = false, ownsSeen = null;
let pieceSet = 1;
const PIECE_SETS = [
  ["ink", PIECES],
  ["flat", "cdn/value.409f607c7dd9651c3dcc8443e6574e83f057ad5fec4ed265d2eba0b765857536.png"],
  ["marble", "cdn/value.33174f54c63354d41ace760e936410d4e70484e7a1d0a767967104d456c65d57.png", "pieces_marble"],
  ["wood", "cdn/value.38ef6ee2c27364b24fe5023524884a1881fc07306ef8e24f070709c4cbf273e1.png", "pieces_wood"],
  ["neon", "cdn/value.cc99aa005c65d49b0fa203446d43f4d84204242b0176eb2baf7cb61362f647e6.png", "pieces_neon"]
];
const NAGS = ["", "!", "?", "!!", "??", "!?", "?!"];
let muted = false, setup = null, more = false;
const MODE_TIPS = { words: "every chess word the coach names, lit as you meet it in your games", lobby: "pick a time control and play: the quick pairing grid", basics: "how each piece moves: collect the dots, then knight routes", mates: "six classic checkmate patterns, one position each", tactics: "themed puzzles, puzzle rush, streak and the daily puzzle, with a puzzle rating", learn: "your contents page: every skill, your progress, what to do next", lessons: "ten tactics and endgame ideas, one position each to solve", analyze: "any position or game: the engine reads it and grades every move", play: "a game against the engine at five strengths, with clocks", openings: "drill 30 named opening lines until they're automatic", guess: "paste a master's game and guess each of their moves", puzzles: "your own mistakes, back as puzzles to fix", endgame: "six key endings to win or hold against the engine", vision: "tap the named square: learn the board's coordinates", blind: "play with the pieces hidden, to train calculation", setup: "place pieces to build any position", judge: "say who stands better, then see the engine's verdict" };
const TAB_GROUPS = [["play", ["lobby", "play", "blind"]], ["puzzles", ["tactics", "puzzles", "mates"]], ["learn", ["learn", "basics", "lessons", "openings", "endgame", "vision", "guess", "judge", "words"]], ["tools", ["analyze", "setup"]]];
const PIECE_LETTER = { N: "knight", B: "bishop", R: "rook", Q: "queen", K: "king" };
function sanWords(san) {
  if (!san)
    return "";
  const tail = /#$/.test(san) ? ", checkmate" : /\+$/.test(san) ? ", check" : "", m = san.replace(/[+#!?]/g, "");
  if (m === "O-O")
    return "castles kingside" + tail;
  if (m === "O-O-O")
    return "castles queenside" + tail;
  const who = PIECE_LETTER[m[0]] || "pawn", to = (m.match(/[a-h][1-8](?=(=[QRBN])?$)/) || [""])[0], pr = m.match(/=([QRBN])/);
  return `${who} ${/x/.test(m) ? "takes on" : "to"} ${to}${pr ? `, promotes to a ${PIECE_LETTER[pr[1]]}` : ""}${tail}`;
}
const CONTROL_TIPS = { first: "the starting position (home)", last: "the latest move (end)", undo: "one move back (← key, or the wheel)", redo: "one move forward (→ key)", flip: "turn the board around (f)", new: "start a fresh game", hints: "hint mode: the engine keeps its answer till you ask for it", more: "engine settings, copy and sound", engine: "let the engine play a side here", lines: "how many candidate moves the engine shows", eval: "hide the engine entirely, to think on your own", queen: "promote straight to a queen, or choose each time", fen: "copy this position as FEN, chess's one-line position code", pgn: "copy the game as PGN, the standard game record", mute: "sound on or off", threats: "an orange arrow shows what your opponent would play if it were their move", branch: "go back to the line you left", strength: "how hard the engine plays", tc: "the time control: minutes + seconds added per move", side: "which colour you play", bside: "which colour you drill", bnext: "a different opening", peek: "show the pieces for a moment", slip: "jump to the next mistake or blunder", key: "walk the turning points: big swings, slips and great moves", persona: "how the engine likes to play", adapt: "the engine gets stronger after you win, easier after you lose", opp: "play the engine, or a friend on this same screen", takeback: "take your last move back", draw: "offer a draw: the engine takes it when the position is level", resign: "give up this game", rematch: "again, colours swapped", reviewG: "open this game in analyze to see its key moments", follow: "watch the engine's best line play out on the board", ctrl: "dots: squares white (blue) and black (red) attack", nag: "mark this move: ! good, ? bad, !! brilliant, ?? blunder, !? interesting, ?! dubious", save: "keep this position and line to come back to", theme: "board colours", pieces: "piece style: inked or flat", coords: "show the files and ranks", focus: "just the board (z)", keep: "add this opening to your repertoire", mine: "drill only your repertoire", study: "study shows the book move as an arrow; recall hides it", tagain: "start over" };
const GRADE_TIPS = { brilliant: "the best move, and it gives material away to get there", great: "the only move that keeps it: the others were much worse", book: "opening theory: a move from the book", miss: "your opponent slipped, and this let them off the hook", best: "the engine's own choice", good: "close to best: lost under half a pawn", inaccuracy: "lost a little: up to about a pawn", mistake: "lost a lot: up to two and a half pawns", blunder: "a game-changing loss", "…": "still being graded" };
const EVAL_TIP = "the score, in pawns: + means white is better, − black. 1.00 is about a pawn up; past ±2 is usually winning. M3: mate in 3";
let tips = [];
const tip = (x, y, w, h, text) => {
  if (!pointer.touch && text)
    tips.push([x, y, w, h, text]);
};
function drawTip() {
  const hit = tips.findLast(([x, y, w, h]) => pointer.x >= x && pointer.x < x + w && pointer.y >= y && pointer.y < y + h);
  tips = [];
  if (!hit || pointer.down)
    return;
  const text = hit[4], w = Math.min(300, text.length * 6.6 + 22), x = Math.min(canvas.width - w - 8, pointer.x + 14), y = Math.min(canvas.height - 64, pointer.y + 18);
  box("tip", `${at(x, y, w, 0)} height:auto; padding:7px 10px; background:${INK}; color:${PAPER}; font:400 12.5px ${SANS}; line-height:1.35; border-radius:3px; pointer-events:none; z-index:50;`, text);
}
const stats = { basics: new Set, mates: new Set, tactics: 0, visionName: 0, hang: 0, lessons: new Set, puzzles: 0, puzzleTries: 0, vision: 0, openings: new Set, openMiss: 0, endgames: new Set, judge: [0, 0], guess: [0, 0], blind: 0, best: 0, played: 0 };
const SKILLS = [
  { k: "basics", cell: 0, name: "The pieces", what: "how each piece moves", prog: () => [stats.basics.size, 6, `${stats.basics.size} of 6 pieces`] },
  { k: "lessons", cell: 1, name: "Ideas", what: "ten ideas, each a position to solve", prog: () => [stats.lessons.size, 10, `${stats.lessons.size} of 10 learned`] },
  { k: "openings", cell: 0, name: "Openings", what: "30 book lines, until automatic", prog: () => [stats.openings.size, 30, `${stats.openings.size} of 30 lines`] },
  { k: "mates", cell: 10, name: "Mating patterns", what: "six classic checkmates", prog: () => [stats.mates.size, 6, `${stats.mates.size} of 6 mates`] },
  { k: "tactics", cell: 2, name: "Tactics", what: "themed puzzles, rush and streak", prog: () => [stats.tactics, 30, stats.tactics ? `${stats.tactics} solved · ${tacRating}` : "not tried yet"] },
  { k: "puzzles", cell: 8, name: "Your slips", what: "your own mistakes, back as puzzles", prog: () => [stats.puzzles, 10, stats.puzzleTries ? `${stats.puzzles} solved of ${stats.puzzleTries}` : "needs a game"] },
  { k: "endgame", cell: 5, name: "Endgames", what: "seven endings to win or hold", prog: () => [stats.endgames.size, 7, `${stats.endgames.size} of 7 mastered`] },
  { k: "vision", cell: 4, name: "Board vision", what: "find the named square, fast", prog: () => [stats.vision, 25, stats.vision ? `best ${stats.vision} squares` : "not tried yet"] },
  { k: "blind", cell: 3, name: "Calculation", what: "play with the pieces hidden", prog: () => [stats.blind, 40, `${stats.blind} blind moves`] },
  { k: "judge", cell: 9, name: "Evaluation", what: "call who's better, then check", prog: () => [stats.judge[0], 15, stats.judge[1] ? `${stats.judge[0]} of ${stats.judge[1]} right` : "not tried yet"] },
  { k: "guess", cell: 10, name: "Master games", what: "guess a master's every move", prog: () => [stats.guess[0], 20, stats.guess[1] ? `${stats.guess[0]} of ${stats.guess[1]} guessed` : "needs a PGN"] },
  { k: "play", cell: 11, name: "Play & review", what: "play the engine, then review", prog: () => [stats.best, 40, stats.played ? `${stats.best} best moves of ${stats.played}` : "no games yet"] }
];
const nextSkill = () => SKILLS.map((sk) => {
  const [a, b] = sk.prog();
  return [a / b, sk];
}).sort((x, y) => x[0] - y[0])[0][1];
let marks = [], markFrom = -1, wasRight = false;
const CLOCKS = [null, [60, 0], [120, 1], [180, 0], [180, 2], [300, 0], [300, 3], [600, 0], [600, 5], [900, 10], [1800, 0], [1800, 20]];
const speedName = (c) => {
  if (!c)
    return "unlimited";
  const t = c[0] + 40 * c[1];
  return t < 179 ? "bullet" : t < 479 ? "blitz" : t < 1500 ? "rapid" : "classical";
};
const ENGINE_RATING = [0, 800, 1200, 1600, 2000, 2400];
let lobbySide = 2;
let clockAt = 0, clocks = null;
let threats = false, book = null, vision = null;
const threatSearch = new Searcher;
let threatKey = "", threatMove = 0;
const DRILLS = [
  { name: "queen mates", fen: "8/8/8/4k3/8/8/8/3QK3 w - - 0 1", goal: "checkmate with king and queen" },
  { name: "rook mates", fen: "8/8/8/4k3/8/8/8/R3K3 w - - 0 1", goal: "checkmate with king and rook" },
  { name: "two bishops", fen: "8/8/8/4k3/8/8/8/2B1KB2 w - - 0 1", goal: "checkmate with the bishop pair" },
  { name: "pawn to queen", fen: "8/8/8/4k3/8/4K3/4P3/8 w - - 0 1", goal: "promote the pawn and win" },
  { name: "Lucena", fen: "1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1", goal: "build the bridge and queen" },
  { name: "Philidor hold", fen: "4k3/R7/8/3KP3/8/8/8/r7 b - - 0 1", goal: "black to move: hold the draw" },
  { name: "opposition", fen: "8/4k3/8/4K3/4P3/8/8/8 w - - 0 1", goal: "keep the opposition and promote" }
];
const LESSONS = [
  { name: "Fork", idea: "one piece attacks two at once. knights fork best: they hop, and nothing blocks them.", fen: "r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1", ok: ["Nc7+"], why: "Nc7+ checks the king and hits the rook. the king steps away, the rook falls." },
  { name: "Pin", idea: "a piece that can't move without exposing something bigger behind it is pinned.", fen: "6k1/6pp/8/3q4/8/1P6/P4PPP/5BK1 w - - 0 1", ok: ["Bc4"], why: "Bc4 pins the queen to the king. she can only take the bishop, and b3 takes her back." },
  { name: "Skewer", idea: "a pin turned around: attack the big piece in front, take the one behind once it moves.", fen: "3q4/8/8/3k4/8/8/4K3/7R w - - 0 1", ok: ["Rd1+"], why: "Rd1+ checks along the file. the king has to step off it, and the rook takes the queen on d8." },
  { name: "Discovered attack", idea: "move one piece out of the way and the piece behind it attacks. the one that moved gets a free hit.", fen: "4k3/8/8/7q/8/8/4N3/4R1K1 w - - 0 1", ok: ["Nf4+", "Ng3+"], why: "the knight steps aside: the rook checks the king, the knight hits the queen. black can't deal with both." },
  { name: "Back rank", idea: "a king behind its own unmoved pawns has no air. a rook or queen on the last rank mates.", fen: "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1", ok: ["Ra8#"], why: "Ra8#: the pawns on f7, g7 and h7 box their own king in. give your king a square (h3 or g3) before this happens to you." },
  { name: "Smothered mate", idea: "a king walled in by its own pieces can be mated by a single knight.", fen: "6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1", ok: ["Nf7#"], why: "Nf7#: the rook and pawns take every square the king could use. the knight's check can't be blocked." },
  { name: "Passed pawn", idea: "a pawn no enemy pawn can stop must be pushed. the further it runs, the more it costs them.", fen: "8/5k2/8/1P6/8/8/5K2/8 w - - 0 1", ok: ["b6"], why: "b6! the black king is too far away to catch it. count the squares: it queens first." },
  { name: "Opposition", idea: "in king-and-pawn endings, the king in front of the pawn wins. take the square ahead of it.", fen: "8/8/4k3/8/4P3/4K3/8/8 w - - 0 1", ok: ["Kd4", "Kf4"], why: "the king goes ahead of the pawn, not behind it. now black's king gets pushed back and the pawn walks through." },
  { name: "The square", idea: "draw a square from the pawn to its queening rank. if the enemy king can't step into it, the pawn queens alone.", fen: "8/8/8/6k1/P7/8/8/6K1 w - - 0 1", ok: ["a5"], why: "a5: the square is now a5 to d8, and the king on g5 can't get into it. run, pawn." },
  { name: "Take what's free", idea: "before anything clever, count: is something of theirs attacked and not defended?", fen: "rn1qkbnr/ppp2ppp/8/3pp3/6b1/5N1P/PPPPPPP1/RNBQKB1R w KQkq - 0 1", ok: ["hxg4"], why: "hxg4 wins a whole bishop. black put it where a pawn could take it. always check what's hanging first." }
];
const MATES = [
  { name: "Ladder mate", idea: "two rooks take turns: one holds a rank, the other checks on the next.", fen: "6k1/R7/8/8/8/8/8/1R4K1 w - - 0 1", ok: ["Rb8#"], why: "Rb8#: the rook on a7 holds the 7th rank, the other checks on the 8th. nowhere left." },
  { name: "Queen kiss", idea: "the queen right next to the king, guarded by her own king, mates.", fen: "6k1/8/6K1/8/8/8/1Q6/8 w - - 0 1", ok: ["Qg7#", "Qb8#"], why: "the queen touches the king and your king guards her, so she can't be taken." },
  { name: "Anastasia's mate", idea: "a knight shuts the king's escape, a rook mates on the edge.", fen: "5r2/4Nppk/8/8/8/8/6K1/R7 w - - 0 1", ok: ["Rh1#"], why: "Rh1#: the knight on e7 covers g8 and g6, the g-pawn blocks g7." },
  { name: "Arabian mate", idea: "rook and knight in the corner: the knight guards the rook and a flight square.", fen: "7k/R7/5N2/8/8/8/8/6K1 w - - 0 1", ok: ["Rh7#"], why: "Rh7#: the knight on f6 guards h7 and g8. one of the oldest mates there is." },
  { name: "Boden's mate", idea: "two bishops on crossing diagonals mate a castled-long king.", fen: "2kr4/3p4/8/8/5B2/8/8/4KB2 w - - 0 1", ok: ["Ba6#"], why: "Ba6#: one bishop checks, the other covers b8 and c7. black's own pieces block the rest." },
  { name: "Epaulette mate", idea: "a king between its own rooks, like shoulder pads, mated from the front.", fen: "3rkr2/8/8/8/8/1Q6/8/6K1 w - - 0 1", ok: ["Qe6#"], why: "Qe6#: the rooks on d8 and f8 take the king's sideways squares; the queen covers the rest." }
];
let lesson = 0, lessonTries = 0;
const deck = () => mode === "mates" ? MATES : LESSONS, curLesson = () => mode === "mates" ? mateAt : lesson;
function openLesson(i) {
  const D = deck();
  i = (i + D.length) % D.length;
  if (mode === "mates")
    mateAt = i;
  else
    lesson = i;
  lessonTries = 0;
  const l = D[i];
  reset(l.fen);
  hints = true;
  hintPly = -1;
  flipped = pos.side === 1;
  say(`${l.name}: ${l.idea}`, 8);
}
const STRENGTHS = [null, { depth: 1, slack: 300, name: "beginner" }, { depth: 2, slack: 140, name: "casual" }, { depth: 4, slack: 60, name: "club" }, { depth: 6, slack: 20, name: "strong" }, { depth: 99, slack: 0, name: "max" }];
let retry = null;
let hints = true, hintPly = -1, nudgePly = -1, multi = 3, evalOff = false, autoQueen = false, animKey = "", animAt = 0, animSkip = false;
const searcher = new Searcher;
let job = { ply: -1, key: "", began: 0 };
const say = (text, seconds = 3) => {
  note = text;
  noteUntil = clock() + seconds * 1000;
};
const clock = () => Date.now();
function positionAt(ply) {
  const p = new Position(startFen);
  for (let i = 0;i < ply; i++)
    p.make(line[i].m);
  return p;
}
function goto(n) {
  marks = [];
  n = Math.max(0, Math.min(line.length, n));
  if (n === cursor)
    return;
  pos = positionAt(n);
  cursor = n;
  selected = -1;
  promo = null;
  play(SFX_TICK, 0.4);
}
function load(text) {
  text = (text || "").trim();
  if (!text)
    return false;
  try {
    const p = new Position(text);
    startFen = p.fen();
    line = [];
    cursor = 0;
    pos = p;
    evals = [];
    selected = -1;
    engineSide = -1;
    say("position loaded");
    return true;
  } catch (e) {}
  const tag = /\[FEN\s+"([^"]+)"\]/.exec(text);
  let body = text.replace(/\[[^\]]*\]/g, " ").replace(/\{[^}]*\}/g, " ").replace(/;[^\n]*/g, " ");
  while (/\([^()]*\)/.test(body))
    body = body.replace(/\([^()]*\)/g, " ");
  const words = body.replace(/\$\d+/g, " ").replace(/\d+\.(\.\.)?/g, " ").split(/\s+/).filter((w) => w && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(w));
  let p;
  try {
    p = new Position(tag ? tag[1] : START);
  } catch (e) {
    say("that FEN won't stand");
    return false;
  }
  const moves = [];
  for (const w of words) {
    const m = p.parse(w);
    if (!m) {
      if (!moves.length) {
        say("couldn't read that as FEN or PGN");
        return false;
      }
      say(`read ${moves.length} moves, stopped at "${w}"`, 5);
      break;
    }
    moves.push({ m, san: p.san(m) });
    p.make(m);
  }
  if (!moves.length) {
    say("couldn't read that as FEN or PGN");
    return false;
  }
  startFen = tag ? new Position(tag[1]).fen() : START;
  line = moves;
  evals = [];
  engineSide = -1;
  pos = positionAt(line.length);
  cursor = line.length;
  selected = -1;
  say(`game loaded, ${moves.length} moves`);
  return true;
}
function playMove(m) {
  const legal = pos.legal();
  if (!legal.includes(m))
    return;
  if (online && !online.remote && (pos.side !== online.side || cursor !== line.length || ended())) {
    selected = -1;
    return;
  }
  if (mode === "openings" && book && cursor < book.line.length && pos.side === book.side) {
    const want = book.line[cursor], mine = pos.san(m, legal);
    if (mine !== want) {
      book.misses++;
      say(`the book plays ${want} here, not ${mine}. try it`, 4);
      play(SFX_CHECK, 0.5);
      selected = -1;
      return;
    }
    book.reply = clock();
    if (cursor + 1 >= book.line.length - 1 && !book.misses && !book.study)
      stats.openings.add(book.i);
    if (book.misses && pos.side === book.side)
      stats.openMiss++;
    if (cursor + 1 >= book.line.length - 1)
      say(`line complete: ${BOOK[book.i][0]}${book.misses ? `, ${book.misses} misses` : ", no misses"}`, 6);
  }
  if (mode === "guess" && guess && cursor < guess.line.length && pos.side === guess.side) {
    const real = guess.line[cursor], mine = pos.san(m, legal);
    guess.tries++;
    const e = evals[cursor], own = e?.lines.find((l) => l.move === m), close = own && e.lines[0] && capped(e.lines[0].score) - capped(own.score) <= 30;
    stats.guess[1]++;
    if (m === real.m) {
      guess.hits++;
      stats.guess[0]++;
      say(`yes! ${real.san} is what was played`, 3);
    } else
      say(`the game went ${real.san}. yours, ${mine}, ${close ? "was just as good" : "wasn't it"}`, 4);
    if (close && m !== real.m)
      guess.alsoGood++;
    m = real.m;
    guess.reply = clock();
  }
  let tacWin = false, tacCont = false;
  if (mode === "tactics" && tactic?.p && !tactic.over && !tactic.next && pos.side === tactic.side && cursor === line.length) {
    const t = tactic, mine = pos.san(m, legal);
    pos.make(m);
    const mates = /checkmate/.test(pos.outcome() || "");
    pos.unmake();
    if (mates)
      tacWin = true;
    else if (t.step === 0 && mine === t.p.san) {
      if (t.p.t === "mate2")
        tacCont = true;
      else
        tacWin = true;
    } else {
      tacticResult(false, mine);
      selected = -1;
      return;
    }
    t.step++;
  }
  if ((mode === "lessons" || mode === "mates") && cursor === 0 && !line.length) {
    const l = deck()[curLesson()], mine = pos.san(m, legal);
    lessonTries++;
    if (!l.ok.includes(mine)) {
      say(`${mine} isn't the idea. ${lessonTries >= 2 ? `hint: a ${NAMES[pos.b[mFrom(pos.parse(l.ok[0]))] & 7]} moves. ` : ""}${l.idea}`, 6);
      play(SFX_CHECK, 0.5);
      selected = -1;
      return;
    }
    (mode === "mates" ? stats.mates : stats.lessons).add(curLesson());
    say(`yes! ${l.why}`, 10);
    play(SFX_END, 0.6);
    hints = false;
  }
  if (retry && cursor === retry.ply) {
    const e = retry.evals[retry.ply], best = e.lines[0], own = e.lines.find((l) => l.move === m);
    const ok = m === best.move || own && capped(best.score) - capped(own.score) <= 30;
    retry.tries++;
    if (retry.tries === 1)
      stats.puzzleTries++;
    if (!ok) {
      say(`${pos.san(m, legal)} isn't it. try again${retry.tries >= 3 ? ` (hint: a ${NAMES[pos.b[mFrom(best.move)] & 7]} moves)` : ""}`, 4);
      play(SFX_CHECK, 0.5);
      selected = -1;
      return;
    }
    say(`found it! ${pos.san(m, legal)}${retry.tries > 1 ? ` in ${retry.tries} tries` : " first try"}`, 5);
    play(SFX_END, 0.6);
    retry.solved = true;
    stats.puzzles++;
  }
  const san = pos.san(m, legal), took = /x/.test(san);
  if (cursor < line.length) {
    if (line[cursor].m !== m && mode === "analyze") {
      branches = branches.filter((b) => b.ply < cursor);
      branches.push({ ply: cursor, tail: line.slice(cursor), evals: evals.slice(cursor + 1) });
    }
    line.length = cursor;
    evals.length = cursor + 1;
  }
  if (mode === "play" && clocks && !clocks.flag && line.length > 0)
    clocks.t[pos.side] += clocks.inc;
  if (mode === "play" && clocks && clocks.flag)
    return;
  pos.make(m);
  line.push({ m, san });
  cursor++;
  selected = -1;
  promo = null;
  playOver = "";
  if (tacWin)
    tacticResult(true);
  else if (tacCont) {
    engineSide = pos.side;
    engineSince = clock();
  }
  const end = pos.outcome();
  line[cursor - 1].end = end;
  if (mode === "blind")
    stats.blind++;
  if (end && mode === "endgame" && drill >= 0) {
    const holdDraw = / b /.test(DRILLS[drill].fen);
    if (holdDraw ? /draw|stalemate|repetition|fifty|material/.test(end) : /white wins/.test(end)) {
      stats.endgames.add(drill);
      say(`drill mastered: ${DRILLS[drill].name}!`, 6);
    }
  }
  play(end ? SFX_END : /[+#]/.test(san) ? SFX_CHECK : took ? SFX_TAKE : SFX_MOVE, end ? 0.6 : 0.9);
  engineSince = clock();
  if (mode === "play" && strength <= 2 && !end && engineSide === pos.side) {
    const mine = pos.side ^ 1, h = hanging(pos).filter((q) => pos.b[q] >> 3 === mine && (pos.b[q] & 7) > 1);
    if (h.length)
      say(`careful: your ${NAMES[pos.b[h[0]] & 7]} on ${sqName(h[0])} has no guard. press back to take it back.`, 5);
  }
}
function enter(text) {
  const t = (text || "").trim();
  if (!t)
    return false;
  const nt = /^(note|comment)\s*:?\s*(.+)$/i.exec(t);
  if (nt) {
    if (!cursor) {
      say("step to a move first, then add your note");
      return false;
    }
    line[cursor - 1].note = nt[2];
    say(`note kept on ${line[cursor - 1].san}`);
    play(SFX_TICK, 0.5);
    return true;
  }
  if (!/\s/.test(t) && t.length <= 8) {
    let m = 0;
    try {
      m = pos.parse(t);
    } catch (e) {}
    if (m) {
      playMove(m);
      return true;
    }
  }
  const ok = load(t);
  if (ok)
    play(SFX_TICK, 0.5);
  return ok;
}
function reset(fen = START) {
  startFen = new Position(fen).fen();
  line = [];
  cursor = 0;
  pos = new Position(startFen);
  evals = [];
  selected = -1;
  engineSide = -1;
  retry = null;
  promo = null;
  playOver = "";
  premove = null;
  premoveFrom = -1;
  gameScored = false;
  hintsLeft = 3;
}
const ended = () => pos.outcome() || (cursor === line.length ? playOver : "");
function setMode(k) {
  if (watch && k !== "play")
    watch = null;
  if (k !== "lobby" && mySeek) {
    destroy(mySeek);
    mySeek = null;
  }
  if (online && k !== "play")
    leaveOnline();
  noteUntil = 0;
  if (mode === "guess" && guess && k !== "guess") {
    line = guess.line;
    evals = guess.evals;
    pos = positionAt(guess.cursor);
    cursor = guess.cursor;
    guess = null;
  }
  if (k !== "setup")
    setup = null;
  if (mode === "judge" && judge && k !== "judge") {
    startFen = judge.from.startFen;
    line = judge.from.line;
    evals = judge.from.evals;
    pos = positionAt(line.length);
    cursor = line.length;
    judge = null;
  }
  stopPreview();
  if (k !== "play")
    playOver = "";
  premove = null;
  premoveFrom = -1;
  mode = k;
  engineSide = -1;
  peek = false;
  hints = k !== "analyze" && k !== "learn";
  hintPly = -1;
  retry = null;
  if (k === "play") {
    startClocks();
    hintsLeft = 3;
    gameScored = false;
    if (cursor < line.length) {
      line.length = cursor;
      evals.length = cursor + 1;
    }
    youSide = pos.side;
    engineSide = friend ? -1 : pos.side ^ 1;
    flipped = engineSide === 0;
    engineSince = clock();
    say(`you play ${pos.side ? "black" : "white"} against the ${STRENGTHS[strength].name} engine`, 4);
  } else if (k === "guess") {
    if (line.length < 4) {
      mode = "analyze";
      hints = false;
      say("paste a game first (PGN), then guess its moves", 5);
      return;
    }
    const side = flipped ? 1 : 0;
    guess = { line: line.slice(), evals: evals.slice(), cursor, side, hits: 0, tries: 0, alsoGood: 0, reply: clock() };
    evals = guess.evals;
    line = [];
    cursor = 0;
    pos = new Position(startFen);
    say(`guess ${side ? "black" : "white"}'s moves. flip to switch sides`, 4);
  } else if (k === "openings") {
    const pool = mineOnly && repertoire.size ? [...repertoire] : BOOK.map((_, n) => n), i = pool[Math.floor(Math.random() * pool.length)];
    book = { i, line: BOOK[i][1].split(" "), side: Math.random() < 0.5 ? 0 : 1, misses: 0, reply: clock(), study: !bookSeen.has(i) };
    bookSeen.add(i);
    reset();
    flipped = book.side === 1;
    say(`${BOOK[i][0]}: ${book.study ? "study it: follow the arrows" : `recall ${book.side ? "black" : "white"}'s book moves`}`, 5);
  } else if (k === "vision")
    startVision(vision?.kind || "find");
  else if (k === "basics")
    openBasics(basics ? basics.lv : 0);
  else if (k === "mates")
    openLesson(mateAt);
  else if (k === "tactics")
    startTactics(tactic?.kind || "theme");
  else if (k === "setup") {
    setup = { b: Array.from(pos.b), side: pos.side, brush: 1 };
    say("pick a piece below, tap squares to place it. tap it again to clear", 5);
  } else if (k === "judge") {
    judge = { hits: 0, tries: 0, from: { line: line.slice(), evals: evals.slice(), startFen }, next: 0 };
    nextJudge();
  } else if (k === "learn") {
    hints = false;
  } else if (k === "lessons")
    openLesson(lesson);
  else if (k === "blind")
    say("pieces hidden. type moves or tap squares. peek if lost", 4);
  else if (k === "endgame") {
    if (drill < 0)
      drill = 0;
    startDrill(drill);
  } else if (k === "puzzles") {
    findPuzzles();
    if (puzzles.length)
      openPuzzle(0);
    else
      say("no slips in this game yet. play or paste one", 5);
  }
}
function setupFen() {
  const b = setup.b, rows = [];
  for (let r = 7;r >= 0; r--) {
    let row = "", e = 0;
    for (let f = 0;f < 8; f++) {
      const v = b[r * 16 + f];
      if (!v) {
        e++;
        continue;
      }
      if (e) {
        row += e;
        e = 0;
      }
      const c = " pnbrqk"[v & 7];
      row += v & 8 ? c : c.toUpperCase();
    }
    if (e)
      row += e;
    rows.push(row);
  }
  let castle = "";
  if (b[4] === 6) {
    if (b[7] === 4)
      castle += "K";
    if (b[0] === 4)
      castle += "Q";
  }
  if (b[116] === 14) {
    if (b[119] === 12)
      castle += "k";
    if (b[112] === 12)
      castle += "q";
  }
  return `${rows.join("/")} ${setup.side ? "b" : "w"} ${castle || "-"} - 0 1`;
}
function tickClock() {
  if (online)
    return;
  if (mode !== "play" || !clocks || clocks.flag)
    return;
  const now = clock(), dt = (now - clocks.last) / 1000;
  clocks.last = now;
  if (ended() || cursor !== line.length || line.length < 1)
    return;
  clocks.t[pos.side] -= dt;
  if (pos.side !== engineSide && clocks.t[pos.side] < 10 && Math.floor(clocks.t[pos.side]) !== lowTick) {
    lowTick = Math.floor(clocks.t[pos.side]);
    play(SFX_TICK, 0.35);
  }
  if (clocks.t[pos.side] <= 0) {
    clocks.t[pos.side] = 0;
    clocks.flag = true;
    play(SFX_END, 0.7);
    playOver = `${pos.side ? "black" : "white"} ran out of time: ${pos.side ? "white" : "black"} wins`;
    say(playOver, 8);
  }
}
const fanOf = (pl) => pl ? [...having("fan")].find((t) => t.player === pl) : null;
const ratingOf = (pl) => fanOf(pl)?.fan?.rating || 1500;
function rate(oppPl, score, oppAtStart) {
  const f = fanOf(me);
  if (!f)
    return 0;
  const r = f.fan.rating || 1500, o = oppAtStart || ratingOf(oppPl), k = (f.fan.games || 0) < 10 ? 40 : 24;
  const d = Math.round(k * (score - 1 / (1 + Math.pow(10, (o - r) / 400))));
  f.fan.rating = Math.max(100, r + d);
  f.fan.games = (f.fan.games || 0) + 1;
  return d;
}
function earn(k) {
  const bit = TROPHY_BITS[k];
  for (const t of having("fan"))
    if (t.player === me && !(t.fan.earned & bit))
      t.fan.earned = t.fan.earned | bit;
}
const TROPHY_BITS = { first_win: 1, strong_win: 2, puzzles_25: 4, rush_20: 8, pieces: 16, online_win: 32 };
function moment(title, before, after) {
  try {
    page.moment(title, before, after);
  } catch (e) {}
}
function rushOver(n) {
  const rec = n > tacBest.rush;
  tacBest.rush = Math.max(tacBest.rush, n);
  if (n >= 20)
    earn("rush_20");
  if (rec && n >= 8)
    moment(`${n} in puzzle rush`, 12, 3);
}
function startClocks() {
  const c = CLOCKS[clockAt];
  clocks = c ? { t: [c[0], c[0]], inc: c[1], last: clock(), flag: false } : null;
}
const mmss = (t) => t < 10 ? `0:0${Math.floor(t)}.${Math.floor(t * 10 % 10)}` : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
function countPlay() {
  if (mode !== "play")
    return;
  let best = 0, n = 0;
  const side0 = new Position(startFen).side;
  for (let i = 0;i < line.length; i++) {
    if ((side0 + i) % 2 === engineSide)
      continue;
    const g = grade(i).g;
    if (g === GRADES.pending)
      continue;
    n++;
    if (isGood(g))
      best++;
  }
  stats.best = Math.max(stats.best, best);
  stats.played = Math.max(stats.played, n);
}
function nextJudge() {
  const g = judge.from;
  if (g.line.length > 8 && Math.random() < 0.6) {
    startFen = g.startFen;
    line = g.line.slice();
    evals = g.evals.slice();
    const k = 6 + Math.floor(Math.random() * (g.line.length - 6));
    line.length = k;
    evals.length = k + 1;
    pos = positionAt(k);
    cursor = k;
  } else {
    const bk = BOOK[Math.floor(Math.random() * BOOK.length)][1].split(" ");
    reset();
    for (const sn of bk) {
      const m = pos.parse(sn);
      if (!m)
        break;
      line.push({ m, san: pos.san(m) });
      pos.make(m);
    }
    cursor = line.length;
  }
  hints = true;
  hintPly = -1;
  marks = [];
  judge.pending = null;
  say("who stands better? answer, then the engine shows its eval", 4);
}
function judgeAnswer(k) {
  const e = evals[cursor];
  if (!e || e.depth < 6 || !e.lines.length) {
    judge.pending = k;
    say("your call is in. the engine is checking…", 3);
    return;
  }
  judge.pending = null;
  const w = whiteScore(cursor, e.lines[0].score), truth = w > 70 ? "jw" : w < -70 ? "jb" : "je";
  judge.tries++;
  stats.judge[1]++;
  if (truth === k) {
    judge.hits++;
    stats.judge[0]++;
    play(SFX_END, 0.5);
    say(`right: ${scoreText(w)}`, 3);
  } else {
    play(SFX_CHECK, 0.5);
    say(`the engine says ${scoreText(w)}: ${truth === "jw" ? "white" : truth === "jb" ? "black" : "nobody"} is better`, 4);
  }
  hintPly = cursor;
  judge.next = clock() + 2500;
}
function pickTarget() {
  let t;
  do {
    t = Math.floor(Math.random() * 8) * 16 + Math.floor(Math.random() * 8);
  } while (t === vision.target);
  vision.target = t;
}
function threatWork() {
  if (!threats || mode !== "analyze" || pos.inCheck() || pos.outcome()) {
    threatMove = 0;
    return;
  }
  const k = pos.fen();
  if (k !== threatKey) {
    threatKey = k;
    threatMove = 0;
    const p = pos.clone();
    p.nullMove();
    try {
      threatSearch.start(new Position(p.fen()), 1, 6);
    } catch (e) {
      threatSearch.done = true;
    }
  }
  if (!threatSearch.done && threatSearch.think(2)) {
    const l = threatSearch.result.lines[0];
    if (l)
      threatMove = l.move;
  }
}
function bookMoves() {
  if (mode !== "openings" || !book || cursor !== line.length || pos.side === book.side || clock() - book.reply < 600)
    return;
  const san = book.line[cursor];
  if (!san)
    return;
  const m = pos.parse(san);
  if (m) {
    playMove(m);
    book.reply = clock();
  }
}
function startDrill(i) {
  drill = i;
  const d = DRILLS[i];
  reset(d.fen);
  hints = true;
  hintPly = -1;
  engineSide = pos.side ^ 1;
  flipped = pos.side === 1;
  engineSince = clock();
  say(d.goal, 5);
}
function findPuzzles() {
  puzzles = [];
  for (let i = 0;i < line.length; i++) {
    const g = grade(i).g;
    if (isSlip(g))
      puzzles.push(i);
  }
}
function openPuzzle(k) {
  puzzleAt = k;
  const i = puzzles[k];
  if (retry) {
    line = retry.line;
    evals = retry.evals;
  }
  retry = { ply: i, line: line.slice(), evals: evals.slice(), cursor: line.length, tries: 0, hints: true, hintPly: -1 };
  pos = positionAt(i);
  cursor = i;
  selected = -1;
  hints = true;
  hintPly = -1;
  flipped = pos.side === 1;
  say(`puzzle ${k + 1} of ${puzzles.length}: ${pos.side ? "black" : "white"} to find the best move`, 4);
}
function startPreview() {
  const l = evals[cursor]?.lines[0];
  if (!l || ended())
    return;
  preview = { line: line.slice(), evals: evals.slice(), cursor, branches: branches.slice(), pv: l.pv.slice(0, 8), i: 0, next: clock() + 300 };
}
function stopPreview() {
  if (!preview)
    return;
  line = preview.line;
  evals = preview.evals;
  branches = preview.branches;
  const c = preview.cursor;
  preview = null;
  pos = positionAt(c);
  cursor = c;
  selected = -1;
}
function previewStep() {
  if (!preview || clock() < preview.next || preview.i >= preview.pv.length)
    return;
  let m = 0;
  try {
    m = pos.parse(preview.pv[preview.i++]);
  } catch (e) {}
  if (!m) {
    preview.i = preview.pv.length;
    return;
  }
  playMove(m);
  preview.next = clock() + 750;
  if (preview.i >= preview.pv.length)
    say("that's the engine's line. press back to the game", 5);
}
function switchBranch(b) {
  const mine = { ply: b.ply, tail: line.slice(b.ply), evals: evals.slice(b.ply + 1) };
  line = line.slice(0, b.ply).concat(b.tail);
  evals = evals.slice(0, b.ply + 1).concat(b.evals);
  branches = branches.filter((x) => x !== b);
  if (mine.tail.length)
    branches.push(mine);
  pos = positionAt(b.ply + 1);
  cursor = b.ply + 1;
  selected = -1;
  play(SFX_TICK, 0.4);
}
function keyMoments() {
  const out = [];
  for (let i = 0;i < line.length; i++) {
    const g = grade(i).g, a = whiteAt(i), b = whiteAt(i + 1);
    const swing = a !== null && b !== null ? Math.abs(winPct(capped(a)) - winPct(capped(b))) : 0;
    if (isSlip(g) || g === GRADES.brilliant || g === GRADES.great || swing >= 15)
      out.push(i);
  }
  return out;
}
const ELO = [[40, 250], [50, 400], [60, 700], [70, 1000], [80, 1400], [85, 1700], [90, 2000], [95, 2400], [98, 2700], [100, 2900]];
function eloOf(acc) {
  for (let k = 1;k < ELO.length; k++)
    if (acc <= ELO[k][0]) {
      const [a0, e0] = ELO[k - 1], [a1, e1] = ELO[k], t = Math.max(0, (acc - a0) / (a1 - a0));
      return Math.round((e0 + (e1 - e0) * t) / 50) * 50;
    }
  return 2900;
}
function phaseOf(i) {
  const mv = line[i];
  if (mv._ph !== undefined)
    return mv._ph;
  if (i < 20)
    return mv._ph = 0;
  const p = positionAt(i);
  let m = 0;
  for (let q = 0;q < 120; q++) {
    if (q & 136) {
      q += 7;
      continue;
    }
    const t = p.b[q] & 7;
    if (t >= 2 && t <= 5)
      m += PV[t];
  }
  return mv._ph = m <= 26 ? 2 : 1;
}
function slipKind(i) {
  const mv = line[i];
  if (mv._kind)
    return mv._kind;
  const g = grade(i);
  if (!g.best)
    return "";
  const p = positionAt(i + 1), mover = p.side ^ 1;
  if (hanging(p).some((q) => p.b[q] >> 3 === mover && (p.b[q] & 7) > 1))
    return mv._kind = "left a piece hanging";
  if (/[x+#]/.test(g.best.san || ""))
    return mv._kind = "missed a tactic";
  return mv._kind = "drifted in a quiet position";
}
const BASICS = [
  { t: 4, name: "rook", at: "a1", stars: ["a5", "e5", "e8", "h8"], par: 4, tip: "the rook moves in straight lines, as far as it likes, along ranks and files." },
  { t: 3, name: "bishop", at: "c1", stars: ["e3", "b6", "d8", "h4"], par: 4, tip: "the bishop moves diagonally, any distance. it stays on its own colour forever." },
  { t: 5, name: "queen", at: "d1", stars: ["d6", "g3", "b3", "g8"], par: 4, tip: "the queen moves like a rook and a bishop together: the strongest piece." },
  { t: 2, name: "knight", at: "b1", stars: ["c3", "e4", "f6", "h7"], par: 4, tip: "the knight jumps in an L: two squares one way, one to the side. it hops over anything." },
  { t: 6, name: "king", at: "e1", stars: ["e2", "f3", "g4", "h5"], par: 4, tip: "the king steps one square any way. he must never be left in check." },
  { t: 1, name: "pawn", at: "e2", stars: ["e4", "e5", "e6", "e8"], par: 5, tip: "the pawn walks straight ahead, two squares on its first move, and captures diagonally. on the last rank it becomes a queen." }
];
const STEPS = { 2: [33, 31, 18, 14, -33, -31, -18, -14], 3: [17, 15, -17, -15], 4: [1, -1, 16, -16], 5: [1, -1, 16, -16, 17, 15, -17, -15], 6: [1, -1, 16, -16, 17, 15, -17, -15] };
function freeTargets(t, sq) {
  const out = [];
  if (t === 1) {
    if (!(sq + 16 & 136))
      out.push(sq + 16);
    if (sq >> 4 === 1)
      out.push(sq + 32);
    return out;
  }
  for (const d of STEPS[t]) {
    let q = sq + d;
    while (!(q & 136)) {
      out.push(q);
      if (t === 2 || t === 6)
        break;
      q += d;
    }
  }
  return out;
}
function knightDist(a, b) {
  const seen = new Map([[a, 0]]), todo = [a];
  while (todo.length) {
    const q = todo.shift();
    if (q === b)
      return seen.get(q);
    for (const n of freeTargets(2, q))
      if (!seen.has(n)) {
        seen.set(n, seen.get(q) + 1);
        todo.push(n);
      }
  }
  return 0;
}
function openBasics(lv) {
  reset("4k3/8/8/8/8/8/8/4K3 w - - 0 1");
  hints = true;
  flipped = false;
  selected = -1;
  if (lv >= BASICS.length) {
    let a, b;
    do {
      a = Math.floor(Math.random() * 8) * 16 + Math.floor(Math.random() * 8);
      b = Math.floor(Math.random() * 8) * 16 + Math.floor(Math.random() * 8);
    } while (knightDist(a, b) < 3);
    basics = { lv: BASICS.length, t: 2, name: "knight", at: a, stars: new Set([b]), moves: 0, par: knightDist(a, b), route: true, done: false };
    say(`knight route: ${sqName(a)} to ${sqName(b)} in ${knightDist(a, b)} moves`, 5);
    return;
  }
  const B = BASICS[lv];
  basics = { lv, t: B.t, name: B.name, at: sqOf(B.at), stars: new Set(B.stars.map(sqOf)), moves: 0, par: B.par, route: false, done: false };
  say(B.tip, 6);
}
function basicsTap(s) {
  const b = basics;
  if (!b || b.done || s < 0)
    return;
  if (!freeTargets(b.t, b.at).includes(s)) {
    if (s !== b.at)
      play(SFX_CHECK, 0.3);
    return;
  }
  b.at = s;
  b.moves++;
  if (b.stars.delete(s))
    play(SFX_TAKE, 0.6);
  else
    play(SFX_MOVE, 0.8);
  if (b.t === 1 && s >> 4 === 7) {
    b.t = 5;
    say("the pawn reached the last rank: it's a queen now", 4);
  }
  if (!b.stars.size) {
    b.done = true;
    play(SFX_END, 0.6);
    if (!b.route) {
      stats.basics.add(b.lv);
      if (stats.basics.size >= 6)
        earn("pieces");
    } else
      stats.basics.add("route" + stats.basics.size);
    say(`done in ${b.moves} moves${b.moves <= b.par ? ": perfect" : ` (best is ${b.par})`}`, 5);
  }
}
function startVision(kind) {
  const best = vision?.best || {};
  vision = { kind, target: -1, hits: 0, misses: 0, ends: clock() + (kind === "hanging" ? 60000 : 30000), best, running: true, choices: [], found: new Set, h: null };
  if (kind === "hanging")
    nextHanging();
  else {
    reset();
    pickTarget();
  }
  say(kind === "find" ? "tap the named square. 30 seconds" : kind === "name" ? "name the lit square. 30 seconds" : "tap every piece that's attacked and not defended. 60 seconds", 4);
}
function nextHanging() {
  const h = HANGING[Math.floor(Math.random() * HANGING.length)];
  reset(h[0]);
  vision.h = h[1];
  vision.found = new Set;
  flipped = false;
}
const TAC_THEMES = [["mixed", "mixed"], ["mate1", "mate in 1"], ["mate2", "mate in 2"], ["fork", "forks"], ["material", "win material"]];
const TAC_BASE = { mate1: 900, mate2: 1500, fork: 1350, material: 1250 };
function tacPool(theme) {
  const out = [];
  for (const [t, list] of Object.entries(TACTICS))
    if (theme === "mixed" || theme === t)
      list.forEach(([fen, san], k) => out.push({ t, k, fen, san, r: TAC_BASE[t] + k * 37 % 300 - 150 }));
  return out;
}
function startTactics(kind, theme = tactic?.theme || "mixed") {
  tactic = { kind, theme, strikes: 0, solved: 0, done: 0, ends: kind === "rush" ? clock() + 180000 : 0, over: false, p: null, step: 0, failed: false, next: 0 };
  const all = tacPool(kind === "theme" ? theme : "mixed");
  if (kind === "daily")
    tactic.queue = [all[Math.floor(Date.now() / 86400000) % all.length]];
  else if (kind === "theme") {
    tactic.queue = all.sort((a, b) => Math.abs(a.r - tacRating) - Math.abs(b.r - tacRating) + (Math.random() - 0.5) * 300);
  } else
    tactic.queue = all.sort((a, b) => a.r - b.r + (Math.random() - 0.5) * 120);
  nextTactic();
}
function nextTactic() {
  const t = tactic;
  let p = null;
  const due = t.kind === "theme" ? tacAgain.findIndex((a) => a.due <= tacSeen) : -1;
  if (due >= 0) {
    p = tacAgain.splice(due, 1)[0].p;
    say("one you missed earlier, back again", 3);
  }
  if (!p)
    p = t.queue.shift();
  if (!p) {
    t.over = true;
    return;
  }
  t.p = p;
  t.step = 0;
  t.failed = false;
  tacSeen++;
  reset(p.fen);
  flipped = pos.side === 1;
  t.side = pos.side;
  hints = true;
  hintPly = -1;
  nudgePly = -1;
}
function tacticResult(ok, mine) {
  const t = tactic, p = t.p, exp = 1 / (1 + 10 ** ((p.r - tacRating) / 400));
  engineSide = -1;
  t.done++;
  if (ok) {
    if (!t.failed) {
      tacRating = Math.round(tacRating + 32 * (1 - exp));
      t.solved++;
      stats.tactics++;
      if (stats.tactics >= 25)
        earn("puzzles_25");
    } else
      tacAgain.push({ p, due: tacSeen + 3 });
    play(SFX_END, 0.6);
    say(t.failed ? "solved, with help. it'll come back later" : `solved! rating ${tacRating}`, 3);
  } else {
    t.failed = true;
    tacRating = Math.round(tacRating - 32 * exp);
    tacAgain.push({ p, due: tacSeen + 3 });
    play(SFX_CHECK, 0.6);
    say(`${mine} isn't it. the answer was ${p.san}`, 4);
    if (t.kind === "rush")
      t.strikes++;
  }
  if (t.kind === "streak" && !ok) {
    t.over = true;
    tacBest.streak = Math.max(tacBest.streak, t.solved);
    return;
  }
  if (t.kind === "rush" && t.strikes >= 3) {
    t.over = true;
    rushOver(t.solved);
    return;
  }
  if (t.kind === "daily") {
    t.over = true;
    return;
  }
  t.next = clock() + (ok ? 1000 : 2200);
}
function pgn() {
  const head = startFen === START ? "" : `[SetUp "1"]
[FEN "${startFen}"]

`;
  const p = new Position(startFen);
  let n = p.full, out = "", white = p.side === 0;
  line.forEach((e, i) => {
    if (white)
      out += `${n}. `;
    else if (i === 0)
      out += `${n}... `;
    out += e.san + (e.nag || "") + " " + (e.note ? `{${e.note.replace(/[{}]/g, "")}} ` : "");
    if (!white)
      n++;
    white = !white;
  });
  return head + out.trim();
}
const copy = (text, what) => {
  try {
    navigator.clipboard.writeText(text);
    say(what + " copied");
  } catch (e) {
    say("the clipboard said no");
  }
};
const DEEP_MS = 20000, GRADE_DEPTH = 9, MOVE_MS = 1500;
function engineWork() {
  const end = pos.outcome();
  let target = cursor;
  const here = evals[cursor];
  if (end || here && here.done) {
    target = -1;
    for (let i = 0;i <= line.length; i++) {
      const e = evals[i];
      if (!(e && (e.done || e.depth >= GRADE_DEPTH))) {
        if (i > 0 && line[i - 1].end)
          continue;
        target = i;
        break;
      }
    }
  }
  if (target < 0)
    return;
  const p = target === cursor ? pos : positionAt(target), key = p.fen() + "|" + multi;
  if (job.ply !== target || job.key !== key) {
    job = { ply: target, key, began: clock(), current: target === cursor };
    searcher.start(p, target === cursor ? multi : 1, target === cursor ? 40 : GRADE_DEPTH);
    if (searcher.done) {
      evals[target] = { lines: [], depth: 99, nodes: 0, done: true };
      return;
    }
  }
  if (searcher.think(target === cursor ? 5 : 3)) {
    const r = searcher.result, e = evals[target];
    if (!e || r.depth >= e.depth) {
      const sp = searcher.pos;
      evals[target] = { depth: r.depth, nodes: r.nodes, ms: r.ms, done: false, lines: r.lines.map((l) => {
        const sans = [];
        let k = 0;
        for (const m of l.pv) {
          const legal = sp.legal();
          if (!legal.includes(m))
            break;
          sans.push(sp.san(m, legal));
          sp.make(m);
          k++;
        }
        while (k--)
          sp.unmake();
        return { score: l.score, move: l.move, san: sans[0], pv: sans };
      }) };
    }
  }
  const e = evals[target];
  if (e && (searcher.done || (job.current ? clock() - job.began > DEEP_MS : searcher.result.depth >= GRADE_DEPTH)))
    e.done = true;
}
function guessMoves() {
  if (mode !== "guess" || !guess || cursor !== line.length || cursor >= guess.line.length || pos.side === guess.side || clock() - guess.reply < 700)
    return;
  playMove(guess.line[cursor].m);
  guess.reply = clock();
}
function engineMoves() {
  if (engineSide !== pos.side || cursor !== line.length || ended() || promo)
    return;
  const e = evals[cursor];
  if (!e || !e.lines.length)
    return;
  const waited = clock() - engineSince, st = mode === "analyze" || mode === "tactics" ? STRENGTHS[5] : STRENGTHS[strength];
  const ready = st.depth < 99 ? e.depth >= st.depth && waited > 700 : waited > MOVE_MS && e.depth >= 4 || e.depth >= 14 && waited > 400 || Math.abs(e.lines[0].score) > MATE - 300 && waited > 500;
  if (!ready)
    return;
  let ok = e.lines.filter((l) => e.lines[0].score - l.score <= st.slack);
  if (mode === "play" && persona === 1) {
    const sharp = ok.filter((l) => /[x+#]/.test(l.san || ""));
    if (sharp.length)
      ok = sharp;
  }
  if (mode === "play" && persona === 2)
    ok = ok.slice(0, 1);
  playMove(ok[Math.floor(Math.random() * ok.length)].move);
}
const capped = (s) => Math.abs(s) > MATE - 300 ? Math.sign(s) * (1500 - (MATE - Math.abs(s))) : Math.max(-1200, Math.min(1200, s));
const GRADES = {
  best: { word: "best", color: INK, diamond: `background:${INK}; border:1.5px solid ${INK};` },
  good: { word: "good", color: BROWN, diamond: `background:${TURMERIC}; border:1.5px solid ${BROWN};` },
  inaccuracy: { word: "inaccuracy", color: "#a87708", diamond: `background:transparent; border:1.8px solid ${TURMERIC};` },
  mistake: { word: "mistake", color: ORANGE, diamond: `background:transparent; border:1.8px solid ${PENCIL};` },
  blunder: { word: "blunder", color: PENCIL, diamond: `background:${PENCIL}; border:1.5px solid ${PENCIL};` },
  brilliant: { word: "brilliant", color: "#17808a", diamond: `background:#17808a; border:1.5px solid #0f5d64;` },
  great: { word: "great", color: "#3a6ea5", diamond: `background:#3a6ea5; border:1.5px solid #2a5280;` },
  book: { word: "book", color: BROWN, diamond: `background:#c4ad90; border:1.5px solid ${BROWN};` },
  miss: { word: "miss", color: ORANGE, diamond: `background:${ORANGE}; border:1.5px solid ${PENCIL};` },
  pending: { word: "…", color: INK_SOFT, diamond: `background:transparent; border:1px dashed ${INK_SOFT};` }
};
const isSlip = (g) => g === GRADES.mistake || g === GRADES.blunder || g === GRADES.miss;
const isGood = (g) => g === GRADES.best || g === GRADES.great || g === GRADES.brilliant || g === GRADES.book;
function grade(i) {
  const mv = line[i];
  if (!mv)
    return { g: GRADES.pending };
  const e0 = evals[i], e1 = evals[i + 1], prev = i > 0 ? grade(i - 1).g.word : "";
  const k = `${startFen}|${e0?.depth}|${e0?.lines.length}|${e1?.depth}|${prev}`;
  if (mv._gk === k)
    return mv._g;
  const r = gradeRaw(i);
  if (r.g !== GRADES.pending) {
    if ((r.g === GRADES.best || r.g === GRADES.good) && startFen === START && i < 24) {
      const sans = line.slice(0, i + 1).map((l) => l.san);
      if (BOOK.some(([, b]) => {
        const w = b.split(" ");
        return w.length > i && sans.every((x, n) => w[n] === x);
      }))
        r.g = GRADES.book;
    }
    if (r.g === GRADES.best) {
      const p = positionAt(i), from = mFrom(mv.m), to = mTo(mv.m), v = PV[p.b[from] & 7], c = PV[p.b[to] & 7] || 0, me = p.side;
      p.make(mv.m);
      const sac = v >= 3 && v > c + 1 && p.attacked(to, me ^ 1) && (!p.attacked(to, me) || v > c + 2);
      if (sac && capped(r.best.score) > -100)
        r.g = GRADES.brilliant;
      else if (e0.lines[1] && capped(r.best.score) - capped(e0.lines[1].score) >= 150 && capped(r.best.score) < 600)
        r.g = GRADES.great;
    }
    if (i > 0 && (prev === "mistake" || prev === "blunder") && (r.g === GRADES.inaccuracy || r.g === GRADES.mistake))
      r.g = GRADES.miss;
  }
  mv._gk = k;
  mv._g = r;
  return r;
}
function gradeRaw(i) {
  const e0 = evals[i], mv = line[i];
  if (!e0 || e0.depth < 4 || !e0.lines.length)
    return { g: GRADES.pending };
  const best = e0.lines[0];
  let played = null;
  const own = e0.lines.find((l) => l.move === mv.m);
  if (own)
    played = own.score;
  else if (mv.end)
    played = /checkmate/.test(mv.end) ? MATE - 1 : 0;
  else {
    const e1 = evals[i + 1];
    if (e1 && e1.depth >= 4 && e1.lines.length)
      played = -e1.lines[0].score;
  }
  if (played === null)
    return { g: GRADES.pending, best };
  const loss = best.move === mv.m ? 0 : capped(best.score) - capped(played);
  const g = loss <= 15 ? GRADES.best : loss <= 50 ? GRADES.good : loss <= 120 ? GRADES.inaccuracy : loss <= 250 ? GRADES.mistake : GRADES.blunder;
  return { g, loss, best, played };
}
const NAMES = ["", "pawn", "knight", "bishop", "rook", "queen", "king"];
const isMate = (sc) => Math.abs(sc) > MATE - 300;
const mateIn = (sc) => Math.ceil((MATE - Math.abs(sc)) / 2);
function taken(p, san, legal) {
  const m = p.parse(san);
  if (!m)
    return null;
  const v = p.b[mTo(m)];
  if (v)
    return NAMES[v & 7];
  return /x/.test(san) ? "pawn" : null;
}
function explain(i) {
  const gr = grade(i);
  if (gr.g === GRADES.pending || !gr.best)
    return "";
  const mv = line[i], after = evals[i + 1], parts = gr.g === GRADES.miss ? ["they had slipped and this let it go"] : [];
  if (gr.g === GRADES.book)
    return "a book move: opening theory.";
  if (gr.g === GRADES.brilliant)
    return "brilliant: it gives material away, and the engine says it works.";
  if (gr.g === GRADES.great)
    return "great: the only move here that keeps it. the rest were much worse.";
  if (gr.g === GRADES.best) {
    if (/#/.test(mv.san))
      return "checkmate. clean finish.";
    if (isMate(gr.best.score) && gr.best.score > 0)
      return `on the way to mate in ${mateIn(gr.best.score)}. keep pressing.`;
    const p = positionAt(i), t = /x/.test(mv.san) ? taken(p, mv.san) : null;
    return t ? `wins the ${t}. the engine agrees.` : "the engine's own pick. nothing better here.";
  }
  const rep = after?.lines?.[0];
  if (rep && isMate(rep.score) && rep.score > 0)
    parts.push(`this allows mate in ${mateIn(rep.score)}: ${rep.pv.slice(0, 3).join(" ")}`);
  else if (rep?.san) {
    const p = positionAt(i + 1), t = /x/.test(rep.san) ? taken(p, rep.san) : null;
    parts.push(t ? `it lets ${rep.san} take your ${t}` : `the reply ${rep.san} punishes it`);
  }
  const b = gr.best, p0 = positionAt(i), bt = /x/.test(b.san) ? taken(p0, b.san) : null;
  if (isMate(b.score) && b.score > 0)
    parts.push(`${b.san} mated in ${mateIn(b.score)}`);
  else if (bt)
    parts.push(`${b.san} won the ${bt}`);
  else if (/\+/.test(b.san))
    parts.push(`${b.san} with check was stronger`);
  else
    parts.push(`${b.pv.slice(0, 3).join(" ")} kept it`);
  return parts.join("; ") + ".";
}
const LINGO = {
  checkmate: "the king is in check and has no way out. game over.",
  "double check": "two pieces give check at once. only a king move answers it.",
  "discovered check": "a piece steps aside and the one behind it gives check.",
  castling: "the king steps two squares toward a rook, which hops over it. safety and a rook in play, in one move.",
  "en passant": "a pawn that jumped two squares past an enemy pawn can be taken as if it moved one.",
  promotion: "a pawn reaching the last rank becomes a queen, rook, bishop or knight.",
  underpromotion: "promoting to something other than a queen, usually to dodge stalemate or to fork.",
  fork: "one piece attacks two at once. only one can be saved.",
  pin: "a piece can't move without exposing something more valuable behind it.",
  "absolute pin": "the piece behind is the king, so the pinned piece can't legally move at all.",
  skewer: "a pin backwards: the valuable piece in front must move, and the one behind falls.",
  fianchetto: "a bishop on the long diagonal from b2, g2, b7 or g7, behind a pawn pushed one square.",
  trade: "taking a piece that can take back the same value. the material stays level.",
  "free piece": "a capture of something nothing defended. pure profit.",
  developing: "bringing a knight or bishop off the back rank so it joins the game.",
  "taking the center": "a pawn on d4, e4, d5 or e5: the middle squares control the board.",
  "passed pawn": "no enemy pawn can stop it on its file or the files beside. push it.",
  "open file": "a rook on a file with no pawns on it, free to run its length.",
  outpost: "a knight deep in enemy land, guarded by a pawn and safe from theirs.",
  check: "an attack on the king. it must be answered at once."
};
const lingoSeen = new Set;
const wordsMet = new Set;
let wordsNew = "", wordsNewAt = -9;
storage.read("words").then((v) => {
  try {
    for (const w of JSON.parse(v || "[]"))
      if (LINGO[w])
        wordsMet.add(w);
  } catch (e) {}
}).catch(() => {});
function meetWord(w) {
  if (wordsMet.has(w))
    return;
  wordsMet.add(w);
  wordsNew = w;
  wordsNewAt = clock();
  storage.write("words", JSON.stringify([...wordsMet])).catch?.(() => {});
}
function wordsPage(x, y, w, h, small) {
  const ks = Object.keys(LINGO), cols = w > 520 ? 2 : 1, per = Math.ceil(ks.length / cols), cw = (w - (cols - 1) * 14) / cols, rh = Math.max(small ? 30 : 24, Math.min(54, h / per));
  ks.forEach((k, i) => {
    const c = Math.floor(i / per), rx = x + c * (cw + 14), ry = y + i % per * rh, met = wordsMet.has(k), fresh = k === wordsNew && clock() - wordsNewAt < 6, two = rh >= 40;
    box("wd" + i, `${at(rx, ry, cw, rh)} border-bottom:1px solid ${RULE}; background:${fresh ? "rgba(27,120,208,.10)" : "transparent"}; transition:background 1s; pointer-events:none;`);
    box("wdN" + i, `${at(rx + 4, ry + (two ? 4 : 0), two ? cw - 8 : 150, two ? 18 : rh)} display:flex; align-items:center; gap:6px; font:600 ${small ? 11 : 12}px ${SANS}; text-transform:uppercase; letter-spacing:.06em; color:${met ? PLUM : "#b9b4ac"}; white-space:nowrap; pointer-events:none;`, (met ? "● " : "○ ") + k);
    box("wdD" + i, `${at(two ? rx + 4 : rx + 154, two ? ry + 22 : ry, two ? cw - 8 : cw - 158, two ? rh - 24 : rh)} display:flex; align-items:${two ? "flex-start" : "center"}; font:${met ? "" : "italic "}${small ? 11.5 : 12.5}px ${met ? SANS : SANS_ITALIC}; line-height:1.3; color:${met ? BROWN : "#b9b4ac"}; overflow:hidden; ${two ? "" : "white-space:nowrap; text-overflow:ellipsis;"} pointer-events:none;`, LINGO[k]);
    tip(rx, ry, cw, rh, `${k}: ${LINGO[k]}`);
  });
}
function attacksFrom(b, sq) {
  const v = b[sq], t = v & 7, side = v >> 3, out = [];
  const step = (ds, slide) => {
    for (const d of ds) {
      let s = sq + d;
      while (!(s & 136)) {
        out.push(s);
        if (!slide || b[s])
          break;
        s += d;
      }
    }
  };
  if (t === 1)
    for (const d of side ? [-15, -17] : [15, 17]) {
      const s = sq + d;
      if (!(s & 136))
        out.push(s);
    }
  if (t === 2)
    step([33, 31, 18, 14, -33, -31, -18, -14], false);
  if (t === 3 || t === 5)
    step([17, 15, -17, -15], true);
  if (t === 4 || t === 5)
    step([1, -1, 16, -16], true);
  if (t === 6)
    step([1, -1, 16, -16, 17, 15, -17, -15], false);
  return out;
}
function lingoOf(i) {
  const mv = line[i];
  if (!mv)
    return null;
  if (mv.lingo !== undefined)
    return mv.lingo;
  const before = positionAt(i), m = mv.m, f = mFrom(m), t = mTo(m), fl = m >> 17 & 15, piece = before.b[f], type = piece & 7, us = piece >> 3, them = us ^ 1;
  const cap = before.b[t], after = positionAt(i + 1), b = after.b, ksq = after.king[them], rank = (s) => s >> 4, file = (s) => s & 7;
  const hits = attacksFrom(b, t), V = [0, 1, 3, 3, 5, 9, 100];
  const defended = (sq) => after.attacked(sq, them), guarded = (sq) => {
    const keep = b[sq];
    b[sq] = 0;
    const g = after.attacked(sq, them);
    b[sq] = keep;
    return g;
  };
  let word = null;
  const checkers = [];
  for (let s = 0;s < 120; s++) {
    if (s & 136) {
      s += 7;
      continue;
    }
    if (b[s] && b[s] >> 3 === us && attacksFrom(b, s).includes(ksq))
      checkers.push(s);
  }
  if (/#/.test(mv.san))
    word = "checkmate";
  else if (checkers.length > 1)
    word = "double check";
  else if (checkers.length === 1 && checkers[0] !== t)
    word = "discovered check";
  else if (fl & 4)
    word = "castling";
  else if (fl & 2)
    word = "en passant";
  else if (mPromo(m))
    word = mPromo(m) === 5 ? "promotion" : "underpromotion";
  if (!word && type !== 6) {
    const tg = hits.filter((s) => b[s] && b[s] >> 3 === them && ((b[s] & 7) === 6 || V[b[s] & 7] > V[type] || !guarded(s)) && (b[s] & 7) !== 1);
    if (tg.length >= 2 && !(defended(t) && !after.attacked(t, us) && V[type] > 1))
      word = "fork";
  }
  if (!word && cap)
    word = (cap & 7) === type || V[cap & 7] === V[type] ? defended(t) ? "trade" : "free piece" : !before.attacked(t, them) ? "free piece" : null;
  if (!word && type >= 3 && type <= 5) {
    const ds = type === 3 ? [17, 15, -17, -15] : type === 4 ? [1, -1, 16, -16] : [17, 15, -17, -15, 1, -1, 16, -16];
    for (const d of ds) {
      let s = t + d, first = -1;
      while (!(s & 136) && !b[s])
        s += d;
      if (s & 136 || b[s] >> 3 !== them)
        continue;
      first = s;
      s += d;
      while (!(s & 136) && !b[s])
        s += d;
      if (s & 136 || b[s] >> 3 !== them)
        continue;
      const a = b[first] & 7, c = b[s] & 7;
      if (c === 6) {
        word = "absolute pin";
        break;
      }
      if (V[c] > V[a] && V[c] > V[type]) {
        word = "pin";
        break;
      }
      if (a === 6 || V[a] > V[c] && V[a] > V[type] && c !== 1) {
        word = "skewer";
        break;
      }
    }
  }
  if (!word && type === 3 && [17, 22, 97, 102].includes(t)) {
    const pawnSq = us ? file(t) === 1 ? 81 : 86 : file(t) === 1 ? 33 : 38;
    if (b[pawnSq] === (1 | us << 3))
      word = "fianchetto";
  }
  if (!word && type === 1) {
    const r = us ? 7 - rank(t) : rank(t);
    if ([51, 52, 67, 68].includes(t) && i < 12)
      word = "taking the center";
    else if (r >= 4) {
      let free = true;
      for (let df = -1;df <= 1 && free; df++) {
        const ff = file(t) + df;
        if (ff < 0 || ff > 7)
          continue;
        for (let rr = rank(t) + (us ? -1 : 1);rr >= 0 && rr <= 7; rr += us ? -1 : 1)
          if (b[rr * 16 + ff] === (1 | them << 3)) {
            free = false;
            break;
          }
      }
      if (free)
        word = "passed pawn";
    }
  }
  if (!word && type === 2) {
    const r = us ? 7 - rank(t) : rank(t), behind = us ? 16 : -16, guard = [t + behind - 1, t + behind + 1].some((s) => !(s & 136) && b[s] === (1 | us << 3));
    let safe = true;
    for (const df of [-1, 1]) {
      const ff = file(t) + df;
      if (ff < 0 || ff > 7)
        continue;
      for (let rr = rank(t) + (us ? -1 : 1);rr >= 0 && rr <= 7; rr += us ? -1 : 1)
        if (b[rr * 16 + ff] === (1 | them << 3))
          safe = false;
    }
    if (r >= 4 && r <= 5 && guard && safe)
      word = "outpost";
  }
  if (!word && type === 4) {
    let open = true;
    for (let rr = 0;rr < 8; rr++)
      if ((b[rr * 16 + file(t)] & 7) === 1)
        open = false;
    if (open && file(f) !== file(t))
      word = "open file";
  }
  if (!word && (type === 2 || type === 3) && rank(f) === (us ? 7 : 0) && i < 20)
    word = "developing";
  if (!word && checkers.length)
    word = "check";
  if (word) {
    mv.lingoFirst = !lingoSeen.has(word);
    lingoSeen.add(word);
    meetWord(word);
  }
  return mv.lingo = word;
}
function hanging(p) {
  const out = [];
  for (let sq = 0;sq < 120; sq++) {
    if (sq & 136) {
      sq += 7;
      continue;
    }
    const v = p.b[sq];
    if (!v || (v & 7) === 6)
      continue;
    const side = v >> 3;
    if (p.attacked(sq, side ^ 1) && !p.attacked(sq, side))
      out.push(sq);
  }
  return out;
}
function openingOf(sans) {
  let best = null, n = 0;
  for (const [name, mv] of BOOK) {
    const b = mv.split(" ");
    let k = 0;
    while (k < b.length && k < sans.length && b[k] === sans[k])
      k++;
    if (k > n && k >= 2) {
      n = k;
      best = name;
    }
  }
  return best;
}
const PV = [0, 1, 3, 3, 5, 9, 0];
function planText(p) {
  const { b, side: me } = p, them = me ^ 1, who = me ? "black" : "white", out = [];
  const mat = [0, 0], minorsHome = [0, 0], pawns = [[], []], queens = [0, 0];
  for (let sq = 0;sq < 120; sq++) {
    if (sq & 136) {
      sq += 7;
      continue;
    }
    const v = b[sq];
    if (!v)
      continue;
    const t = v & 7, c = v >> 3;
    mat[c] += PV[t];
    if (t === 5)
      queens[c]++;
    if ((t === 2 || t === 3) && sq >> 4 === (c ? 7 : 0))
      minorsHome[c]++;
    if (t === 1)
      pawns[c].push(sq);
  }
  const diff = mat[me] - mat[them];
  if (diff >= 3)
    out.push(`${who} is up material: trade pieces, not pawns`);
  else if (diff <= -3)
    out.push(`${who} is down material: keep pieces on, hunt for threats`);
  if (minorsHome[me] >= 2 && cursor < 30)
    out.push(`${minorsHome[me]} minor pieces still at home: develop first`);
  const kSq = p.king[me], kf = kSq & 7, kr = kSq >> 4, castled = kr === (me ? 7 : 0) && (kf >= 6 || kf <= 2);
  if (!castled && p.castle & (me ? 12 : 3) && queens[them] && cursor >= 6)
    out.push("the king is still in the centre: castle soon");
  for (const sq of pawns[me]) {
    const f = sq & 7, r0 = sq >> 4;
    const blocked = pawns[them].some((o) => Math.abs((o & 7) - f) <= 1 && (me ? o >> 4 < r0 : o >> 4 > r0));
    if (!blocked) {
      out.push(`the passed pawn on ${sqName(sq)} wants to run`);
      break;
    }
  }
  for (let f = 0;f < 8 && out.length < 2; f++) {
    if (pawns[0].some((q) => (q & 7) === f) || pawns[1].some((q) => (q & 7) === f))
      continue;
    out.push(`the ${"abcdefgh"[f]}-file is open: a rook belongs there`);
    break;
  }
  if (!out.length)
    out.push("balanced: improve your worst-placed piece");
  return "plan: " + out.slice(0, 2).join("; ") + ".";
}
function verdictOf(w) {
  const a = Math.abs(w), side = w > 0 ? "white" : "black";
  if (a > MATE - 300)
    return `${side} has a forced mate`;
  if (a < 40)
    return "dead equal";
  if (a < 110)
    return `${side} is slightly better`;
  if (a < 300)
    return `${side} is clearly better`;
  return `${side} is winning`;
}
function bottomLine(e, end) {
  const top = e?.lines?.[0], mover = pos.side ? "black" : "white", L2 = (head, sub = "", color = INK) => ({ head, sub, color });
  if (end && mode !== "lessons" && mode !== "mates" && mode !== "tactics")
    return L2("game over", end);
  if (mode === "lessons" || mode === "mates") {
    const l = deck()[curLesson()];
    return line.length ? L2(`${l.name}: solved`, mode === "mates" ? "press next mate." : "press next idea.", GREEN) : L2(l.name, `${l.idea} ${mover} to play.`);
  }
  if (mode === "basics" && basics)
    return basics.done ? L2(`${basics.route ? "route" : "the " + basics.name}: done in ${basics.moves}`, basics.moves <= basics.par ? "perfect. press next." : `the fewest is ${basics.par}. try again or go on.`, GREEN) : basics.route ? L2(`knight: ${sqName(basics.at)} to ${[...basics.stars].map(sqName)[0]}`, `fewest moves: ${basics.par}. so far: ${basics.moves}.`, PLUM) : L2(`the ${basics.name}`, `collect the gold dots. ${basics.stars.size} left.`, PLUM);
  if (mode === "tactics" && tactic) {
    const t = tactic, TN = { mate1: "mate in one", mate2: "mate in two", fork: "a fork wins", material: "win material" };
    if (t.over)
      return L2(t.kind === "rush" ? `rush over: ${t.solved} solved` : t.kind === "streak" ? `streak: ${t.solved}` : t.kind === "daily" ? "that's today's puzzle" : "set finished", t.kind === "daily" ? "a new one comes tomorrow." : `best ${tacBest[t.kind] ?? t.solved}. press go again.`, PLUM);
    if (!t.p)
      return L2("tactics", "pick a set.");
    if (t.next)
      return L2(t.failed ? "missed" : "solved", "next puzzle…", t.failed ? PENCIL : GREEN);
    return L2(`${mover} to play: ${TN[t.p.t]}`, t.kind === "rush" ? `${t.solved} solved, ${3 - t.strikes} lives.` : t.kind === "streak" ? `streak ${t.solved}. one miss ends it.` : `puzzle rated ${t.p.r}. you: ${tacRating}.`, PLUM);
  }
  if (mode === "lobby")
    return L2("quick pairing", mySeek ? "waiting for an opponent…" : "tap a time to play someone here. the computer is below.");
  if (mode === "words") {
    const k = Object.keys(LINGO).length;
    return L2(`chess words: ${wordsMet.size} of ${k}`, wordsMet.size >= k ? "you've met every one." : "each lights up the first time it happens in a game of yours.", wordsMet.size >= k ? GREEN : PLUM);
  }
  if (mode === "learn") {
    const nx = nextSkill();
    return L2(`next up: ${nx.name.toLowerCase()}`, `${nx.what}.`);
  }
  if (mode === "vision" && vision) {
    const vk = vision.kind;
    if (!vision.running)
      return L2(`${vision.hits} in ${vk === "hanging" ? 60 : 30} s`, `best ${vision.best[vk] || 0}. press go again.`, PLUM);
    return vk === "find" ? L2(`tap ${sqName(vision.target)}`, `${vision.hits} found so far.`, PLUM) : vk === "name" ? L2("name the lit square", `${vision.hits} right so far.`, PLUM) : L2("tap what hangs", `${vision.h.length - vision.found.size} left here: attacked and not defended.`, PLUM);
  }
  if (mode === "setup")
    return L2("set up a position", "place the pieces, then press analyze this.");
  if (mode === "judge")
    return L2("who stands better?", "call it before the engine does.");
  if (retry && !retry.solved)
    return L2("puzzle", `find ${mover}'s best move.`, PLUM);
  if (mode === "openings" && book)
    return pos.side === book.side ? L2(BOOK[book.i][0], book.study ? "study: follow the arrow." : "recall: play the book move.") : L2(BOOK[book.i][0], "the book replies…");
  if (mode === "guess" && guess)
    return L2("guess the move", `${guess.side ? "black" : "white"}'s next move from the game.`);
  if (mode === "play" && engineSide === pos.side)
    return L2("the engine is thinking…", premove ? "premove set." : "you can premove: tap a piece, then a square.", BROWN);
  if (cursor > 0 && !veiled()) {
    const g = grade(cursor - 1);
    if (isSlip(g.g) && g.best)
      return L2(`${line[cursor - 1].san} was a ${g.g.word}`, `${g.best.san} (${sanWords(g.best.san)}) was the move. press retry it.`, PENCIL);
  }
  if (!top)
    return L2("reading the position…", "", BROWN);
  if (watch) {
    const a = watchSeat(0)?.who?.name || "white", b = watchSeat(1)?.who?.name || "black";
    return L2(`${mover} to move`, `watching ${a} vs ${b}`);
  }
  if (veiled())
    return L2(`${mover} to move`, "find it yourself, or press show hint.");
  const w = whiteScore(cursor, top.score);
  return L2(`play ${top.san}`, `${sanWords(top.san)}. ${verdictOf(w)} (${scoreText(w)}).`, PLUM);
}
const veiled = () => online && !ended() || (hints || evalOff) && hintPly !== cursor;
const scoreVeiled = () => veiled() && (mode !== "analyze" || evalOff);
const whiteScore = (ply, s) => {
  const p0 = new Position(startFen).side;
  return (p0 + ply) % 2 === 0 ? s : -s;
};
const pool = new Map, used = new Set;
function box(key, style, text, opts) {
  let b = pool.get(key);
  if (!b) {
    const spec = { style };
    if (text !== undefined)
      spec.text = text;
    if (opts?.press)
      spec.press = {};
    if (opts?.input)
      spec.textInput = {};
    b = spawn(spec);
    pool.set(key, b);
    b.shown = style;
  }
  if (b.shown !== style) {
    b.style = style;
    b.shown = style;
  }
  if (text !== undefined && !opts?.input && b.text !== text)
    b.text = text;
  used.add(key);
  return b;
}
const HIDE = "position:absolute; left:-9999px; top:0; width:1px; height:1px; opacity:0; pointer-events:none;";
function hideRest() {
  for (const [k, b] of pool)
    if (!used.has(k) && b.shown !== HIDE) {
      b.style = HIDE;
      b.shown = HIDE;
    }
  used.clear();
}
const at = (x, y, w, h) => `position:absolute; left:${Math.round(x)}px; top:${Math.round(y)}px; width:${Math.round(w)}px; height:${Math.round(h)}px;`;
function button(key, x, y, w, h, label, on = false, size = 13, solid = false) {
  const look = solid ? `color:${PAPER}; background:${INK}; border:1px solid ${INK}; &:hover { background:${PLUM}; border-color:${PLUM} } &:active { background:#145a9e }` : `color:${on ? PLUM : INK}; font-weight:${on ? 600 : 450}; background:${on ? "rgba(27,120,208,.11)" : "rgba(0,0,0,.05)"}; border:1px solid ${on ? "rgba(27,120,208,.35)" : "rgba(0,0,0,.08)"}; &:hover { background:${on ? "rgba(27,120,208,.16)" : "rgba(0,0,0,.09)"} } &:active { background:rgba(27,120,208,.2) }`;
  const b = box(key, `${at(x, y, w, h)} display:flex; align-items:center; justify-content:center; padding:0 6px; border-radius:5px; font:400 ${size + 1}px ${SANS}; ${look} white-space:nowrap; overflow:hidden; text-overflow:ellipsis; transition:background .12s;`, label, { press: true });
  return b.press.pressed;
}
let L = null;
const squareAt = (x, y) => {
  if (!L)
    return -1;
  const c = Math.floor((x - L.bx) / L.sq), r = Math.floor((y - L.by) / L.sq);
  if (c < 0 || c > 7 || r < 0 || r > 7)
    return -1;
  return flipped ? r * 16 + (7 - c) : (7 - r) * 16 + c;
};
const squareXY = (s) => {
  const f = s & 7, r = s >> 4, c = flipped ? 7 - f : f, row = flipped ? r : 7 - r;
  return [L.bx + c * L.sq, L.by + row * L.sq];
};
const GUT = 16;
function layout() {
  const cw = canvas.width, ch = canvas.height, sa = canvas.safeArea || [0, 0, cw, ch];
  const rail = canvas.width < 600 ? 56 : 64;
  const x0 = sa[0], y0 = sa[1], W = sa[2] - rail, H = sa[3], pad = Math.max(10, Math.min(18, W * 0.02)), bar = 10;
  const wide = W > H * 1.15;
  if (focus) {
    const sq = Math.floor(Math.min(W - 2 * pad - bar - 8 - GUT, H - 2 * pad - GUT - 30) / 8), bx = x0 + (W - sq * 8 + bar + 8 + GUT) / 2, by = y0 + Math.max(pad + 30, (H - sq * 8 - GUT) / 2);
    return { wide, sq, bx, by, bar, barX: bx - bar - 8 - GUT, px: 0, py: 0, pw: 0, ph: 0, title: null };
  }
  if (wide) {
    const HEAD = H < 620 ? 44 : 52, head = { x: x0 + pad, y: y0, w: W - 2 * pad, h: HEAD }, hy = y0 + HEAD, hH = H - HEAD;
    if (mode === "lobby") {
      const sq = Math.floor(Math.min((hH - 2 * pad) * 0.62, W * 0.22) / 8), bx = x0 + pad + bar + 8 + GUT, by = hy + pad;
      const cx = bx + sq * 8 + 24, px = cx + 14;
      return { wide, sq, bx, by, bar, barX: x0 + pad, px, py: hy + pad + 12, pw: x0 + W - pad - 14 - px, ph: hH - 2 * pad - 24, title: null, card: [cx, hy + pad, x0 + W - pad - cx, hH - 2 * pad], head, lobbyWide: true };
    }
    const sq = Math.floor(Math.min(hH - 2 * pad - GUT, (W - pad * 3 - bar - 8 - GUT) * 0.6) / 8);
    const bx = x0 + pad + bar + 8 + GUT, by = hy + Math.max(pad, (hH - sq * 8 - GUT) / 2);
    const cx = bx + sq * 8 + 24, px = cx + 14;
    return { wide, sq, bx, by, bar, barX: x0 + pad, px, py: hy + pad + 12, pw: x0 + W - pad - 14 - px, ph: hH - 2 * pad - 24, title: null, card: [cx, hy + pad, x0 + W - pad - cx, hH - 2 * pad], head };
  }
  const title = { x: x0 + pad, y: y0 + 8, w: W - 2 * pad };
  const sq = Math.floor(Math.min(W - 2 * pad - bar - 8 - GUT, H * 0.5) / 8);
  const bx = x0 + pad + bar + 8 + GUT + Math.max(0, (W - 2 * pad - bar - 8 - GUT - sq * 8) / 2), by = y0 + 40;
  const py = by + sq * 8 + GUT + 6;
  return { wide, sq, bx, by, bar, barX: bx - bar - 8 - GUT, px: x0 + pad, py, pw: W - 2 * pad, ph: y0 + H - pad - py, title };
}
let pasteHooked = false, keysHooked = false;
on("frame", () => {
  try {
    frame();
  } catch (err) {
    if (!frameErr)
      console.log("frame threw:", err?.stack || String(err));
    frameErr = true;
    lastErr = String(err?.stack || err).slice(0, 300);
    used.clear();
  }
});
let lastErr = "";
let frameErr = false;
function frame() {
  if (!pasteHooked) {
    pasteHooked = true;
    try {
      addEventListener("paste", (e) => {
        const t = e?.clipboardData?.getData?.("text") ?? e?.text ?? "";
        if (t && !pool.get("input")?.textInput?.focused)
          load(t);
      });
    } catch (e) {}
  }
  if (!keysHooked) {
    keysHooked = true;
    try {
      addEventListener("keydown", (ev) => {
        if (pool.get("input")?.textInput?.focused) {
          if (ev.key === "Enter") {
            const b = pool.get("input");
            if (enter(b.text))
              b.text = "";
          }
          return;
        }
        const k = ev.key || ev.code;
        if (k === "ArrowLeft")
          goto(cursor - 1);
        else if (k === "ArrowRight")
          goto(cursor + 1);
        else if (k === "Home" || k === "ArrowUp")
          goto(0);
        else if (k === "End" || k === "ArrowDown")
          goto(line.length);
        else if (k === "f")
          flipped = !flipped;
        else if (k === "z")
          focus = !focus;
        else if (k === "h") {
          if (hints && !(mode === "play" && !friend && hintsLeft <= 0)) {
            if (mode === "play" && !friend && hintPly !== cursor)
              hintsLeft--;
            hintPly = cursor;
          }
        }
      });
    } catch (e) {}
  }
  onlineStep();
  tickClock();
  if ((clock() & 1023) < 20)
    countPlay();
  if (mode === "judge" && judge?.next && clock() > judge.next) {
    judge.next = 0;
    nextJudge();
  }
  if (mode === "judge" && judge?.pending && evals[cursor]?.depth >= 6)
    judgeAnswer(judge.pending);
  engineWork();
  engineMoves();
  guessMoves();
  bookMoves();
  threatWork();
  previewStep();
  if (premove && mode === "play" && engineSide >= 0 && pos.side !== engineSide && cursor === line.length && !ended()) {
    const pm = premove;
    premove = null;
    if (pos.legal().some((m) => mFrom(m) === pm.from && mTo(m) === pm.to))
      tryMove(pm.from, pm.to);
    else
      say("premove dropped: no longer legal", 2);
  }
  if (mode === "tactics" && tactic) {
    if (tactic.next && clock() > tactic.next) {
      tactic.next = 0;
      nextTactic();
    }
    if (tactic.kind === "rush" && !tactic.over && clock() > tactic.ends) {
      tactic.over = true;
      rushOver(tactic.solved);
      play(SFX_END, 0.6);
    }
  }
  if (mode === "play" && !friend && !online && !gameScored && line.length && ended()) {
    gameScored = true;
    const end = ended(), won = youSide ? /black wins/.test(end) : /white wins/.test(end), lost = youSide ? /white wins/.test(end) : /black wins/.test(end);
    if (won) {
      earn("first_win");
      if (strength >= 4)
        earn("strong_win");
      moment(/checkmate/.test(end) ? `checkmated the ${STRENGTHS[strength].name} engine` : `beat the ${STRENGTHS[strength].name} engine`, 10, 3);
    }
    if (adaptive && won && strength < 5) {
      strength++;
      say(`you won. the engine steps up to ${STRENGTHS[strength].name}`, 6);
    } else if (adaptive && lost && strength > 1) {
      strength--;
      say(`the engine steps down to ${STRENGTHS[strength].name}`, 6);
    }
  }
  L = layout();
  const { sq, bx, by } = L, end = mode === "basics" ? "" : ended();
  box("paper", `position:absolute; left:0; top:0; width:100%; height:100%; background-color:${PAPER};`);
  box("margin", L.card ? `${at(...L.card)} background:#ffffff; border:none; border-radius:6px; box-shadow:0 2px 2px rgba(0,0,0,.14), 0 1px 5px rgba(0,0,0,.08);` : "display:none;");
  const down = !!pointer.down, s = squareAt(pointer.x, pointer.y);
  if (!promo) {
    if (down && !wasDown && mode === "basics" && basics) {
      basicsTap(s);
    } else if (down && !wasDown && mode === "vision" && vision?.kind === "hanging") {
      if (vision.running && s >= 0 && pos.b[s]) {
        if (vision.h.includes(s) && !vision.found.has(s)) {
          vision.found.add(s);
          vision.hits++;
          play(SFX_TAKE, 0.6);
          if (vision.found.size === vision.h.length) {
            stats.hang = Math.max(stats.hang, vision.hits);
            setTimeout(() => {
              if (vision?.kind === "hanging" && vision.running)
                nextHanging();
            }, 500);
          }
        } else if (!vision.h.includes(s)) {
          vision.misses++;
          play(SFX_CHECK, 0.5);
          say(`the ${NAMES[pos.b[s] & 7]} on ${sqName(s)} is safe`, 1.5);
        }
      }
    } else if (down && !wasDown && mode === "vision" && vision?.kind === "name") {} else if (down && !wasDown && mode === "play" && !friend && engineSide === pos.side && !end && cursor === line.length) {
      const p = s >= 0 ? pos.b[s] : 0;
      if (premoveFrom >= 0 && s >= 0 && s !== premoveFrom) {
        premove = { from: premoveFrom, to: s };
        premoveFrom = -1;
        play(SFX_TICK, 0.4);
      } else if (p && p >> 3 !== engineSide) {
        premoveFrom = s;
        premove = null;
      } else {
        premoveFrom = -1;
        premove = null;
      }
    } else if (down && !wasDown && mode === "setup" && setup) {
      if (s >= 0) {
        setup.b[s] = setup.b[s] === setup.brush ? 0 : setup.brush;
        play(SFX_MOVE, 0.5);
      }
    } else if (down && !wasDown && mode === "vision" && vision) {
      if (vision.running && s >= 0) {
        if (s === vision.target) {
          vision.hits++;
          play(SFX_MOVE, 0.7);
        } else {
          vision.misses++;
          play(SFX_CHECK, 0.5);
          say(`that was ${sqName(s)}`, 1.5);
        }
        pickTarget();
      }
    } else if (down && !wasDown) {
      downAt = s;
      const p = s >= 0 ? pos.b[s] : 0, mine = p && p >> 3 === pos.side;
      if (s >= 0 && selected >= 0 && s !== selected && targets(selected).includes(s))
        tryMove(selected, s);
      else if (mine && !end) {
        selected = s;
        dragging = true;
        dragFrom = s;
      } else if (s >= 0)
        selected = -1;
    }
    if (!down && wasDown && dragging) {
      dragging = false;
      if (s >= 0 && s !== dragFrom && targets(dragFrom).includes(s)) {
        animSkip = true;
        tryMove(dragFrom, s);
      }
    }
  }
  wasDown = down;
  const right = !!(pointer.buttons & 2);
  if (right && !wasRight)
    markFrom = s;
  if (!right && wasRight && markFrom >= 0 && s >= 0) {
    const i = marks.findIndex(([a, b]) => a === markFrom && b === s);
    if (i >= 0)
      marks.splice(i, 1);
    else
      marks.push([markFrom, s]);
  }
  if (!right && wasRight)
    markFrom = -1;
  wasRight = right;
  if (down && !wasDown2 && s >= 0 && marks.length)
    marks = [];
  wasDown2 = down;
  const e = evals[cursor], top = e?.lines[0];
  let ws = top && !scoreVeiled() ? whiteScore(cursor, top.score) : 0;
  if (end)
    ws = /white wins/.test(end) ? MATE : /black wins/.test(end) ? -MATE : 0;
  const share = Math.abs(ws) > MATE - 300 ? ws > 0 ? 1 : 0 : 1 / (1 + Math.exp(-ws / 260));
  const H8 = sq * 8, whiteH = H8 * share;
  box("bar", `${at(L.barX, by, L.bar, H8)} background:#4b3d47;`);
  tip(L.barX - 6, by, L.bar + 12, H8, EVAL_TIP);
  box("barWhite", `${at(L.barX, flipped ? by : by + H8 - whiteH, L.bar, whiteH)} background:#ece4d0; transition: height .5s, top .5s;`);
  for (let k = 1;k < 8; k++)
    box("barTick" + k, `${at(L.barX - (k === 4 ? 5 : 3), by + H8 * k / 8, k === 4 ? 5 : 3, 1)} background:${INK}; opacity:${k === 4 ? 1 : 0.5};`);
  box("barMid", `${at(L.barX, by + H8 / 2, L.bar, 1)} background:${BROWN};`);
  box("barNum", `${at(L.barX - 10, by + H8 + 6, L.bar + 20, 14)} font:500 11px ${SANS}; color:${BROWN}; text-align:center; white-space:nowrap; pointer-events:none;` + (top && !scoreVeiled() && mode !== "learn" ? "" : "display:none;"), end ? "" : top ? scoreText(ws).replace(/^\+?/, (m) => m) : "");
  const last = cursor > 0 ? line[cursor - 1].m : 0, legalTo = mode === "basics" && basics && !basics.done ? freeTargets(basics.t, basics.at) : selected >= 0 ? targets(selected) : [];
  const checked = pos.inCheck() ? pos.king[pos.side] : -1;
  const ak = cursor + ":" + last;
  if (ak !== animKey) {
    animKey = ak;
    animAt = animSkip ? 0 : clock();
    animSkip = false;
  }
  const slide = last && animAt ? Math.min(1, (clock() - animAt) / 140) : 1, ease = 1 - (1 - slide) ** 3;
  if (hangKey !== pos.fen()) {
    hangKey = pos.fen();
    hang = end ? [] : hanging(pos);
  }
  for (let r = 0;r < 8; r++)
    for (let f = 0;f < 8; f++) {
      const sqi = r * 16 + f, [x, y] = squareXY(sqi), dark = (r + f) % 2 === 0;
      let bg = THEMES[theme][dark ? 2 : 1], extra = "";
      if (last && (sqi === mFrom(last) || sqi === mTo(last)))
        extra += `box-shadow: inset 0 0 0 ${sq}px rgba(155,199,0,.41);`;
      if (sqi === selected)
        extra += `box-shadow: inset 0 0 0 ${sq}px rgba(20,85,30,.5);`;
      if (sqi === checked)
        extra += `background-image:radial-gradient(circle, rgba(168,36,72,.9) 0%, rgba(168,36,72,.5) 42%, rgba(168,36,72,0) 70%); box-shadow:inset 0 0 0 2px rgba(122,30,64,.7);`;
      if (legalTo.includes(sqi))
        extra += mode !== "basics" && pos.b[sqi] || pos.ep === sqi && (pos.b[selected] & 7) === 1 ? `box-shadow: inset 0 0 0 ${Math.max(2, sq * 0.05)}px rgba(43,34,54,.6);` : `background-image:radial-gradient(circle, rgba(43,34,54,.5) 0%, rgba(43,34,54,.5) 12%, rgba(43,34,54,0) 13.5%);`;
      if (sqi === premoveFrom || sqi === premove?.from || sqi === premove?.to)
        extra += `box-shadow: inset 0 0 0 ${sq}px rgba(38,84,150,.32);`;
      if (mode === "vision" && vision?.kind === "name" && vision.running && sqi === vision.target)
        extra += `box-shadow: inset 0 0 0 ${Math.max(3, sq * 0.09)}px ${PLUM};`;
      if (mode === "vision" && vision?.kind === "hanging" && vision.found.has(sqi))
        extra += `box-shadow: inset 0 0 0 ${Math.max(3, sq * 0.07)}px ${GREEN};`;
      if (mode === "analyze" && hang.includes(sqi))
        extra += `box-shadow: inset 0 0 0 ${Math.max(2, sq * 0.04)}px rgba(194,65,45,.8);`;
      box("sq" + sqi, `${at(x, y, sq, sq)} background-color:${bg}; ${extra} pointer-events:none;`);
      const p = mode === "setup" && setup ? setup.b[sqi] : mode === "basics" && basics ? sqi === basics.at ? basics.t : 0 : pos.b[sqi], hidden = dragging && sqi === dragFrom && down;
      if (mode === "basics" && basics?.stars.has(sqi))
        box("star" + sqi, `${at(x + sq * 0.3, y + sq * 0.3, sq * 0.4, sq * 0.4)} border-radius:50%; background:${TURMERIC}; box-shadow:0 0 0 ${Math.max(2, sq * 0.04)}px rgba(255,255,255,.7); pointer-events:none;`);
      if (showControl && mode === "analyze") {
        const d = Math.max(5, sq * 0.13);
        if (pos.attacked(sqi, 0))
          box("cw" + sqi, `${at(x + 3, y + sq - d - 3, d, d)} border-radius:50%; background:rgba(38,84,150,.75); pointer-events:none;`);
        if (pos.attacked(sqi, 1))
          box("cb" + sqi, `${at(x + sq - d - 3, y + sq - d - 3, d, d)} border-radius:50%; background:rgba(179,64,47,.8); pointer-events:none;`);
      }
      let px0 = x, py0 = y;
      if (ease < 1 && sqi === mTo(last)) {
        const [fx, fy] = squareXY(mFrom(last));
        px0 = fx + (x - fx) * ease;
        py0 = fy + (y - fy) * ease;
      }
      const sliding = ease < 1 && sqi === mTo(last);
      pieceBoxes("p" + sqi, mode === "blind" && !peek || mode === "vision" && vision?.kind !== "hanging" ? 0 : p, px0, py0, sq, hidden && !sliding ? 0.25 : 1);
    }
  const fw = Math.max(5, Math.round(sq * 0.11));
  const coord = `font:italic ${Math.max(10, Math.min(14, sq * 0.18))}px ${SANS_ITALIC}; color:${BROWN}; display:flex; align-items:center; justify-content:center; pointer-events:none;`;
  for (let i = 0;i < 8 && coords && !(mode === "vision" && vision?.kind !== "hanging"); i++) {
    const f = flipped ? 7 - i : i, rr = flipped ? i : 7 - i;
    box("file" + i, `${at(bx + i * sq, by + H8 + fw + 3, sq, GUT - 2)} ${coord}`, "abcdefgh"[f]);
    box("rank" + i, `${at(bx - GUT - fw - 2, by + i * sq, GUT, sq)} ${coord}`, String(rr + 1));
  }
  if (mode === "vision" && vision) {
    const vk = vision.kind;
    if (vision.running && clock() > vision.ends) {
      vision.running = false;
      vision.best[vk] = Math.max(vision.best[vk] || 0, vision.hits);
      if (vk === "find")
        stats.vision = Math.max(stats.vision, vision.hits);
      else if (vk === "name")
        stats.visionName = Math.max(stats.visionName, vision.hits);
      else
        stats.hang = Math.max(stats.hang, vision.hits);
      play(SFX_END, 0.6);
      say(`time! ${vision.hits} found, ${vision.misses} missed`, 8);
    }
    const left = Math.max(0, Math.ceil((vision.ends - clock()) / 1000));
    if (vk === "find")
      box("visionTarget", `${at(bx, by + H8 / 2 - sq, H8, sq * 2)} display:flex; align-items:center; justify-content:center; font:700 ${sq * 1.5}px ${SANS}; color:rgba(27,120,208,.88); text-shadow:0 2px 0 ${PAPER}; pointer-events:none;`, vision.running ? sqName(vision.target) : `${vision.hits}`);
    if (vk === "find" || !vision.running)
      box("visionClock", `${at(bx, by + H8 / 2 + sq, H8, sq * 0.6)} display:flex; justify-content:center; font:700 ${sq * 0.35}px ${SANS}; color:${INK}; pointer-events:none;`, vision.running ? `${left}s · ${vision.hits} found` : `best ${vision.best[vk] || 0}. press go again`);
  }
  box("frame", `${at(bx - fw, by - fw, H8 + fw * 2, H8 + fw * 2)} border:${fw}px solid ${WALNUT}; box-shadow:0 2px 4px rgba(0,0,0,.28); pointer-events:none;`);
  const pencil = mode !== "learn" && (!hints || hintPly === cursor);
  if (e && !end && pencil)
    e.lines.slice(0, multi).forEach((l, i) => arrow("arrow" + i, mFrom(l.move), mTo(l.move), i === 0 ? "rgba(27,120,208,.82)" : "rgba(0,0,0,.32)", i === 0 ? 0.17 : 0.09));
  marks.forEach(([a, b], i) => {
    if (a === b) {
      const [x, y] = squareXY(a);
      box("mark" + i, `${at(x + sq * 0.06, y + sq * 0.06, sq * 0.88, sq * 0.88)} border:${Math.max(3, sq * 0.07)}px solid rgba(38,84,150,.8); border-radius:50%; pointer-events:none;`);
    } else
      arrow("mark" + i, a, b, "rgba(38,84,150,.75)", 0.14);
  });
  if (mode === "openings" && book?.study && pos.side === book.side && cursor === line.length && book.line[cursor]) {
    let m = 0;
    try {
      m = pos.parse(book.line[cursor]);
    } catch (e) {}
    if (m)
      arrow("bookArrow", mFrom(m), mTo(m), "rgba(27,120,208,.55)", 0.14);
  }
  if (threats && mode === "analyze" && threatMove && !end)
    arrow("threat", mFrom(threatMove), mTo(threatMove), "rgba(224,123,57,.8)", 0.13);
  if (e?.lines[0] && !end && veiled() && nudgePly === cursor) {
    const [x, y] = squareXY(mFrom(e.lines[0].move));
    box("nudge", `${at(x + sq * 0.05, y + sq * 0.05, sq * 0.9, sq * 0.9)} border:${Math.max(2, sq * 0.05)}px solid ${PLUM}; border-radius:50%; pointer-events:none;`);
  }
  if (!pointer.touch && s >= 0 && !down && mode !== "vision" && mode !== "blind") {
    const pc = mode === "basics" ? basics && s === basics.at ? basics.t : 0 : pos.b[s], [x, y] = squareXY(s);
    box("hoverName", `${at(x, y + sq - 15, sq, 14)} font:500 10.5px ${SANS}; color:${INK}; text-align:center; background:rgba(246,241,229,.82); pointer-events:none;`, pc ? `${sqName(s)} · ${pc >> 3 ? "black" : "white"} ${NAMES[pc & 7]}` : sqName(s));
  }
  if (pointer.wheel) {
    const n = pointer.wheel > 0 ? -1 : 1;
    pointer.wheel = 0;
    if (mode !== "learn" && !promo)
      goto(cursor + n);
  }
  if (dragging && down && dragFrom >= 0 && !(mode === "blind" && !peek))
    pieceBoxes("drag", pos.b[dragFrom], pointer.x - sq / 2, pointer.y - sq / 2, sq, 1, 1.12);
  if (promo) {
    const [x, y] = squareXY(promo.to), step = mTo(promo.m0) >> 4 === 7 !== flipped ? 1 : -1;
    box("promoShade", `${at(bx, by, H8, H8)} background:rgba(246,241,229,.6);`);
    [5, 2, 4, 3].forEach((t, i) => {
      const yy = y + i * sq * step;
      const pb = box("promo" + i, `${at(x, yy, sq, sq)} background:${PAPER}; border:1px solid ${PLUM};`, "", { press: true });
      pieceBoxes("promoP" + i, t | pos.side << 3, x, yy, sq, 1);
      if (pb.press.pressed) {
        const m = promo.moves.find((mm) => mPromo(mm) === t);
        promo = null;
        if (m)
          playMove(m);
      }
    });
    if (down && !wasDownPromo && s >= 0 && s !== promo?.to)
      promo = null;
  }
  wasDownPromo = down;
  if (focus) {
    if (button("b_unfocus", 10, 10, 96, 26, "leave focus", false, 12))
      focus = false;
  } else
    panel(e, end);
  shopStep();
  drawTip();
  hideRest();
}
function shopStep() {
  const list = me?.owns || [], fresh = ownsSeen ? list.filter((k) => !ownsSeen.includes(k)) : [];
  ownsSeen = list.slice();
  for (const k of fresh) {
    const ps = PIECE_SETS.findIndex((p) => p[2] === k), th = THEMES.findIndex((t) => t[3] === k);
    if (ps >= 0) {
      pieceSet = ps;
      say(`${PIECE_SETS[ps][0]} pieces are yours`, 3);
      play(SFX_END, 0.5);
    }
    if (th >= 0) {
      theme = th;
      say(`the ${THEMES[th][0]} board is yours`, 3);
      play(SFX_END, 0.5);
    }
    if (k === "tip") {
      say("thank you. the coach is grateful", 3);
      play(SFX_END, 0.5);
    }
  }
  if (!shopOpen)
    return;
  const cw = canvas.width, ch = canvas.height, w = Math.min(560, cw - 20), small = cw < 600;
  const cell = small ? Math.floor((w - 40 - 3 * 8) / 4) : 92, h = Math.min(ch - 20, (small ? 2 * (cell + 46) : 2 * (cell + 40)) + 190);
  const x = (cw - w) / 2, y = Math.max(10, (ch - h) / 2);
  const shade = box("shopShade", `position:absolute; left:0; top:0; width:100%; height:100%; background:rgba(0,0,0,.35); z-index:30;`, "", { press: true });
  if (shade.press.pressed)
    shopOpen = false;
  box("shopCard", `${at(x, y, w, h)} background:#ffffff; border-radius:8px; box-shadow:0 10px 40px rgba(0,0,0,.3); z-index:31;`, "", { press: true });
  const Z = " z-index:32;";
  box("shopTitle", `${at(x + 20, y + 14, w - 80, 32)} display:flex; align-items:center; font:400 24px ${SANS}; color:${INK};${Z}`, "Shop");
  if (button("shopX", x + w - 46, y + 14, 30, 30, "✕", false, 14))
    shopOpen = false;
  pool.get("shopX").style += Z;
  pool.get("shopX").shown = pool.get("shopX").style;
  let ry = y + 58;
  const row = (title, items, draw) => {
    box("shopH_" + title, `${at(x + 20, ry, w - 40, 18)} font:500 11px ${SANS}; text-transform:uppercase; letter-spacing:.08em; color:${BROWN};${Z}`, title);
    ry += 22;
    items.forEach((it, i) => {
      const cx = x + 20 + i * (cell + 8), on = it.on, mine = owns(it.key);
      const b = box(`shopI_${title}${i}`, `${at(cx, ry, cell, cell)} border-radius:6px; border:2px solid ${on ? PLUM : RULE}; background:#f7f6f4; overflow:hidden; &:hover { border-color:rgba(27,120,208,.6) }${Z}`, "", { press: true });
      draw(it, cx, ry, i);
      box(`shopL_${title}${i}`, `${at(cx, ry + cell + 3, cell, 16)} display:flex; justify-content:center; font:${on ? 600 : 400} 12.5px ${SANS}; color:${on ? PLUM : INK};${Z}`, it.name);
      box(`shopP_${title}${i}`, `${at(cx, ry + cell + 19, cell, 15)} display:flex; justify-content:center; font:400 11.5px ${SANS}; color:${mine ? GREEN : BROWN};${Z}`, on ? "in use" : mine ? "owned" : `${it.price} spoins`);
      if (b.press.pressed) {
        play(SFX_TICK, 0.5);
        if (mine)
          it.use();
        else {
          try {
            open("spawn:buy/" + it.key);
          } catch (e) {}
        }
      }
    });
    ry += cell + 42;
  };
  row("pieces", PIECE_SETS.map((p, i) => ({ name: p[0], key: p[2], price: 150, on: pieceSet === i, use: () => pieceSet = i })).slice(small ? 1 : 1), (it, cx, cy, i) => {
    const src = PIECE_SETS[i + 1][1], q = (cell - 8) / 2;
    box(`shopK${i}`, `${at(cx + 4, cy + cell / 2 - q / 2 - 2, q, q)} background-image:url("${src}"); background-size:1200% 100%; background-position:${1 / 11 * 100}% 0%; pointer-events:none;${Z}`);
    box(`shopQ${i}`, `${at(cx + cell / 2, cy + cell / 2 - q / 2 - 2, q - 4, q)} background-image:url("${src}"); background-size:1200% 100%; background-position:${11 / 11 * 100}% 0%; pointer-events:none;${Z}`);
  });
  const tb = THEMES.map((t, i) => ({ t, i })).filter(({ i }) => i === 0 || THEMES[i][3]);
  row("boards", tb.map(({ t, i }) => ({ name: t[0], key: t[3], price: 100, on: theme === i, use: () => theme = i })), (it, cx, cy, i) => {
    const t = tb[i].t, q = (cell - 4) / 4;
    for (let k = 0;k < 16; k++)
      box(`shopB${i}_${k}`, `${at(cx + 2 + k % 4 * q, cy + 2 + Math.floor(k / 4) * q, q, q)} background:${(k % 4 + Math.floor(k / 4)) % 2 ? t[2] : t[1]}; pointer-events:none;${Z}`);
  });
  const tipOwn = (me?.owns || []).filter((k) => k === "tip").length;
  box("shopTipT", `${at(x + 20, ry, w - 200, 36)} display:flex; align-items:center; font:400 13.5px ${SANS}; color:${INK};${Z}`, tipOwn ? `you've tipped the coach ${tipOwn}× — thank you` : "enjoying the coach? leave a tip");
  if (button("shopTip", x + w - 170, ry, 150, 36, "tip the coach", false, 13, true)) {
    try {
      open("spawn:buy/tip");
    } catch (e) {}
  }
  pool.get("shopTip").style += Z;
  pool.get("shopTip").shown = pool.get("shopTip").style;
}
let wasDown2 = false, wasDownPromo = false, hang = [], hangKey = "";
function targets(from) {
  return pos.legal().filter((m) => mFrom(m) === from).map(mTo);
}
function tryMove(from, to) {
  if (watch)
    return;
  const moves = pos.legal().filter((m) => mFrom(m) === from && mTo(m) === to);
  if (!moves.length)
    return;
  if (moves.length > 1 && mPromo(moves[0]) && autoQueen) {
    playMove(moves.find((m) => mPromo(m) === 5) || moves[0]);
    return;
  }
  if (moves.length > 1 && mPromo(moves[0])) {
    promo = { to, moves, m0: moves[0] };
    selected = -1;
    return;
  }
  playMove(moves[0]);
}
function pieceBoxes(key, p, x, y, sq, alpha = 1, grow = 1) {
  if (!p)
    return;
  const t = p & 7, white = !(p & 8), w = sq * grow;
  const cell = (white ? 0 : 6) + t - 1;
  box(key + "f", `${at(x - (w - sq) / 2, y - (w - sq) / 2, w, w)} background-image:url("${PIECE_SETS[pieceSet][1]}"); background-size:1200% 100%; background-position:${cell / 11 * 100}% 0%; pointer-events:none; opacity:${alpha};`, "");
}
function arrow(key, from, to, color, thick) {
  const [x0, y0] = squareXY(from), [x1, y1] = squareXY(to), h = L.sq / 2;
  const ax = x0 + h, ay = y0 + h, cx = x1 + h, cy = y1 + h, dx = cx - ax, dy = cy - ay, len = Math.hypot(dx, dy), deg = Math.atan2(dy, dx) * 57.29578;
  const w = L.sq * thick * 0.8, head = L.sq * 0.42, shaft = Math.max(0, len - head * 0.9);
  box(key + "s", `${at(ax, ay - w / 2, shaft + 1, w)} background:${color}; clip-path:polygon(0% 35%, 100% 0%, 100% 100%, 0% 65%); transform-origin:0px 50%; transform:rotate(${deg}deg); pointer-events:none;`);
  const hx = cx - Math.cos(deg / 57.29578) * head / 2, hy = cy - Math.sin(deg / 57.29578) * head / 2;
  box(key + "h", `${at(hx - head / 2, hy - head / 2, head, head)} background:${color}; clip-path:polygon(0% 8%, 100% 50%, 0% 92%, 18% 50%); transform:rotate(${deg}deg); pointer-events:none;`);
}
function modeControls(lastBranch) {
  const c = [];
  if (mode === "play" && watch) {
    c.push(["leaveWatch", "back to the lobby", () => {
      watch = null;
      setMode("lobby");
    }, { solid: true }]);
    return c;
  }
  if (mode === "play" && online) {
    const S = online, mine = S.mine?.seat, opp = S.opp?.seat, over = !!ended();
    if (!S.opp && !over) {
      c.push(["wait", "finding your opponent…", null]);
      return c;
    }
    if (!over && mine && opp) {
      if (opp.over === 2 && mine.over !== 3)
        c.push(["accept", "accept draw", () => {
          mine.over = 3;
        }, { solid: true }]);
      else
        c.push(["draw", mine.over === 2 ? "draw offered" : "offer a draw", () => {
          if (mine.over !== 2) {
            mine.over = 2;
            say("draw offered", 3);
          }
        }, { on: mine.over === 2 }]);
      c.push(["resign", "resign", () => {
        mine.over = 1;
      }]);
    }
    if (over)
      c.push(["lobbyBack", "new opponent", () => {
        leaveOnline();
        setMode("lobby");
      }, { solid: true }], ["reviewG", "review this game", () => {
        const n = line.length;
        leaveOnline();
        setMode("analyze");
        cursor = -1;
        pos = positionAt(n);
        cursor = n;
        say("review: press key moment to walk its turning points", 6);
      }]);
    return c;
  }
  if (mode === "play" && (!line.length || more) || mode === "endgame")
    c.push(["strength", `engine: ${STRENGTHS[strength].name}`, () => {
      strength = strength % 5 + 1;
      say(`engine: ${STRENGTHS[strength].name}`);
    }]);
  if (mode === "play") {
    const fresh = !line.length, over = !!ended();
    if (fresh || more) {
      c.push(["persona", `style: ${PERSONAS[persona]}`, () => {
        persona = (persona + 1) % 3;
      }]);
      c.push(["adapt", adaptive ? "level: adapts" : "level: fixed", () => {
        adaptive = !adaptive;
      }, { on: adaptive }]);
      c.push(["opp", friend ? "opponent: a friend" : "opponent: engine", () => {
        friend = !friend;
        engineSide = friend ? -1 : youSide ^ 1;
        flipped = !friend && engineSide === 0;
        engineSince = clock();
        say(friend ? "two players, one board: take turns" : "the engine plays again");
      }, { on: friend }]);
      c.push(["tc", CLOCKS[clockAt] ? `clock: ${CLOCKS[clockAt][0] / 60}+${CLOCKS[clockAt][1]}` : "clock: none", () => {
        clockAt = (clockAt + 1) % CLOCKS.length;
        startClocks();
      }]);
      if (!friend)
        c.push(["side", `you: ${engineSide === 1 ? "white" : "black"}`, () => {
          engineSide ^= 1;
          youSide = engineSide ^ 1;
          flipped = engineSide === 0;
          engineSince = clock();
        }]);
    }
    if (!fresh && !over)
      c.push(["takeback", "take back", () => {
        const n = Math.max(0, line.length - (!friend && engineSide >= 0 && pos.side !== engineSide ? 2 : 1));
        line.length = n;
        evals.length = n + 1;
        pos = positionAt(n);
        cursor = n;
        selected = -1;
        premove = null;
        engineSince = clock();
        say("taken back");
      }], ["draw", "offer a draw", () => {
        if (friend) {
          playOver = "draw agreed";
          play(SFX_END, 0.6);
          return;
        }
        const sc = evals[cursor]?.lines[0]?.score, mine = sc === undefined ? undefined : pos.side === engineSide ? sc : -sc;
        if (line.length >= 20 && mine !== undefined && mine <= 30) {
          playOver = "draw agreed";
          play(SFX_END, 0.6);
        } else
          say(line.length < 20 ? "the engine says it's too early for a draw" : "the engine declines: it likes its position", 4);
      }], ["resign", "resign", () => {
        const loser = friend ? pos.side : youSide;
        playOver = `${loser ? "black" : "white"} resigns: ${loser ? "white" : "black"} wins`;
        play(SFX_END, 0.6);
      }]);
    if (over)
      c.push(["rematch", "rematch", () => {
        const es = friend ? -1 : youSide;
        reset();
        youSide = es < 0 ? 0 : es ^ 1;
        engineSide = es;
        flipped = es === 0;
        engineSince = clock();
        startClocks();
        say(friend ? "new game" : `rematch: you play ${youSide ? "black" : "white"}`, 4);
      }, { solid: true }], ["reviewG", "review this game", () => {
        const n = line.length;
        setMode("analyze");
        cursor = -1;
        pos = positionAt(n);
        cursor = n;
        say("review: press key moment to walk its turning points", 6);
      }, { solid: true }]);
  }
  if (mode === "endgame")
    DRILLS.forEach((d, i) => c.push(["drill" + i, d.name, () => startDrill(i), { on: drill === i }]));
  if (mode === "analyze") {
    if (preview)
      c.push(["follow", "back to the game", () => stopPreview(), { solid: true }]);
    else if (more && evals[cursor]?.lines[0] && !ended() && !veiled())
      c.push(["follow", "play out the line", () => startPreview()]);
    if (more)
      c.push(["threats", threats ? "threats: on" : "threats: off", () => {
        threats = !threats;
        threatKey = "";
        say(threats ? "orange arrow: what they'd play if it were their move" : "threats off", 4);
      }, { on: threats }]);
    if (more)
      c.push(["ctrl", showControl ? "control: on" : "control: off", () => {
        showControl = !showControl;
      }, { on: showControl }]);
    if (!preview)
      branches.slice(-3).forEach((b, k) => c.push(["var" + k, `line ${moveNumber(b.ply)} ${b.tail.slice(0, 2).map((t) => t.san).join(" ")}`, () => switchBranch(b)]));
    if (more && cursor > 0)
      c.push(["nag", `mark ${line[cursor - 1].san}${line[cursor - 1].nag || ""}`, () => {
        const mv = line[cursor - 1];
        mv.nag = NAGS[(NAGS.indexOf(mv.nag || "") + 1) % NAGS.length];
      }]);
    if (more)
      c.push(["save", "save position", () => {
        studies.unshift({ name: openingOf(line.slice(0, cursor).map((l) => l.san)) || `position ${studies.length + 1}`, fen: startFen, line: line.slice(), cursor });
        studies.length = Math.min(studies.length, 4);
        say("saved. it's in the list while this page is open", 4);
      }]);
    if (more)
      studies.forEach((st, k) => c.push(["st" + k, `open: ${st.name}`, () => {
        stopPreview();
        startFen = st.fen;
        line = st.line.slice();
        evals = [];
        branches = [];
        pos = positionAt(st.cursor);
        cursor = st.cursor;
        selected = -1;
      }]));
  }
  if (mode === "basics" && basics) {
    BASICS.forEach((B, k) => c.push(["bz" + k, B.name, () => openBasics(k), { on: basics.lv === k && !basics.route }]));
    c.push(["bzr", "knight routes", () => openBasics(BASICS.length), { on: basics.route }]);
    if (basics.done)
      c.push(["bznext", basics.route ? "another route" : basics.lv + 1 < BASICS.length ? `next: ${BASICS[basics.lv + 1].name}` : "knight routes", () => openBasics(basics.route ? BASICS.length : basics.lv + 1), { solid: true }]);
    else
      c.push(["bzagain", "start over", () => openBasics(basics.lv)]);
  }
  if (mode === "tactics" && tactic) {
    const t = tactic;
    [["theme", "themes"], ["rush", "puzzle rush"], ["streak", "streak"], ["daily", "daily puzzle"]].forEach(([k, lab]) => c.push(["tk_" + k, lab, () => startTactics(k), { on: t.kind === k }]));
    if (t.kind === "theme")
      TAC_THEMES.forEach(([k, lab]) => c.push(["tt_" + k, lab, () => startTactics("theme", k), { on: t.theme === k }]));
    const left = Math.max(0, (t.ends - clock()) / 1000);
    c.push(["tstat", t.kind === "rush" ? `${mmss(left)} · ${t.solved} solved · ${t.strikes} of 3 strikes` : t.kind === "streak" ? `streak ${t.solved} · best ${tacBest.streak}` : `puzzle rating ${tacRating}`, null, { warn: t.kind === "rush" && left < 20 && !t.over }]);
    if (t.over)
      c.push(["tagain", "go again", () => startTactics(t.kind), { solid: true }]);
  }
  if (mode === "vision" && vision) {
    [["find", "find the square"], ["name", "name the square"], ["hanging", "spot what hangs"]].forEach(([k, lab]) => c.push(["vk_" + k, lab, () => startVision(k), { on: vision.kind === k }]));
    if (vision.kind === "name" && vision.running) {
      if (!vision.choices.includes(sqName(vision.target))) {
        const ch = new Set([sqName(vision.target)]);
        while (ch.size < 4) {
          const q = Math.floor(Math.random() * 8) * 16 + Math.floor(Math.random() * 8);
          ch.add(sqName(q));
        }
        vision.choices = [...ch].sort(() => Math.random() - 0.5);
      }
      vision.choices.forEach((nm, k) => c.push(["vc" + k, nm, () => {
        if (nm === sqName(vision.target)) {
          vision.hits++;
          play(SFX_MOVE, 0.7);
        } else {
          vision.misses++;
          play(SFX_CHECK, 0.5);
          say(`that was ${sqName(vision.target)}`, 1.5);
        }
        pickTarget();
      }, { solid: true }]));
    }
  }
  if (mode === "openings" && book)
    c.push(["bnext", "next opening", () => setMode("openings")], ["bside", `you: ${book.side ? "black" : "white"}`, () => {
      book.side ^= 1;
      reset();
      flipped = book.side === 1;
      book.reply = clock();
    }], ["study", book.study ? "mode: study" : "mode: recall", () => {
      book.study = !book.study;
      reset();
      flipped = book.side === 1;
      book.reply = clock();
      book.misses = 0;
    }, { on: book.study }], ["keep", repertoire.has(book.i) ? "in my repertoire" : "add to my repertoire", () => {
      if (repertoire.has(book.i))
        repertoire.delete(book.i);
      else
        repertoire.add(book.i);
    }, { on: repertoire.has(book.i) }], ["mine", mineOnly ? `drill: mine (${repertoire.size})` : "drill: all", () => {
      mineOnly = !mineOnly;
      if (mineOnly && !repertoire.size)
        say("add an opening to your repertoire first", 4);
    }, { on: mineOnly }]);
  if (mode === "vision" && vision)
    c.push(["vgo", vision.running ? "restart" : "go again", () => startVision(vision.kind), { solid: !vision.running }]);
  if (mode === "setup" && setup)
    c.push(["side2", setup.side ? "black to move" : "white to move", () => {
      setup.side ^= 1;
    }], ["sclear", "clear", () => setup.b.fill(0)], ["sstart", "start position", () => {
      setup.b = Array.from(new Position(START).b);
      setup.side = 0;
    }], ["sgo", "analyze this", () => {
      const f = setupFen();
      try {
        new Position(f);
        reset(f);
        setup = null;
        setMode("analyze");
        say("your position, analyzed", 3);
      } catch (e) {
        say("that position can't stand: " + (e.message || "check the kings"), 5);
      }
    }, { solid: true }]);
  if (mode === "judge" && judge)
    c.push(["jw", "white better", () => judgeAnswer("jw")], ["je", "equal", () => judgeAnswer("je")], ["jb", "black better", () => judgeAnswer("jb")], ["js", `${judge.hits} of ${judge.tries} right`, null]);
  if (mode === "blind")
    c.push(["peek", peek ? "hide pieces" : "peek", () => {
      peek = !peek;
    }, { on: peek }]);
  if (mode === "guess" && guess)
    c.push(["gscore", `guessed ${guess.hits} of ${guess.tries}${guess.alsoGood ? `, ${guess.alsoGood} as good` : ""}`, null]);
  if (mode === "lessons" || mode === "mates") {
    const i = curLesson();
    c.push(["lprev", "previous", () => openLesson(i - 1)], ["lnum", `${i + 1} / ${deck().length}`, null], ["lnext", mode === "mates" ? "next mate" : "next idea", () => openLesson(i + 1)], ["lagain", "try again", () => openLesson(i)]);
  }
  if (mode === "puzzles" && puzzles.length)
    c.push(["pprev", "previous", () => openPuzzle((puzzleAt + puzzles.length - 1) % puzzles.length)], ["pnum", `${puzzleAt + 1} / ${puzzles.length}`, null], ["pnext", "next puzzle", () => openPuzzle((puzzleAt + 1) % puzzles.length)]);
  return c;
}
const cap0 = (t) => t.charAt(0).toUpperCase() + t.slice(1);
function panel(e, end) {
  const { px, pw, wide } = L;
  let y = L.py;
  const small = !wide, tight = wide && L.ph < 620, gap = small || tight ? 6 : 9;
  if (L.title) {
    phoneHeader(L.title);
    ["sub", "titleRule"].forEach((k) => box(k, "display:none;"));
  } else {
    ["title", "sub", "titleRule"].forEach((k) => box(k, "display:none;"));
    header(L.head);
  }
  const th = small ? 24 : tight ? 22 : 26, fs = small ? 10 : tight ? 10.5 : 11.5, cw = fs * (small ? 0.72 : 0.76), tgap = small ? 6 : 12;
  const tabW = (l) => l.length * cw + 4, label = { ...Object.fromEntries(MODES) }, lw = 0;
  const quick = ["lobby", "tactics", "learn", "analyze"];
  if (!quick.includes(mode))
    quick[3] = mode;
  label._all = tabsOpen ? "close" : "all ▾";
  const groups = !small ? [["", (TAB_GROUPS.find(([, ks]) => ks.includes(mode)) || TAB_GROUPS[0])[1]]] : tabsOpen ? [...TAB_GROUPS.slice(0, -1), [TAB_GROUPS.at(-1)[0], [...TAB_GROUPS.at(-1)[1], "_all"]]] : [["", [...quick, "_all"]]];
  const rows = [];
  for (const [g, ks] of groups) {
    let r = { g, tabs: [] }, rw = lw;
    rows.push(r);
    for (const k of ks) {
      const w = tabW(label[k]);
      if (rw + w > pw && r.tabs.length) {
        r = { g: "", tabs: [] };
        rows.push(r);
        rw = lw;
      }
      r.tabs.push([k, label[k], w]);
      rw += w + tgap;
    }
  }
  rows.forEach((r, ri) => {
    const used = r.tabs.reduce((a, [, , w]) => a + w, 0), sp = small && r.tabs.length > 2 ? (pw - used) / (r.tabs.length - 1) : small ? 22 : tgap;
    let tx = px + lw;
    const ty = y + ri * (th + 2);
    box("tabRule" + ri, `${at(px, ty + th - 1, pw, 1)} background:${RULE}; pointer-events:none;`);
    if (lw)
      box("tabGroup" + ri, `${at(px, ty, lw, th)} display:flex; align-items:center; font:italic 12px ${SANS_ITALIC}; color:${INK_SOFT}; pointer-events:none;`, r.g);
    for (const [k, lab, w] of r.tabs) {
      const on = mode === k;
      const t = box("tab_" + k, `${at(tx, ty, w, th)} display:flex; align-items:center; justify-content:center; font:${on ? 600 : 500} ${fs}px ${SANS}; text-transform:uppercase; letter-spacing:${small ? 0.04 : 0.07}em; color:${on ? PLUM : INK}; border-bottom:2px solid ${on ? PLUM : "transparent"}; white-space:nowrap; &:hover { color:${PLUM} }`, lab, { press: true });
      if (MODE_TIPS[k])
        tip(tx, ty, w, th, MODE_TIPS[k]);
      if (t.press.pressed && k === "_all") {
        play(SFX_TICK, 0.5);
        tabsOpen = !tabsOpen;
      } else if (t.press.pressed && !on) {
        play(SFX_TICK, 0.5);
        setMode(k);
        tabsOpen = false;
      }
      tx += w + sp;
    }
  });
  y += rows.length * (th + 2) + 6;
  const sheet = mode === "lobby" && L.wide || more && !["learn", "vision", "basics", "lobby"].includes(mode) || mode === "play" && (small || tight) && line.length > 0 && !end;
  const bl = sheet ? { head: "", sub: "", color: INK } : bottomLine(e, end), { head, sub: rest } = bl;
  const cap = cap0;
  const hh = small || tight ? 26 : head.length > 40 ? 30 : 40, sh = rest ? small || tight ? 18 : 24 : 0;
  box("bluf", `${at(px, y, pw, hh)} display:flex; align-items:flex-end; font:600 ${small ? 17 : tight ? 21 : head.length > 40 ? 20 : 28}px ${SANS}; letter-spacing:-.015em; line-height:1.05; color:${bl.color}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;`, cap(head));
  box("blufSub", rest ? `${at(px, y + hh + 2, pw, sh)} font:italic ${small || tight ? 13 : 16}px ${SANS_ITALIC}; color:${BROWN}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;` : "display:none;", cap(rest));
  if (!sheet)
    y += hh + sh + (small || tight ? 8 : 14);
  const mh = sheet ? small ? 30 : 26 : small ? 30 : 28, lastBranch = () => branches.filter((b) => b.ply <= cursor).at(-1);
  const row = modeControls(lastBranch);
  if (row.length) {
    let rx = px;
    for (const [k, label, act, o = {}] of row) {
      const w = Math.max(40, label.length * (small ? 6.6 : 7.4) + 14);
      if (rx + w > px + pw) {
        rx = px;
        y += mh + 4;
      }
      if (!act)
        box("m_" + k, `${at(rx, y, w, mh)} display:flex; align-items:center; font:italic ${o.warn ? 700 : 500} ${small ? 13 : 14}px ${SANS_ITALIC}; color:${o.warn ? PENCIL : BROWN}; white-space:nowrap;`, label);
      else {
        tip(rx, y, w, mh, CONTROL_TIPS[k]);
        if (button("m_" + k, rx, y, w, mh, label, !!o.on, small ? 11 : 12, !!o.solid)) {
          play(SFX_TICK, 0.5);
          act();
        }
      }
      rx += w + 6;
    }
    y += mh + 6;
  }
  if (mode === "setup" && setup) {
    const cs = Math.min(38, (pw - 12) / 12), types = [1, 2, 3, 4, 5, 6];
    [0, 1].forEach((c) => types.forEach((t, i) => {
      const v = t | c << 3, cx = px + (c * 6 + i) * (cs + 1), on = setup.brush === v;
      const b = box("pal" + v, `${at(cx, y, cs, cs)} background:${on ? "rgba(27,120,208,.12)" : "transparent"}; border:1px solid ${on ? PLUM : RULE};`, "", { press: true });
      pieceBoxes("palP" + v, v, cx, y, cs, 1);
      if (b.press.pressed) {
        setup.brush = v;
        play(SFX_TICK, 0.4);
      }
    }));
    y += cs + 8;
  }
  if (mode === "lobby") {
    lobby(px, y, pw, L.py + L.ph - y, small || L.py + L.ph - y < 380);
    return;
  }
  if (mode === "learn") {
    learnHome(px, y, pw, L.py + L.ph - y, small);
    return;
  }
  if (mode === "words") {
    wordsPage(px, y, pw, L.py + L.ph - y, small);
    return;
  }
  if (mode === "vision")
    return;
  if (mode === "basics" && basics) {
    const B = BASICS[basics.lv];
    box("basicsText", `${at(px, y, pw, 80)} font:${small ? 14 : 17}px ${SANS}; line-height:1.4; color:${BROWN};`, basics.route ? `the knight needs ${basics.par} moves from here. plan the hops before you tap: knights change square colour every jump.` : `${B.tip} tap a lit square to move. collect every gold dot in ${B.par} moves.`);
    return;
  }
  if (!more) {
    if (mode === "play") {
      const top = flipped ? 0 : 1;
      playerStrip("top", px, y, pw, small ? 40 : 46, top, small);
      y += (small ? 40 : 46) + gap;
    }
    const ch = small ? 54 : tight ? 50 : 64;
    if (mode !== "play") {
      box("card", `${at(px, y, pw, ch)} border-bottom:1px solid ${RULE};`);
      const top = e?.lines[0];
      let big = "…", sub = "reading the position", bestTxt = "";
      if (end) {
        big = /white wins/.test(end) ? "1-0" : /black wins/.test(end) ? "0-1" : "½-½";
        sub = end;
      } else if (top) {
        big = scoreVeiled() ? "—" : scoreText(whiteScore(cursor, top.score));
        const nps = e.ms > 0 ? Math.round(e.nodes / e.ms) : 0;
        const on = openingOf(line.slice(0, cursor).map((l) => l.san));
        sub = `${on ? on + " · " : ""}depth ${e.depth}${e.done ? " · settled" : ""}${more ? ` · ${fmt(e.nodes)} positions${nps ? ` · ${nps}k/s` : ""}` : ""}`;
        bestTxt = veiled() ? "" : `best  ${top.san}`;
      }
      if (engineSide === pos.side && !end)
        sub = "engine is thinking for " + (pos.side ? "black" : "white");
      const bigW = small ? 92 : 120;
      box("evalBig", `${at(px + 10, y + (ch - (small ? 30 : 40)) / 2, bigW, small ? 30 : 40)} font:600 ${small ? 28 : 38}px ${SANS}; letter-spacing:-.03em; line-height:1; color:${INK};`, big);
      tip(px, y, bigW + 10, ch, EVAL_TIP);
      tip(px + bigW + 18, y + (small ? 33 : 36), pw - bigW - 28, 18, "depth: how many moves ahead the engine has looked. settled: it's sure of its answer");
      if (pw - bigW - 130 < 70)
        bestTxt = "";
      box("evalBest", `${at(px + bigW + 18, y + (small ? 5 : 10), pw - bigW - 130, 22)} font:600 ${small ? 15 : 19}px ${SANS}; color:${PLUM}; white-space:nowrap; overflow:hidden;`, bestTxt);
      if (bestTxt)
        tip(px + bigW + 18, y + (small ? 5 : 10), pw - bigW - 130, 22, cap0(sanWords(top.san)));
      box("evalSub", `${at(px + bigW + 18, y + (small ? 33 : 36), pw - bigW - 28, 18)} font:italic 13px ${SANS_ITALIC}; color:${BROWN}; white-space:nowrap; overflow:hidden;`, sub);
      if (top && !end && veiled()) {
        const nudged = nudgePly === cursor;
        const capped3 = mode === "play" && !friend;
        if (button("showHint", px + pw - 112, y + (small ? 6 : 10), 102, small ? 24 : 26, evalOff ? "show engine" : capped3 ? `hint (${hintsLeft} left)` : nudged ? "show the move" : "show hint", false, 13, true)) {
          if (capped3 && hintsLeft <= 0) {
            say("no hints left this game", 3);
          } else if (capped3) {
            hintsLeft--;
            hintPly = cursor;
          } else if (mode === "tactics" && tactic) {
            tactic.failed = true;
            if (nudged)
              hintPly = cursor;
            else
              nudgePly = cursor;
          } else if (nudged || evalOff)
            hintPly = cursor;
          else {
            nudgePly = cursor;
            say(`the ${NAMES[pos.b[mFrom(top.move)] & 7]} on ${sqName(mFrom(top.move))} has the move`, 4);
          }
          play(SFX_TICK, 0.5);
        }
      } else if (top && !end && button("playBest", px + pw - 102, y + (small ? 6 : 10), 92, small ? 24 : 26, "play best", false, 13, true))
        playMove(top.move);
      y += ch + gap;
    } else
      ["card", "evalBig", "evalBest", "evalSub", "showHint", "playBest"].forEach((k) => box(k, "display:none;"));
    {
      const have = [[0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0]], full = [0, 8, 2, 2, 2, 1, 1];
      for (let q = 0;q < 120; q++) {
        if (q & 136) {
          q += 7;
          continue;
        }
        const v = pos.b[q];
        if (v)
          have[v >> 3][v & 7]++;
      }
      let cx = px, n = 0;
      if (startFen !== START || !"analyze play blind guess".includes(mode))
        have[0] = have[1] = full;
      const cs = small ? 16 : 18, mat = [0, 1].map((c) => have[c].reduce((a, k, t) => a + k * PV[t], 0));
      for (const c of [1, 0]) {
        for (const t of [5, 4, 3, 2, 1])
          for (let k = 0;k < Math.max(0, full[t] - have[c][t]); k++) {
            pieceBoxes(`cap${n++}`, t | c << 3, cx, y, cs, 0.9);
            cx += cs * 0.62;
          }
        cx += cs * 0.6;
      }
      const d = mat[0] - mat[1];
      if (n) {
        box("capDiff", `${at(cx, y, 80, cs)} font:600 12px ${SANS}; color:${BROWN}; display:flex; align-items:center;`, d ? `${d > 0 ? "white" : "black"} +${Math.abs(d)}` : "even");
        tip(px, y, cx - px + 60, cs, "the pieces taken so far, and who is ahead in material (pawn 1, knight and bishop 3, rook 5, queen 9)");
        y += cs + 4;
      }
    }
    if (mode === "analyze" && startFen === START && cursor < 24 && (!(tight || small) || more)) {
      const sans = line.slice(0, cursor).map((l) => l.san), nx = new Map;
      for (const [name, mv] of BOOK) {
        const b = mv.split(" ");
        if (b.length > sans.length && sans.every((x, k) => b[k] === x) && !nx.has(b[sans.length]))
          nx.set(b[sans.length], name);
      }
      if (nx.size) {
        const bh2 = small ? 20 : 22;
        box("bookLab", `${at(px, y, 44, bh2)} font:italic 12px ${SANS_ITALIC}; color:${INK_SOFT}; display:flex; align-items:center;`, "book");
        let bx2 = px + 44;
        [...nx].slice(0, 6).forEach(([san, name], k) => {
          const w = san.length * 8 + 16;
          if (bx2 + w > px + pw)
            return;
          tip(bx2, y, w, bh2, name);
          if (button("bk" + k, bx2, y, w, bh2, san, false, 12)) {
            let m = 0;
            try {
              m = pos.parse(san);
            } catch (e) {}
            if (m)
              playMove(m);
          }
          bx2 += w + 4;
        });
        y += bh2 + 4;
      }
    }
    const lh = small ? 20 : 24;
    for (let i = 0;i < (small || tight && !more ? 1 : multi); i++) {
      const l = e?.lines[i];
      if (!l || end || veiled()) {
        continue;
      }
      const st = `${at(px, y, pw, lh)} display:flex; align-items:center; gap:8px; padding:0 8px; font:${small ? 13 : 15}px ${SANS}; color:${i ? INK : PLUM}; font-weight:${i ? 400 : 600}; white-space:nowrap; overflow:hidden; border-bottom:1px solid ${RULE}; &:hover { background:rgba(27,120,208,.06) }`;
      const b = box("line" + i, st, `${scoreText(whiteScore(cursor, l.score))} ${numbered(l.pv, cursor)}`, { press: true });
      if (b.press.pressed)
        playMove(l.move);
      y += lh;
    }
    y += gap;
    let gradeText = "", gradeColor = INK_SOFT;
    if (cursor > 0 && !(online && !end)) {
      const gr = grade(cursor - 1), mv = line[cursor - 1], n = moveNumber(cursor - 1);
      if (gr.g === GRADES.pending)
        gradeText = `${n} ${mv.san}: grading…`;
      else {
        gradeText = `${n} ${mv.san}: ${gr.g.word}`;
        if (!isGood(gr.g) && gr.best)
          gradeText += ` (−${(Math.max(0, gr.loss) / 100).toFixed(2)}), ${gr.best.san} was best`;
        gradeColor = gr.g.color;
      }
    } else
      gradeText = mode === "analyze" ? "play a move, or paste a FEN or PGN below" : "";
    if (clock() < noteUntil) {
      gradeText = note;
      gradeColor = BROWN;
    }
    const why = mode === "analyze" && !retry && (cursor === 0 || grade(cursor - 1).g === GRADES.best) && !pos.outcome() ? planText(pos) : cursor > 0 && !retry ? explain(cursor - 1) : retry ? retry.solved ? "solved. go back to the game, or play on from here." : `puzzle: find the best move for ${pos.side ? "black" : "white"}.` : "";
    const slip = cursor > 0 && !retry && [GRADES.inaccuracy, GRADES.mistake, GRADES.blunder, GRADES.miss].includes(grade(cursor - 1).g);
    const nt = cursor > 0 ? line[cursor - 1].note : "";
    if (gradeText || why || nt || slip || retry) {
      if (cursor > 0 && !(clock() < noteUntil)) {
        const g = grade(cursor - 1).g;
        tip(px, y, pw, 20, `${cap0(sanWords(line[cursor - 1].san))}. ${g.word}: ${GRADE_TIPS[g.word] || ""}`);
      }
      box("grade", `${at(px, y, pw, 20)} font:italic 600 ${small ? 13 : 16}px ${SANS_ITALIC}; color:${gradeColor}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;`, gradeText);
      y += 22;
      const bw = retry ? 118 : slip ? 92 : 0, coachH = nt || why ? small ? 32 : 36 : bw ? 30 : 0;
      box("coach", `${at(px, y, pw - bw - (bw ? 6 : 0), coachH || 1)} font:${small ? 13 : 15}px ${SANS}; line-height:${small ? 15 : 18}px; color:${BROWN}; overflow:hidden;`, (nt ? `your note: ${nt}. ` : "") + why);
      if (slip && button("b_retry", px + pw - bw, y + 2, bw, small ? 24 : 26, "retry it", false, 12)) {
        retry = { ply: cursor - 1, line: line.slice(), evals: evals.slice(), cursor, tries: 0, hints, hintPly };
        goto(cursor - 1);
        hints = true;
        hintPly = -1;
        say("puzzle: find a better move", 3);
      }
      if (retry && button("b_back", px + pw - bw, y + 2, bw, small ? 24 : 26, "back to game", false, 12, true)) {
        if (mode === "puzzles")
          mode = "analyze";
        line = retry.line;
        evals = retry.evals;
        hints = retry.hints;
        hintPly = retry.hintPly;
        const c = retry.cursor;
        retry = null;
        cursor = -1;
        pos = positionAt(c);
        cursor = c;
        selected = -1;
        play(SFX_TICK, 0.5);
      }
      y += coachH + gap;
    }
    const lw0 = cursor > 0 && !retry ? lingoOf(cursor - 1) : null;
    if (lw0) {
      const first = line[cursor - 1].lingoFirst;
      const ww = lw0.length * (small ? 8 : 8.8) + 8, ly = y - gap + 2, anim = `animation:lingoIn .35s ease-out; @keyframes lingoIn { from { opacity:0; transform:translateY(3px) } to { opacity:1; transform:none } }`;
      box("lingoW_" + lw0, `${at(px, ly, ww, 18)} display:flex; align-items:center; font:600 ${small ? 11 : 12}px ${SANS}; color:${PLUM}; text-transform:uppercase; letter-spacing:.06em; white-space:nowrap; pointer-events:none; ${anim}`, lw0);
      box("lingoD", `${at(px + ww, ly, pw - ww, 18)} display:flex; align-items:center; font:italic ${small ? 12 : 13}px ${SANS_ITALIC}; color:${INK_SOFT}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; pointer-events:none;`, first ? LINGO[lw0] : "");
      if (!first)
        tip(px, y - gap + 2, pw, 18, `${lw0}: ${LINGO[lw0]}`);
      y += 18 + gap;
    }
  }
  const bh = sheet ? small ? 30 : 26 : small ? 32 : 30, labels = [
    ["new", "new"],
    ["hints", hints ? "hint mode: on" : "hint mode: off", hints],
    ...more ? [
      ["engine", engineSide < 0 ? "engine plays: off" : engineSide ? "engine plays black" : "engine plays white", engineSide >= 0],
      ["lines", `lines: ${multi}`],
      ["eval", evalOff ? "eval: off" : "eval: on", evalOff],
      ["queen", autoQueen ? "promote: queen" : "promote: ask", autoQueen],
      ["fen", "copy FEN"],
      ["pgn", "copy PGN"],
      ["mute", muted ? "sound: off" : "sound: on", muted],
      ["theme", `board: ${THEMES[theme][0]}`],
      ["pieces", `pieces: ${PIECE_SETS[pieceSet][0]}`],
      ["coords", coords ? "coordinates: on" : "coordinates: off", !coords],
      ["focus", "focus mode"]
    ] : []
  ];
  let bxp = px;
  if (more)
    for (const [k, label, on] of labels) {
      const w = Math.max(34, label.length * (small ? 6.8 : 7.5) + 16);
      if (bxp + w > px + pw || k === "engine" && bxp > px) {
        bxp = px;
        y += bh + 6;
      }
      tip(bxp, y, w, bh, CONTROL_TIPS[k]);
      if (button("b_" + k, bxp, y, w, bh, label, on, small ? 12 : 13)) {
        play(SFX_TICK, 0.5);
        if (k === "new") {
          branches = [];
          if (mode === "endgame") {
            startDrill(drill);
            continue;
          }
          if (mode === "guess")
            setMode("analyze");
          reset();
          if (mode === "play") {
            youSide = 0;
            engineSide = friend ? -1 : 1;
            flipped = false;
            engineSince = clock();
            startClocks();
          }
          if (mode === "tactics")
            startTactics(tactic?.kind || "theme");
          if (mode === "basics")
            openBasics(basics?.lv || 0);
        } else if (k === "engine") {
          engineSide = engineSide < 0 ? pos.side ^ 1 : engineSide === (pos.side ^ 1) ? pos.side : -1;
          engineSince = clock();
          if (engineSide >= 0)
            say(`the engine plays ${engineSide ? "black" : "white"}`);
        } else if (k === "lines") {
          multi = multi % 5 + 1;
          delete evals[cursor];
          job.ply = -1;
        } else if (k === "hints") {
          hints = !hints;
          hintPly = -1;
          say(hints ? "hint mode: the engine keeps quiet till you ask" : "hint mode off");
        } else if (k === "mute") {
          muted = !muted;
        } else if (k === "eval") {
          evalOff = !evalOff;
          hintPly = -1;
          say(evalOff ? "eval off: think it through yourself. show engine brings it back here" : "eval on");
        } else if (k === "queen") {
          autoQueen = !autoQueen;
        } else if (k === "theme") {
          do
            theme = (theme + 1) % THEMES.length;
          while (!owns(THEMES[theme][3]));
        } else if (k === "pieces") {
          do
            pieceSet = (pieceSet + 1) % PIECE_SETS.length;
          while (!owns(PIECE_SETS[pieceSet][2]));
        } else if (k === "coords")
          coords = !coords;
        else if (k === "focus") {
          focus = true;
          say("focus: z or leave focus brings the page back", 3);
        } else if (k === "fen")
          copy(pos.fen(), "FEN");
        else if (k === "pgn")
          copy(pgn(), "PGN");
      }
      bxp += w + 6;
    }
  if (more)
    y += bh + gap;
  if (more || mode === "guess") {
    const input = box("input", `${at(px, y, pw - 70, bh)} font:14px ${SANS}; color:${INK}; background:transparent; border:none; border-bottom:1px solid ${INK}; padding:0 2px; display:flex; align-items:center; white-space:nowrap; overflow:hidden;`, "", { input: true });
    const empty = !(input.text && input.text.length) && !input.textInput?.focused;
    box("inputHint", `${at(px + 3, y, pw - 90, bh)} font:italic 14px ${SANS_ITALIC}; color:${INK_SOFT}; display:flex; align-items:center; pointer-events:none;` + (empty ? "" : "display:none;"), "a move (Nf3), a FEN or PGN, or note: …");
    if (button("b_load", px + pw - 62, y, 62, bh, "go", false, 13, true)) {
      if (enter(input.text))
        input.text = "";
    }
    y += bh + 2;
  }
  if (!pointer.touch && more)
    box("keys", `${at(px, y, pw, 16)} font:italic 12px ${SANS_ITALIC}; color:${INK_SOFT}; white-space:nowrap; overflow:hidden; pointer-events:none;`, "keys: ← → or the wheel step through moves · home / end · f flips · h hint · z focus · right-drag draws arrows");
  y += (pointer.touch || !more ? 0 : 16) + gap;
  const navH = small ? 44 : 38, stripH = mode === "play" && !more ? small ? 40 : 46 : 0, bottom = L.py + L.ph - navH - 4 - (stripH ? stripH + 6 : 0);
  navBar(px, L.py + L.ph - navH, pw, navH, small);
  if (stripH)
    playerStrip("bot", px, bottom + 4, pw, stripH, flipped ? 1 : 0, small);
  else
    ["bot", "botN", "botR", "botD", "botC"].forEach((k) => box("strip_" + k, "display:none;"));
  const rv = (small ? 34 : 48) + 4 + (small ? 22 : 24) * 2 + 2 + gap;
  const sheetMin = (small ? 22 : 24) * 3;
  if (more)
    return;
  if (line.length && bottom - y < rv + sheetMin) {
    const h = Math.min(bottom - y, sheetMin);
    scoresheet(px, y, pw, h, small);
    y += h + gap;
    if (bottom - y >= rv)
      review(px, y, pw, small, gap);
    return;
  }
  if (line.length)
    y = review(px, y, pw, small, gap);
  scoresheet(px, y, pw, bottom - y, small);
}
function header(hd) {
  const { x, y, w, h } = hd, ic = h - 16;
  box("hdrBar", `${at(0, y + h - 1, canvas.width, 1)} background:${RULE}; pointer-events:none;`);
  box("hdrIcon", `${at(x, y + 8, ic, ic)} background-image:url("${PIECE_SETS[pieceSet][1]}"); background-size:1200% 100%; background-position:${7 / 11 * 100}% 0%; pointer-events:none;`);
  const logo = box("hdrLogo", `${at(x + ic + 6, y, 120, h)} display:flex; align-items:center; font:400 ${h > 48 ? 27 : 23}px ${SANS}; letter-spacing:-.01em; color:#555; &:hover { color:${PLUM} }`, "I-Chess", { press: true });
  if (logo.press.pressed && mode !== "lobby") {
    play(SFX_TICK, 0.5);
    setMode("lobby");
  }
  let nx = x + ic + 6 + (h > 48 ? 118 : 104);
  for (const [g, ks] of TAB_GROUPS) {
    const on = ks.includes(mode), gw = g.length * 9.5 + 24;
    const b = box("hdrNav_" + g, `${at(nx, y, gw, h)} display:flex; align-items:center; justify-content:center; font:${on ? 600 : 500} 13px ${SANS}; text-transform:uppercase; letter-spacing:.06em; color:${on ? PLUM : "#666"}; &:hover { color:${PLUM}; background:rgba(0,0,0,.03) }`, g, { press: true });
    if (MODE_TIPS[ks[0]])
      tip(nx, y, gw, h, ks.map((k) => Object.fromEntries(MODES)[k]).join(" · "));
    if (b.press.pressed && !on) {
      play(SFX_TICK, 0.5);
      setMode(ks[0]);
    }
    nx += gw + 4;
  }
  const sb = box("hdrShop", `${at(nx, y, 70, h)} display:flex; align-items:center; justify-content:center; font:${shopOpen ? 600 : 500} 13px ${SANS}; text-transform:uppercase; letter-spacing:.06em; color:${shopOpen ? PLUM : "#666"}; &:hover { color:${PLUM}; background:rgba(0,0,0,.03) }`, "shop", { press: true });
  if (sb.press.pressed) {
    play(SFX_TICK, 0.5);
    shopOpen = !shopOpen;
  }
  const here = [...having("fan")].length;
  box("hdrOnline", `${at(x + w - 220, y, 220, h)} display:flex; align-items:center; justify-content:flex-end; gap:6px; font:400 13px ${SANS}; color:#777; pointer-events:none;`, `● ${here} online here`);
}
function phoneHeader(t) {
  const { x, y, w } = t, h = 26;
  box("hdrIcon", `${at(x, y, h, h)} background-image:url("${PIECE_SETS[pieceSet][1]}"); background-size:1200% 100%; background-position:${7 / 11 * 100}% 0%; pointer-events:none;`);
  const logo = box("title", `${at(x + h + 4, y, 100, h)} display:flex; align-items:center; font:400 20px ${SANS}; letter-spacing:-.01em; color:#555;`, "I-Chess", { press: true });
  if (logo.press.pressed && mode !== "lobby") {
    play(SFX_TICK, 0.5);
    setMode("lobby");
  }
  const here = [...having("fan")].length;
  box("hdrOnline", `${at(x + w - 170, y, 100, h)} display:flex; align-items:center; justify-content:flex-end; font:400 12px ${SANS}; color:#777; pointer-events:none;`, `● ${here} online`);
  const sb = box("hdrShop", `${at(x + w - 60, y, 60, h)} display:flex; align-items:center; justify-content:center; font:${shopOpen ? 600 : 500} 12px ${SANS}; text-transform:uppercase; letter-spacing:.06em; color:${shopOpen ? PLUM : "#666"};`, "shop", { press: true });
  if (sb.press.pressed) {
    play(SFX_TICK, 0.5);
    shopOpen = !shopOpen;
  }
}
function playerStrip(key, x, y, w, h, side, small) {
  const isEngine = !online && !friend && side === engineSide, oppName = online && side !== online.side ? online.opp?.seat?.who?.name || "opponent" : "";
  const wt = watch ? watchSeat(side) : null;
  const name = wt ? `${wt.who?.name || "player"}  ${ratingOf(wt.who)}` : oppName ? `${oppName}  ${ratingOf(online.opp?.seat?.who)}` : friend ? side ? "black" : "white" : isEngine ? `engine · ${STRENGTHS[strength].name}` : `${me?.name || "you"}${online ? "  " + ratingOf(me) : ""}`;
  const running = clocks && !clocks.flag && !ended() && line.length > 0 && cursor === line.length && pos.side === side, t = clocks ? clocks.t[side] : 0, low = clocks && t < 20;
  const cw = clocks ? small ? 96 : 120 : 0;
  box("strip_" + key, `${at(x, y, w, h)} pointer-events:none;`);
  box("strip_" + key + "D", `${at(x + 2, y + h / 2 - 6, 12, 12)} border-radius:50%; background:${side ? "#333" : "#fff"}; border:1px solid #999; pointer-events:none;`);
  box("strip_" + key + "N", `${at(x + 22, y, w - cw - 30, h)} display:flex; align-items:center; gap:8px; font:500 ${small ? 14 : 16}px ${SANS}; color:${INK}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; pointer-events:none;`, name + (isEngine ? `  ${ENGINE_RATING[strength]}` : ""));
  box("strip_" + key + "R", "display:none;");
  box("strip_" + key + "C", clocks ? `${at(x + w - cw, y, cw, h)} display:flex; align-items:center; justify-content:flex-end; padding:0 12px; border-radius:4px; font:${running ? 600 : 400} ${small ? 24 : 30}px ${SANS}; font-variant-numeric:tabular-nums; letter-spacing:.01em; color:${running ? low ? "#fff" : "#2b2b2b" : "rgba(0,0,0,.45)"}; background:${running ? low ? "#c33" : "#d0e0bd" : "#e7e5e2"}; pointer-events:none;` : "display:none;", clocks ? mmss(Math.max(0, t)) : "");
}
function navBar(x, y, w, h, small) {
  box("navBar", `${at(x, y, w, h)} border-top:1px solid ${RULE};`);
  const items = [["first", "«", () => goto(0)], ["undo", "‹", () => goto(cursor - 1)], ["redo", "›", () => goto(cursor + 1)], ["last", "»", () => goto(line.length)], ["flip", "flip", () => {
    flipped = !flipped;
    play(SFX_TICK, 0.5);
  }], ["more", more ? "close" : "menu", () => {
    more = !more;
    play(SFX_TICK, 0.5);
  }, more]];
  const bw = w / items.length;
  items.forEach(([k, g, act, on], i) => {
    const bx = x + i * bw, big = g.length === 1;
    if (CONTROL_TIPS[k])
      tip(bx, y, bw, h, CONTROL_TIPS[k]);
    const b = box("nav_" + k, `${at(bx + 2, y + 4, bw - 4, h - 6)} display:flex; align-items:center; justify-content:center; border-radius:6px; font:${big ? 400 : 500} ${big ? small ? 26 : 24 : 13}px ${SANS}; line-height:1; padding-bottom:${big ? 3 : 0}px; color:${on ? PLUM : INK}; background:${on ? "rgba(27,120,208,.11)" : "transparent"}; &:hover { background:rgba(0,0,0,.07) } &:active { background:rgba(27,120,208,.18) }`, g, { press: true });
    if (b.press.pressed)
      act();
  });
}
function moveAcc(i, side, g) {
  const sign = side ? -1 : 1, before = winPct(capped(sign * whiteScore(i, g.best.score)) * sign), after = winPct(capped(sign * whiteScore(i, g.played)) * sign), lost = Math.max(0, side ? after - before : before - after);
  return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * lost) - 3.1669));
}
const winPct = (cp) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
function whiteAt(ply) {
  if (ply > 0 && line[ply - 1].end) {
    const end = line[ply - 1].end;
    return /white wins/.test(end) ? MATE : /black wins/.test(end) ? -MATE : 0;
  }
  const e = evals[ply];
  if (!e || e.depth < 4 || !e.lines.length)
    return null;
  return whiteScore(ply, e.lines[0].score);
}
function review(px, y, pw, small, gap) {
  const gh = small ? 34 : 48, n = line.length + 1, cw = pw / n, mid = gh / 2;
  box("graph", `${at(px, y, pw, gh)} background:#ddd3da; border-top:1px solid ${RULE}; border-bottom:1px solid ${RULE};`);
  for (let i = 0;i < n; i++) {
    const s = whiteAt(i), share = s === null ? 0.5 : Math.abs(s) > MATE - 300 ? s > 0 ? 1 : 0 : winPct(capped(s)) / 100;
    const wh = Math.max(1, gh * share), here = i === cursor;
    const g = i > 0 ? grade(i - 1).g : null, mark = g === GRADES.blunder ? PENCIL : g === GRADES.mistake || g === GRADES.miss ? ORANGE : g === GRADES.brilliant ? "#17808a" : g === GRADES.great ? "#3a6ea5" : null;
    const b = box("gc" + i, `${at(px + i * cw, y, Math.max(1, cw + 0.5), gh)} display:flex; flex-direction:column; justify-content:flex-end; &:hover { background:rgba(27,120,208,.25) }`, "", { press: true });
    box("gw" + i, `${at(px + i * cw, y + gh - wh, Math.max(1, cw + 0.5), wh)} background:${here ? "#f3e6ee" : s === null ? "rgba(251,248,240,.5)" : "#fbf8f0"}; pointer-events:none;`);
    if (mark)
      box("gm" + i, `${at(px + i * cw + cw / 2 - 3, y + gh - wh - 3, 6, 6)} background:${mark}; border-radius:50%; pointer-events:none;`);
    if (b.press.pressed)
      goto(i);
  }
  box("graphMid", `${at(px, y + mid, pw, 1)} background:${BROWN}; opacity:.3; pointer-events:none;`);
  box("graphCur", `${at(px + cursor * cw + cw / 2 - 1, y, 2, gh)} background:${PENCIL}; pointer-events:none;`);
  y += gh + 4;
  const side0 = new Position(startFen).side, acc = [[], []], slips = [[0, 0, 0], [0, 0, 0]];
  let pending = 0;
  for (let i = 0;i < line.length; i++) {
    const g = grade(i), side = (side0 + i) % 2;
    if (g.g === GRADES.pending || g.played === undefined) {
      pending++;
      continue;
    }
    acc[side].push(moveAcc(i, side, g));
    if (g.g === GRADES.inaccuracy)
      slips[side][0]++;
    else if (g.g === GRADES.mistake || g.g === GRADES.miss)
      slips[side][1]++;
    else if (g.g === GRADES.blunder)
      slips[side][2]++;
  }
  const said = (k) => {
    const a = acc[k], s = slips[k];
    if (!a.length)
      return "…";
    const pct = Math.round(a.reduce((x, v) => x + v, 0) / a.length);
    const bits = [];
    if (s[2])
      bits.push(`${s[2]}??`);
    if (s[1])
      bits.push(`${s[1]}?`);
    if (s[0])
      bits.push(`${s[0]}?!`);
    return `${pct}%${bits.length ? " " + bits.join(" ") : ""}`;
  };
  const rh = small ? 22 : 24, nb = 98;
  const aw = (pw - nb - 8) / 2, accSt = `display:flex; align-items:center; font:italic 700 ${small ? 12 : 13}px ${SANS_ITALIC}; color:${INK}; white-space:nowrap; overflow:hidden;`;
  box("accW", `${at(px, y, aw, rh)} ${accSt}`, `white ${said(0)}`);
  tip(px, y, aw * 2, rh, "accuracy: how close each side's moves came to the engine's best, 100% is perfect. ?? blunders, ? mistakes, ?! inaccuracies");
  tip(px, y - gh - 4, pw, gh, "the game's story: light is white's share, shaded is black's. dots mark mistakes. press a column to go there");
  box("accB", `${at(px + aw, y, aw, rh)} ${accSt}`, `black ${said(1)}${pending ? `  · ${pending} to grade` : ""}`);
  tip(px + pw - nb, y, nb, rh, CONTROL_TIPS.slip);
  if (button("b_slip", px + pw - nb, y, nb, rh - 2, "next slip", false, 12)) {
    let to = -1;
    for (let k = 1;k <= line.length; k++) {
      const i = (cursor + k - 1) % line.length, g = grade(i).g;
      if (isSlip(g)) {
        to = i;
        break;
      }
    }
    if (to >= 0)
      goto(to + 1);
    else
      say("no mistakes or blunders found yet");
  }
  y += rh + 2;
  const you = flipped ? 1 : 0, ph = [[], [], []], kinds = {};
  for (let i = 0;i < line.length; i++) {
    if ((side0 + i) % 2 !== you)
      continue;
    const g = grade(i);
    if (g.g === GRADES.pending || g.played === undefined)
      continue;
    ph[phaseOf(i)].push(moveAcc(i, you, g));
    if (isSlip(g.g)) {
      const k = slipKind(i);
      kinds[k] = (kinds[k] || 0) + 1;
    }
  }
  const avg = (a) => a.length ? Math.round(a.reduce((x, v) => x + v, 0) / a.length) : null, all = avg(ph.flat()), names = ["opening", "middlegame", "endgame"];
  const est = acc[you].length >= 6 && all !== null ? `${you ? "black" : "white"} played like ~${eloOf(all)} · ` + names.map((n, k) => `${n} ${avg(ph[k]) ?? "—"}${avg(ph[k]) !== null ? "%" : ""}`).join(" · ") : `a rating guess comes after six graded moves by ${you ? "black" : "white"}`;
  const worst = names.map((n, k) => [avg(ph[k]), n]).filter(([a]) => a !== null).sort((a, b) => a[0] - b[0])[0], topKind = Object.entries(kinds).sort((a, b) => b[1] - a[1])[0];
  if (all !== null && acc[you].length >= 6)
    insight = `last game reviewed: ~${eloOf(all)}${worst ? `, weakest in the ${worst[1]} (${worst[0]}%)` : ""}${topKind ? `; most slips ${topKind[0]}` : ""}.`;
  const kb = 108;
  box("est", `${at(px, y, pw - kb - 8, rh)} display:flex; align-items:center; font:${small ? 11 : 12}px ${SANS}; color:${BROWN}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;`, est);
  tip(px, y, pw - kb - 8, rh, "a rough rating from this game's accuracy (my scale, not an official one), and accuracy in each phase. the board's bottom side is the one rated: flip to rate the other");
  tip(px + pw - kb, y, kb, rh, CONTROL_TIPS.key);
  if (button("b_key", px + pw - kb, y, kb, rh - 2, "key moment", false, 12)) {
    const km = keyMoments();
    if (!km.length)
      say("no key moments graded yet. give the engine a moment");
    else {
      const k = km.findIndex((i) => i + 1 > cursor), j = k < 0 ? 0 : k, i = km[j];
      goto(i + 1);
      say(`key moment ${j + 1} of ${km.length}: ${moveNumber(i)} ${line[i].san}, ${grade(i).g.word}`, 5);
    }
  }
  return y + rh + gap;
}
function startGame(ci, vsFriend = false) {
  clockAt = ci;
  friend = vsFriend;
  branches = [];
  reset();
  setMode("play");
  if (!friend) {
    const side = lobbySide === 2 ? Math.random() < 0.5 ? 0 : 1 : lobbySide;
    youSide = side;
    engineSide = side ^ 1;
    flipped = side === 1;
    engineSince = clock();
  }
  say(friend ? `${CLOCKS[ci] ? CLOCKS[ci][0] / 60 + "+" + CLOCKS[ci][1] : "no clock"}: two players, one board` : `${CLOCKS[ci] ? CLOCKS[ci][0] / 60 + "+" + CLOCKS[ci][1] + " " + speedName(CLOCKS[ci]) : "unlimited"}: you play ${youSide ? "black" : "white"}`, 4);
  play(SFX_MOVE, 0.6);
}
function lobby(x, y, w, h, small) {
  if (L.lobbyWide)
    lobbyAside();
  if (!small && w > 560)
    return lobbyWide(x, y, w, h);
  const cols = 3, gap = small ? 5 : 8, rowsN = 4, foot = (small ? 30 + 6 + 34 + 4 : 3 * 40 + 40) + (small ? 31 : 36);
  const th = Math.max(small ? 36 : 44, Math.min(small ? 64 : 92, (h - foot - gap * rowsN) / rowsN)), tw = (w - gap * (cols - 1)) / cols;
  lobbyTiles(x, y, w, h, th, gap, small);
  y += rowsN * (th + gap) + (small ? 4 : 8);
  const here = [...having("fan")].length, iw = 116, sw0 = -6;
  box("lobbyHere", `${at(x, y, w - iw - sw0 - 12, small ? 26 : 28)} display:flex; align-items:center; font:400 12.5px ${SANS}; color:${mySeek ? PLUM : BROWN}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;`, mySeek ? `waiting for someone to tap ${CLOCKS[mySeek.seek.tc] ? CLOCKS[mySeek.seek.tc][0] / 60 + "+" + CLOCKS[mySeek.seek.tc][1] : "∞"}. tap it again to cancel` : here > 1 ? `${here} players here. tap a time to play one of them` : "nobody else here yet. invite a friend, or play the computer");
  if (button("invite", x + w - iw, y, iw, small ? 26 : 28, "invite a friend", false, 12)) {
    try {
      open("spawn:invite");
    } catch (e) {}
  }
  y += (small ? 26 : 28) + (small ? 5 : 8);
  const lh = small ? 30 : 32, lvW = Math.min(36, (w * 0.55 - 70) / 5);
  box("lvLab", `${at(x, y, 60, lh)} display:flex; align-items:center; font:500 13px ${SANS}; color:${BROWN};`, "level");
  for (let k = 1;k <= 5; k++) {
    tip(x + 50 + (k - 1) * (lvW + 4), y, lvW, lh, `${STRENGTHS[k].name}, about ${ENGINE_RATING[k]}`);
    if (button("lv" + k, x + 50 + (k - 1) * (lvW + 4), y, lvW, lh, String(k), strength === k, 13)) {
      strength = k;
      play(SFX_TICK, 0.5);
    }
  }
  const sx = x + 50 + 5 * (lvW + 4) + 12, sw = (x + w - sx - 8) / 3;
  [["white", 0], [sw < 64 ? "any" : "random", 2], ["black", 1]].forEach(([lab, v], i) => {
    if (button("side" + v, sx + i * (sw + 4), y, sw, lh, lab, lobbySide === v, small ? 11 : 12)) {
      lobbySide = v;
      play(SFX_TICK, 0.5);
    }
  });
  y += lh + (small ? 6 : 12);
  const bh = small ? 34 : 38;
  const ways = [["vsEngine", "play the computer", "no clock, the level above", () => startGame(0)], ["vsFriend", "play with a friend", "same screen, take turns", () => startGame(clockAt || 5, true)], ["toBoard", "analysis board", "move freely, the engine reads along", () => setMode("analyze")]];
  const short = { vsEngine: "computer", vsFriend: "a friend", toBoard: "analysis" }, ww = small ? (w - 8) / 3 : w;
  ways.forEach(([k, lab, sub, act], i) => {
    if (small) {
      if (button("way_" + k, x + i * (ww + 4), y, ww, bh, short[k], false, 12)) {
        play(SFX_TICK, 0.5);
        act();
      }
      box("wayS_" + k, "display:none;");
      return;
    }
    const b = box("way_" + k, `${at(x, y + i * (bh + 4), w, bh)} display:flex; align-items:center; padding:0 14px; justify-content:space-between; background:#ffffff; border:1px solid ${RULE}; border-radius:5px; font:500 ${small ? 13 : 14}px ${SANS}; text-transform:uppercase; letter-spacing:.05em; color:${INK}; &:hover { background:rgba(27,120,208,.08); color:${PLUM} }`, lab, { press: true });
    box("wayS_" + k, `${at(x + w - 240, y + i * (bh + 4), 226, bh)} display:flex; align-items:center; justify-content:flex-end; font:400 12px ${SANS}; color:${BROWN}; pointer-events:none;${w < 380 ? " display:none;" : ""}`, sub);
    if (b.press.pressed) {
      play(SFX_TICK, 0.5);
      act();
    }
  });
}
function lobbyTiles(x, y, w, h, th, gap, small) {
  const cols = 3, tw = (w - gap * (cols - 1)) / cols, order = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0];
  order.forEach((ci, i) => {
    const c = CLOCKS[ci], tx = x + i % cols * (tw + gap), ty = y + Math.floor(i / cols) * (th + gap), big = th > 60;
    const waiting = [...having("seek")].filter((q) => q.seek.tc === ci && q.seek.by && q.seek.by !== me).length, mineHere = mySeek?.seek?.tc === ci;
    const t = box("qp" + i, `${at(tx, ty, tw, th)} background:${mineHere ? "rgba(27,120,208,.12)" : "#ffffff"}; border:1px solid ${mineHere ? PLUM : RULE}; border-radius:5px; box-shadow:0 1px 2px rgba(0,0,0,.07); transition:background .12s; &:hover { background:rgba(27,120,208,.08); border-color:rgba(27,120,208,.45) } &:active { background:rgba(27,120,208,.16) }`, "", { press: true });
    box("qpT" + i, `${at(tx, ty + th / 2 - (big ? 26 : small ? 19 : 17), tw, big ? 34 : 22)} display:flex; justify-content:center; align-items:center; font:400 ${big ? 30 : small ? 19 : 20}px ${SANS}; color:${INK}; pointer-events:none;`, c ? `${c[0] / 60}+${c[1]}` : "∞");
    box("qpS" + i, `${at(tx, ty + th / 2 + (big ? 10 : small ? 4 : 5), tw, small ? 16 : 20)} align-items:center; display:flex; justify-content:center; font:${waiting || mineHere ? 600 : 400} ${big ? 16 : small ? 12 : 13}px ${SANS}; color:${waiting || mineHere ? PLUM : BROWN}; pointer-events:none;`, mineHere ? "waiting…" : waiting ? `${waiting} waiting` : cap0(speedName(c)));
    box("qpW" + i, "display:none;");
    tip(tx, ty, tw, th, c ? `${c[0] / 60} minutes each, ${c[1]} second${c[1] === 1 ? "" : "s"} added per move` : "no clock: take all the time you like");
    if (t.press.pressed)
      seekOrJoin(ci);
  });
}
function lobbyWide(x, y, w, h) {
  const gap = 10, gw = Math.round(w * 0.62), th = Math.max(48, Math.min(120, (h - gap * 3) / 4));
  lobbyTiles(x, y, gw, h, th, gap, false);
  const rx = x + gw + 18, rw = w - gw - 18;
  let ry = y;
  const bh = Math.max(44, Math.min(62, (h - 200) / 3));
  [["vsEngine", "play the computer", `level ${strength}, no clock`, () => startGame(0)], ["vsFriend", "play with a friend", "same screen, take turns", () => startGame(clockAt || 5, true)], ["toBoard", "analysis board", "move freely, the engine reads", () => setMode("analyze")]].forEach(([k, lab, sub, act]) => {
    const b = box("way_" + k, `${at(rx, ry, rw, bh)} display:flex; align-items:center; justify-content:center; padding-bottom:${bh > 52 ? 14 : 0}px; background:#ffffff; border:1px solid ${RULE}; border-radius:5px; box-shadow:0 1px 2px rgba(0,0,0,.07); font:500 14px ${SANS}; text-transform:uppercase; letter-spacing:.06em; color:${INK}; &:hover { background:rgba(27,120,208,.08); color:${PLUM} }`, lab, { press: true });
    box("wayS_" + k, bh > 52 ? `${at(rx, ry + bh / 2 + 4, rw, 18)} display:flex; justify-content:center; font:400 12px ${SANS}; color:${BROWN}; pointer-events:none;` : "display:none;", sub);
    if (b.press.pressed) {
      play(SFX_TICK, 0.5);
      act();
    }
    ry += bh + 8;
  });
  ry += 4;
  const lh = 30, lvW = (rw - 4 * 4) / 5;
  box("lvLab", `${at(rx, ry, rw, 18)} font:500 11px ${SANS}; text-transform:uppercase; letter-spacing:.08em; color:${BROWN};`, `computer level · ${STRENGTHS[strength].name}`);
  ry += 20;
  for (let k = 1;k <= 5; k++) {
    tip(rx + (k - 1) * (lvW + 4), ry, lvW, lh, `${STRENGTHS[k].name}, about ${ENGINE_RATING[k]}`);
    if (button("lv" + k, rx + (k - 1) * (lvW + 4), ry, lvW, lh, String(k), strength === k, 13)) {
      strength = k;
      play(SFX_TICK, 0.5);
    }
  }
  ry += lh + 8;
  const sw = (rw - 8) / 3;
  [["white", 0], ["random", 2], ["black", 1]].forEach(([lab, v], i) => {
    if (button("side" + v, rx + i * (sw + 4), ry, sw, lh, lab, lobbySide === v, 12)) {
      lobbySide = v;
      play(SFX_TICK, 0.5);
    }
  });
  ry += lh + 12;
  const here = [...having("fan")].length;
  box("lobbyHere", `${at(rx, ry, rw, 34)} font:400 12.5px ${SANS}; line-height:1.35; color:${mySeek ? PLUM : BROWN}; overflow:hidden;`, mySeek ? `waiting for someone to tap ${CLOCKS[mySeek.seek.tc] ? CLOCKS[mySeek.seek.tc][0] / 60 + "+" + CLOCKS[mySeek.seek.tc][1] : "∞"}. tap it again to cancel` : here > 1 ? `${here} players here: tap a time to play one of them` : "nobody else here yet: invite a friend, or play the computer");
  ry += 38;
  if (ry + 30 <= y + h) {
    if (button("invite", rx, ry, rw, 30, "invite a friend", false, 12)) {
      try {
        open("spawn:invite");
      } catch (e) {}
    }
  } else
    box("b_invite", "display:none;");
}
function lobbyAside() {
  const x = L.barX, w = L.bx + L.sq * 8 - L.barX, y0 = L.by + L.sq * 8 + GUT + 14, bottom = canvas.height - 14;
  box("asideHead", `${at(x, y0, w, 20)} font:500 11px ${SANS}; text-transform:uppercase; letter-spacing:.08em; color:${BROWN}; pointer-events:none;`, "online here");
  const games = liveGames().slice(0, 4), room0 = Math.max(0, Math.floor((bottom - y0 - 24 - (games.length ? 30 + games.length * 30 : 0)) / 24));
  const fans = [...having("fan")].filter((t) => t.player?.name).sort((a, b) => (b.fan.rating || 1500) - (a.fan.rating || 1500)).slice(0, Math.min(8, room0));
  for (let i = 0;i < 8; i++) {
    const f = fans[i];
    box("aside" + i, f ? `${at(x, y0 + 24 + i * 24, w, 22)} display:flex; align-items:center; font:400 14px ${SANS}; color:${INK}; white-space:nowrap; overflow:hidden; pointer-events:none;` : "display:none;", f ? `● ${f.player.name}${t0(f.player.name)}` : "");
    box("asideR" + i, f ? `${at(x, y0 + 24 + i * 24, w, 22)} display:flex; align-items:center; justify-content:flex-end; font:400 13px ${SANS}; color:${BROWN}; font-variant-numeric:tabular-nums; pointer-events:none;` : "display:none;", f ? String(f.fan.rating || 1500) : "");
  }
  let gy = y0 + 24 + fans.length * 24 + 12;
  box("liveHead", games.length ? `${at(x, gy, w, 20)} font:500 11px ${SANS}; text-transform:uppercase; letter-spacing:.08em; color:${BROWN}; pointer-events:none;` : "display:none;", "live games · watch");
  gy += 22;
  for (let i = 0;i < 4; i++) {
    const g = games[i];
    const b = box("live" + i, g ? `${at(x, gy + i * 30, w, 26)} display:flex; align-items:center; padding:0 8px; border-radius:4px; background:#fff; border:1px solid ${RULE}; font:400 12.5px ${SANS}; color:${INK}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; &:hover { color:${PLUM}; border-color:rgba(27,120,208,.45) }` : "display:none;", g ? `${g.w.seat.who?.name || "?"} vs ${g.b.seat.who?.name || "?"} · ${CLOCKS[g.w.seat.tc] ? CLOCKS[g.w.seat.tc][0] / 60 + "+" + CLOCKS[g.w.seat.tc][1] : "∞"}` : "", { press: true });
    if (g && b.press.pressed)
      startWatch(g.game);
  }
}
const t0 = (n) => n === me?.name ? " (you)" : "";
room.maxPlayers = 200;
let watch = null;
let mySeek = null, online = null;
function seekOrJoin(ci) {
  play(SFX_TICK, 0.5);
  if (mySeek?.seek?.tc === ci) {
    destroy(mySeek);
    mySeek = null;
    return;
  }
  const other = [...having("seek")].find((q) => q.seek.tc === ci && q.seek.by && q.seek.by !== me);
  if (other) {
    const want = other.seek.side, side = want === 0 ? 1 : want === 1 ? 0 : lobbySide !== 2 ? lobbySide : Date.now() & 1;
    joinGame(other.seek.id, side, ci);
    return;
  }
  if (mySeek)
    destroy(mySeek);
  let h = Date.now() >>> 0;
  for (const ch of me?.name || "")
    h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  mySeek = spawn({ seek: { id: h || 1, tc: ci, side: lobbySide, by: me } });
}
function joinGame(game, side, tc) {
  if (mySeek) {
    destroy(mySeek);
    mySeek = null;
  }
  clockAt = tc;
  friend = false;
  branches = [];
  reset();
  setMode("play");
  engineSide = -1;
  youSide = side;
  flipped = side === 1;
  hintsLeft = 0;
  const c = CLOCKS[tc];
  online = { game, side, tc, opp: null, since: clock(), remote: false, result: "", mine: spawn({ seat: { game, side, tc, who: me, n: 0, left: c ? c[0] : 0, at: 0, over: 0 } }) };
  noteUntil = 0;
  say(`you play ${side ? "black" : "white"}${c ? `, ${c[0] / 60}+${c[1]}` : ""}`, 4);
  play(SFX_MOVE, 0.6);
}
function leaveOnline() {
  if (!online)
    return;
  if (online.mine?.seat !== undefined) {
    if (!ended() && online.opp)
      online.mine.seat.over = 1;
    destroy(online.mine);
  }
  online = null;
  clocks = null;
}
function liveGames() {
  const by = new Map;
  for (const t of having("seat"))
    if (t.seat.who) {
      const g = by.get(t.seat.game) || [];
      g.push(t);
      by.set(t.seat.game, g);
    }
  return [...by.entries()].filter(([, g]) => g.length === 2 && !g.some((t) => t.seat.who === me) && !g.some((t) => t.seat.over === 1)).map(([game, g]) => ({ game, w: g.find((t) => t.seat.side === 0), b: g.find((t) => t.seat.side === 1) })).filter((x) => x.w && x.b);
}
const watchSeat = (side) => {
  for (const t of having("seat"))
    if (t.seat.game === watch?.game && t.seat.side === side)
      return t.seat;
  return null;
};
function startWatch(game) {
  leaveOnline();
  friend = false;
  branches = [];
  reset();
  setMode("play");
  engineSide = -1;
  flipped = false;
  hintsLeft = 0;
  watch = { game, seen: 0 };
  say("watching. the home button takes you back", 4);
  play(SFX_TICK, 0.5);
}
function watchStep() {
  if (!watch)
    return;
  if (mode !== "play") {
    watch = null;
    return;
  }
  const w = watchSeat(0), b = watchSeat(1);
  if (!w || !b) {
    if (!watch.ended) {
      watch.ended = true;
      say("that game is over", 5);
    }
    clocks = null;
    return;
  }
  const total = w.n + b.n;
  while (watch.seen < total) {
    const i = watch.seen, m = i % 2 ? b.moves[(i - 1) / 2] : w.moves[i / 2];
    if (cursor !== line.length)
      goto(line.length);
    playMove(m);
    watch.seen++;
  }
  const c = CLOCKS[w.tc], lastAt = Math.max(w.at, b.at), toMove = total % 2;
  const live = (sd) => {
    const st = sd ? b : w;
    if (!c)
      return 0;
    const left = st.n ? st.left : c[0];
    return total > 0 && toMove === sd && !pos.outcome() ? left - (time.now - lastAt) : left;
  };
  clocks = c ? { t: [live(0), live(1)], inc: c[1], last: clock(), flag: !!pos.outcome() } : null;
}
function onlineStep() {
  watchStep();
  for (const q of having("seek"))
    if (!q.seek.by)
      destroy(q);
  if (mySeek && mySeek.seek === undefined)
    mySeek = null;
  if (mySeek) {
    for (const t of having("seat"))
      if (t.seat.game === mySeek.seek.id && t.seat.who && t.seat.who !== me) {
        joinGame(t.seat.game, t.seat.side ^ 1, mySeek.seek.tc);
        break;
      }
  }
  if (!online)
    return;
  const S = online;
  if (mode !== "play") {
    leaveOnline();
    return;
  }
  if (!S.opp || S.opp.seat === undefined)
    S.opp = [...having("seat")].find((t) => t.seat.game === S.game && t.seat.who !== me) || (S.opp && S.opp.seat === undefined ? S.opp : null);
  const mine = S.mine.seat;
  if (!S.opp) {
    if (clock() - S.since > 8000) {
      leaveOnline();
      setMode("lobby");
      say("that seat was taken. pick a time again", 5);
    }
    return;
  }
  const gone = S.opp.seat === undefined || !S.opp.seat.who, opp = gone ? null : S.opp.seat;
  if (opp?.who) {
    S.oppWho = opp.who;
    if (!S.oppRating)
      S.oppRating = ratingOf(opp.who);
  }
  const white = S.side ? opp : mine, black = S.side ? mine : opp, c = CLOCKS[S.tc];
  if (opp) {
    let oppIn = 0;
    for (let i = 0;i < line.length; i++)
      if (i % 2 === (S.side ^ 1))
        oppIn++;
    if (opp.n > oppIn && !S.result && pos.side !== S.side) {
      if (cursor !== line.length)
        goto(line.length);
      const m = opp.moves[oppIn];
      S.remote = true;
      playMove(m);
      S.remote = false;
      if (line.length && line.at(-1).m !== m)
        say("the opponent's move didn't fit this board", 5);
    }
  }
  const total = (white?.n || 0) + (black?.n || 0), lastAt = Math.max(white?.at || 0, black?.at || 0), toMove = total % 2;
  const live = (sd) => {
    const st = sd ? black : white;
    if (!c)
      return 0;
    const left = st && st.n ? st.left : c[0];
    return total > 0 && toMove === sd && !S.result ? left - (time.now - lastAt) : left;
  };
  let myIn = 0, lastMine = -1;
  for (let i = 0;i < line.length; i++)
    if (i % 2 === S.side) {
      myIn++;
      lastMine = i;
    }
  if (myIn > mine.n && mine.n < 300) {
    mine.moves[mine.n] = line[lastMine].m;
    mine.left = c ? Math.max(0, live(S.side)) + c[1] : 0;
    mine.at = time.now;
    mine.n = mine.n + 1;
  }
  clocks = c ? { t: [live(0), live(1)], inc: c[1], last: clock(), flag: !!S.result } : null;
  if (!S.result && !pos.outcome()) {
    const mineName = S.side ? "black" : "white", theirs = S.side ? "white" : "black";
    let r = "";
    if (gone)
      r = `your opponent left: ${mineName} wins`;
    else if (mine.over === 1)
      r = `${mineName} resigns: ${theirs} wins`;
    else if (opp.over === 1)
      r = `${theirs} resigns: ${mineName} wins`;
    else if (mine.over === 3 && opp.over >= 2 || opp.over === 3 && mine.over >= 2)
      r = "draw agreed";
    else if (c && total > 0 && live(toMove) <= 0)
      r = `${toMove ? "black" : "white"} ran out of time: ${toMove ? "white" : "black"} wins`;
    if (r) {
      S.result = r;
      playOver = r;
      play(SFX_END, 0.7);
      say(r, 8);
    }
  }
  const end = pos.outcome() || S.result;
  if (end && !S.scored) {
    S.scored = true;
    const won = new RegExp(`${S.side ? "black" : "white"} wins`).test(end), lost = new RegExp(`${S.side ? "white" : "black"} wins`).test(end);
    const oppPl = opp?.who || S.oppWho;
    if (oppPl && S.mine.seat.n + (opp?.n || 1) >= 2) {
      const d = rate(oppPl, won ? 1 : lost ? 0 : 0.5, S.oppRating);
      say(`${end}. rating ${ratingOf(me)} (${d >= 0 ? "+" : ""}${d})`, 8);
    }
    if (won) {
      earn("online_win");
      moment(/checkmate/.test(end) ? `checkmated ${opp?.who?.name || "my opponent"}` : `beat ${opp?.who?.name || "my opponent"}`, 10, 3);
    }
  }
}
function learnHome(x, y, w, h, small) {
  const nx = nextSkill(), n = SKILLS.length, foot = insight ? 40 : 24, two = (h - foot) / n < (w > 360 ? 34 : 22), per = two ? Math.ceil(n / 2) : n;
  const colW = two ? (w - 14) / 2 : w, wide = !two && w > 360, rh = two ? Math.max(20, Math.min(34, (h - foot) / per)) : Math.max(wide ? 34 : 22, Math.min(wide ? 62 : 34, (h - foot) / n));
  const x0 = x, w0 = w;
  SKILLS.forEach((sk, i0) => {
    const i = i0, col = two ? Math.floor(i0 / per) : 0, x = x0 + col * (colW + 14), w = colW, ry = y + (i0 - col * per) * rh, [a, b, label] = sk.prog(), isNext = sk === nx, done = a >= b;
    const row = box("sk" + i, `${at(x, ry, w, rh)} border-bottom:1px solid ${RULE}; &:hover { background:rgba(27,120,208,.05) }`, "", { press: true });
    box("skI" + i, two ? "display:none;" : `${at(x, ry, 18, rh)} display:flex; align-items:center; font:400 ${small ? 12 : 14}px ${SANS}; color:${isNext ? PLUM : INK_SOFT}; pointer-events:none;`, String(i + 1));
    const ic = Math.min(rh - 8, wide ? 34 : 20);
    box("skP" + i, `${at(x + (two ? 0 : 20), ry + (rh - ic) / 2, ic, ic)} background-image:url("${PIECE_SETS[pieceSet][1]}"); background-size:1200% 100%; background-position:${sk.cell / 11 * 100}% 0%; pointer-events:none;`, "");
    const lw = two ? 36 : wide ? 112 : 108, nx0 = x + (two ? 4 : 30) + ic, nameW = wide ? Math.min(150, w * 0.27) : two ? w - ic - lw - 10 : w - 32 - ic - lw;
    box("skN" + i, `${at(nx0, ry, nameW, rh)} display:flex; align-items:center; font:${isNext ? 600 : 500} ${two ? 13 : small ? 14 : 17}px ${SANS}; letter-spacing:-.01em; color:${isNext ? PLUM : INK}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; pointer-events:none;`, sk.name);
    const ww = wide ? Math.min(240, w - 30 - ic - nameW - lw - 12) : 0;
    box("skW" + i, wide ? `${at(nx0 + nameW, ry, ww, rh)} display:flex; align-items:center; font:${small ? 12 : 13}px ${SANS}; line-height:1.3; color:${BROWN}; overflow:hidden; pointer-events:none;` : "display:none;", sk.what);
    const dx = wide ? nx0 + nameW + ww + 8 : nx0 + nameW + 4, dw = x + w - lw - 6 - dx;
    box("skD" + i, dw > 10 && !two ? `${at(dx, ry + rh / 2 + 2, dw, 2)} background-image:radial-gradient(circle, ${INK_SOFT} 0.8px, transparent 1px); background-size:7px 2px; pointer-events:none;` : "display:none;");
    box("skL" + i, `${at(x + w - lw, ry, lw, rh)} display:flex; align-items:center; justify-content:flex-end; font:${small ? 12 : 15}px ${SANS}; color:${done ? GREEN : isNext ? PLUM : INK}; white-space:nowrap; overflow:hidden; pointer-events:none;`, two ? `${Math.min(a, b)}/${b}` : done ? `${label}, done` : label);
    if (row.press.pressed) {
      play(SFX_TICK, 0.5);
      setMode(sk.k);
    }
  });
  const fy = y + per * rh + 6;
  x = x0;
  w = w0;
  if (insight)
    box("skIns", `${at(x, fy + 18, w, 18)} font:${small ? 11 : 13}px ${SANS}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color:${INK};`, insight);
  box("skFoot", `${at(x, fy, w, 18)} font:italic ${wide ? 13 : 11}px ${SANS_ITALIC}; white-space:nowrap; overflow:hidden; color:${BROWN}; pointer-events:none;`, `start with ${nx.name.toLowerCase()}: the least practised so far.`);
}
function fmt(n) {
  return n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1000 ? Math.round(n / 1000) + "k" : String(n);
}
function moveNumber(i) {
  const p0 = new Position(startFen), side = (p0.side + i) % 2, n = p0.full + Math.floor((p0.side + i) / 2);
  return side ? `${n}...` : `${n}.`;
}
function numbered(sans, ply) {
  const p0 = new Position(startFen);
  let out = "";
  sans.forEach((s, k) => {
    const i = ply + k, side = (p0.side + i) % 2, n = p0.full + Math.floor((p0.side + i) / 2);
    if (!side)
      out += `${n}. `;
    else if (k === 0)
      out += `${n}... `;
    out += s + " ";
  });
  return out.trim();
}
function scoresheet(x, y, w, h, small) {
  const rh = small ? 26 : 26, head = 0;
  if (h < rh)
    return;
  const p0 = new Position(startFen), off = p0.side;
  const rows = Math.ceil((line.length + off) / 2), fit = Math.floor((h - head) / rh);
  const curRow = Math.floor((Math.max(cursor - 1, 0) + off) / 2);
  let first = Math.max(0, Math.min(rows - fit, curRow - fit + 2));
  const nW = 40, cW = (w - nW) / 2;
  if (!line.length) {
    box("sheetEmpty", `${at(x, y, w, rh * 2)} display:flex; align-items:center; justify-content:center; font:italic 13px ${SANS_ITALIC}; color:${INK_SOFT}; border:1px dashed ${RULE}; border-radius:6px; pointer-events:none;`, "your moves are written here");
    return;
  }
  const shown = Math.min(fit, Math.max(rows, 1) - first);
  box("sheetBody", `${at(x, y, w, Math.max(shown, 1) * rh)} border:1px solid ${RULE}; border-radius:4px; overflow:hidden;`);
  for (let r = 0;r < shown; r++) {
    const row = first + r, yy = y + r * rh;
    box("n" + r, `${at(x, yy, nW, rh)} font:500 12px ${SANS}; color:rgba(0,0,0,.55); background:#f7f6f5; display:flex; align-items:center; justify-content:center;`, String(p0.full + row));
    for (let c = 0;c < 2; c++) {
      const i = row * 2 + c - off, key = `c${r}_${c}`, cx = x + nW + c * cW;
      if (i < 0 || i >= line.length)
        continue;
      const here = i === cursor - 1, gr = grade(i);
      const b = box(key, `${at(cx, yy, cW, rh)} display:flex; align-items:center; padding-left:${small ? 22 : 26}px; font:${here ? 600 : 400} ${small ? 14 : 16}px ${SANS}; color:${here ? PLUM : INK}; background:${here ? "rgba(27,120,208,.13)" : r % 2 ? "rgba(0,0,0,.025)" : "transparent"}; white-space:nowrap; overflow:hidden; &:hover { background:rgba(27,120,208,.05) }`, line[i].san + (line[i].nag || "") + (line[i].note ? " ·" : ""), { press: true });
      if (b.press.pressed)
        goto(i + 1);
      tip(cx, yy, cW, rh, `${cap0(sanWords(line[i].san))}${gr.g.word !== "…" ? `: ${gr.g.word}` : ""}${line[i].note ? `. note: ${line[i].note}` : ""}`);
      const d = small ? 8 : 9;
      box(key + "d", `${at(cx + 8, yy + rh / 2 - d / 2, d, d)} ${gr.g.diamond} transform:rotate(45deg); pointer-events:none;`);
    }
  }
}
