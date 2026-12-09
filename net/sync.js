import { NostrAuth, RelayPool, DataSession, createFSM, NostrTools, xstate } from "./wireweave.bundle.js";

const NAMESPACE = "chesshelper";
const ROOM = "lobby";
const enc = new TextEncoder();
const dec = new TextDecoder();

const auth = new NostrAuth({ nostrTools: NostrTools, storage: localStorage });
if (!auth.loadFromStorage()) auth.generateKey();
const myId = auth.pubkey;
const urlName = (new URLSearchParams(location.search).get("name") || "").trim().replace(/\s+/g, " ").slice(0, 24);
if (urlName) localStorage.setItem("chesshelper.name", urlName);
const myName = urlName || localStorage.getItem("chesshelper.name") || "guest " + myId.slice(0, 4);

const players = new Map();
const playerObjects = new WeakSet();

function playerFor(id, name) {
  let player = players.get(id);
  if (!player) {
    player = { id, name: name || "guest " + id.slice(0, 4), guest: true, owns: [], builds: false };
    players.set(id, player);
    playerObjects.add(player);
  } else if (name) {
    player.name = name;
  }
  return player;
}

const me = playerFor(myId, myName);

const things = new Map();
const mine = new Set();
const dirty = new Set();
const observed = new WeakMap();
let counter = 0;
let flushing = false;

function observe(value, onChange) {
  if (value === null || typeof value !== "object" || playerObjects.has(value)) return value;
  if (observed.has(value)) return observed.get(value);
  const proxy = new Proxy(value, {
    get: (target, key, receiver) => observe(Reflect.get(target, key, receiver), onChange),
    set: (target, key, next, receiver) => { const ok = Reflect.set(target, key, next, receiver); onChange(); return ok; },
    deleteProperty: (target, key) => { const ok = Reflect.deleteProperty(target, key); onChange(); return ok; },
  });
  observed.set(value, proxy);
  return proxy;
}

function replacer(key, value) {
  if (value && typeof value === "object" && playerObjects.has(value)) return { __pl: value.id, name: value.name };
  return value;
}

function reviver(key, value) {
  if (value && typeof value === "object" && "__pl" in value) return playerFor(value.__pl, value.name);
  return value;
}

const hostOnly = new URLSearchParams(location.search).has("hostonly");
let session = null;

function send(message, to = null) {
  if (!session) return;
  const bytes = enc.encode(JSON.stringify(message, replacer));
  if (to) session.send(to, bytes);
  else session.broadcast(bytes);
}

function wire(thing) {
  return { id: thing.id, kind: thing.kind, owner: thing.owner, ownerName: thing.player?.name, data: thing[thing.kind] };
}

function flush() {
  flushing = false;
  for (const id of dirty) {
    const thing = things.get(id);
    if (thing && mine.has(id)) send({ op: "put", thing: wire(thing) });
  }
  dirty.clear();
}

function touch(thing) {
  if (!mine.has(thing.id)) return;
  dirty.add(thing.id);
  if (!flushing) {
    flushing = true;
    queueMicrotask(flush);
  }
}

function applyPut(message, peer) {
  const incoming = message.thing;
  if (!incoming || incoming.owner === myId || incoming.owner !== peer) return;
  const owner = playerFor(incoming.owner, incoming.ownerName);
  const existing = things.get(incoming.id);
  if (existing) {
    existing[incoming.kind] = incoming.data;
    return;
  }
  const thing = { id: incoming.id, kind: incoming.kind, owner: incoming.owner, player: owner };
  thing[incoming.kind] = incoming.data;
  things.set(incoming.id, thing);
}

function applyDel(message, peer) {
  const thing = things.get(message.id);
  if (!thing || thing.owner !== peer) return;
  things.delete(message.id);
}

function snapshot(peer) {
  for (const id of mine) {
    const thing = things.get(id);
    if (thing) send({ op: "put", thing: wire(thing) }, peer);
  }
}

globalThis.having = (kind) => [...things.values()].filter((thing) => thing.kind === kind);

const DEFAULTS = {
  seat: () => ({ game: 0, side: 0, tc: 0, n: 0, moves: new Array(300).fill(0), left: 0, at: 0, over: 0 }),
  seek: () => ({ id: 0, tc: 0, side: 0 }),
  fan: () => ({ earned: 0, sent: 0, rating: 1500, games: 0 }),
};

globalThis.__sharedSpawn = (spec) => {
  const kind = Object.keys(spec)[0];
  let data = Object.assign(DEFAULTS[kind] ? DEFAULTS[kind]() : {}, spec[kind]);
  counter += 1;
  const id = myId + ":" + counter.toString(36) + ":" + Date.now().toString(36);
  const thing = { id, kind, owner: myId, player: me };
  Object.defineProperty(thing, kind, {
    enumerable: true,
    get: () => observe(data, () => touch(thing)),
    set: (next) => { data = next; touch(thing); },
  });
  things.set(id, thing);
  mine.add(id);
  touch(thing);
  return thing;
};

globalThis.destroy = (thing) => {
  if (!thing || thing.owner !== myId || !mine.has(thing.id)) return;
  mine.delete(thing.id);
  things.delete(thing.id);
  dirty.delete(thing.id);
  send({ op: "del", id: thing.id });
};

globalThis.storage = {
  read: (key) => Promise.resolve(localStorage.getItem("chesshelper." + key)),
  write: (key, value) => { localStorage.setItem("chesshelper." + key, value); return Promise.resolve(); },
};
globalThis.me = me;
globalThis.room = { name: ROOM, maxPlayers: 0 };
globalThis.time = { get now() { return Date.now() / 1000; }, scale: 1 };

const pool = new RelayPool({ verifyEvent: NostrTools.verifyEvent, storage: localStorage });
pool.connect();
session = new DataSession({ fsm: createFSM(xstate), xstate, relayPool: pool, auth, namespace: NAMESPACE, iceServers: hostOnly ? [] : null });

session.addEventListener("peer-open", (e) => snapshot(e.detail.peerPubkey));
session.addEventListener("data", (e) => {
  const peer = e.detail.peerPubkey;
  const message = JSON.parse(dec.decode(new Uint8Array(e.detail.data)), reviver);
  if (message.op === "put") applyPut(message, peer);
  else if (message.op === "del") applyDel(message, peer);
});
session.addEventListener("peer-close", (e) => {
  const peer = e.detail.peerPubkey;
  for (const [id, thing] of things) if (thing.owner === peer) things.delete(id);
});

globalThis.__net = { session, things, mine, pool, auth };
session.connect(ROOM, { displayName: myName }).catch((e) => console.log("connect failed", e?.message));
