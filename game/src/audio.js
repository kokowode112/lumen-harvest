// Lumen Harvest — every sound is synthesised with WebAudio: no audio
// files, no network. A tiny helper builds short blips, sweeps and noise
// bursts; each game event gets one named sound.
export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    /** Created on the first user gesture (browsers demand one). */
    ensure() {
      if (audio.ctx) {
        if (audio.ctx.state === 'suspended') void audio.ctx.resume();
        return;
      }
      try {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return;
        audio.ctx = new Ctor();
      } catch {
        audio.ctx = null;
      }
    },
  };

  function tone(freq, dur, type, vol, slideTo) {
    if (!audio.ctx || audio.muted) return;
    const t0 = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(audio.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, low) {
    if (!audio.ctx || audio.muted) return;
    const t0 = audio.ctx.currentTime;
    const len = Math.max(1, Math.floor(audio.ctx.sampleRate * dur));
    const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = audio.ctx.createBufferSource();
    src.buffer = buf;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = low;
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(audio.ctx.destination);
    src.start(t0);
  }

  audio.shoot = () => tone(880, 0.07, 'square', 0.05, 320);
  audio.boom = () => {
    noise(0.22, 0.22, 900);
    tone(160, 0.2, 'sine', 0.18, 40);
  };
  audio.bigBoom = () => {
    noise(0.5, 0.3, 700);
    tone(110, 0.45, 'sine', 0.25, 30);
  };
  /** Pickup chime climbs with the combo chain, so a hot streak sounds hot. */
  audio.pickup = (chain) => {
    const step = Math.min(chain, 16);
    tone(520 * Math.pow(1.059, step), 0.12, 'sine', 0.12);
    tone(780 * Math.pow(1.059, step), 0.1, 'sine', 0.06);
  };
  audio.power = () => {
    tone(523, 0.1, 'triangle', 0.14);
    setTimeout(() => tone(659, 0.1, 'triangle', 0.14), 70);
    setTimeout(() => tone(784, 0.16, 'triangle', 0.14), 140);
  };
  audio.hit = () => {
    noise(0.18, 0.25, 500);
    tone(220, 0.25, 'sawtooth', 0.14, 55);
  };
  audio.waveClear = () => {
    tone(392, 0.12, 'triangle', 0.12);
    setTimeout(() => tone(523, 0.12, 'triangle', 0.12), 90);
    setTimeout(() => tone(659, 0.2, 'triangle', 0.12), 180);
  };
  audio.over = () => {
    const notes = [392, 330, 262, 196];
    notes.forEach((n, i) => setTimeout(() => tone(n, 0.3, 'triangle', 0.14), i * 160));
  };

  return audio;
}
