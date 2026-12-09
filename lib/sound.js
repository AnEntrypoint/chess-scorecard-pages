let context = null;

function voice(name) {
  if (/bell|end/.test(name)) return { type: "sine", freq: 1320, length: 0.9 };
  if (/tick|pencil/.test(name)) return { type: "square", freq: 2400, length: 0.03 };
  if (/check|taps/.test(name)) return { type: "triangle", freq: 700, length: 0.12 };
  if (/take|knock/.test(name)) return { type: "triangle", freq: 260, length: 0.16 };
  return { type: "triangle", freq: 420, length: 0.08 };
}

export function sound(name, _unused, options = {}) {
  try {
    if (!context) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return;
      context = new AC();
    }
    if (context.state === "suspended") context.resume().catch(() => {});
    const v = voice(String(name));
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const amp = context.createGain();
    oscillator.type = v.type;
    oscillator.frequency.value = v.freq;
    amp.gain.setValueAtTime((options.gain ?? 1) * 0.25, now);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + v.length);
    oscillator.connect(amp).connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + v.length);
  } catch (e) {}
}
