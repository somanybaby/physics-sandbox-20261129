// Tiny synthesized sounds: no audio files, just an oscillator and a noise
// burst through WebAudio. A pop when something hits hard, a boom when a bomb
// goes off, a click for the toolbar. Silent until the player first
// interacts, as browsers require, and a mute toggle in the toolbar.

export function createSound() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain) {
    if (muted) return;
    const ac = ensure();
    if (!ac || ac.state === 'suspended') return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain || 0.12, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }

  function noise(dur, gain) {
    if (muted) return;
    const ac = ensure();
    if (!ac || ac.state === 'suspended') return;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const g = ac.createGain();
    g.gain.value = gain || 0.2;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    src.connect(filter);
    filter.connect(g);
    g.connect(ac.destination);
    src.start();
  }

  return {
    unlock: () => ensure(),
    pop: (hard) => tone(hard ? 140 : 220, 0.08, 'triangle', hard ? 0.16 : 0.07),
    boom: () => {
      noise(0.5, 0.3);
      tone(70, 0.4, 'sine', 0.25);
    },
    click: () => tone(660, 0.05, 'square', 0.05),
    win: () => {
      tone(523, 0.15, 'sine', 0.12);
      setTimeout(() => tone(659, 0.15, 'sine', 0.12), 120);
      setTimeout(() => tone(784, 0.3, 'sine', 0.12), 240);
    },
    toggleMute: () => {
      muted = !muted;
      return muted;
    },
    isMuted: () => muted,
  };
}
