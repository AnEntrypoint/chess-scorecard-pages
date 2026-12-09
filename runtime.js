const stage = document.getElementById("glass");
const callbacks = [];
const pendingPress = new Set();
const pressed = new Set();
const canvas = { width: 0, height: 0, safeArea: [0, 0, 0, 0] };
const pointer = { x: 0, y: 0, dx: 0, dy: 0, down: false, buttons: 0, touch: false, wheel: 0, pointers: [] };
let physicalDown = false;
let showDown = false;
let lastFrame = null;
let seq = 0;

const FONT_FIX = '"Noto Sans Symbols 2", "Segoe UI Symbol", "DejaVu Sans", serif';
const fixFonts = (css) => css.replace(/font-family:\s*"cdn\/[^"]*"/g, `font-family: ${FONT_FIX}`).replace(/cdn\//g, "assets/");

function compile(id, css) {
  const nested = [];
  const base = css.replace(/&(:[\w-]+)\s*\{([^}]*)\}/g, (_, pseudo, decls) => {
    nested.push(`[data-bx="${id}"]${pseudo}{${fixFonts(decls)}}`);
    return "";
  });
  return `[data-bx="${id}"]{${fixFonts(base)}}` + nested.join("");
}

function makeBox(spec) {
  const id = ++seq;
  const el = document.createElement(spec.textInput ? "input" : "div");
  el.dataset.bx = String(id);
  if (spec.textInput) {
    el.type = "text";
    el.spellcheck = false;
    el.autocomplete = "off";
    el.autocapitalize = "off";
  }
  const sheet = new CSSStyleSheet();
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  el.addEventListener("click", () => pendingPress.add(el));
  if (spec.press) el.style.cursor = "pointer";
  stage.appendChild(el);
  let lastCss = "";
  const box = {
    set style(css) { if (css !== lastCss) { lastCss = css; sheet.replaceSync(compile(id, css)); } },
    get style() { return lastCss; },
    get text() { return spec.textInput ? el.value : el.textContent; },
    set text(value) { if (spec.textInput) el.value = value; else el.textContent = value; },
  };
  for (const key of Object.keys(spec)) if (!["style", "text", "press", "textInput"].includes(key)) box[key] = spec[key];
  box.press = { get pressed() { return pressed.has(el); }, held: false, released: false };
  if (spec.textInput) box.textInput = { get focused() { return document.activeElement === el; } };
  if (spec.text !== undefined) box.text = spec.text;
  if (spec.style !== undefined) box.style = spec.style;
  return box;
}

globalThis.spawn = (spec) => ("style" in spec ? makeBox(spec) : globalThis.__sharedSpawn(spec));
globalThis.on = (name, fn) => { if (name === "frame") callbacks.push(fn); };
globalThis.canvas = canvas;
globalThis.pointer = pointer;

function frame(now) {
  const t = now / 1000;
  const dt = lastFrame === null ? 0 : t - lastFrame;
  lastFrame = t;
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  canvas.safeArea = [0, 0, innerWidth, innerHeight];
  for (const el of pendingPress) pressed.add(el);
  pendingPress.clear();
  pointer.down = physicalDown || showDown;
  showDown = false;
  for (const fn of callbacks) fn(t, dt);
  pressed.clear();
  pointer.dx = 0;
  pointer.dy = 0;
  pointer.wheel = 0;
  requestAnimationFrame(frame);
}

addEventListener("pointermove", (e) => {
  pointer.dx += e.clientX - pointer.x;
  pointer.dy += e.clientY - pointer.y;
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  pointer.touch = e.pointerType === "touch";
  pointer.buttons = e.buttons;
});
addEventListener("pointerdown", (e) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  pointer.buttons = e.buttons;
  pointer.touch = e.pointerType === "touch";
  physicalDown = true;
  showDown = true;
});
addEventListener("pointerup", (e) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  pointer.buttons = e.buttons;
  physicalDown = false;
});
addEventListener("pointercancel", () => { physicalDown = false; });
addEventListener("wheel", (e) => { pointer.wheel += Math.sign(e.deltaY || e.deltaX) || 0; e.preventDefault(); }, { passive: false });
addEventListener("contextmenu", (e) => e.preventDefault());
addEventListener("blur", () => { physicalDown = false; });
requestAnimationFrame(frame);
