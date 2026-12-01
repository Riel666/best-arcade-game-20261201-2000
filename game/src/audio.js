// Synthesized WebAudio sound, no audio files: every effect is an oscillator or a
// burst of filtered noise, built when the player first interacts with the page.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let noiseBuf = null;

  /** Build the context on first use: browsers refuse audio before a gesture. */
  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
        const len = Math.floor(ctx.sampleRate * 0.4);
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freqA, freqB, seconds, type, gain) {
    const ac = ensure();
    if (!ac || muted) return;
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqA, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqB), t + seconds);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(g).connect(ac.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  function noise(seconds, filterFreq, gain) {
    const ac = ensure();
    if (!ac || muted || !noiseBuf) return;
    const t = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const g = ac.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    src.connect(filter).connect(g).connect(ac.destination);
    src.start(t);
    src.stop(t + seconds + 0.02);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    shoot() {
      tone(880, 320, 0.09, 'square', 0.05);
    },
    hit() {
      tone(220, 60, 0.18, 'sawtooth', 0.12);
      noise(0.12, 900, 0.08);
    },
    explode(big) {
      noise(big ? 0.5 : 0.28, big ? 700 : 1200, big ? 0.22 : 0.12);
      tone(big ? 160 : 240, 40, big ? 0.5 : 0.3, 'triangle', 0.14);
    },
    graze() {
      tone(1320, 1760, 0.07, 'sine', 0.05);
    },
    powerup() {
      tone(520, 520, 0.08, 'sine', 0.07);
      setTimeout(() => tone(780, 780, 0.1, 'sine', 0.07), 70);
    },
    dash() {
      noise(0.16, 2400, 0.06);
    },
    wave() {
      tone(196, 392, 0.5, 'sawtooth', 0.08);
    },
    over() {
      tone(392, 392, 0.22, 'triangle', 0.1);
      setTimeout(() => tone(311, 311, 0.22, 'triangle', 0.1), 200);
      setTimeout(() => tone(233, 116, 0.5, 'triangle', 0.12), 400);
    },
  };
}
