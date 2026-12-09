import { Position, Searcher, START, MATE, scoreText, mFrom, mTo, mPromo, sqName } from "./chess/engine.js";
import { sound } from "lib/sound";
import { BOOK } from "./chess/openings.js";
const PAPER = "#f6f1e5", RULE = "#ddd3c0", INK = "#2b2521", INK_SOFT = "rgba(43,37,33,.45)", TURMERIC = "#c99a2e", PENCIL = "#b3402f", BROWN = "#5e5246", PLUM = "#6e2a57", GREEN = "#3f6b3a", ORANGE = "#b4561f";
const LIGHT = "#eee6cf", DARK = "#7e9373", WALNUT = "#7a5133";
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
let mode = "learn", strength = 3, peek = false, guess = null, drill = -1, puzzles = [], puzzleAt = -1;
const MODES = [["learn", "learn"], ["lessons", "ideas"], ["analyze", "analyze"], ["play", "play"], ["openings", "openings"], ["guess", "guess"], ["puzzles", "puzzles"], ["endgame", "endgames"], ["vision", "vision"], ["blind", "blindfold"], ["setup", "setup"], ["judge", "judge it"]];
let branches = [], judge = null;
let muted = false, setup = null, more = false;
const MODE_TIPS = { learn: "your contents page: every skill, your progress, what to do next", lessons: "ten tactics and endgame ideas, one position each to solve", analyze: "any position or game: the engine reads it and grades every move", play: "a game against the engine at five strengths, with clocks", openings: "drill 30 named opening lines until they're automatic", guess: "paste a master's game and guess each of their moves", puzzles: "your own mistakes, back as puzzles to fix", endgame: "six key endings to win or hold against the engine", vision: "tap the named square: learn the board's coordinates", blind: "play with the pieces hidden, to train calculation", setup: "place pieces to build any position", judge: "say who stands better, then see the engine's verdict" };
const TAB_GROUPS = [["start", ["learn", "analyze", "setup"]], ["drills", ["lessons", "openings", "puzzles", "endgame", "vision"]], ["games", ["play", "blind", "guess", "judge"]]];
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
const CONTROL_TIPS = { undo: "one move back (← key, or the wheel)", redo: "one move forward (→ key)", flip: "turn the board around (f)", new: "start a fresh game", hints: "hint mode: the engine keeps its answer till you ask for it", more: "engine settings, copy and sound", engine: "let the engine play a side here", lines: "how many candidate moves the engine shows", eval: "hide the engine entirely, to think on your own", queen: "promote straight to a queen, or choose each time", fen: "copy this position as FEN, chess's one-line position code", pgn: "copy the game as PGN, the standard game record", mute: "sound on or off", threats: "an orange arrow shows what your opponent would play if it were their move", branch: "go back to the line you left", strength: "how hard the engine plays", tc: "the time control: minutes + seconds added per move", side: "which colour you play", bside: "which colour you drill", bnext: "a different opening", peek: "show the pieces for a moment", slip: "jump to the next mistake or blunder" };
const GRADE_TIPS = { best: "the engine's own choice", good: "close to best: lost under half a pawn", inaccuracy: "lost a little: up to about a pawn", mistake: "lost a lot: up to two and a half pawns", blunder: "a game-changing loss", "…": "still being graded" };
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
const stats = { lessons: new Set, puzzles: 0, puzzleTries: 0, vision: 0, openings: new Set, openMiss: 0, endgames: new Set, judge: [0, 0], guess: [0, 0], blind: 0, best: 0, played: 0 };
const SKILLS = [
  { k: "lessons", cell: 1, name: "Ideas", what: "ten ideas, each a position to solve", prog: () => [stats.lessons.size, 10, `${stats.lessons.size} of 10 learned`] },
  { k: "openings", cell: 0, name: "Openings", what: "30 book lines, until automatic", prog: () => [stats.openings.size, 30, `${stats.openings.size} of 30 lines`] },
  { k: "puzzles", cell: 2, name: "Tactics", what: "your own slips, back as puzzles", prog: () => [stats.puzzles, 10, stats.puzzleTries ? `${stats.puzzles} solved of ${stats.puzzleTries}` : "needs a game"] },
  { k: "endgame", cell: 5, name: "Endgames", what: "six endings to win or hold", prog: () => [stats.endgames.size, 6, `${stats.endgames.size} of 6 mastered`] },
  { k: "vision", cell: 4, name: "Board vision", what: "find the named square, fast", prog: () => [stats.vision, 25, stats.vision ? `best ${stats.vision} squares` : "not tried yet"] },
  { k: "blind", cell: 3, name: "Calculation", what: "play with the pieces hidden", prog: () => [stats.blind, 40, `${stats.blind} blind moves`] },
  { k: "judge", cell: 8, name: "Evaluation", what: "call who's better, then check", prog: () => [stats.judge[0], 15, stats.judge[1] ? `${stats.judge[0]} of ${stats.judge[1]} right` : "not tried yet"] },
  { k: "guess", cell: 10, name: "Master games", what: "guess a master's every move", prog: () => [stats.guess[0], 20, stats.guess[1] ? `${stats.guess[0]} of ${stats.guess[1]} guessed` : "needs a PGN"] },
  { k: "play", cell: 11, name: "Play & review", what: "play the engine, then review", prog: () => [stats.best, 40, stats.played ? `${stats.best} best moves of ${stats.played}` : "no games yet"] }
];
const nextSkill = () => SKILLS.map((sk) => {
  const [a, b] = sk.prog();
  return [a / b, sk];
}).sort((x, y) => x[0] - y[0])[0][1];
let marks = [], markFrom = -1, wasRight = false;
const CLOCKS = [null, [180, 2], [300, 0], [600, 0], [900, 10]];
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
  { name: "Philidor hold", fen: "4k3/R7/8/3KP3/8/8/8/r7 b - - 0 1", goal: "black to move: hold the draw" }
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
let lesson = 0, lessonTries = 0;
function openLesson(i) {
  lesson = (i + LESSONS.length) % LESSONS.length;
  lessonTries = 0;
  const l = LESSONS[lesson];
  reset(l.fen);
  hints = true;
  hintPly = -1;
  flipped = pos.side === 1;
  say(`${l.name}: ${l.idea}`, 8);
}
const STRENGTHS = [null, { depth: 1, slack: 300, name: "beginner" }, { depth: 2, slack: 140, name: "casual" }, { depth: 4, slack: 60, name: "club" }, { depth: 6, slack: 20, name: "strong" }, { depth: 99, slack: 0, name: "max" }];
let retry = null;
let hints = false, hintPly = -1, nudgePly = -1, multi = 3, evalOff = false, autoQueen = false, animKey = "", animAt = 0, animSkip = false;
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
    if (cursor + 1 >= book.line.length - 1 && !book.misses)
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
  if (mode === "lessons" && cursor === 0 && !line.length) {
    const l = LESSONS[lesson], mine = pos.san(m, legal);
    lessonTries++;
    if (!l.ok.includes(mine)) {
      say(`${mine} isn't the idea. ${lessonTries >= 2 ? `hint: a ${NAMES[pos.b[mFrom(pos.parse(l.ok[0]))] & 7]} moves. ` : ""}${l.idea}`, 6);
      play(SFX_CHECK, 0.5);
      selected = -1;
      return;
    }
    stats.lessons.add(lesson);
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
}
function setMode(k) {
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
  mode = k;
  engineSide = -1;
  peek = false;
  hints = k !== "analyze" && k !== "learn";
  hintPly = -1;
  retry = null;
  if (k === "play") {
    startClocks();
    if (cursor < line.length) {
      line.length = cursor;
      evals.length = cursor + 1;
    }
    engineSide = pos.side ^ 1;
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
    const i = Math.floor(Math.random() * BOOK.length);
    book = { i, line: BOOK[i][1].split(" "), side: Math.random() < 0.5 ? 0 : 1, misses: 0, reply: clock() };
    reset();
    flipped = book.side === 1;
    say(`${BOOK[i][0]}: play ${book.side ? "black" : "white"}'s book moves`, 5);
  } else if (k === "vision") {
    reset();
    vision = { target: -1, hits: 0, misses: 0, ends: clock() + 30000, best: vision?.best || 0, running: true };
    pickTarget();
    say("tap the named square. 30 seconds", 3);
  } else if (k === "setup") {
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
  if (mode !== "play" || !clocks || clocks.flag)
    return;
  const now = clock(), dt = (now - clocks.last) / 1000;
  clocks.last = now;
  if (pos.outcome() || cursor !== line.length || line.length < 1)
    return;
  clocks.t[pos.side] -= dt;
  if (clocks.t[pos.side] <= 0) {
    clocks.t[pos.side] = 0;
    clocks.flag = true;
    play(SFX_END, 0.7);
    say(`${pos.side ? "black" : "white"} ran out of time`, 8);
    engineSide = -1;
  }
}
function startClocks() {
  const c = CLOCKS[clockAt];
  clocks = c ? { t: [c[0], c[0]], inc: c[1], last: clock(), flag: false } : null;
}
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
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
    if (g === GRADES.best)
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
    if (g === GRADES.mistake || g === GRADES.blunder)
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
    out += e.san + " ";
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
  if (engineSide !== pos.side || cursor !== line.length || pos.outcome() || promo)
    return;
  const e = evals[cursor];
  if (!e || !e.lines.length)
    return;
  const waited = clock() - engineSince, st = mode === "analyze" ? STRENGTHS[5] : STRENGTHS[strength];
  const ready = st.depth < 99 ? e.depth >= st.depth && waited > 700 : waited > MOVE_MS && e.depth >= 4 || e.depth >= 14 && waited > 400 || Math.abs(e.lines[0].score) > MATE - 300 && waited > 500;
  if (!ready)
    return;
  const ok = e.lines.filter((l) => e.lines[0].score - l.score <= st.slack);
  playMove(ok[Math.floor(Math.random() * ok.length)].move);
}
const capped = (s) => Math.abs(s) > MATE - 300 ? Math.sign(s) * (1500 - (MATE - Math.abs(s))) : Math.max(-1200, Math.min(1200, s));
const GRADES = {
  best: { word: "best", color: INK, diamond: `background:${INK}; border:1.5px solid ${INK};` },
  good: { word: "good", color: BROWN, diamond: `background:${TURMERIC}; border:1.5px solid ${BROWN};` },
  inaccuracy: { word: "inaccuracy", color: "#a87708", diamond: `background:transparent; border:1.8px solid ${TURMERIC};` },
  mistake: { word: "mistake", color: ORANGE, diamond: `background:transparent; border:1.8px solid ${PENCIL};` },
  blunder: { word: "blunder", color: PENCIL, diamond: `background:${PENCIL}; border:1.5px solid ${PENCIL};` },
  pending: { word: "…", color: INK_SOFT, diamond: `background:transparent; border:1px dashed ${INK_SOFT};` }
};
function grade(i) {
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
  const mv = line[i], after = evals[i + 1], parts = [];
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
  if (end)
    return L2("game over", end);
  if (mode === "lessons") {
    const l = LESSONS[lesson];
    return line.length ? L2(`${l.name}: solved`, "press next idea.", GREEN) : L2(l.name, `${l.idea} ${mover} to play.`);
  }
  if (mode === "learn") {
    const nx = nextSkill();
    return L2(`next up: ${nx.name.toLowerCase()}`, `${nx.what}.`);
  }
  if (mode === "vision" && vision)
    return vision.running ? L2(`tap ${sqName(vision.target)}`, `${vision.hits} found so far.`, PLUM) : L2(`${vision.hits} squares in 30 s`, `best ${vision.best}.`, PLUM);
  if (mode === "setup")
    return L2("set up a position", "place the pieces, then press analyze this.");
  if (mode === "judge")
    return L2("who stands better?", "call it before the engine does.");
  if (retry && !retry.solved)
    return L2("puzzle", `find ${mover}'s best move.`, PLUM);
  if (mode === "openings" && book)
    return pos.side === book.side ? L2(BOOK[book.i][0], "your move: play the book move.") : L2(BOOK[book.i][0], "the book replies…");
  if (mode === "guess" && guess)
    return L2("guess the move", `${guess.side ? "black" : "white"}'s next move from the game.`);
  if (mode === "play" && engineSide === pos.side)
    return L2("the engine is thinking…", "", BROWN);
  if (cursor > 0 && !veiled()) {
    const g = grade(cursor - 1);
    if ((g.g === GRADES.mistake || g.g === GRADES.blunder) && g.best)
      return L2(`${line[cursor - 1].san} was a ${g.g.word}`, `${g.best.san} (${sanWords(g.best.san)}) was the move. press retry it.`, PENCIL);
  }
  if (!top)
    return L2("reading the position…", "", BROWN);
  if (veiled())
    return L2(`${mover} to move`, "find it yourself, or press show hint.");
  const w = whiteScore(cursor, top.score);
  return L2(`play ${top.san}`, `${sanWords(top.san)}. ${verdictOf(w)} (${scoreText(w)}).`, PLUM);
}
const veiled = () => (hints || evalOff) && hintPly !== cursor;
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
  const look = solid ? `color:${PAPER}; background:${INK}; border:1px solid ${INK}; &:hover { background:${PLUM}; border-color:${PLUM} } &:active { background:#4a1c3a }` : `color:${on ? PLUM : INK}; font-weight:${on ? 600 : 400}; border-bottom:${on ? 2 : 1}px solid ${on ? PLUM : "rgba(43,37,33,.22)"}; &:hover { color:${PLUM}; border-bottom-color:${PLUM} } &:active { color:${PLUM} }`;
  const b = box(key, `${at(x, y, w, h)} display:flex; align-items:center; justify-content:${solid ? "center" : "flex-start"}; font:400 ${size + 1}px ${SANS}; ${look} white-space:nowrap; overflow:hidden;`, label, { press: true });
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
  if (wide) {
    const sq = Math.floor(Math.min(H - 2 * pad - GUT, (W - pad * 3 - bar - 8 - GUT) * 0.6) / 8);
    const bx = x0 + pad + bar + 8 + GUT, by = y0 + Math.max(pad, (H - sq * 8 - GUT) / 2);
    const px = bx + sq * 8 + 40;
    return { wide, sq, bx, by, bar, barX: x0 + pad, px, py: y0 + pad, pw: x0 + W - pad - px, ph: H - 2 * pad, title: null };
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
    used.clear();
  }
});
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
        else if (k === "h") {
          if (hints)
            hintPly = cursor;
        }
      });
    } catch (e) {}
  }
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
  L = layout();
  const { sq, bx, by } = L, end = pos.outcome();
  box("paper", `position:absolute; left:0; top:0; width:100%; height:100%; background-color:${PAPER};`);
  box("margin", `${at(L.px - 18, 0, 1, canvas.height)} background:${RULE};` + (L.wide ? "" : "display:none;"));
  const down = !!pointer.down, s = squareAt(pointer.x, pointer.y);
  if (!promo) {
    if (down && !wasDown && mode === "setup" && setup) {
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
  const last = cursor > 0 ? line[cursor - 1].m : 0, legalTo = selected >= 0 ? targets(selected) : [];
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
      let bg = dark ? DARK : LIGHT, extra = "";
      if (last && (sqi === mFrom(last) || sqi === mTo(last)))
        extra += `box-shadow: inset 0 0 0 ${sq}px rgba(246,228,118,${dark ? 0.55 : 0.5});`;
      if (sqi === selected)
        extra += `box-shadow: inset 0 0 0 ${sq}px rgba(246,214,90,.68);`;
      if (sqi === checked)
        extra += `background-image:radial-gradient(circle, rgba(168,36,72,.9) 0%, rgba(168,36,72,.5) 42%, rgba(168,36,72,0) 70%); box-shadow:inset 0 0 0 2px rgba(122,30,64,.7);`;
      if (legalTo.includes(sqi))
        extra += pos.b[sqi] || pos.ep === sqi && (pos.b[selected] & 7) === 1 ? `box-shadow: inset 0 0 0 ${Math.max(2, sq * 0.05)}px rgba(43,34,54,.6);` : `background-image:radial-gradient(circle, rgba(43,34,54,.5) 0%, rgba(43,34,54,.5) 12%, rgba(43,34,54,0) 13.5%);`;
      if (mode === "analyze" && hang.includes(sqi))
        extra += `box-shadow: inset 0 0 0 ${Math.max(2, sq * 0.04)}px rgba(194,65,45,.8);`;
      box("sq" + sqi, `${at(x, y, sq, sq)} background-color:${bg}; ${extra} pointer-events:none;`);
      const p = mode === "setup" && setup ? setup.b[sqi] : pos.b[sqi], hidden = dragging && sqi === dragFrom && down;
      let px0 = x, py0 = y;
      if (ease < 1 && sqi === mTo(last)) {
        const [fx, fy] = squareXY(mFrom(last));
        px0 = fx + (x - fx) * ease;
        py0 = fy + (y - fy) * ease;
      }
      if (!(ease < 1 && sqi === mTo(last)))
        pieceBoxes("p" + sqi, mode === "blind" && !peek || mode === "vision" ? 0 : p, x, y, sq, hidden ? 0.25 : 1);
      else
        pieceBoxes("p" + sqi, mode === "blind" && !peek || mode === "vision" ? 0 : p, px0, py0, sq, 1);
    }
  const fw = Math.max(5, Math.round(sq * 0.11));
  const coord = `font:italic ${Math.max(10, Math.min(14, sq * 0.18))}px ${SANS_ITALIC}; color:${BROWN}; display:flex; align-items:center; justify-content:center; pointer-events:none;`;
  for (let i = 0;i < 8 && mode !== "vision"; i++) {
    const f = flipped ? 7 - i : i, rr = flipped ? i : 7 - i;
    box("file" + i, `${at(bx + i * sq, by + H8 + fw + 3, sq, GUT - 2)} ${coord}`, "abcdefgh"[f]);
    box("rank" + i, `${at(bx - GUT - fw - 2, by + i * sq, GUT, sq)} ${coord}`, String(rr + 1));
  }
  if (mode === "vision" && vision) {
    if (vision.running && clock() > vision.ends) {
      vision.running = false;
      vision.best = Math.max(vision.best, vision.hits);
      stats.vision = Math.max(stats.vision, vision.hits);
      play(SFX_END, 0.6);
      say(`time! ${vision.hits} found, ${vision.misses} missed`, 8);
    }
    const left = Math.max(0, Math.ceil((vision.ends - clock()) / 1000));
    box("visionTarget", `${at(bx, by + H8 / 2 - sq, H8, sq * 2)} display:flex; align-items:center; justify-content:center; font:700 ${sq * 1.5}px ${SANS}; color:rgba(110,42,87,.88); text-shadow:0 2px 0 ${PAPER}; pointer-events:none;`, vision.running ? sqName(vision.target) : `${vision.hits}`);
    box("visionClock", `${at(bx, by + H8 / 2 + sq, H8, sq * 0.6)} display:flex; justify-content:center; font:700 ${sq * 0.35}px ${SANS}; color:${INK}; pointer-events:none;`, vision.running ? `${left}s · ${vision.hits} found` : `best ${vision.best}. press again in the row`);
  }
  box("frame", `${at(bx - fw, by - fw, H8 + fw * 2, H8 + fw * 2)} border:${fw}px solid ${WALNUT}; box-shadow:inset 0 0 0 1px rgba(0,0,0,.25), 0 0 0 1px #5a3a22; pointer-events:none;`);
  const pencil = mode !== "learn" && (!hints || hintPly === cursor);
  if (e && !end && pencil)
    e.lines.slice(0, multi).forEach((l, i) => arrow("arrow" + i, mFrom(l.move), mTo(l.move), i === 0 ? "rgba(110,42,87,.82)" : "rgba(43,37,33,.32)", i === 0 ? 0.17 : 0.09));
  marks.forEach(([a, b], i) => {
    if (a === b) {
      const [x, y] = squareXY(a);
      box("mark" + i, `${at(x + sq * 0.06, y + sq * 0.06, sq * 0.88, sq * 0.88)} border:${Math.max(3, sq * 0.07)}px solid rgba(38,84,150,.8); border-radius:50%; pointer-events:none;`);
    } else
      arrow("mark" + i, a, b, "rgba(38,84,150,.75)", 0.14);
  });
  if (threats && mode === "analyze" && threatMove && !end)
    arrow("threat", mFrom(threatMove), mTo(threatMove), "rgba(224,123,57,.8)", 0.13);
  if (e?.lines[0] && !end && veiled() && nudgePly === cursor) {
    const [x, y] = squareXY(mFrom(e.lines[0].move));
    box("nudge", `${at(x + sq * 0.05, y + sq * 0.05, sq * 0.9, sq * 0.9)} border:${Math.max(2, sq * 0.05)}px solid ${PLUM}; border-radius:50%; pointer-events:none;`);
  }
  if (!pointer.touch && s >= 0 && !down && mode !== "vision" && mode !== "blind") {
    const pc = pos.b[s], [x, y] = squareXY(s);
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
  panel(e, end);
  drawTip();
  hideRest();
}
let wasDown2 = false, wasDownPromo = false, hang = [], hangKey = "";
function targets(from) {
  return pos.legal().filter((m) => mFrom(m) === from).map(mTo);
}
function tryMove(from, to) {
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
  box(key + "f", `${at(x - (w - sq) / 2, y - (w - sq) / 2, w, w)} background-image:url("${PIECES}"); background-size:1200% 100%; background-position:${cell / 11 * 100}% 0%; pointer-events:none; opacity:${alpha};`, "");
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
  if (mode === "play" || mode === "endgame")
    c.push(["strength", `engine: ${STRENGTHS[strength].name}`, () => {
      strength = strength % 5 + 1;
      say(`engine: ${STRENGTHS[strength].name}`);
    }]);
  if (mode === "play") {
    c.push(["tc", CLOCKS[clockAt] ? `clock: ${CLOCKS[clockAt][0] / 60}+${CLOCKS[clockAt][1]}` : "clock: none", () => {
      clockAt = (clockAt + 1) % CLOCKS.length;
      startClocks();
    }]);
    if (clocks)
      c.push(["clk", `white ${mmss(clocks.t[0])} · black ${mmss(clocks.t[1])}`, null]);
    c.push(["side", `you: ${engineSide === 1 ? "white" : "black"}`, () => {
      engineSide ^= 1;
      flipped = engineSide === 0;
      engineSince = clock();
    }]);
  }
  if (mode === "endgame")
    DRILLS.forEach((d, i) => c.push(["drill" + i, d.name, () => startDrill(i), { on: drill === i }]));
  if (mode === "analyze") {
    c.push(["threats", threats ? "threats: on" : "threats: off", () => {
      threats = !threats;
      threatKey = "";
      say(threats ? "orange arrow: what they'd play if it were their move" : "threats off", 4);
    }, { on: threats }]);
    const b = lastBranch();
    if (b)
      c.push(["branch", `back to the ${b.tail[0].san} line`, () => {
        const mine = { ply: b.ply, tail: line.slice(b.ply), evals: evals.slice(b.ply + 1) };
        line = line.slice(0, b.ply).concat(b.tail);
        evals = evals.slice(0, b.ply + 1).concat(b.evals);
        branches = branches.filter((x) => x !== b);
        if (mine.tail.length)
          branches.push(mine);
        pos = positionAt(b.ply + 1);
        cursor = b.ply + 1;
      }]);
  }
  if (mode === "openings" && book)
    c.push(["bname", BOOK[book.i][0], null], ["bnext", "next opening", () => setMode("openings")], ["bside", `you: ${book.side ? "black" : "white"}`, () => {
      book.side ^= 1;
      reset();
      flipped = book.side === 1;
      book.reply = clock();
    }]);
  if (mode === "vision" && vision)
    c.push(["vgo", vision.running ? "restart" : "go again", () => setMode("vision")]);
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
  if (mode === "lessons")
    c.push(["lprev", "previous", () => openLesson(lesson - 1)], ["lnum", `${lesson + 1} / ${LESSONS.length}`, null], ["lnext", "next idea", () => openLesson(lesson + 1)], ["lagain", "try again", () => openLesson(lesson)]);
  if (mode === "puzzles" && puzzles.length)
    c.push(["pprev", "previous", () => openPuzzle((puzzleAt + puzzles.length - 1) % puzzles.length)], ["pnum", `${puzzleAt + 1} / ${puzzles.length}`, null], ["pnext", "next puzzle", () => openPuzzle((puzzleAt + 1) % puzzles.length)]);
  return c;
}
const cap0 = (t) => t.charAt(0).toUpperCase() + t.slice(1);
function panel(e, end) {
  const { px, pw, wide } = L;
  let y = L.py;
  const small = !wide, gap = small ? 6 : 9;
  if (L.title) {
    box("title", `${at(L.title.x, L.title.y, L.title.w, 26)} font:700 19px ${SANS}; letter-spacing:-.02em; color:${PLUM};`, "Learn Chess");
    box("sub", `${at(L.title.x, L.title.y + 4, L.title.w, 20)} font:italic 12px ${SANS_ITALIC};${L.title.w < 380 ? " display:none;" : ""} color:${BROWN}; text-align:right; padding-top:4px;`, "a notebook for getting better");
  } else {
    box("title", `${at(px, y - 2, pw, 32)} font:700 28px ${SANS}; letter-spacing:-.02em; color:${PLUM}; line-height:1;`, "Learn Chess");
    box("sub", `${at(px, y + 9, pw, 20)} font:italic 13px ${SANS_ITALIC}; color:${BROWN}; text-align:right;`, "a notebook for getting better");
    box("titleRule", `${at(px, y + 33, pw, 1)} background:${RULE};`);
    y += 40;
  }
  const th = small ? 24 : 26, fs = small ? 10 : 11.5, cw = fs * (small ? 0.72 : 0.76), tgap = small ? 6 : 12;
  const tabW = (l) => l.length * cw + 4, label = Object.fromEntries(MODES), lw = small ? 0 : 58;
  const groups = TAB_GROUPS;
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
      tip(tx, ty, w, th, MODE_TIPS[k]);
      if (t.press.pressed && !on) {
        play(SFX_TICK, 0.5);
        setMode(k);
      }
      tx += w + sp;
    }
  });
  y += rows.length * (th + 2) + 6;
  const bl = bottomLine(e, end), { head, sub: rest } = bl;
  const cap = cap0;
  const hh = small ? 26 : head.length > 40 ? 30 : 40, sh = rest ? small ? 18 : 24 : 0;
  box("bluf", `${at(px, y, pw, hh)} display:flex; align-items:flex-end; font:600 ${small ? 17 : head.length > 40 ? 20 : 28}px ${SANS}; letter-spacing:-.015em; line-height:1.05; color:${bl.color}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;`, cap(head));
  box("blufSub", rest ? `${at(px, y + hh + 2, pw, sh)} font:italic ${small ? 13 : 16}px ${SANS_ITALIC}; color:${BROWN}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;` : "display:none;", cap(rest));
  y += hh + sh + (small ? 8 : 14);
  const mh = small ? 24 : 26, lastBranch = () => branches.filter((b) => b.ply <= cursor).at(-1);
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
        box("m_" + k, `${at(rx, y, w, mh)} display:flex; align-items:center; font:italic 500 ${small ? 13 : 14}px ${SANS_ITALIC}; color:${BROWN}; white-space:nowrap;`, label);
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
      const b = box("pal" + v, `${at(cx, y, cs, cs)} background:${on ? "rgba(110,42,87,.12)" : "transparent"}; border:1px solid ${on ? PLUM : RULE};`, "", { press: true });
      pieceBoxes("palP" + v, v, cx, y, cs, 1);
      if (b.press.pressed) {
        setup.brush = v;
        play(SFX_TICK, 0.4);
      }
    }));
    y += cs + 8;
  }
  if (mode === "learn") {
    learnHome(px, y, pw, L.py + L.ph - y, small);
    return;
  }
  const ch = small ? 54 : 64;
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
  box("evalBest", `${at(px + bigW + 18, y + (small ? 5 : 10), pw - bigW - 130, 22)} font:600 ${small ? 15 : 19}px ${SANS}; color:${PLUM}; white-space:nowrap; overflow:hidden;`, bestTxt);
  if (bestTxt)
    tip(px + bigW + 18, y + (small ? 5 : 10), pw - bigW - 130, 22, cap0(sanWords(top.san)));
  box("evalSub", `${at(px + bigW + 18, y + (small ? 33 : 36), pw - bigW - 28, 18)} font:italic 13px ${SANS_ITALIC}; color:${BROWN}; white-space:nowrap; overflow:hidden;`, sub);
  if (top && !end && veiled()) {
    const nudged = nudgePly === cursor;
    if (button("showHint", px + pw - 112, y + (small ? 6 : 10), 102, small ? 24 : 26, evalOff ? "show engine" : nudged ? "show the move" : "show hint", false, 13, true)) {
      if (nudged || evalOff)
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
  const lh = small ? 20 : 24;
  for (let i = 0;i < (small ? 1 : multi); i++) {
    const l = e?.lines[i];
    if (!l || end || veiled()) {
      continue;
    }
    const st = `${at(px, y, pw, lh)} display:flex; align-items:center; gap:8px; padding:0 8px; font:${small ? 13 : 15}px ${SANS}; color:${i ? INK : PLUM}; font-weight:${i ? 400 : 600}; white-space:nowrap; overflow:hidden; border-bottom:1px solid ${RULE}; &:hover { background:rgba(110,42,87,.06) }`;
    const b = box("line" + i, st, `${scoreText(whiteScore(cursor, l.score))} ${numbered(l.pv, cursor)}`, { press: true });
    if (b.press.pressed)
      playMove(l.move);
    y += lh;
  }
  y += gap;
  let gradeText = "", gradeColor = INK_SOFT;
  if (cursor > 0) {
    const gr = grade(cursor - 1), mv = line[cursor - 1], n = moveNumber(cursor - 1);
    if (gr.g === GRADES.pending)
      gradeText = `${n} ${mv.san}: grading…`;
    else {
      gradeText = `${n} ${mv.san}: ${gr.g.word}`;
      if (gr.g !== GRADES.best && gr.best)
        gradeText += ` (−${(Math.max(0, gr.loss) / 100).toFixed(2)}), ${gr.best.san} was best`;
      gradeColor = gr.g.color;
    }
  } else
    gradeText = "play a move, or paste a FEN or PGN below";
  if (clock() < noteUntil) {
    gradeText = note;
    gradeColor = BROWN;
  }
  if (cursor > 0 && !(clock() < noteUntil)) {
    const g = grade(cursor - 1).g;
    tip(px, y, pw, 20, `${cap0(sanWords(line[cursor - 1].san))}. ${g.word}: ${GRADE_TIPS[g.word] || ""}`);
  }
  box("grade", `${at(px, y, pw, 20)} font:italic 600 ${small ? 13 : 16}px ${SANS_ITALIC}; color:${gradeColor}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;`, gradeText);
  y += 22;
  const why = mode === "analyze" && !retry && (cursor === 0 || grade(cursor - 1).g === GRADES.best) && !pos.outcome() ? planText(pos) : cursor > 0 && !retry ? explain(cursor - 1) : retry ? retry.solved ? "solved. go back to the game, or play on from here." : `puzzle: find the best move for ${pos.side ? "black" : "white"}.` : "";
  const slip = cursor > 0 && !retry && [GRADES.inaccuracy, GRADES.mistake, GRADES.blunder].includes(grade(cursor - 1).g);
  const bw = retry ? 118 : slip ? 92 : 0;
  box("coach", `${at(px, y, pw - bw - (bw ? 6 : 0), small ? 32 : 36)} font:${small ? 13 : 15}px ${SANS}; line-height:${small ? 15 : 18}px; color:${BROWN}; overflow:hidden;`, why);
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
  y += (small ? 32 : 36) + gap;
  const bh = small ? 26 : 28, labels = [
    ["undo", "back"],
    ["redo", "forward"],
    ["flip", "flip"],
    ["new", "new"],
    ["hints", hints ? "hint mode: on" : "hint mode: off", hints],
    ["more", more ? "fewer" : "more…", more],
    ...more ? [
      ["engine", engineSide < 0 ? "engine plays: off" : engineSide ? "engine plays black" : "engine plays white", engineSide >= 0],
      ["lines", `lines: ${multi}`],
      ["eval", evalOff ? "eval: off" : "eval: on", evalOff],
      ["queen", autoQueen ? "promote: queen" : "promote: ask", autoQueen],
      ["fen", "copy FEN"],
      ["pgn", "copy PGN"],
      ["mute", muted ? "sound: off" : "sound: on", muted]
    ] : []
  ];
  let bxp = px;
  for (const [k, label, on] of labels) {
    const w = Math.max(34, label.length * (small ? 6.8 : 7.5) + 16);
    if (bxp + w > px + pw || k === "engine" && bxp > px) {
      bxp = px;
      y += bh + 6;
    }
    tip(bxp, y, w, bh, CONTROL_TIPS[k]);
    if (button("b_" + k, bxp, y, w, bh, label, on, small ? 12 : 13)) {
      play(SFX_TICK, 0.5);
      if (k === "undo")
        goto(cursor - 1);
      else if (k === "redo")
        goto(cursor + 1);
      else if (k === "flip")
        flipped = !flipped;
      else if (k === "new") {
        branches = [];
        if (mode === "endgame") {
          startDrill(drill);
          continue;
        }
        if (mode === "guess")
          setMode("analyze");
        reset();
        if (mode === "play") {
          engineSide = 1;
          flipped = false;
          engineSince = clock();
          startClocks();
        }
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
      } else if (k === "more") {
        more = !more;
      } else if (k === "eval") {
        evalOff = !evalOff;
        hintPly = -1;
        say(evalOff ? "eval off: think it through yourself. show engine brings it back here" : "eval on");
      } else if (k === "queen") {
        autoQueen = !autoQueen;
      } else if (k === "fen")
        copy(pos.fen(), "FEN");
      else if (k === "pgn")
        copy(pgn(), "PGN");
    }
    bxp += w + 6;
  }
  y += bh + gap;
  const input = box("input", `${at(px, y, pw - 70, bh)} font:14px ${SANS}; color:${INK}; background:transparent; border:none; border-bottom:1px solid ${INK}; padding:0 2px; display:flex; align-items:center; white-space:nowrap; overflow:hidden;`, "", { input: true });
  const empty = !(input.text && input.text.length) && !input.textInput?.focused;
  box("inputHint", `${at(px + 3, y, pw - 90, bh)} font:italic 14px ${SANS_ITALIC}; color:${INK_SOFT}; display:flex; align-items:center; pointer-events:none;` + (empty ? "" : "display:none;"), "type a move (Nf3) or paste a FEN / PGN");
  if (button("b_load", px + pw - 62, y, 62, bh, "go", false, 13, true)) {
    if (enter(input.text))
      input.text = "";
  }
  y += bh + 2;
  if (!pointer.touch)
    box("keys", `${at(px, y, pw, 16)} font:italic 12px ${SANS_ITALIC}; color:${INK_SOFT}; white-space:nowrap; overflow:hidden; pointer-events:none;`, "keys: ← → or the wheel step through moves · home / end · f flips · h shows the hint · right-drag draws arrows");
  y += (pointer.touch ? 0 : 16) + gap;
  if (line.length)
    y = review(px, y, pw, small, gap);
  scoresheet(px, y, pw, L.py + L.ph - y, small);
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
    const g = i > 0 ? grade(i - 1).g : null, mark = g === GRADES.blunder ? PENCIL : g === GRADES.mistake ? ORANGE : null;
    const b = box("gc" + i, `${at(px + i * cw, y, Math.max(1, cw + 0.5), gh)} display:flex; flex-direction:column; justify-content:flex-end; &:hover { background:rgba(110,42,87,.25) }`, "", { press: true });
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
    const sign = side ? -1 : 1, before = winPct(capped(sign * whiteScore(i, g.best.score)) * sign), after = winPct(capped(sign * whiteScore(i, g.played)) * sign);
    const lost = Math.max(0, side ? after - before : before - after);
    acc[side].push(Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * lost) - 3.1669)));
    if (g.g === GRADES.inaccuracy)
      slips[side][0]++;
    else if (g.g === GRADES.mistake)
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
      if (g === GRADES.mistake || g === GRADES.blunder) {
        to = i;
        break;
      }
    }
    if (to >= 0)
      goto(to + 1);
    else
      say("no mistakes or blunders found yet");
  }
  return y + rh + gap;
}
function learnHome(x, y, w, h, small) {
  const nx = nextSkill(), n = SKILLS.length, wide = w > 360, rh = Math.max(wide ? 40 : 22, Math.min(wide ? 62 : 34, (h - 24) / n));
  SKILLS.forEach((sk, i) => {
    const ry = y + i * rh, [a, b, label] = sk.prog(), isNext = sk === nx, done = a >= b;
    const row = box("sk" + i, `${at(x, ry, w, rh)} border-bottom:1px solid ${RULE}; &:hover { background:rgba(110,42,87,.05) }`, "", { press: true });
    box("skI" + i, `${at(x, ry, 18, rh)} display:flex; align-items:center; font:400 ${small ? 12 : 14}px ${SANS}; color:${isNext ? PLUM : INK_SOFT}; pointer-events:none;`, String(i + 1));
    const ic = Math.min(rh - 8, wide ? 34 : 20);
    box("skP" + i, `${at(x + 20, ry + (rh - ic) / 2, ic, ic)} background-image:url("${PIECES}"); background-size:1200% 100%; background-position:${sk.cell / 11 * 100}% 0%; pointer-events:none;`, "");
    const nx0 = x + 30 + ic, nameW = wide ? Math.min(150, w * 0.27) : w - 140 - ic, lw = wide ? 112 : 108;
    box("skN" + i, `${at(nx0, ry, nameW, rh)} display:flex; align-items:center; font:${isNext ? 600 : 500} ${small ? 14 : 17}px ${SANS}; letter-spacing:-.01em; color:${isNext ? PLUM : INK}; white-space:nowrap; overflow:hidden; pointer-events:none;`, sk.name);
    const ww = wide ? Math.min(240, w - 30 - ic - nameW - lw - 12) : 0;
    box("skW" + i, wide ? `${at(nx0 + nameW, ry, ww, rh)} display:flex; align-items:center; font:${small ? 12 : 13}px ${SANS}; line-height:1.3; color:${BROWN}; overflow:hidden; pointer-events:none;` : "display:none;", sk.what);
    const dx = wide ? nx0 + nameW + ww + 8 : nx0 + nameW + 4, dw = x + w - lw - 6 - dx;
    box("skD" + i, dw > 10 ? `${at(dx, ry + rh / 2 + 2, dw, 2)} background-image:radial-gradient(circle, ${INK_SOFT} 0.8px, transparent 1px); background-size:7px 2px; pointer-events:none;` : "display:none;");
    box("skL" + i, `${at(x + w - lw, ry, lw, rh)} display:flex; align-items:center; justify-content:flex-end; font:${small ? 12 : 15}px ${SANS}; color:${done ? GREEN : isNext ? PLUM : INK}; white-space:nowrap; overflow:hidden; pointer-events:none;`, done ? `${label}, done` : label);
    if (row.press.pressed) {
      play(SFX_TICK, 0.5);
      setMode(sk.k);
    }
  });
  box("skFoot", `${at(x, y + n * rh + 6, w, 18)} font:italic ${wide ? 13 : 11}px ${SANS_ITALIC}; white-space:nowrap; overflow:hidden; color:${BROWN}; pointer-events:none;`, `in plum: start here. ${nx.name.toLowerCase()} is your thinnest page so far.`);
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
  const rh = small ? 22 : 24, head = 22;
  if (h < head + rh)
    return;
  const p0 = new Position(startFen), off = p0.side;
  const rows = Math.ceil((line.length + off) / 2), fit = Math.floor((h - head) / rh);
  const curRow = Math.floor((Math.max(cursor - 1, 0) + off) / 2);
  let first = Math.max(0, Math.min(rows - fit, curRow - fit + 2));
  const nW = 44, cW = (w - nW) / 2;
  const hd = `font:500 11px ${SANS}; text-transform:uppercase; letter-spacing:.1em; color:${BROWN}; text-align:center; pointer-events:none;`;
  box("sheetHead", `${at(x, y, w, head)} border-bottom:1px solid ${INK};`);
  box("sheetN", `${at(x, y + 2, nW, head)} ${hd}`, "no.");
  box("sheetW", `${at(x + nW, y + 2, cW, head)} ${hd}`, "white");
  box("sheetB", `${at(x + nW + cW, y + 2, cW, head)} ${hd}`, "black");
  y += head;
  const shown = Math.min(fit, Math.max(rows, 1) - first);
  box("sheetBody", `${at(x, y, w, Math.max(shown, 1) * rh)} border-bottom:1px solid ${RULE};`);
  for (let r = 0;r < shown; r++) {
    const row = first + r, yy = y + r * rh;
    box("n" + r, `${at(x, yy, nW, rh)} font:400 13px ${SANS}; color:${INK_SOFT}; display:flex; align-items:center; justify-content:center; border-bottom:1px solid ${RULE};`, String(p0.full + row));
    for (let c = 0;c < 2; c++) {
      const i = row * 2 + c - off, key = `c${r}_${c}`, cx = x + nW + c * cW;
      if (i < 0 || i >= line.length)
        continue;
      const here = i === cursor - 1, gr = grade(i);
      const b = box(key, `${at(cx, yy, cW, rh)} display:flex; align-items:center; padding-left:${small ? 22 : 26}px; font:${here ? 600 : 400} ${small ? 14 : 16}px ${SANS}; color:${here ? PLUM : INK}; background:${here ? "rgba(110,42,87,.09)" : "transparent"}; border-bottom:1px solid ${RULE}; white-space:nowrap; overflow:hidden; &:hover { background:rgba(110,42,87,.05) }`, line[i].san, { press: true });
      if (b.press.pressed)
        goto(i + 1);
      tip(cx, yy, cW, rh, `${cap0(sanWords(line[i].san))}${gr.g.word !== "…" ? `: ${gr.g.word}` : ""}`);
      const d = small ? 8 : 9;
      box(key + "d", `${at(cx + 8, yy + rh / 2 - d / 2, d, d)} ${gr.g.diamond} transform:rotate(45deg); pointer-events:none;`);
    }
  }
}
