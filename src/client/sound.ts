// Every effect is synthesised, so there are no audio files to download.
let context: AudioContext | undefined;

// [pitch in Hz, start, length] in seconds
const EFFECTS = {
  click: [[420, 0, 0.04]],
  correct: [[660, 0, 0.07], [990, 0.06, 0.1]],
  wrong: [[180, 0, 0.12], [130, 0.09, 0.18]],
  found: [[523, 0, 0.08], [784, 0.09, 0.16]],
  count: [[440, 0, 0.12]],
  go: [[880, 0, 0.25]],
  tick: [[1200, 0, 0.03]],
  win: [[523, 0, 0.12], [659, 0.11, 0.12], [784, 0.22, 0.12], [1047, 0.33, 0.4]],
  lose: [[392, 0, 0.18], [330, 0.17, 0.18], [262, 0.34, 0.4]],
  draw: [[440, 0, 0.15], [440, 0.2, 0.3]],
  levelUp: [[784, 0.8, 0.1], [988, 0.9, 0.1], [1319, 1, 0.35]],
} as const;

export const muted = () => localStorage.muted === '1';

export function play(name: keyof typeof EFFECTS) {
  if (muted()) return;
  try {
    context ??= new AudioContext();
    context.resume();
    for (const [pitch, start, length] of EFFECTS[name]) {
      const at = context.currentTime + start;
      const tone = context.createOscillator(), volume = context.createGain();
      tone.type = 'square';
      tone.frequency.value = pitch;
      volume.gain.setValueAtTime(0.05, at);
      volume.gain.exponentialRampToValueAtTime(0.001, at + length);
      tone.connect(volume).connect(context.destination);
      tone.start(at);
      tone.stop(at + length);
    }
  } catch {} // no audio is never a reason to break the game
}

// one listener covers every button and button-like link; answers have their own sounds
addEventListener('click', e => {
  if ((e.target as Element).closest?.('button:not(.choices button), a.navbtn')) play('click');
});
