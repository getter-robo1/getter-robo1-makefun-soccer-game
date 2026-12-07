// Derby Senja — synthesized sound, WebAudio only, no audio files.
// Whistle, kick thump, pass click, goal cheer (crowd noise) and a full-time
// whistle. Everything is built from oscillators and filtered noise.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let cheerNodes = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function unlock() {
    if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function noiseBuffer(seconds) {
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, vol, filterFreq, when = 0, type = 'bandpass') {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(dur + 0.1);
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  return {
    unlock,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      if (muted) this.stopCheer();
      return muted;
    },
    kick(power = 1) {
      tone(140, 0.12, 'sine', 0.5 * power, 0, 55);
      noise(0.06, 0.25 * power, 900, 0, 'lowpass');
    },
    pass() {
      tone(220, 0.07, 'triangle', 0.25, 0, 160);
    },
    bounce() {
      tone(90, 0.06, 'sine', 0.18, 0, 60);
    },
    whistle(times = 1) {
      for (let i = 0; i < times; i += 1) {
        tone(2350, 0.28, 'square', 0.12, i * 0.36);
        tone(2480, 0.28, 'square', 0.08, i * 0.36);
      }
    },
    goalHorn() {
      tone(392, 0.5, 'sawtooth', 0.16, 0);
      tone(523, 0.5, 'sawtooth', 0.16, 0.02);
      tone(659, 0.6, 'sawtooth', 0.14, 0.05);
    },
    startCheer() {
      if (!ensure() || muted || cheerNodes) return;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(4);
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1100;
      filter.Q.value = 0.4;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.22, ctx.currentTime + 0.25);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start();
      cheerNodes = { src, gain };
    },
    stopCheer() {
      if (!cheerNodes) return;
      const { src, gain } = cheerNodes;
      cheerNodes = null;
      try {
        gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4);
        src.stop(ctx.currentTime + 0.5);
      } catch {
        // Already stopped.
      }
    },
  };
}
