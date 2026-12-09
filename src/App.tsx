import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Camera,
  Check,
  ChevronRight,
  Coins,
  Gamepad2,
  MessageCircle,
  Music,
  Play,
  Settings,
  Shield,
  ShoppingBag,
  Sliders,
  Users,
  X,
} from 'lucide-react';
import {
  ChatMessage,
  ChessMode,
  EmoteEvent,
  GAME_EMOTES,
  GameType,
  GraphicsQuality,
  MusicSyncState,
  MusicTrackItem,
  PoolMode,
  PublicUserInfo,
  RoomSnapshot,
  RoomSummary,
  ThemePreset,
} from '../shared/gameTypes';
import { AuthModal } from './components/AuthModal';
import { GameRoomView } from './components/GameRoomView';
import { LeaderboardSection } from './components/LeaderboardSection';
import { MusicPanelModal } from './components/MusicPanelModal';
import { OwnerPanel } from './components/OwnerPanel';
import { PlayerAvatar, ProfileAvatarModal } from './components/PlayerAvatar';
import { ChessRoomConfigModal, PoolRoomConfigModal, PoolShopModal, TableBetConfigModal } from './components/PoolShopModal';
import { useVoiceChat } from './hooks/useVoiceChat';
import {
  getMusicPlayerState,
  resumeMusicPlayback,
  setMusicEndedReporter,
  setPlaylistTracks,
  startCalmMusic,
  stopCalmMusic,
  subscribeMusicChange,
  syncServerMusicState,
} from './utils/soundFx';

interface GameCatalogItem {
  id: GameType;
  shortTitle: string;
  title: string;
  meta: string;
  description: string;
  image: string;
  gradient: string;
}

const GAME_CATALOG: GameCatalogItem[] = [
  {
    id: 'pool',
    shortTitle: '8/9 Pool',
    title: '8 / 9 Ball & Turnamen Pool',
    meta: '2 Pemain (8/9 Ball) · 3–16 Pemain (Turnamen Custom) · Taruhan Poin',
    description:
      'Meja biliar 3D realistis dengan mode 8 Ball, 9 Ball, Turnamen Custom 3–16 pemain, taruhan poin berhadiah pot, serta toko stik & gambar meja.',
    image: '/src/assets/images/game_pool_cover_1796645099545.jpg',
    gradient: 'from-emerald-950 to-slate-900',
  },
  {
    id: 'chess',
    shortTitle: 'Catur 3D',
    title: 'Catur 3D & Turnamen',
    meta: 'Duel 1v1 (2P) · Turnamen Custom (3–16P) · Bidak Staunton 3D',
    description:
      'Papan catur kayu klasik dengan bidak Staunton 3D resmi, mendukung duel 1v1 maupun Turnamen sistem gugur hingga 16 pemain.',
    image: '/src/assets/images/game_chess_cover_1796645100836.jpg',
    gradient: 'from-amber-950 to-stone-900',
  },
  {
    id: 'ludo',
    shortTitle: 'Ludo 3D',
    title: 'Ludo Arena',
    meta: '2, 3, atau 4 Pemain · Dadu 3D · Open Mic',
    description:
      'Papan Ludo 3D untuk 2, 3, atau 4 pemain dengan pion mengilap, lemparan dadu berputar, zona bintang aman, dan lemparan bonus.',
    image: '/src/assets/images/game_ludo_cover_1796645101358.jpg',
    gradient: 'from-blue-950 to-slate-900',
  },
  {
    id: 'monopoly',
    shortTitle: 'Monopoly',
    title: 'Monopoly 3D',
    meta: '2 Pemain · Properti & Hotel 3D · Ekonomi',
    description:
      'Duel 2 pemain membangun kerajaan properti di papan 40 petak lengkap dengan rumah hijau, hotel merah 3D, dua dadu, dan manajemen sewa.',
    image: '/src/assets/images/game_monopoly_cover_1796645100685.jpg',
    gradient: 'from-rose-950 to-slate-900',
  },
  {
    id: 'snakes',
    shortTitle: 'Ular Tangga',
    title: 'Ular Tangga 3D',
    meta: '2, 3, atau 4 Pemain · Ular & Tangga 3D · Dadu',
    description:
      'Papan 100 petak berbingkai kayu mahoni untuk 2, 3, atau 4 pemain dengan ular 3D bergelombang, tangga kayu realistis, dan pion mengilap.',
    image: '/src/assets/images/game_snakes_cover_1796657225239.jpg',
    gradient: 'from-amber-950 to-emerald-950',
  },
  {
    id: 'gaple',
    shortTitle: 'Gaple',
    title: 'Gaple Domino Nusantara',
    meta: '2 atau 4 Pemain · Domino Klasik · Adu Biji',
    description:
      'Permainan domino Gaple autentik dengan pilihan 2 pemain (ambil tumpukan) atau 4 pemain penuh tanpa sisa batu.',
    image: '/src/assets/images/game_gaple_cover_1796735637467.jpg',
    gradient: 'from-amber-950 to-emerald-950',
  },
  {
    id: 'qiuqiu',
    shortTitle: 'Qiu Qiu',
    title: 'Domino Qiu Qiu (99)',
    meta: '2–6 Pemain · 5 Ronde · Enam Dewa & Balak',
    description:
      'Domino QiuQiu 4 kartu dengan tahap taruhan 3 kartu ke 4 kartu, evaluasi otomatis pasangan terbaik, dan showdown koin.',
    image: '/src/assets/images/game_qiuqiu_cover_1796735639223.jpg',
    gradient: 'from-rose-950 to-amber-950',
  },
  {
    id: 'cangkul',
    shortTitle: 'Cangkul',
    title: 'Kartu Remi Cangkul',
    meta: '2–8 Slot Pemain · Ikut Jenis / Cangkul Kartu',
    description:
      'Kartu Remi Cangkulan seru hingga 8 pemain sekaligus! Ikuti jenis wajib di meja atau cangkul kartu dari tumpukan sampai cocok.',
    image: '/src/assets/images/game_cangkul_cover_1796735636751.jpg',
    gradient: 'from-emerald-950 to-stone-950',
  },
  {
    id: 'sambungkata',
    shortTitle: 'Sambung Kata',
    title: 'Sambung Kata Indonesia',
    meta: '2, 3, atau 4 Pemain · Rantai Kata · 3 Nyawa',
    description:
      'Adu cepat merangkai kata bahasa Indonesia dari huruf terakhir lawan! Mendukung 2, 3, hingga 4 pemain atau Bot.',
    image: '/src/assets/images/game_sambungkata_cover.jpg',
    gradient: 'from-sky-950 to-indigo-950',
  },
  {
    id: 'tebakkata',
    shortTitle: 'Tebak Kata',
    title: 'Tebak Kata Nusantara',
    meta: '2, 3, atau 4 Pemain · 5 Ronde · Tebak Huruf & Kata',
    description:
      'Tebak kata rahasia berdasarkan kategori dan petunjuk cerdas dalam 5 ronde seru bersama teman atau Bot.',
    image: '/src/assets/images/game_tebakkata_cover.jpg',
    gradient: 'from-indigo-950 to-amber-950',
  },
  {
    id: 'tts',
    shortTitle: 'TTS',
    title: 'Teka-Teki Silang (TTS)',
    meta: '2, 3, atau 4 Pemain · Papan Silang Mendatar & Menurun',
    description:
      'Selesaikan kotak Teka-Teki Silang Nusantara bersama atau beradu skor tercepat mengisi Mendatar dan Menurun.',
    image: '/src/assets/images/game_tts_cover.jpg',
    gradient: 'from-slate-900 to-amber-950',
  },
];

export default function App() {
  // Auth token kept strictly in React memory (never localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [user, setUser] = useState<PublicUserInfo | null>(null);
  const [ownerClaimed, setOwnerClaimed] = useState(false);
  const [ownerEnvConfigured, setOwnerEnvConfigured] = useState(false);
  const [ownerSyncSignal, setOwnerSyncSignal] = useState(0);
  const [leaderboardRefresh, setLeaderboardRefresh] = useState(0);
  const [providers, setProviders] = useState({
    instagramOAuth: false,
    tiktokOAuth: false,
    whatsappCloudApi: false,
  });
  const [callbacks, setCallbacks] = useState({ instagram: '', tiktok: '' });

  // Global Theme & Site Settings controlled by Owner
  const [settings, setSettings] = useState<Record<string, string>>({
    ui_theme: 'obsidian',
    site_title: 'luthfigame',
    announcement:
      'Selamat datang di luthfigame — Pilih arena 3D, nyalakan Open Mic, dan bermain bersama pemain online.',
  });

  // Player Graphics Settings (HD, Sedang, Petato)
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>(() => {
    try {
      const saved = localStorage.getItem('luthfigame_graphics');
      if (saved === 'hd' || saved === 'sedang' || saved === 'petato') return saved;
    } catch {
      // ignore storage failure
    }
    return 'hd';
  });

  // Navigation & Modals
  const [booting, setBooting] = useState(true);
  const [bootProgress, setBootProgress] = useState(0);
  const bootStartRef = useRef<number>(Date.now());
  const [view, setView] = useState<'lobby' | 'room' | 'owner'>('lobby');
  const [iosTab, setIosTab] = useState<'home' | 'rooms' | 'chat' | 'settings'>('home');
  const [selectedAppId, setSelectedAppId] = useState<GameType>('pool');
  const [nowTime, setNowTime] = useState(() =>
    new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false })
  );
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialTab, setAuthInitialTab] = useState<'player' | 'owner'>('player');
  const [graphicsModalOpen, setGraphicsModalOpen] = useState(false);
  const [poolShopOpen, setPoolShopOpen] = useState(false);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [musicPanelOpen, setMusicPanelOpen] = useState(false);
  const [musicOn, setMusicOn] = useState(true);
  const [musicBannerState, setMusicBannerState] = useState(() => getMusicPlayerState());
  const [poolConfigModal, setPoolConfigModal] = useState<{ open: boolean; withBot: boolean }>({
    open: false,
    withBot: false,
  });
  const [chessConfigModal, setChessConfigModal] = useState<{ open: boolean; withBot: boolean }>({
    open: false,
    withBot: false,
  });
  const [tableBetModal, setTableBetModal] = useState<{
    open: boolean;
    gameType: 'gaple' | 'qiuqiu' | 'cangkul';
    withBot: boolean;
  }>({
    open: false,
    gameType: 'gaple',
    withBot: false,
  });

  // Multiplayer WebSocket & Room State
  const wsRef = useRef<WebSocket | null>(null);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [currentRoom, setCurrentRoom] = useState<RoomSnapshot | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [roomError, setRoomError] = useState<string | null>(null);
  const [lobbyMessages, setLobbyMessages] = useState<ChatMessage[]>([]);
  const [lobbyChatInput, setLobbyChatInput] = useState('');
  const [activeEmotes, setActiveEmotes] = useState<EmoteEvent[]>([]);
  const lobbyChatEndRef = useRef<HTMLDivElement | null>(null);
  const emoteTimersRef = useRef<number[]>([]);
  const [launchSlotPreset, setLaunchSlotPreset] = useState<Record<string, number>>({
    ludo: 4,
    snakes: 4,
    gaple: 4,
    qiuqiu: 4,
    cangkul: 8,
    sambungkata: 4,
    tebakkata: 2,
    tts: 2,
  });
  const pendingRoomIntentRef = useRef<
    | {
        type: 'create';
        gameType: GameType;
        withBot: boolean;
        poolMode?: PoolMode;
        chessMode?: ChessMode;
        betAmount?: number;
        maxPlayers?: number;
      }
    | { type: 'join'; roomId: string }
    | null
  >(null);

  const voice = useVoiceChat({
    wsRef,
    myUserId: user?.id || null,
    roomId: currentRoom?.id || null,
    players: currentRoom?.players || [],
  });
  const rtcHandlerRef = useRef(voice.handleRtcSignal);
  useEffect(() => {
    rtcHandlerRef.current = voice.handleRtcSignal;
  }, [voice.handleRtcSignal]);

  useEffect(() => {
    setMusicBannerState(getMusicPlayerState());
    return subscribeMusicChange(() => {
      setMusicBannerState(getMusicPlayerState());
    });
  }, []);

  useEffect(() => {
    if (musicOn) startCalmMusic();
    else stopCalmMusic();
  }, [musicOn]);

  useEffect(() => {
    if (!musicOn) return;
    const resume = () => {
      if (musicOn) resumeMusicPlayback();
    };
    window.addEventListener('pointerdown', resume, { passive: true });
    window.addEventListener('keydown', resume, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', resume);
      window.removeEventListener('keydown', resume);
    };
  }, [musicOn]);

  useEffect(() => {
    setMusicEndedReporter((trackId) => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'music:track_ended', trackId }));
      }
    });
    return () => setMusicEndedReporter(null);
  }, []);

  // Apply theme to <html> element
  useEffect(() => {
    const theme = (settings.ui_theme as ThemePreset) || 'obsidian';
    document.documentElement.setAttribute('data-theme', theme);
    if (theme === 'ivory') {
      document.documentElement.classList.remove('dark');
    } else {
      document.documentElement.classList.add('dark');
    }
    if (settings.site_title) {
      document.title = `${settings.site_title} — 3D Multiplayer Lounge`;
    }
  }, [settings]);

  // Persist player graphics setting
  const handleChangeGraphics = (q: GraphicsQuality) => {
    setGraphicsQuality(q);
    try {
      localStorage.setItem('luthfigame_graphics', q);
    } catch {
      // ignore
    }
  };

  // Load initial settings and restore persistent cookie session
  const loadBootstrap = useCallback(async (token?: string | null) => {
    try {
      const headers: Record<string, string> = { 'X-Requested-With': 'XMLHttpRequest' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const [sRes, meRes, mRes] = await Promise.all([
        fetch('/api/settings', { credentials: 'include' }),
        fetch('/api/auth/me', {
          credentials: 'include',
          headers,
        }),
        fetch('/api/music', { credentials: 'include' }),
      ]);
      if (sRes.ok) {
        const sJson = await sRes.json();
        if (sJson.settings) setSettings(sJson.settings);
      }
      if (meRes.ok) {
        const meJson = await meRes.json();
        setOwnerClaimed(Boolean(meJson.ownerClaimed));
        setOwnerEnvConfigured(Boolean(meJson.ownerEnvConfigured));
        if (meJson.providers) setProviders(meJson.providers);
        if (meJson.callbacks) setCallbacks(meJson.callbacks);
        if (meJson.user) setUser(meJson.user);
      }
      if (mRes.ok) {
        const mJson = await mRes.json();
        if (Array.isArray(mJson.tracks)) {
          setPlaylistTracks(mJson.tracks as MusicTrackItem[]);
        }
      }
    } catch {
      // ignore initial fetch failure
    } finally {
      const elapsed = Date.now() - bootStartRef.current;
      const waitMs = Math.max(0, 10000 - elapsed);
      window.setTimeout(() => setBooting(false), waitMs);
    }
  }, []);

  useEffect(() => {
    loadBootstrap(null);
  }, [loadBootstrap]);

  useEffect(() => {
    if (!booting) return;
    const tid = window.setInterval(() => {
      const elapsed = Date.now() - bootStartRef.current;
      const pct = Math.min(100, (elapsed / 10000) * 100);
      setBootProgress(pct);
      if (elapsed >= 10000) {
        window.clearInterval(tid);
      }
    }, 50);
    return () => window.clearInterval(tid);
  }, [booting]);

  // Real local clock for iOS Status Bar
  useEffect(() => {
    const updateClock = () =>
      setNowTime(
        new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false })
      );
    const tid = window.setInterval(updateClock, 20000);
    return () => clearInterval(tid);
  }, []);

  useEffect(() => {
    lobbyChatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [lobbyMessages.length, iosTab]);

  // Akses portal khusus Owner hanya via URL pribadi (#owner atau ?owner=1)
  useEffect(() => {
    const checkOwnerEntry = () => {
      const wantsOwner =
        window.location.hash === '#owner' ||
        new URLSearchParams(window.location.search).get('owner') === '1';
      if (!wantsOwner) return;
      if (user?.role === 'owner') {
        setView('owner');
      } else {
        setAuthInitialTab('owner');
        setAuthModalOpen(true);
      }
    };
    checkOwnerEntry();
    window.addEventListener('hashchange', checkOwnerEntry);
    return () => window.removeEventListener('hashchange', checkOwnerEntry);
  }, [user?.role]);

  const activeUserId = user?.id || null;

  // Connect WebSocket when authenticated (supports both in-memory token and persistent HttpOnly cookie)
  useEffect(() => {
    if (!activeUserId) {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setCurrentRoom(null);
      setActiveEmotes([]);
      setLobbyMessages([]);
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = authToken
      ? `${proto}//${window.location.host}/ws?token=${encodeURIComponent(authToken)}`
      : `${proto}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      if (pendingRoomIntentRef.current) {
        const intent = pendingRoomIntentRef.current;
        pendingRoomIntentRef.current = null;
        if (intent.type === 'create') {
          ws.send(
            JSON.stringify({
              type: 'room:create',
              gameType: intent.gameType,
              withBot: intent.withBot,
              poolMode: intent.poolMode,
              chessMode: intent.chessMode,
              betAmount: intent.betAmount,
              maxPlayers: intent.maxPlayers,
            })
          );
        } else {
          ws.send(JSON.stringify({ type: 'room:join', roomId: intent.roomId }));
        }
      }
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'room:list') {
          setRooms(msg.rooms || []);
          setOwnerSyncSignal((n) => n + 1);
        } else if (msg.type === 'owner:sync') {
          setOwnerSyncSignal((n) => n + 1);
        } else if (msg.type === 'room:state') {
          setCurrentRoom(msg.room);
          setView('room');
          setRoomError(null);
        } else if (msg.type === 'room:left') {
          setCurrentRoom(null);
          setActiveEmotes([]);
          setView('lobby');
          setLeaderboardRefresh((n) => n + 1);
        } else if (msg.type === 'points:sync' && msg.user) {
          setUser(msg.user);
          setLeaderboardRefresh((n) => n + 1);
        } else if (msg.type === 'leaderboard:updated') {
          setLeaderboardRefresh((n) => n + 1);
        } else if (msg.type === 'emote:burst' && msg.emote) {
          const ev = msg.emote as EmoteEvent;
          setActiveEmotes((prev) => [...prev.slice(-5), ev]);
          const tid = window.setTimeout(() => {
            setActiveEmotes((prev) => prev.filter((item) => item.id !== ev.id));
          }, 3200);
          emoteTimersRef.current.push(tid);
        } else if (msg.type === 'lobby:chat_history') {
          setLobbyMessages(msg.messages || []);
        } else if (msg.type === 'lobby:chat_message' && msg.message) {
          setLobbyMessages((prev) => [...prev.slice(-59), msg.message as ChatMessage]);
        } else if (msg.type === 'theme:updated' && msg.settings) {
          setSettings(msg.settings);
          setOwnerSyncSignal((n) => n + 1);
        } else if (msg.type === 'music:state' && msg.musicState) {
          syncServerMusicState(msg.musicState as MusicSyncState);
          setOwnerSyncSignal((n) => n + 1);
        } else if (msg.type === 'music:updated' && Array.isArray(msg.tracks)) {
          setPlaylistTracks(msg.tracks as MusicTrackItem[]);
          setOwnerSyncSignal((n) => n + 1);
        } else if (msg.type === 'error' && msg.message) {
          setRoomError(msg.message);
        } else if (msg.type?.startsWith('rtc:')) {
          rtcHandlerRef.current(msg);
        }
      } catch {
        // ignore malformed JSON
      }
    };

    ws.onclose = () => {
      if (wsRef.current === ws) {
        wsRef.current = null;
      }
    };

    return () => {
      emoteTimersRef.current.forEach((tid) => clearTimeout(tid));
      emoteTimersRef.current = [];
      ws.close();
    };
  }, [activeUserId, authToken]);

  const handleAuthSuccess = (token: string, loggedUser: PublicUserInfo) => {
    setAuthToken(token);
    setUser(loggedUser);
    loadBootstrap(token);
    if (loggedUser.role === 'owner' && !pendingRoomIntentRef.current) {
      setView('owner');
    }
  };

  const handleLogout = async () => {
    voice.cleanupAllVoice();
    const headers: Record<string, string> = { 'X-Requested-With': 'XMLHttpRequest' };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers,
    }).catch(() => {});
    setAuthToken(null);
    setUser(null);
    setCurrentRoom(null);
    setActiveEmotes([]);
    setLobbyMessages([]);
    setView('lobby');
    loadBootstrap(null);
  };

  const dispatchCreateRoom = (
    gameType: GameType,
    withBot: boolean,
    poolMode?: PoolMode,
    betAmount?: number,
    maxPlayers?: number,
    chessMode?: ChessMode
  ) => {
    setRoomError(null);
    if (!user || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      pendingRoomIntentRef.current = {
        type: 'create',
        gameType,
        withBot,
        poolMode,
        chessMode,
        betAmount,
        maxPlayers,
      };
      setAuthInitialTab('player');
      setAuthModalOpen(true);
      return;
    }
    wsRef.current.send(
      JSON.stringify({
        type: 'room:create',
        gameType,
        withBot,
        poolMode,
        chessMode,
        betAmount,
        maxPlayers,
      })
    );
  };

  const createRoom = (gameType: GameType, withBot: boolean) => {
    if (gameType === 'pool') {
      setPoolConfigModal({ open: true, withBot });
      return;
    }
    if (gameType === 'chess') {
      setChessConfigModal({ open: true, withBot });
      return;
    }
    if (gameType === 'gaple' || gameType === 'qiuqiu' || gameType === 'cangkul') {
      setTableBetModal({ open: true, gameType, withBot });
      return;
    }
    const maxPlayers = launchSlotPreset[gameType];
    dispatchCreateRoom(gameType, withBot, undefined, undefined, maxPlayers);
  };

  const joinRoom = (roomId: string) => {
    setRoomError(null);
    const cleanId = roomId.trim().toUpperCase();
    if (!cleanId) return;
    if (!user || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      pendingRoomIntentRef.current = { type: 'join', roomId: cleanId };
      setAuthInitialTab('player');
      setAuthModalOpen(true);
      return;
    }
    wsRef.current.send(JSON.stringify({ type: 'room:join', roomId: cleanId }));
  };

  const sendWs = (payload: Record<string, unknown>) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  };

  const selectedApp = GAME_CATALOG.find((g) => g.id === selectedAppId) || GAME_CATALOG[0];

  if (booting) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#040712] text-white px-6 text-center">
        <div className="flex flex-col items-center gap-6 max-w-sm w-full">
          <img
            src="/assets/aistudio/LuthfiGame_PNG_250KB_ca23f3f7.png"
            alt="Logo LuthfiGame"
            className="h-48 w-48 sm:h-56 sm:w-56 object-contain rounded-[32px] drop-shadow-[0_0_32px_rgba(250,204,21,0.35)]"
          />
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {settings.site_title || 'luthfigame'}
            </h1>
            <p className="text-xs text-[#a1a1aa]">
              Memuat sesi &amp; arena permainan 3D...
            </p>
          </div>
          <div className="w-full max-w-[260px] space-y-2">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/15 border border-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 transition-[width] duration-75"
                style={{ width: `${Math.max(4, Math.min(100, bootProgress))}%` }}
              />
            </div>
            <div className="font-mono-num text-[11px] font-semibold text-amber-300/90">
              Memuat {Math.round(bootProgress)}%
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* iPhone Status & Interactive Dynamic Island Bar (Hidden inside active game room) */}
      {view !== 'room' && (
        <header className="sticky top-0 z-40 ios-glass border-b border-[var(--border-hairline)]">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
            {/* Left: Live Clock + Brand */}
            <div className="flex items-center gap-2.5 min-w-0 shrink-0">
              <span className="font-mono-num text-sm font-semibold tracking-tight">
                {nowTime}
              </span>
              <button
                type="button"
                onClick={() => {
                  setView('lobby');
                  setIosTab('home');
                }}
                className="hidden sm:inline-block font-display text-sm font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap"
              >
                {settings.site_title || 'luthfigame'}
              </button>
            </div>

            {/* Center: Interactive Dynamic Island */}
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  setAuthInitialTab('player');
                  setAuthModalOpen(true);
                } else {
                  setPoolShopOpen(true);
                }
              }}
              title={user ? 'Buka Toko Stik & Meja' : 'Ketuk untuk Masuk / Daftar'}
              className="ios-tap flex items-center gap-2.5 rounded-full bg-black px-4 py-1.5 text-white shadow-lg border border-white/15 min-h-[36px] max-w-[230px] sm:max-w-xs"
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0a84ff] text-[10px] font-bold">
                {(settings.site_title || 'L').slice(0, 1).toUpperCase()}
              </span>
              <span className="truncate text-xs font-semibold">
                {user ? `${user.points.toLocaleString('id-ID')} Poin` : settings.site_title || 'luthfigame'}
              </span>
              {user && (
                <Coins className="h-3.5 w-3.5 shrink-0 text-[#ff9f0a]" />
              )}
            </button>

            {/* Right: Clean Quick Actions */}
            <div className="flex items-center gap-1.5 shrink-0">
              {user ? (
                <>
                  {user.role === 'owner' && view !== 'owner' && (
                    <button
                      type="button"
                      onClick={() => setView('owner')}
                      className="ios-tap rounded-full bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)] min-h-[36px] whitespace-nowrap"
                    >
                      Owner
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setView('lobby');
                      setIosTab('settings');
                    }}
                    className="ios-tap flex items-center gap-2 rounded-full bg-[var(--bg-elevated)] pl-1.5 pr-3 py-1 text-xs font-semibold min-h-[36px] max-w-[140px]"
                  >
                    <PlayerAvatar
                      displayName={user.display_name}
                      avatarColor={user.avatar_color}
                      avatarUrl={user.avatar_url}
                      size="xs"
                    />
                    <span className="truncate">{user.display_name}</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setAuthInitialTab('player');
                    setAuthModalOpen(true);
                  }}
                  className="ios-tap rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-fg)] min-h-[36px] whitespace-nowrap"
                >
                  Masuk
                </button>
              )}
            </div>
          </div>
        </header>
      )}

      {/* Main Content */}
      {view === 'room' && currentRoom && user ? (
        <GameRoomView
          room={currentRoom}
          user={user}
          authToken={authToken}
          graphicsQuality={graphicsQuality}
          micEnabled={voice.micEnabled}
          speakerMuted={voice.speakerMuted}
          micError={voice.micError}
          musicOn={musicOn}
          activeEmotes={activeEmotes}
          onChangeGraphics={handleChangeGraphics}
          onUserUpdated={setUser}
          onConfigPool={(poolMode, betAmount, maxPlayers) =>
            sendWs({ type: 'room:config_pool', poolMode, betAmount, maxPlayers })
          }
          onConfigChess={(chessMode, maxPlayers) =>
            sendWs({ type: 'room:config_chess', chessMode, maxPlayers })
          }
          onConfigSlots={(maxPlayers, betAmount) =>
            sendWs({ type: 'room:config_slots', maxPlayers, betAmount })
          }
          onToggleMic={voice.toggleMic}
          onToggleSpeaker={voice.toggleSpeaker}
          onToggleMusic={() => setMusicOn((m) => !m)}
          onOpenMusicPanel={() => setMusicPanelOpen(true)}
          onVoteSkipMusic={() => sendWs({ type: 'music:vote_skip' })}
          onAddBot={() => sendWs({ type: 'room:add_bot' })}
          onStartGame={() => sendWs({ type: 'room:start' })}
          onLeaveRoom={() => {
            voice.cleanupAllVoice();
            setActiveEmotes([]);
            sendWs({ type: 'room:leave' });
          }}
          onGameAction={(action) => sendWs({ type: 'game:action', action })}
          onSetPawnColor={(color) => sendWs({ type: 'room:set_pawn_color', color })}
          onSendChat={(text) => sendWs({ type: 'chat:send', text })}
          onSendEmote={(emoji, label) => sendWs({ type: 'emote:send', emoji, label })}
          onResyncRoom={() => sendWs({ type: 'room:resync' })}
        />
      ) : view === 'owner' && user?.role === 'owner' ? (
        <OwnerPanel
          authToken={authToken}
          currentSettings={settings}
          callbacks={callbacks}
          providers={providers}
          syncSignal={ownerSyncSignal}
          liveRooms={rooms}
          onSettingsSaved={(updated) => setSettings(updated)}
          onMusicUpdated={(tracks) => setPlaylistTracks(tracks)}
          onBackToLobby={() => {
            if (window.location.hash === '#owner') {
              window.history.replaceState(null, '', window.location.pathname + window.location.search);
            }
            setView('lobby');
          }}
        />
      ) : (
        <>
          <main className="mx-auto max-w-4xl px-4 pt-5 pb-28 sm:px-6 space-y-6">
            {roomError && (
              <div className="rounded-[18px] border border-red-500/30 bg-red-500/12 px-4 py-3 text-xs font-medium text-[#ff453a]">
                {roomError}
              </div>
            )}

            {/* TAB 1: iPhone Home Screen */}
            {iosTab === 'home' && (
              <div className="space-y-6">
                {/* iOS Large Title Header */}
                <section className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                      {settings.site_title || 'luthfigame'}
                    </h1>
                    <p className="mt-1 text-sm text-[var(--text-secondary)] max-w-xl">
                      {settings.announcement}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setMusicPanelOpen(true)}
                      className="ios-tap flex items-center gap-2 rounded-full surface-card px-4 py-2 text-xs font-semibold min-h-[40px] max-w-[230px]"
                      title="Buka Panel Musik, Request Lagu & Vote Skip"
                    >
                      <Music className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                      <span className="truncate">
                        {musicBannerState.currentTrack
                          ? musicBannerState.currentTrack.title
                          : 'Panel Musik'}
                      </span>
                    </button>
                  </div>
                </section>

                {/* Today Widget Spotlight Card */}
                <section className="surface-card overflow-hidden rounded-[24px] grid sm:grid-cols-12">
                  <div className="sm:col-span-5 relative aspect-[16/10] sm:aspect-auto">
                    <img
                      src="/src/assets/images/game_pool_cover_1796645099545.jpg"
                      alt="8 & 9 Ball Pool 3D"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="sm:col-span-7 p-5 flex flex-col justify-between gap-4">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                        Pilihan Utama Hari Ini
                      </div>
                      <h2 className="mt-1 font-display text-xl sm:text-2xl font-bold">
                        8 / 9 Ball & Turnamen Pool 3D
                      </h2>
                      <p className="mt-1.5 text-xs text-[var(--text-secondary)] leading-relaxed">
                        Atur taruhan poin, pilih mode 8 Ball, 9 Ball, atau Turnamen Custom 3–16 pemain dengan Open Mic &amp; Toko Stik.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => createRoom('pool', false)}
                        className="ios-tap flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-xs font-bold text-[var(--accent-fg)] min-h-[44px]"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>Main Pool 3D</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIosTab('rooms')}
                        className="ios-tap rounded-full bg-[var(--bg-elevated)] px-4 py-2.5 text-xs font-semibold min-h-[44px]"
                      >
                        Meja Online ({rooms.length})
                      </button>
                    </div>
                  </div>
                </section>

                {/* iPhone Home Screen App Icon Grid */}
                <section className="space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                      Layar Utama · Pilih Game 3D
                    </h2>
                    <span className="text-xs text-[var(--text-secondary)]">
                      Grafik: <strong className="text-[var(--text-primary)] uppercase">{graphicsQuality}</strong>
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-3 sm:gap-5">
                    {GAME_CATALOG.map((game) => {
                      const active = selectedAppId === game.id;
                      return (
                        <button
                          key={game.id}
                          type="button"
                          onClick={() => setSelectedAppId(game.id)}
                          className="ios-tap flex flex-col items-center text-center group focus:outline-none"
                        >
                          <div
                            className={`ios-squircle relative aspect-square w-full max-w-[92px] overflow-hidden bg-gradient-to-br ${game.gradient} transition-all ${
                              active
                                ? 'border-2 border-white ring-2 ring-white/95 shadow-[0_0_16px_rgba(255,255,255,0.45)]'
                                : 'border border-white/15 opacity-90 group-hover:opacity-100'
                            }`}
                          >
                            <img
                              src={game.image}
                              alt={game.title}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/15 via-transparent to-black/20" />
                          </div>
                          <span
                            className={`mt-2 text-xs font-medium leading-tight ${
                              active ? 'text-[var(--accent)] font-semibold' : 'text-[var(--text-primary)]'
                            }`}
                          >
                            {game.shortTitle}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Selected App Launch Card */}
                <section className="surface-card rounded-[24px] p-5 space-y-4">
                  <div className="flex items-start gap-4">
                    <img
                      src={selectedApp.image}
                      alt={selectedApp.title}
                      referrerPolicy="no-referrer"
                      className="ios-squircle h-16 w-16 shrink-0 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-lg font-bold truncate">
                        {selectedApp.title}
                      </h3>
                      <div className="mt-0.5 text-xs text-[var(--accent)] font-medium">
                        {selectedApp.meta}
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {selectedApp.description}
                      </p>
                    </div>
                  </div>

                  {(selectedApp.id === 'ludo' ||
                    selectedApp.id === 'snakes' ||
                    selectedApp.id === 'gaple' ||
                    selectedApp.id === 'qiuqiu' ||
                    selectedApp.id === 'cangkul' ||
                    selectedApp.id === 'sambungkata' ||
                    selectedApp.id === 'tebakkata' ||
                    selectedApp.id === 'tts') && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] bg-[var(--bg-elevated)] px-3 py-2 text-xs">
                      <span className="font-semibold text-[var(--text-secondary)]">
                        Jumlah Pemain
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(selectedApp.id === 'ludo' ||
                        selectedApp.id === 'snakes' ||
                        selectedApp.id === 'sambungkata' ||
                        selectedApp.id === 'tebakkata' ||
                        selectedApp.id === 'tts'
                          ? [2, 3, 4]
                          : selectedApp.id === 'gaple'
                            ? [2, 4]
                            : selectedApp.id === 'qiuqiu'
                              ? [2, 4, 6]
                              : [2, 4, 6, 8]
                        ).map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() =>
                              setLaunchSlotPreset((prev) => ({ ...prev, [selectedApp.id]: cnt }))
                            }
                            className={`ios-tap min-h-[34px] rounded-[9px] px-2.5 font-mono-num text-[11px] font-bold transition-colors ${
                              (launchSlotPreset[selectedApp.id] ?? cnt) === cnt
                                ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {cnt} Pemain
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => createRoom(selectedApp.id, false)}
                      className="ios-tap rounded-[14px] bg-[var(--accent)] px-4 py-3 text-xs font-bold text-[var(--accent-fg)] min-h-[44px]"
                    >
                      {launchSlotPreset[selectedApp.id]
                        ? `Buat Meja Online (${launchSlotPreset[selectedApp.id]}P)`
                        : 'Buat Meja Online'}
                    </button>
                    <button
                      type="button"
                      onClick={() => createRoom(selectedApp.id, true)}
                      className="ios-tap rounded-[14px] bg-[var(--bg-elevated)] px-4 py-3 text-xs font-semibold min-h-[44px]"
                    >
                      {launchSlotPreset[selectedApp.id]
                        ? `Lawan Bot (${launchSlotPreset[selectedApp.id]}P)`
                        : 'Lawan Bot'}
                    </button>
                  </div>
                </section>

                <LeaderboardSection
                  refreshSignal={leaderboardRefresh}
                  currentUserId={user?.id}
                />
              </div>
            )}

            {/* TAB 2: Meja Online (iOS Grouped List) */}
            {iosTab === 'rooms' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h1 className="font-display text-3xl font-bold tracking-tight">
                      Meja Online
                    </h1>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      Gabung meja pemain lain atau masukkan 6 digit kode room.
                    </p>
                  </div>
                </div>

                {/* Join by Code Grouped Card */}
                <div className="surface-card rounded-[20px] p-3.5 flex items-center gap-2.5">
                  <input
                    type="text"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="Masukkan Kode Room..."
                    maxLength={8}
                    className="flex-1 rounded-[12px] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs font-mono-num uppercase outline-none min-h-[44px]"
                  />
                  <button
                    type="button"
                    onClick={() => joinRoom(joinCode)}
                    className="ios-tap rounded-[12px] bg-[var(--accent)] px-5 py-2.5 text-xs font-bold text-[var(--accent-fg)] min-h-[44px] whitespace-nowrap"
                  >
                    Gabung
                  </button>
                </div>

                {!user ? (
                  <div className="surface-card rounded-[24px] p-7 text-center space-y-4">
                    <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
                      Masuk dengan Gmail, WhatsApp, Instagram, atau Username untuk melihat meja aktif dan menyalakan Open Mic.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthInitialTab('player');
                        setAuthModalOpen(true);
                      }}
                      className="ios-tap rounded-full bg-[var(--accent)] px-6 py-3 text-xs font-bold text-[var(--accent-fg)] min-h-[44px]"
                    >
                      Masuk / Daftar Akun
                    </button>
                  </div>
                ) : rooms.length === 0 ? (
                  <div className="surface-card rounded-[24px] p-8 text-center space-y-3">
                    <p className="text-sm text-[var(--text-secondary)]">
                      Belum ada meja terbuka saat ini.
                    </p>
                    <button
                      type="button"
                      onClick={() => setIosTab('home')}
                      className="ios-tap rounded-full bg-[var(--bg-elevated)] px-5 py-2.5 text-xs font-semibold min-h-[44px]"
                    >
                      Buat Meja di Beranda
                    </button>
                  </div>
                ) : (
                  <div className="surface-card rounded-[20px] divide-y divide-[var(--border-hairline)] overflow-hidden">
                    {rooms.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between gap-3 px-4 py-3.5"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-sm truncate">{r.name}</div>
                          <div className="mt-0.5 text-xs text-[var(--text-secondary)] font-mono-num">
                            {r.id} ·{' '}
                            {r.gameType === 'pool'
                              ? r.poolMode === 'tournament'
                                ? 'TURNAMEN'
                                : r.poolMode === '9ball'
                                ? '9 BALL'
                                : '8 BALL'
                              : r.gameType === 'chess' && r.chessMode === 'tournament'
                                ? 'CATUR TURNAMEN'
                                : r.gameType.toUpperCase()}{' '}
                            · {r.playerCount}/{r.maxPlayers}
                            {(r.betAmount ?? 0) > 0
                              ? ` · ${r.betAmount?.toLocaleString('id-ID')} Poin`
                              : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={r.playerCount >= r.maxPlayers}
                          onClick={() => joinRoom(r.id)}
                          className="ios-tap rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-bold text-[var(--accent-fg)] disabled:opacity-40 min-h-[40px] whitespace-nowrap shrink-0"
                        >
                          Gabung
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: iMessage Lobby Chat */}
            {iosTab === 'chat' && (
              <div className="space-y-4">
                <div>
                  <h1 className="font-display text-3xl font-bold tracking-tight">
                    Pesan Lobby
                  </h1>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Chat bebas ala iMessage & kirim emote ke pemain lain.
                  </p>
                </div>

                {user && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {GAME_EMOTES.map((em) => (
                      <button
                        key={em.emoji}
                        type="button"
                        onClick={() =>
                          sendWs({
                            type: 'lobby_chat:send',
                            text: `${em.emoji} ${em.label}`,
                            isEmote: true,
                          })
                        }
                        className="ios-tap shrink-0 rounded-full surface-card px-3 py-1.5 text-xs font-medium min-h-[38px]"
                      >
                        {em.emoji} {em.label}
                      </button>
                    ))}
                  </div>
                )}

                {!user ? (
                  <div className="surface-card rounded-[24px] p-7 text-center space-y-4">
                    <p className="text-sm text-[var(--text-secondary)]">
                      Masuk akun terlebih dahulu untuk mengirim pesan dan emote di lobby global.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthInitialTab('player');
                        setAuthModalOpen(true);
                      }}
                      className="ios-tap rounded-full bg-[var(--accent)] px-6 py-3 text-xs font-bold text-[var(--accent-fg)] min-h-[44px]"
                    >
                      Masuk Akun
                    </button>
                  </div>
                ) : (
                  <div className="surface-card rounded-[24px] overflow-hidden flex flex-col">
                    <div className="h-[360px] sm:h-[420px] overflow-y-auto p-4 space-y-2.5">
                      {lobbyMessages.length === 0 ? (
                        <div className="py-24 text-center text-xs text-[var(--text-secondary)]">
                          Belum ada pesan. Mulai obrolan atau kirim emote!
                        </div>
                      ) : (
                        lobbyMessages.map((m) => {
                          const isMine =
                            m.senderId === user.id || m.senderName === user.display_name;
                          return (
                            <div
                              key={m.id}
                              className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                            >
                              {!isMine && (
                                <div className="flex items-center gap-1.5 px-1 pb-1">
                                  <PlayerAvatar
                                    displayName={m.senderName}
                                    avatarColor={m.senderColor}
                                    avatarUrl={m.senderAvatar}
                                    isBot={m.senderIsBot}
                                    size="xs"
                                  />
                                  <span
                                    className="text-[11px] font-semibold"
                                    style={{ color: m.senderColor || 'var(--text-secondary)' }}
                                  >
                                    {m.senderName}
                                  </span>
                                </div>
                              )}
                              <div
                                className={`max-w-[82%] px-3.5 py-2 text-xs leading-relaxed break-words ${
                                  isMine
                                    ? 'rounded-[18px] rounded-br-[4px] bg-[#0a84ff] text-white'
                                    : 'rounded-[18px] rounded-bl-[4px] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                                } ${m.isEmote ? 'font-semibold' : ''}`}
                              >
                                {m.text}
                              </div>
                            </div>
                          );
                        })
                      )}
                      <div ref={lobbyChatEndRef} />
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!lobbyChatInput.trim()) return;
                        sendWs({ type: 'lobby_chat:send', text: lobbyChatInput.trim() });
                        setLobbyChatInput('');
                      }}
                      className="flex items-center gap-2 border-t border-[var(--border-hairline)] p-3"
                    >
                      <input
                        type="text"
                        value={lobbyChatInput}
                        onChange={(e) => setLobbyChatInput(e.target.value)}
                        maxLength={260}
                        placeholder="iMessage · Tulis pesan lobby..."
                        className="flex-1 rounded-full bg-[var(--bg-elevated)] px-4 py-2.5 text-xs outline-none min-h-[42px]"
                      />
                      <button
                        type="submit"
                        aria-label="Kirim pesan"
                        className="ios-tap flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0a84ff] text-white"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                    </form>
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: iOS Settings App */}
            {iosTab === 'settings' && (
              <div className="space-y-5">
                <h1 className="font-display text-3xl font-bold tracking-tight">
                  Pengaturan
                </h1>

                {/* Apple ID / Player Profile Card */}
                <div className="surface-card rounded-[20px] p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    {user ? (
                      <PlayerAvatar
                        displayName={user.display_name}
                        avatarColor={user.avatar_color}
                        avatarUrl={user.avatar_url}
                        size="lg"
                        highlightRing="self"
                      />
                    ) : (
                      <div className="ios-squircle flex h-12 w-12 shrink-0 items-center justify-center bg-gradient-to-br from-[#0a84ff] to-[#5e5ce6] text-xl font-bold text-white">
                        L
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="font-display text-base font-bold truncate">
                        {user ? user.display_name : 'Tamu luthfigame'}
                      </div>
                      <div className="text-xs text-[var(--text-secondary)] truncate">
                        {user
                          ? `${user.points.toLocaleString('id-ID')} Poin · ${user.role === 'owner' ? 'Owner' : 'Pemain Online'}`
                          : 'Masuk via Gmail, WhatsApp, Instagram, atau Username'}
                      </div>
                    </div>
                  </div>
                  {user ? (
                    <button
                      type="button"
                      onClick={() => setAvatarModalOpen(true)}
                      className="ios-tap inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-hairline)] px-3.5 py-2 text-xs font-semibold min-h-[40px] shrink-0 hover:border-[var(--accent)]"
                    >
                      <Camera className="h-3.5 w-3.5 text-[var(--accent)]" />
                      <span>Ganti Foto</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setAuthInitialTab('player');
                        setAuthModalOpen(true);
                      }}
                      className="ios-tap rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-bold text-[var(--accent-fg)] min-h-[40px] shrink-0"
                    >
                      Masuk
                    </button>
                  )}
                </div>

                {/* Grouped Settings List */}
                <div className="surface-card rounded-[20px] divide-y divide-[var(--border-hairline)] overflow-hidden">
                  {user && (
                    <button
                      type="button"
                      onClick={() => setAvatarModalOpen(true)}
                      className="ios-tap flex w-full items-center justify-between px-4 py-3.5 text-left min-h-[54px]"
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-[#30d158] text-black">
                          <Camera className="h-4 w-4" />
                        </span>
                        <span className="text-sm font-medium">Foto Profil Pemain</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                        <span>{user.avatar_url ? 'Terpasang' : 'Default'}</span>
                        <ChevronRight className="h-4 w-4" />
                      </div>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setGraphicsModalOpen(true)}
                    className="ios-tap flex w-full items-center justify-between px-4 py-3.5 text-left min-h-[54px]"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-[#5856d6] text-white">
                        <Sliders className="h-4 w-4" />
                      </span>
                      <span className="text-sm font-medium">Kualitas Grafik 3D</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                      <span className="uppercase font-semibold">{graphicsQuality}</span>
                      <ChevronRight className="h-4 w-4" />
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!user) {
                        setAuthInitialTab('player');
                        setAuthModalOpen(true);
                      } else {
                        setPoolShopOpen(true);
                      }
                    }}
                    className="ios-tap flex w-full items-center justify-between px-4 py-3.5 text-left min-h-[54px]"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-[#ff9f0a] text-white">
                        <ShoppingBag className="h-4 w-4" />
                      </span>
                      <span className="text-sm font-medium">Toko Stik & Meja Pool</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                      <span>{user ? `${user.points.toLocaleString('id-ID')} Poin` : 'Masuk'}</span>
                      <ChevronRight className="h-4 w-4" />
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMusicPanelOpen(true)}
                    className="ios-tap flex w-full items-center justify-between px-4 py-3.5 text-left min-h-[54px]"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-[#ff2d55] text-white">
                        <Music className="h-4 w-4" />
                      </span>
                      <span className="text-sm font-medium">Panel Musik &amp; Request Lagu</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] max-w-[140px]">
                      <span className="truncate">
                        {musicBannerState.currentTrack
                          ? musicBannerState.currentTrack.title
                          : `${musicBannerState.tracks.length} Lagu`}
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0" />
                    </div>
                  </button>

                  {user?.role === 'owner' && (
                    <button
                      type="button"
                      onClick={() => setView('owner')}
                      className="ios-tap flex w-full items-center justify-between px-4 py-3.5 text-left min-h-[54px]"
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-[#0a84ff] text-white">
                          <Shield className="h-4 w-4" />
                        </span>
                        <span className="text-sm font-medium">Panel Owner & Tema UI</span>
                      </div>
                      <ChevronRight className="h-4 w-4 text-[var(--text-secondary)]" />
                    </button>
                  )}
                </div>

                {user && (
                  <div className="surface-card rounded-[20px] overflow-hidden">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="ios-tap w-full py-3.5 text-center text-sm font-semibold text-[#ff453a] min-h-[50px]"
                    >
                      Keluar dari Akun
                    </button>
                  </div>
                )}
              </div>
            )}
          </main>

          {/* iPhone Bottom Dock / Tab Bar + Home Indicator */}
          <nav
            aria-label="Navigasi Utama iPhone"
            className="fixed bottom-0 inset-x-0 z-40 ios-glass border-t border-[var(--border-hairline)]"
          >
            <div className="mx-auto grid max-w-lg grid-cols-4 px-2 pt-1.5">
              {(
                [
                  { id: 'home', label: 'Beranda', icon: Gamepad2 },
                  { id: 'rooms', label: 'Meja', icon: Users, badge: rooms.length },
                  { id: 'chat', label: 'Pesan', icon: MessageCircle },
                  { id: 'settings', label: 'Pengaturan', icon: Settings },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = iosTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setIosTab(tab.id)}
                    className={`ios-tap relative flex flex-col items-center justify-center py-1.5 min-h-[48px] ${
                      active ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    <div className="relative">
                      <Icon className="h-5 w-5" />
                      {'badge' in tab && (tab.badge ?? 0) > 0 && (
                        <span className="absolute -right-2.5 -top-1 rounded-full bg-[#ff453a] px-1.5 text-[10px] font-bold text-white leading-tight">
                          {tab.badge}
                        </span>
                      )}
                    </div>
                    <span className="mt-0.5 text-[11px] font-medium">{tab.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex justify-center pb-1.5 pt-0.5">
              <div className="h-1 w-32 rounded-full bg-[var(--text-primary)]/25" />
            </div>
          </nav>
        </>
      )}

      {/* Player Graphics Settings iOS Sheet Modal */}
      {graphicsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 sm:p-4">
          <div className="surface-card w-full max-w-md rounded-t-[28px] sm:rounded-[26px] p-5 sm:p-6 shadow-2xl">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/25 sm:hidden" />
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold">Kualitas Grafik 3D</h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Sesuaikan kualitas render dengan performa iPhone / perangkat Anda.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGraphicsModalOpen(false)}
                aria-label="Tutup pengaturan grafik"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 rounded-[18px] surface-elevated divide-y divide-[var(--border-hairline)] overflow-hidden">
              {(
                [
                  {
                    id: 'hd',
                    title: 'HD (Tinggi)',
                    desc: 'Resolusi penuh, anti-aliasing aktif, bayangan lembut 2048px, pantulan PBR maksimal.',
                  },
                  {
                    id: 'sedang',
                    title: 'Sedang (Seimbang)',
                    desc: 'Resolusi standar dengan bayangan 1024px dan frame rate stabil.',
                  },
                  {
                    id: 'petato',
                    title: 'Petato (Ringan / Cepat)',
                    desc: 'Tanpa bayangan & resolusi hemat agar lancar di HP spek ringan.',
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleChangeGraphics(opt.id)}
                  className="ios-tap flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left min-h-[56px]"
                >
                  <div>
                    <div className="text-sm font-semibold">{opt.title}</div>
                    <div className="mt-0.5 text-xs text-[var(--text-secondary)]">{opt.desc}</div>
                  </div>
                  {graphicsQuality === opt.id && (
                    <Check className="h-5 w-5 shrink-0 text-[var(--accent)]" />
                  )}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setGraphicsModalOpen(false)}
              className="ios-tap mt-5 w-full rounded-[14px] bg-[var(--accent)] py-3 text-sm font-bold text-[var(--accent-fg)] min-h-[46px]"
            >
              Terapkan & Tutup
            </button>
          </div>
        </div>
      )}

      {/* Auth Modal (Player Social Login + Owner Login) */}
      <AuthModal
        isOpen={authModalOpen}
        initialTab={authInitialTab}
        ownerClaimed={ownerClaimed}
        ownerEnvConfigured={ownerEnvConfigured}
        providers={providers}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
      />

      {/* Pool Room Mode & Bet Config Modal */}
      <PoolRoomConfigModal
        isOpen={poolConfigModal.open}
        withBot={poolConfigModal.withBot}
        userPoints={user?.points ?? 10000}
        onClose={() => setPoolConfigModal({ open: false, withBot: false })}
        onConfirm={(poolMode, betAmount, withBot, maxPlayers) => {
          setPoolConfigModal({ open: false, withBot: false });
          dispatchCreateRoom('pool', withBot, poolMode, betAmount, maxPlayers);
        }}
      />

      {/* Chess Room Mode & Custom Tournament Modal */}
      <ChessRoomConfigModal
        isOpen={chessConfigModal.open}
        withBot={chessConfigModal.withBot}
        onClose={() => setChessConfigModal({ open: false, withBot: false })}
        onConfirm={(chessMode, withBot, maxPlayers) => {
          setChessConfigModal({ open: false, withBot: false });
          dispatchCreateRoom('chess', withBot, undefined, undefined, maxPlayers, chessMode);
        }}
      />

      {/* Gaple / QiuQiu / Cangkul Pre-Game Bet & Slot Config Modal */}
      <TableBetConfigModal
        isOpen={tableBetModal.open}
        gameType={tableBetModal.gameType}
        initialSlots={launchSlotPreset[tableBetModal.gameType] ?? 4}
        withBot={tableBetModal.withBot}
        userPoints={user?.points ?? 10000}
        onClose={() => setTableBetModal((prev) => ({ ...prev, open: false }))}
        onConfirm={(slots, betAmount, withBot) => {
          const gType = tableBetModal.gameType;
          setLaunchSlotPreset((prev) => ({ ...prev, [gType]: slots }));
          setTableBetModal((prev) => ({ ...prev, open: false }));
          dispatchCreateRoom(gType, withBot, undefined, betAmount, slots);
        }}
      />

      {/* Toko Stik, Meja & Gambar Meja Pool */}
      {user && (
        <PoolShopModal
          isOpen={poolShopOpen}
          user={user}
          authToken={authToken}
          onClose={() => setPoolShopOpen(false)}
          onUserUpdated={setUser}
        />
      )}

      {/* Modal Foto Profil Pemain */}
      {avatarModalOpen && user && (
        <ProfileAvatarModal
          user={user}
          authToken={authToken}
          onClose={() => setAvatarModalOpen(false)}
          onUpdated={setUser}
        />
      )}

      {/* Panel Musik Online (Upload File, YouTube Link, Request Lagu & Vote Skip) */}
      <MusicPanelModal
        isOpen={musicPanelOpen}
        user={user}
        authToken={authToken}
        musicOn={musicOn}
        onToggleMusic={() => setMusicOn((m) => !m)}
        onRequestTrack={(trackId) => sendWs({ type: 'music:request', trackId })}
        onVoteSkip={() => sendWs({ type: 'music:vote_skip' })}
        onOwnerSelectTrack={(trackId) => sendWs({ type: 'music:owner_select', trackId })}
        onRequireLogin={() => {
          setMusicPanelOpen(false);
          setAuthInitialTab('player');
          setAuthModalOpen(true);
        }}
        onClose={() => setMusicPanelOpen(false)}
      />
    </div>
  );
}
