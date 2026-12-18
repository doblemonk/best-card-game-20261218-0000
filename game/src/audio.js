// Lantern Current — tiny WebAudio chimes, no audio files.
// Each suit rings its own note, so turning the Current is audible:
// Tide low and round, Ember bright, Leaf soft, Star a high sparkle.

const SUIT_NOTES = { tide: 392, ember: 523.25, leaf: 440, star: 659.25 };
let ctx = null;

function audio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
    catch { return null; }
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur = 0.18, type = "sine", gain = 0.08, when = 0) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  playCard(suit, boosted) {
    tone(SUIT_NOTES[suit], 0.22, "triangle", 0.1);
    if (boosted) tone(SUIT_NOTES[suit] * 1.5, 0.3, "sine", 0.09, 0.07);
  },
  hurt() { tone(140, 0.2, "sawtooth", 0.05); },
  shield() { tone(330, 0.16, "sine", 0.07); tone(495, 0.2, "sine", 0.05, 0.05); },
  mend() { tone(587, 0.25, "sine", 0.07); tone(880, 0.3, "sine", 0.05, 0.09); },
  draw() { tone(740, 0.1, "triangle", 0.05); },
  turn() { tone(262, 0.14, "sine", 0.06); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, "triangle", 0.09, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, "sine", 0.08, i * 0.16)); },
};
