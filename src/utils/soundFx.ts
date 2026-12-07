// Efek suara prosedural Web Audio yang realistis (tanpa file eksternal)
let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function getCtx(): AudioContext | null {
  try {
    if (!audioCtx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx?.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    if (audioCtx && !noiseBuffer) {
      const len = Math.floor(audioCtx.sampleRate * 0.25);
      const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      noiseBuffer = buf;
    }
    return audioCtx;
  } catch {
    return null;
  }
}

/** Suara benturan bola biliar fenolik yang realistis */
export function playPoolClack(intensity = 0.7) {
  const ctx = getCtx();
  if (!ctx || !noiseBuffer) return;
  const now = ctx.currentTime;
  const vol = Math.min(0.55, Math.max(0.1, intensity * 0.48));

  // Transien benturan keras (noise terfilter tajam)
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(2700 + Math.random() * 450, now);
  bp.Q.setValueAtTime(2.6, now);
  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(vol * 0.85, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.014);
  noise.connect(bp).connect(nGain).connect(ctx.destination);
  noise.start(now);
  noise.stop(now + 0.018);

  // Resonansi bodi bola resin fenolik
  const osc1 = ctx.createOscillator();
  const g1 = ctx.createGain();
  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(2150 + Math.random() * 220, now);
  osc1.frequency.exponentialRampToValueAtTime(920, now + 0.022);
  g1.gain.setValueAtTime(vol * 0.4, now);
  g1.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
  osc1.connect(g1).connect(ctx.destination);
  osc1.start(now);
  osc1.stop(now + 0.032);

  const osc2 = ctx.createOscillator();
  const g2 = ctx.createGain();
  osc2.type = 'triangle';
  osc2.frequency.setValueAtTime(590 + Math.random() * 90, now);
  osc2.frequency.exponentialRampToValueAtTime(240, now + 0.03);
  g2.gain.setValueAtTime(vol * 0.25, now);
  g2.gain.exponentialRampToValueAtTime(0.001, now + 0.034);
  osc2.connect(g2).connect(ctx.destination);
  osc2.start(now);
  osc2.stop(now + 0.038);
}

/** Suara bola masuk ke lubang meja biliar (leather pocket thud) */
export function playPoolPocket() {
  const ctx = getCtx();
  if (!ctx || !noiseBuffer) return;
  const now = ctx.currentTime;

  const thud = ctx.createOscillator();
  const tGain = ctx.createGain();
  thud.type = 'sine';
  thud.frequency.setValueAtTime(145, now);
  thud.frequency.exponentialRampToValueAtTime(52, now + 0.11);
  tGain.gain.setValueAtTime(0.32, now);
  tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
  thud.connect(tGain).connect(ctx.destination);
  thud.start(now);
  thud.stop(now + 0.14);

  const rattle = ctx.createBufferSource();
  rattle.buffer = noiseBuffer;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(620, now + 0.03);
  const rGain = ctx.createGain();
  rGain.gain.setValueAtTime(0.14, now + 0.03);
  rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
  rattle.connect(lp).connect(rGain).connect(ctx.destination);
  rattle.start(now + 0.03);
  rattle.stop(now + 0.13);
}

/** Suara ketukan kayu alami untuk bidak Catur & Ludo */
export function playWoodTap() {
  const ctx = getCtx();
  if (!ctx || !noiseBuffer) return;
  const now = ctx.currentTime;

  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(980, now);
  bp.Q.setValueAtTime(2.0, now);
  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.18, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.016);
  noise.connect(bp).connect(nGain).connect(ctx.destination);
  noise.start(now);
  noise.stop(now + 0.02);

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(220, now);
  osc.frequency.exponentialRampToValueAtTime(78, now + 0.055);
  gain.gain.setValueAtTime(0.28, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.07);
}

/** Suara dadu bergulir di atas papan kayu secara bertahap */
export function playDiceRattle() {
  const ctx = getCtx();
  if (!ctx || !noiseBuffer) return;
  const offsets = [0, 0.055, 0.115, 0.19, 0.28];
  offsets.forEach((off, i) => {
    const t = ctx.currentTime + off;
    const decay = 1 - i * 0.15;

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400 + Math.random() * 550, t);
    bp.Q.setValueAtTime(2.5, t);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.16 * decay, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.02);
    noise.connect(bp).connect(nGain).connect(ctx.destination);
    noise.start(t);
    noise.stop(t + 0.025);

    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420 + Math.random() * 140, t);
    osc.frequency.exponentialRampToValueAtTime(145, t + 0.025);
    oGain.gain.setValueAtTime(0.11 * decay, t);
    oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.028);
    osc.connect(oGain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.032);
  });
}

/** Suara lonceng lembut saat membeli properti / menyelesaikan aksi */
export function playChime() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  for (const [i, freq] of [523.25, 659.25, 783.99].entries()) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + i * 0.055);
    gain.gain.setValueAtTime(0.001, now + i * 0.055);
    gain.gain.linearRampToValueAtTime(0.1, now + i * 0.055 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.055 + 0.34);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now + i * 0.055);
    osc.stop(now + i * 0.055 + 0.36);
  }
}

// ============================================================================
// CALM LOUNGE AMBIENT MELODY (Warm Rhodes-like chords + gentle pentatonic notes)
// ============================================================================
let musicTimer: number | null = null;
let musicPlaying = false;
let musicStep = 0;
let musicMasterGain: GainNode | null = null;

// Peaceful Cmaj9 -> Am9 -> Fmaj9 -> G6 progression (Hz)
const CALM_CHORDS: number[][] = [
  [130.81, 196.0, 246.94, 293.66], // Cmaj9
  [110.0, 164.81, 220.0, 246.94],  // Am9
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [196.0, 246.94, 293.66, 329.63], // G6
];

// Gentle pentatonic bell-like melody phrases
const CALM_MELODY: Array<number | null> = [
  523.25, null, 659.25, 587.33,
  523.25, null, 440.0, null,
  493.88, null, 587.33, 659.25,
  587.33, null, 392.0, null,
];

function scheduleCalmStep() {
  const ctx = getCtx();
  if (!ctx || !musicPlaying) return;

  if (!musicMasterGain) {
    musicMasterGain = ctx.createGain();
    musicMasterGain.gain.value = 0.24;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 920;
    filter.Q.value = 0.7;

    musicMasterGain.connect(filter);
    filter.connect(ctx.destination);
  }

  const now = ctx.currentTime;
  const chordIdx = Math.floor(musicStep / 4) % CALM_CHORDS.length;

  // Play warm sustained pad chord every 4 steps (~3.6 seconds)
  if (musicStep % 4 === 0) {
    const chord = CALM_CHORDS[chordIdx];
    chord.forEach((freq, i) => {
      if (!musicMasterGain) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(i === 0 ? 0.11 : 0.055, now + 0.6);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 3.8);

      osc.connect(gain).connect(musicMasterGain);
      osc.start(now);
      osc.stop(now + 3.9);
    });
  }

  // Play soft chime melody note
  const note = CALM_MELODY[musicStep % CALM_MELODY.length];
  if (note && musicMasterGain) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(note, now + 0.05);

    gain.gain.setValueAtTime(0.0001, now + 0.05);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.45);

    osc.connect(gain).connect(musicMasterGain);
    osc.start(now + 0.05);
    osc.stop(now + 1.5);
  }

  musicStep = (musicStep + 1) % 64;
}

export function startCalmMusic(): boolean {
  if (musicPlaying) return true;
  const ctx = getCtx();
  if (!ctx) return false;
  musicPlaying = true;
  scheduleCalmStep();
  musicTimer = window.setInterval(scheduleCalmStep, 900);
  return true;
}

export function stopCalmMusic() {
  musicPlaying = false;
  if (musicTimer !== null) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}

export function isCalmMusicPlaying(): boolean {
  return musicPlaying;
}

