import type { MusicTrackItem } from '../../shared/gameTypes';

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

let masterComp: DynamicsCompressorNode | null = null;

function getOut(ctx: AudioContext): AudioNode {
  if (!masterComp) {
    masterComp = ctx.createDynamicsCompressor();
    masterComp.threshold.setValueAtTime(-12, ctx.currentTime);
    masterComp.knee.setValueAtTime(18, ctx.currentTime);
    masterComp.ratio.setValueAtTime(4, ctx.currentTime);
    masterComp.attack.setValueAtTime(0.002, ctx.currentTime);
    masterComp.release.setValueAtTime(0.12, ctx.currentTime);
    masterComp.connect(ctx.destination);
  }
  return masterComp;
}

/** Suara ujung stik (leather tip + kayu maple) memukul bola putih */
export function playPoolCueHit(power = 0.65) {
  const ctx = getCtx();
  if (!ctx || !noiseBuffer) return;
  const now = ctx.currentTime;
  const out = getOut(ctx);
  const p = Math.min(1, Math.max(0.15, power));

  // Transien ujung kulit & kapur stik
  const tipNoise = ctx.createBufferSource();
  tipNoise.buffer = noiseBuffer;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(1650 + p * 600, now);
  bp.Q.setValueAtTime(1.9, now);
  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.28 * p + 0.08, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.024);
  tipNoise.connect(bp).connect(nGain).connect(out);
  tipNoise.start(now);
  tipNoise.stop(now + 0.03);

  // Resonansi kayu maple stik
  const wood = ctx.createOscillator();
  const wGain = ctx.createGain();
  wood.type = 'triangle';
  wood.frequency.setValueAtTime(360 + p * 80, now);
  wood.frequency.exponentialRampToValueAtTime(128, now + 0.048);
  wGain.gain.setValueAtTime(0.22 * p + 0.06, now);
  wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
  wood.connect(wGain).connect(out);
  wood.start(now);
  wood.stop(now + 0.06);

  // Hentakan awal bola putih
  const hit = ctx.createOscillator();
  const hGain = ctx.createGain();
  hit.type = 'sine';
  hit.frequency.setValueAtTime(1320, now);
  hit.frequency.exponentialRampToValueAtTime(520, now + 0.018);
  hGain.gain.setValueAtTime(0.16 * p + 0.04, now);
  hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
  hit.connect(hGain).connect(out);
  hit.start(now);
  hit.stop(now + 0.026);
}

/** Suara benturan bola biliar fenolik yang realistis */
export function playPoolClack(intensity = 0.7) {
  const ctx = getCtx();
  if (!ctx || !noiseBuffer) return;
  const now = ctx.currentTime;
  const out = getOut(ctx);
  const vol = Math.min(0.62, Math.max(0.08, intensity * 0.54));

  // Transien benturan keras resin fenolik
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(3200 + Math.random() * 650, now);
  bp.Q.setValueAtTime(3.2, now);
  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(vol * 0.9, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.012);
  noise.connect(bp).connect(nGain).connect(out);
  noise.start(now);
  noise.stop(now + 0.016);

  // Resonansi tajam bodi bola (2.3kHz + 680Hz)
  const osc1 = ctx.createOscillator();
  const g1 = ctx.createGain();
  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(2350 + Math.random() * 260, now);
  osc1.frequency.exponentialRampToValueAtTime(1020, now + 0.02);
  g1.gain.setValueAtTime(vol * 0.44, now);
  g1.gain.exponentialRampToValueAtTime(0.001, now + 0.026);
  osc1.connect(g1).connect(out);
  osc1.start(now);
  osc1.stop(now + 0.03);

  const osc2 = ctx.createOscillator();
  const g2 = ctx.createGain();
  osc2.type = 'triangle';
  osc2.frequency.setValueAtTime(690 + Math.random() * 110, now);
  osc2.frequency.exponentialRampToValueAtTime(280, now + 0.026);
  g2.gain.setValueAtTime(vol * 0.24, now);
  g2.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
  osc2.connect(g2).connect(out);
  osc2.start(now);
  osc2.stop(now + 0.034);
}

/** Suara pantulan bola pada bantalan karet & rel kayu meja biliar */
export function playPoolRailBounce(intensity = 0.5) {
  const ctx = getCtx();
  if (!ctx || !noiseBuffer) return;
  const now = ctx.currentTime;
  const out = getOut(ctx);
  const vol = Math.min(0.45, Math.max(0.06, intensity * 0.36));

  const thump = ctx.createOscillator();
  const tGain = ctx.createGain();
  thump.type = 'sine';
  thump.frequency.setValueAtTime(125 + Math.random() * 20, now);
  thump.frequency.exponentialRampToValueAtTime(48, now + 0.055);
  tGain.gain.setValueAtTime(vol * 0.85, now);
  tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
  thump.connect(tGain).connect(out);
  thump.start(now);
  thump.stop(now + 0.07);

  const rub = ctx.createBufferSource();
  rub.buffer = noiseBuffer;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(420, now);
  const rGain = ctx.createGain();
  rGain.gain.setValueAtTime(vol * 0.45, now);
  rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
  rub.connect(lp).connect(rGain).connect(out);
  rub.start(now);
  rub.stop(now + 0.04);
}

/** Suara bola masuk ke lubang meja biliar (leather pocket drop & net rattle) */
export function playPoolPocket() {
  const ctx = getCtx();
  if (!ctx || !noiseBuffer) return;
  const now = ctx.currentTime;
  const out = getOut(ctx);

  // Jatuh ke bibir karet/kulit lubang
  const thud = ctx.createOscillator();
  const tGain = ctx.createGain();
  thud.type = 'sine';
  thud.frequency.setValueAtTime(160, now);
  thud.frequency.exponentialRampToValueAtTime(54, now + 0.12);
  tGain.gain.setValueAtTime(0.36, now);
  tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
  thud.connect(tGain).connect(out);
  thud.start(now);
  thud.stop(now + 0.15);

  // Pantulan kecil kedua di dasar jaring/rel kantong
  const bounce2 = ctx.createOscillator();
  const b2Gain = ctx.createGain();
  bounce2.type = 'triangle';
  bounce2.frequency.setValueAtTime(240, now + 0.065);
  bounce2.frequency.exponentialRampToValueAtTime(88, now + 0.15);
  b2Gain.gain.setValueAtTime(0.18, now + 0.065);
  b2Gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
  bounce2.connect(b2Gain).connect(out);
  bounce2.start(now + 0.065);
  bounce2.stop(now + 0.18);

  // Gesekan kulit/jaring kantong
  const rattle = ctx.createBufferSource();
  rattle.buffer = noiseBuffer;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(680, now + 0.025);
  const rGain = ctx.createGain();
  rGain.gain.setValueAtTime(0.16, now + 0.025);
  rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  rattle.connect(lp).connect(rGain).connect(out);
  rattle.start(now + 0.025);
  rattle.stop(now + 0.17);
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

/** Suara batu domino diletakkan di meja kayu/beludru */
export function playDominoClack() {
  const ctx = getCtx();
  if (!ctx || !noiseBuffer) return;
  const now = ctx.currentTime;
  const out = getOut(ctx);

  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(1850, now);
  bp.Q.setValueAtTime(2.4, now);
  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.24, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
  noise.connect(bp).connect(nGain).connect(out);
  noise.start(now);
  noise.stop(now + 0.026);

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(580, now);
  osc.frequency.exponentialRampToValueAtTime(190, now + 0.04);
  gain.gain.setValueAtTime(0.22, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
  osc.connect(gain).connect(out);
  osc.start(now);
  osc.stop(now + 0.05);
}

/** Suara kartu remi ditepuk/diambil */
export function playCardSnap() {
  const ctx = getCtx();
  if (!ctx || !noiseBuffer) return;
  const now = ctx.currentTime;
  const out = getOut(ctx);

  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(1200, now);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.18, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.042);
  noise.connect(hp).connect(gain).connect(out);
  noise.start(now);
  noise.stop(now + 0.05);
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
// SERVER-SYNCED UPLOADED MUSIC ENGINE (File Audio & Link YouTube / URL)
// ============================================================================
const MUSIC_VOL_KEY = 'luthfigame_music_volume';

function loadSavedMusicVolume(): number {
  try {
    const raw = localStorage.getItem(MUSIC_VOL_KEY);
    if (raw !== null) {
      const n = Number.parseFloat(raw);
      if (Number.isFinite(n)) return Math.min(1, Math.max(0, n));
    }
  } catch {
    // abaikan jika storage tidak tersedia
  }
  return 0.55;
}

let musicPlaying = false;
let musicVolume = typeof window !== 'undefined' ? loadSavedMusicVolume() : 0.55;
let playlistTracks: MusicTrackItem[] = [];
let currentTrackIndex = 0;
let serverMusicState: import('../../shared/gameTypes').MusicSyncState = {
  tracks: [],
  currentTrackId: null,
  currentTrackIndex: 0,
  startedAtMs: Date.now(),
  requestQueue: [],
  skipVotes: [],
  skipThreshold: 2,
  onlineCount: 1,
};
let bgAudioEl: HTMLAudioElement | null = null;
let activeTrackId: string | null = null;
let activeYoutubeVideoId: string | null = null;
let syncedStartedAtMs = 0;
let pendingSeekTrackId: string | null = null;
let trackEndedReporter: ((trackId: string) => void) | null = null;
let currentTimeSec = 0;
let durationSec = 0;
let autoplayBlocked = false;
let playbackError: string | null = null;
let progressPollTimer: number | null = null;
let ytBlockedCheckTimer: number | null = null;
const musicListeners = new Set<() => void>();

interface YtPlayerInstance {
  loadVideoById: (opts: { videoId: string; startSeconds?: number }) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  setVolume: (vol: number) => void;
  mute?: () => void;
  unMute?: () => void;
  seekTo?: (seconds: number, allowSeekAhead?: boolean) => void;
  getCurrentTime?: () => number;
  getDuration?: () => number;
  getPlayerState?: () => number;
  getIframe?: () => HTMLIFrameElement;
  destroy: () => void;
}

interface YtGlobalNamespace {
  Player: new (
    el: HTMLElement | string,
    opts: {
      height?: string | number;
      width?: string | number;
      videoId?: string;
      playerVars?: Record<string, unknown>;
      events?: {
        onReady?: (e: { target: YtPlayerInstance }) => void;
        onStateChange?: (e: { data: number; target: YtPlayerInstance }) => void;
        onError?: (e: { data?: number }) => void;
      };
    }
  ) => YtPlayerInstance;
  PlayerState?: { ENDED: number; PLAYING: number; PAUSED: number };
}

let ytPlayer: YtPlayerInstance | null = null;
let ytPlayerReady = false;
let ytApiLoading = false;
let ytPendingVideo: { videoId: string; startSeconds: number; trackId: string } | null = null;

function notifyMusicListeners() {
  musicListeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // abaikan error subscriber
    }
  });
}

function syncDurationFromActivePlayer() {
  if (activeYoutubeVideoId && ytPlayer && ytPlayerReady) {
    try {
      const cur = ytPlayer.getCurrentTime?.();
      const dur = ytPlayer.getDuration?.();
      if (typeof cur === 'number' && Number.isFinite(cur) && cur >= 0) {
        currentTimeSec = cur;
      }
      if (typeof dur === 'number' && Number.isFinite(dur) && dur > 0) {
        durationSec = dur;
      }
    } catch {
      // abaikan jika player belum siap
    }
  } else if (bgAudioEl && bgAudioEl.src) {
    if (Number.isFinite(bgAudioEl.currentTime)) {
      currentTimeSec = bgAudioEl.currentTime;
    }
    if (Number.isFinite(bgAudioEl.duration) && bgAudioEl.duration > 0) {
      durationSec = bgAudioEl.duration;
    }
  }
}

function ensureProgressPolling() {
  if (typeof window === 'undefined') return;
  if (progressPollTimer !== null) return;
  progressPollTimer = window.setInterval(() => {
    if (musicListeners.size === 0) {
      if (progressPollTimer !== null) {
        window.clearInterval(progressPollTimer);
        progressPollTimer = null;
      }
      return;
    }
    if (!musicPlaying) return;
    const prevCur = Math.floor(currentTimeSec);
    const prevDur = Math.floor(durationSec);
    syncDurationFromActivePlayer();
    if (Math.floor(currentTimeSec) !== prevCur || Math.floor(durationSec) !== prevDur) {
      notifyMusicListeners();
    }
  }, 500);
}

function applyVolumeToPlayers() {
  if (bgAudioEl) {
    bgAudioEl.volume = musicVolume;
    bgAudioEl.muted = musicVolume <= 0;
  }
  if (ytPlayer && ytPlayerReady) {
    try {
      const pct = Math.round(musicVolume * 100);
      ytPlayer.setVolume(pct);
      if (pct <= 0) ytPlayer.mute?.();
      else ytPlayer.unMute?.();
    } catch {
      // abaikan
    }
  }
}

export function setMusicVolume(nextVol: number) {
  const clamped = Math.min(1, Math.max(0, Number.isFinite(nextVol) ? nextVol : 0.55));
  musicVolume = clamped;
  try {
    localStorage.setItem(MUSIC_VOL_KEY, String(clamped));
  } catch {
    // abaikan
  }
  applyVolumeToPlayers();
  notifyMusicListeners();
}

export function getMusicVolume(): number {
  return musicVolume;
}

export function seekMusicTo(seconds: number) {
  const safeSec = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  if (activeYoutubeVideoId && ytPlayer && ytPlayerReady) {
    try {
      ytPlayer.seekTo?.(safeSec, true);
      currentTimeSec = safeSec;
      notifyMusicListeners();
    } catch {
      // abaikan
    }
    return;
  }
  if (bgAudioEl && bgAudioEl.src) {
    try {
      const maxDur = Number.isFinite(bgAudioEl.duration) ? bgAudioEl.duration : safeSec;
      bgAudioEl.currentTime = Math.min(maxDur, safeSec);
      currentTimeSec = bgAudioEl.currentTime;
      notifyMusicListeners();
    } catch {
      // abaikan
    }
  }
}

export function setMusicEndedReporter(cb: ((trackId: string) => void) | null) {
  trackEndedReporter = cb;
}

function advanceLocallyOrReport() {
  if (!activeTrackId) return;
  if (trackEndedReporter) {
    trackEndedReporter(activeTrackId);
  } else if (musicPlaying && playlistTracks.length > 0) {
    if (playlistTracks.length > 1) {
      let nextIdx = currentTrackIndex;
      while (nextIdx === currentTrackIndex) {
        nextIdx = Math.floor(Math.random() * playlistTracks.length);
      }
      currentTrackIndex = nextIdx;
    } else {
      currentTrackIndex = 0;
    }
    playCurrentPlaylistTrack(true);
  }
}

function extractTrackYoutubeId(track: MusicTrackItem): string | null {
  if (track.youtube_id && /^[a-zA-Z0-9_-]{11}$/.test(track.youtube_id)) {
    return track.youtube_id;
  }
  if (track.url.startsWith('youtube://')) {
    const id = track.url.slice('youtube://'.length);
    return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
  }
  return null;
}

function scheduleYtAutoplayCheck() {
  if (ytBlockedCheckTimer !== null) {
    window.clearTimeout(ytBlockedCheckTimer);
    ytBlockedCheckTimer = null;
  }
  ytBlockedCheckTimer = window.setTimeout(() => {
    ytBlockedCheckTimer = null;
    if (!musicPlaying || !activeYoutubeVideoId || !ytPlayer || !ytPlayerReady) return;
    try {
      const state = ytPlayer.getPlayerState?.();
      if (state !== 1 && state !== 3) {
        autoplayBlocked = true;
        notifyMusicListeners();
      }
    } catch {
      // abaikan
    }
  }, 1600);
}

function ensureYtPlayer(initialVideoId: string, startSeconds: number, trackId: string) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  ytPendingVideo = { videoId: initialVideoId, startSeconds, trackId };

  const win = window as unknown as {
    YT?: YtGlobalNamespace;
    onYouTubeIframeAPIReady?: () => void;
  };

  const createInstance = () => {
    if (!win.YT?.Player || ytPlayer) return;
    let host = document.getElementById('luthfi-yt-music-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'luthfi-yt-music-host';
      // Tetap berada di dalam viewport dengan opacity minimal agar browser mengizinkan pemutaran audio iframe
      host.style.position = 'fixed';
      host.style.right = '4px';
      host.style.bottom = '4px';
      host.style.width = '200px';
      host.style.height = '113px';
      host.style.opacity = '0.01';
      host.style.pointerEvents = 'none';
      host.style.zIndex = '0';
      host.style.overflow = 'hidden';
      const inner = document.createElement('div');
      inner.id = 'luthfi-yt-music-iframe';
      host.appendChild(inner);
      document.body.appendChild(host);
    }

    ytPlayer = new win.YT.Player('luthfi-yt-music-iframe', {
      height: '113',
      width: '200',
      videoId: ytPendingVideo?.videoId || initialVideoId,
      playerVars: {
        autoplay: 1,
        controls: 0,
        disablekb: 1,
        fs: 0,
        playsinline: 1,
        rel: 0,
        enablejsapi: 1,
        origin: window.location.origin,
        start: Math.max(0, Math.floor(ytPendingVideo?.startSeconds || 0)),
      },
      events: {
        onReady: (e) => {
          ytPlayerReady = true;
          try {
            const iframe = e.target.getIframe?.();
            if (iframe) {
              iframe.setAttribute('allow', 'autoplay; encrypted-media');
            }
          } catch {
            // abaikan
          }
          applyVolumeToPlayers();
          if (!musicPlaying) {
            e.target.pauseVideo();
            return;
          }
          if (ytPendingVideo) {
            const p = ytPendingVideo;
            ytPendingVideo = null;
            activeYoutubeVideoId = p.videoId;
            e.target.loadVideoById({ videoId: p.videoId, startSeconds: p.startSeconds });
            e.target.playVideo();
          } else {
            e.target.playVideo();
          }
          scheduleYtAutoplayCheck();
        },
        onStateChange: (e) => {
          if (e.data === 1) {
            autoplayBlocked = false;
            playbackError = null;
            syncDurationFromActivePlayer();
            ensureProgressPolling();
            notifyMusicListeners();
          } else if (e.data === 0) {
            advanceLocallyOrReport();
          }
        },
        onError: (e) => {
          const code = e?.data;
          if (code === 101 || code === 150) {
            playbackError = 'Video YouTube ini membatasi pemutaran di web (embed diblokir pemilik).';
          } else if (code === 100) {
            playbackError = 'Video YouTube tidak ditemukan atau bersifat privat.';
          } else {
            playbackError = 'Gagal memutar stream YouTube di browser ini.';
          }
          notifyMusicListeners();
          if (musicPlaying && playlistTracks.length > 1) {
            window.setTimeout(() => advanceLocallyOrReport(), 1400);
          }
        },
      },
    });
  };

  if (win.YT?.Player) {
    if (!ytPlayer) {
      createInstance();
    } else if (ytPlayerReady) {
      applyVolumeToPlayers();
      if (activeYoutubeVideoId !== initialVideoId) {
        activeYoutubeVideoId = initialVideoId;
        ytPlayer.loadVideoById({ videoId: initialVideoId, startSeconds });
      }
      ytPlayer.playVideo();
      scheduleYtAutoplayCheck();
    }
    return;
  }

  if (!ytApiLoading) {
    ytApiLoading = true;
    const prevReady = win.onYouTubeIframeAPIReady;
    win.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      createInstance();
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    document.head.appendChild(script);
  }
}

function pauseYoutubePlayer(clearVideo = false) {
  ytPendingVideo = null;
  if (ytBlockedCheckTimer !== null) {
    window.clearTimeout(ytBlockedCheckTimer);
    ytBlockedCheckTimer = null;
  }
  if (ytPlayer && ytPlayerReady) {
    try {
      if (clearVideo) {
        ytPlayer.stopVideo();
        activeYoutubeVideoId = null;
      } else {
        ytPlayer.pauseVideo();
      }
    } catch {
      // abaikan error yt player
    }
  }
}

function ensureBgAudioEl(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!bgAudioEl) {
    const el = new Audio();
    el.preload = 'auto';
    el.volume = musicVolume;
    el.muted = musicVolume <= 0;
    el.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(el.duration) && el.duration > 0) {
        durationSec = el.duration;
      }
      if (activeTrackId && pendingSeekTrackId === activeTrackId) {
        pendingSeekTrackId = null;
        const elapsedSec = Math.max(0, (Date.now() - syncedStartedAtMs) / 1000);
        if (
          Number.isFinite(el.duration) &&
          el.duration > 6 &&
          elapsedSec > 2 &&
          elapsedSec < el.duration - 2
        ) {
          try {
            el.currentTime = elapsedSec;
          } catch {
            // abaikan jika seek belum siap
          }
        }
      }
      currentTimeSec = Number.isFinite(el.currentTime) ? el.currentTime : 0;
      notifyMusicListeners();
    });
    el.addEventListener('durationchange', () => {
      if (Number.isFinite(el.duration) && el.duration > 0) {
        durationSec = el.duration;
        notifyMusicListeners();
      }
    });
    el.addEventListener('playing', () => {
      autoplayBlocked = false;
      playbackError = null;
      ensureProgressPolling();
      notifyMusicListeners();
    });
    el.addEventListener('error', () => {
      playbackError = 'Gagal memuat file audio lagu ini.';
      notifyMusicListeners();
    });
    el.addEventListener('ended', () => {
      advanceLocallyOrReport();
    });
    bgAudioEl = el;
  }
  return bgAudioEl;
}

function playCurrentPlaylistTrack(forceReload = false): boolean {
  if (playlistTracks.length === 0) return false;
  if (currentTrackIndex >= playlistTracks.length || currentTrackIndex < 0) {
    currentTrackIndex = 0;
  }
  const track = playlistTracks[currentTrackIndex];
  if (!track) return false;

  const ytId = extractTrackYoutubeId(track);
  if (ytId) {
    if (bgAudioEl) {
      bgAudioEl.pause();
      bgAudioEl.removeAttribute('src');
    }
    const changed = forceReload || activeTrackId !== track.id || activeYoutubeVideoId !== ytId;
    if (changed) {
      currentTimeSec = 0;
      durationSec = 0;
      playbackError = null;
    }
    activeTrackId = track.id;
    syncedStartedAtMs = serverMusicState.startedAtMs || Date.now();
    const startSec = changed ? Math.max(0, Math.floor((Date.now() - syncedStartedAtMs) / 1000)) : 0;
    ensureYtPlayer(ytId, startSec, track.id);
    ensureProgressPolling();
    notifyMusicListeners();
    return true;
  }

  pauseYoutubePlayer(true);

  const el = ensureBgAudioEl();
  if (!el) return false;
  applyVolumeToPlayers();

  if (forceReload || activeTrackId !== track.id) {
    activeTrackId = track.id;
    syncedStartedAtMs = serverMusicState.startedAtMs || Date.now();
    pendingSeekTrackId = track.id;
    currentTimeSec = 0;
    durationSec = 0;
    playbackError = null;
    el.src = track.url;
    el.currentTime = 0;
  }
  el.play()
    .then(() => {
      autoplayBlocked = false;
      playbackError = null;
      ensureProgressPolling();
      notifyMusicListeners();
    })
    .catch(() => {
      autoplayBlocked = true;
      notifyMusicListeners();
    });
  notifyMusicListeners();
  return true;
}

/** Dipanggil saat interaksi pengguna agar audio/YouTube yang sempat tertahan autoplay langsung berbunyi. */
export function resumeMusicPlayback(): boolean {
  if (!musicPlaying || playlistTracks.length === 0) return false;
  const track = playlistTracks[currentTrackIndex];
  if (!track) return false;

  const ytId = extractTrackYoutubeId(track);
  if (ytId) {
    if (ytPlayer && ytPlayerReady) {
      try {
        const state = ytPlayer.getPlayerState?.();
        applyVolumeToPlayers();
        if (state !== 1 && state !== 3) {
          ytPlayer.playVideo();
          autoplayBlocked = false;
          notifyMusicListeners();
        }
        return true;
      } catch {
        // abaikan
      }
    }
    return playCurrentPlaylistTrack(false);
  }

  const el = ensureBgAudioEl();
  if (el && el.paused) {
    applyVolumeToPlayers();
    el.play()
      .then(() => {
        autoplayBlocked = false;
        playbackError = null;
        ensureProgressPolling();
        notifyMusicListeners();
      })
      .catch(() => {});
    return true;
  }
  return false;
}

export function syncServerMusicState(state: import('../../shared/gameTypes').MusicSyncState) {
  const prevTrackId = serverMusicState.currentTrackId;
  const prevStartedAt = serverMusicState.startedAtMs;
  serverMusicState = state;
  playlistTracks = Array.isArray(state.tracks) ? [...state.tracks] : [];

  if (playlistTracks.length === 0 || !state.currentTrackId) {
    currentTrackIndex = 0;
    activeTrackId = null;
    pendingSeekTrackId = null;
    currentTimeSec = 0;
    durationSec = 0;
    autoplayBlocked = false;
    playbackError = null;
    if (bgAudioEl) {
      bgAudioEl.pause();
      bgAudioEl.removeAttribute('src');
    }
    pauseYoutubePlayer(true);
    notifyMusicListeners();
    return;
  }

  const foundIdx = playlistTracks.findIndex((t) => t.id === state.currentTrackId);
  currentTrackIndex = foundIdx >= 0 ? foundIdx : 0;

  if (musicPlaying) {
    const changed = prevTrackId !== state.currentTrackId || prevStartedAt !== state.startedAtMs;
    playCurrentPlaylistTrack(changed);
  } else {
    notifyMusicListeners();
  }
}

export function setPlaylistTracks(tracks: MusicTrackItem[]) {
  const safeTracks = Array.isArray(tracks) ? [...tracks] : [];
  const kept = safeTracks.find((t) => t.id === serverMusicState.currentTrackId);
  const randomStartTrack =
    safeTracks.length > 0
      ? safeTracks[Math.floor(Math.random() * safeTracks.length)]
      : undefined;
  const nextCurrentId = kept ? kept.id : (randomStartTrack?.id ?? null);
  const nextIdx = nextCurrentId ? safeTracks.findIndex((t) => t.id === nextCurrentId) : 0;
  syncServerMusicState({
    ...serverMusicState,
    tracks: safeTracks,
    currentTrackId: nextCurrentId,
    currentTrackIndex: Math.max(0, nextIdx),
  });
}

export function startCalmMusic(): boolean {
  musicPlaying = true;
  if (playlistTracks.length > 0) {
    return playCurrentPlaylistTrack(false);
  }
  notifyMusicListeners();
  return false;
}

export function stopCalmMusic() {
  musicPlaying = false;
  autoplayBlocked = false;
  if (bgAudioEl) {
    bgAudioEl.pause();
  }
  pauseYoutubePlayer(false);
  notifyMusicListeners();
}

export function getMusicPlayerState(): {
  isPlaying: boolean;
  tracks: MusicTrackItem[];
  currentIndex: number;
  currentTrack: MusicTrackItem | null;
  syncState: import('../../shared/gameTypes').MusicSyncState;
  currentTimeSec: number;
  durationSec: number;
  volume: number;
  autoplayBlocked: boolean;
  playbackError: string | null;
} {
  syncDurationFromActivePlayer();
  return {
    isPlaying: musicPlaying,
    tracks: playlistTracks,
    currentIndex: currentTrackIndex,
    currentTrack: playlistTracks[currentTrackIndex] ?? null,
    syncState: serverMusicState,
    currentTimeSec,
    durationSec,
    volume: musicVolume,
    autoplayBlocked,
    playbackError,
  };
}

export function subscribeMusicChange(cb: () => void): () => void {
  musicListeners.add(cb);
  if (musicPlaying) {
    ensureProgressPolling();
  }
  return () => {
    musicListeners.delete(cb);
  };
}

export function isCalmMusicPlaying(): boolean {
  return musicPlaying;
}


