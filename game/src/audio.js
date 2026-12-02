// Synthesised sound: no audio files, every effect is a small WebAudio
// patch, and a quiet bass pulse keeps the tempo while a wave is running.
// Creating the context waits for the first user gesture, as browsers ask.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.35;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  /** A short oscillator blip with a pitch slide and a decay. */
  function blip(freqFrom, freqTo, seconds, type, volume) {
    if (!ensure() || muted) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain).connect(master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  /** Filtered noise burst, for explosions. */
  function noise(seconds, volume, cutoff) {
    if (!ensure() || muted) return;
    const now = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    source.connect(filter).connect(gain).connect(master);
    source.start(now);
  }

  /** The bass pulse: two low notes alternating, one step every 0.22 s. */
  function startMusic() {
    if (!ensure() || musicTimer !== null) return;
    musicTimer = window.setInterval(() => {
      if (muted) return;
      const notes = [55, 55, 65.41, 49];
      const freq = notes[musicStep % notes.length];
      musicStep += 1;
      blip(freq, freq, 0.2, 'triangle', 0.10);
    }, 220);
  }

  function stopMusic() {
    if (musicTimer !== null) {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  return {
    unlock() { ensure(); startMusic(); },
    shoot() { blip(880, 320, 0.09, 'square', 0.08); },
    enemyShoot() { blip(220, 140, 0.12, 'sawtooth', 0.05); },
    explosion(big) {
      noise(big ? 0.5 : 0.25, big ? 0.5 : 0.3, big ? 900 : 1600);
      blip(big ? 160 : 220, 40, big ? 0.45 : 0.25, 'sawtooth', 0.22);
    },
    hit() { blip(160, 60, 0.15, 'sawtooth', 0.2); noise(0.12, 0.2, 1200); },
    powerup() { blip(520, 780, 0.12, 'sine', 0.18); blip(780, 1170, 0.14, 'sine', 0.16); },
    bomb() { noise(0.8, 0.55, 700); blip(120, 30, 0.7, 'sine', 0.3); },
    waveClear() { [523, 659, 784].forEach((f, i) => window.setTimeout(() => blip(f, f, 0.18, 'triangle', 0.18), i * 110)); },
    bossAlarm() { blip(440, 440, 0.15, 'square', 0.14); blip(415, 415, 0.15, 'square', 0.14); },
    gameOver() { [392, 311, 233, 175].forEach((f, i) => window.setTimeout(() => blip(f, f * 0.94, 0.3, 'triangle', 0.2), i * 220)); },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.35;
    },
    isMuted() { return muted; },
    stopMusic,
  };
}
