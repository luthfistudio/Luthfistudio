import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Bot,
  Check,
  Coins,
  Copy,
  Eye,
  EyeOff,
  Lightbulb,
  LogOut,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  Minus,
  Monitor,
  Music,
  Palette,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Settings,
  ShoppingBag,
  Smartphone,
  Smile,
  Sparkles,
  ThumbsUp,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ChessMode,
  EmoteEvent,
  GAME_EMOTES,
  GraphicsQuality,
  PAWN_COLOR_OPTIONS,
  POOL_BET_OPTIONS,
  PoolMode,
  PublicUserInfo,
  RoomSnapshot,
} from '../../shared/gameTypes';
import { CangkulGame } from '../games/CangkulGame';
import { Chess3DGame } from '../games/Chess3DGame';
import { GapleGame } from '../games/GapleGame';
import { Ludo3DGame } from '../games/Ludo3DGame';
import { Monopoly3DGame } from '../games/Monopoly3DGame';
import { Pool3DGame } from '../games/Pool3DGame';
import { QiuQiuGame } from '../games/QiuQiuGame';
import { SambungKataGame } from '../games/SambungKataGame';
import { SnakesLadders3DGame } from '../games/SnakesLadders3DGame';
import { TebakKataGame } from '../games/TebakKataGame';
import { TtsGame } from '../games/TtsGame';
import { getMusicPlayerState, setMusicVolume, subscribeMusicChange } from '../utils/soundFx';
import { HowToPlayModal } from './GameOverlayChrome';
import { PlayerAvatar } from './PlayerAvatar';
import { PoolShopModal } from './PoolShopModal';

function formatMusicDuration(totalSec: number): string {
  if (!Number.isFinite(totalSec) || totalSec <= 0) return '00:00';
  const s = Math.floor(totalSec);
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

interface GameRoomViewProps {
  room: RoomSnapshot;
  user: PublicUserInfo;
  authToken: string | null;
  graphicsQuality: GraphicsQuality;
  micEnabled: boolean;
  speakerMuted: boolean;
  micError: string | null;
  musicOn: boolean;
  activeEmotes: EmoteEvent[];
  onChangeGraphics: (q: GraphicsQuality) => void;
  onUserUpdated: (user: PublicUserInfo) => void;
  onConfigPool: (poolMode: PoolMode, betAmount: number, maxPlayers?: number) => void;
  onConfigChess: (chessMode: ChessMode, maxPlayers?: number) => void;
  onConfigSlots: (maxPlayers?: number, betAmount?: number) => void;
  onToggleMic: () => void;
  onToggleSpeaker: () => void;
  onToggleMusic: () => void;
  onOpenMusicPanel: () => void;
  onVoteSkipMusic: () => void;
  onAddBot: () => void;
  onStartGame: () => void;
  onLeaveRoom: () => void;
  onGameAction: (action: Record<string, unknown>) => void;
  onSetPawnColor: (color: string) => void;
  onSendChat: (text: string) => void;
  onSendEmote: (emoji: string, label: string) => void;
  onResyncRoom: () => void;
}

const GAME_LABELS: Record<RoomSnapshot['gameType'], string> = {
  pool: '8 / 9 Ball & Turnamen Pool',
  chess: 'Catur 3D & Turnamen',
  ludo: 'Ludo 3D',
  monopoly: 'Monopoly 3D (2 Pemain)',
  snakes: 'Ular Tangga 3D',
  gaple: 'Gaple Domino',
  qiuqiu: 'Domino Qiu Qiu',
  cangkul: 'Kartu Remi Cangkul',
  sambungkata: 'Sambung Kata',
  tebakkata: 'Tebak Kata',
  tts: 'Teka-Teki Silang (TTS)',
};

export const GameRoomView: React.FC<GameRoomViewProps> = ({
  room,
  user,
  authToken,
  graphicsQuality,
  micEnabled,
  speakerMuted,
  micError,
  musicOn,
  activeEmotes,
  onChangeGraphics,
  onUserUpdated,
  onConfigPool,
  onConfigChess,
  onConfigSlots,
  onToggleMic,
  onToggleSpeaker,
  onToggleMusic,
  onOpenMusicPanel,
  onVoteSkipMusic,
  onAddBot,
  onStartGame,
  onLeaveRoom,
  onGameAction,
  onSetPawnColor,
  onSendChat,
  onSendEmote,
  onResyncRoom,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [audioOpen, setAudioOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [chatComposerOpen, setChatComposerOpen] = useState(false);
  const [showLiveChatFeed, setShowLiveChatFeed] = useState(true);
  const [chatToastVisible, setChatToastVisible] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [isFirstTutorial, setIsFirstTutorial] = useState(false);
  const [hintSignal, setHintSignal] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const [refreshNotice, setRefreshNotice] = useState(false);
  const refreshTimerRef = useRef<number | null>(null);

  const [chatInput, setChatInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [musicState, setMusicState] = useState(() => getMusicPlayerState());

  useEffect(() => {
    setMusicState(getMusicPlayerState());
    return subscribeMusicChange(() => {
      setMusicState(getMusicPlayerState());
    });
  }, []);

  const [easyMode, setEasyMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('luthfigame_easy_mode');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });

  const [viewMode, setViewMode] = useState<'landscape' | 'portrait'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 720 ? 'portrait' : 'landscape'
  );

  const prevMsgCountRef = useRef(room.chatMessages.length);

  // Tampilkan tutorial singkat sekali saat game pertama kali dimulai
  useEffect(() => {
    if (room.status !== 'playing') return;
    try {
      const key = `luthfigame_tut_${room.gameType}`;
      if (!localStorage.getItem(key)) {
        setIsFirstTutorial(true);
        setGuideOpen(true);
      }
    } catch {
      // abaikan error penyimpanan lokal
    }
  }, [room.status, room.gameType]);

  const handleCloseGuide = () => {
    setGuideOpen(false);
    if (isFirstTutorial) {
      setIsFirstTutorial(false);
      try {
        localStorage.setItem(`luthfigame_tut_${room.gameType}`, '1');
      } catch {
        // abaikan
      }
    }
  };

  const handleToggleEasyMode = () => {
    setEasyMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('luthfigame_easy_mode', next ? '1' : '0');
      } catch {
        // abaikan
      }
      return next;
    });
  };

  const handleToggleOrientation = () => {
    const next = viewMode === 'landscape' ? 'portrait' : 'landscape';
    setViewMode(next);
    try {
      const ori = (window.screen as Screen & { orientation?: { lock?: (o: string) => Promise<void> } })
        ?.orientation;
      if (ori?.lock) {
        ori.lock(next).catch(() => {});
      }
    } catch {
      // abaikan jika tidak didukung browser desktop
    }
  };

  useEffect(() => {
    const newLen = room.chatMessages.length;
    if (newLen > prevMsgCountRef.current) {
      if (!chatComposerOpen) {
        setUnreadCount((c) => c + (newLen - prevMsgCountRef.current));
      }
      setChatToastVisible(true);
    }
    prevMsgCountRef.current = newLen;
  }, [room.chatMessages.length, chatComposerOpen]);

  // Sembunyikan otomatis notifikasi chat setelah 3 detik agar tidak mengganggu permainan
  useEffect(() => {
    if (!chatToastVisible || chatComposerOpen) return;
    const t = window.setTimeout(() => setChatToastVisible(false), 3000);
    return () => clearTimeout(t);
  }, [chatToastVisible, chatComposerOpen, room.chatMessages.length]);

  useEffect(() => {
    if (chatComposerOpen) {
      setUnreadCount(0);
    }
  }, [chatComposerOpen]);

  const myPlayer = room.players.find((p) => p.id === user.id);
  const mySeat = myPlayer ? myPlayer.seatIndex : null;
  const isHost = room.hostId === user.id;
  const supportsPawnColor =
    room.gameType === 'ludo' || room.gameType === 'monopoly' || room.gameType === 'snakes';

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(room.id).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendChat(chatInput.trim());
    setChatInput('');
  };

  const closeAllMenus = () => {
    setMenuOpen(false);
    setSettingsOpen(false);
    setAudioOpen(false);
  };

  useEffect(() => {
    return () => {
      if (refreshTimerRef.current !== null) {
        window.clearTimeout(refreshTimerRef.current);
      }
    };
  }, []);

  const handleInGameRefresh = () => {
    closeAllMenus();
    setGuideOpen(false);
    setShopOpen(false);
    setRefreshKey((k) => k + 1);
    onResyncRoom();
    setRefreshNotice(true);
    if (refreshTimerRef.current !== null) {
      window.clearTimeout(refreshTimerRef.current);
    }
    refreshTimerRef.current = window.setTimeout(() => {
      setRefreshNotice(false);
      refreshTimerRef.current = null;
    }, 1600);
  };

  const visibleFeedMessages = room.chatMessages.slice(chatComposerOpen ? -4 : -2);

  return (
    <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-black select-none">
      {/* Top Bar Rapi: Keluar & Main Menu Bar di kiri, Open Mic di samping Chat di kanan */}
      <header className="relative z-40 flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#1c1c1e]/95 px-2.5 py-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={onLeaveRoom}
            className="ios-tap flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-[#ff453a]/40 bg-[#ff453a]/15 px-3 text-xs font-bold text-[#ff6961] hover:bg-[#ff453a]/25 transition-colors whitespace-nowrap"
            title="Keluar dari Game ke Lobi"
          >
            <LogOut className="h-4 w-4" />
            <span>Keluar</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !menuOpen;
              closeAllMenus();
              setMenuOpen(next);
            }}
            className={`ios-tap flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
              menuOpen
                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                : 'border-white/10 bg-[#2c2c2e] text-white hover:bg-[#3a3a3c]'
            }`}
            title="Buka Main Menu Bar (Aturan, Hint, Mudah, Pengaturan, Musik)"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            <span>Menu</span>
          </button>

          <div className="hidden md:flex items-center gap-2 pl-1 min-w-0 text-xs text-white/75">
            <span className="truncate font-semibold text-white">{GAME_LABELS[room.gameType]}</span>
            <span className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono-num text-[10px] text-sky-300">
              #{room.id}
            </span>
          </div>
        </div>

        {/* Bagian Kanan Top Bar: Refresh tepat di samping Open Mic & Chat */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleInGameRefresh}
            className="ios-tap flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 transition-colors whitespace-nowrap"
            title="Segarkan permainan tanpa keluar dari meja"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <button
            type="button"
            onClick={onToggleMic}
            className={`ios-tap flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-colors whitespace-nowrap ${
              micEnabled
                ? 'border-[#30d158] bg-[#30d158] text-black shadow-sm'
                : 'border-white/15 bg-[#2c2c2e] text-white/90 hover:bg-[#3a3a3c]'
            }`}
            title={micEnabled ? 'Matikan Open Mic' : 'Nyalakan Open Mic'}
          >
            {micEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4 text-white/75" />}
            <span>{micEnabled ? 'Mic ON' : 'Mic'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              closeAllMenus();
              setShowLiveChatFeed(true);
              setChatComposerOpen((o) => !o);
            }}
            className={`ios-tap relative flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors whitespace-nowrap ${
              chatComposerOpen
                ? 'border-[#0a84ff] bg-[#0a84ff] text-white'
                : 'border-white/15 bg-[#2c2c2e] text-white hover:bg-[#3a3a3c]'
            }`}
            title="Ketik Chat & Emote di Atas"
          >
            <MessageSquare className="h-4 w-4" />
            <span>Chat</span>
            {unreadCount > 0 && !chatComposerOpen && (
              <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#ff453a] px-1 font-mono-num text-[10px] font-bold text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Bar Ketik Chat & Emote di ATAS Layar (tepat di bawah Top Bar) */}
      {chatComposerOpen && (
        <div className="z-30 shrink-0 border-b border-white/10 bg-[#141722] px-2.5 py-2 text-white shadow-lg">
          {showLiveChatFeed && visibleFeedMessages.length > 0 && (
            <div className="mb-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] max-h-12 overflow-y-auto">
              {visibleFeedMessages.slice(-3).map((m) => (
                <div key={m.id} className="flex items-center gap-1 min-w-0">
                  <span className="font-bold shrink-0" style={{ color: m.senderColor || '#fbbf24' }}>
                    {m.senderName}:
                  </span>
                  <span className={m.isEmote ? 'text-amber-300 font-semibold' : 'text-white/90 truncate max-w-[180px]'}>
                    {m.text}
                  </span>
                </div>
              ))}
            </div>
          )}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5">
            {GAME_EMOTES.map((em) => (
              <button
                key={em.emoji}
                type="button"
                title={em.label}
                onClick={() => onSendEmote(em.emoji, em.label)}
                className="shrink-0 rounded-lg border border-white/10 bg-[#1e2334] px-2 py-1 text-xs hover:border-amber-400"
              >
                {em.emoji}
              </button>
            ))}
          </div>
          <form onSubmit={handleChatSubmit} className="flex items-center gap-1.5">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              maxLength={220}
              placeholder="Ketik pesan chat di sini..."
              className="min-w-0 flex-1 rounded-lg border border-white/15 bg-[#0f131f] px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              className="flex min-h-[38px] min-w-[40px] items-center justify-center rounded-lg bg-amber-500 text-black font-bold"
              title="Kirim"
            >
              <Send className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setChatComposerOpen(false)}
              className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-white/15 text-white/75 hover:text-white"
              title="Tutup chat"
            >
              <X className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      {(menuOpen || settingsOpen || audioOpen) && (
        <div
          aria-hidden="true"
          onClick={closeAllMenus}
          className="fixed inset-0 z-30"
        />
      )}

      {/* Main Menu Bar Dropdown Terpadu */}
      {menuOpen && (
        <div className="surface-card absolute left-2.5 top-14 z-40 w-80 max-w-[calc(100vw-20px)] max-h-[82vh] overflow-y-auto rounded-2xl p-4 shadow-2xl space-y-3.5">
          <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2.5">
            <div>
              <div className="text-sm font-bold">{GAME_LABELS[room.gameType]}</div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="flex items-center gap-1 font-mono-num text-xs text-[var(--accent)] hover:underline"
              >
                <span>Room: {room.id}</span>
                <Copy className="h-3 w-3" />
                {copiedCode && <span className="text-emerald-400">Disalin</span>}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowLiveChatFeed((v) => !v)}
              className="flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2 py-1 text-[11px] font-semibold"
            >
              {showLiveChatFeed ? <Eye className="h-3.5 w-3.5 text-emerald-400" /> : <EyeOff className="h-3.5 w-3.5" />}
              {showLiveChatFeed ? 'Feed ON' : 'Feed OFF'}
            </button>
          </div>

          {/* Menu Utama Kontrol Permainan */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
              Main Menu Bar
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  closeAllMenus();
                  setGuideOpen(true);
                }}
                className="ios-tap flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold hover:border-[var(--accent)]"
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#0a84ff]" />
                <span>Aturan</span>
              </button>

              {room.status === 'playing' && (
                <button
                  type="button"
                  onClick={() => {
                    closeAllMenus();
                    setHintSignal((n) => n + 1);
                  }}
                  className="ios-tap flex min-h-[40px] items-center gap-2 rounded-xl border border-[#ff9f0a]/35 bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[#ff9f0a] hover:border-[#ff9f0a]"
                >
                  <Lightbulb className="h-3.5 w-3.5 shrink-0" />
                  <span>Hint / Saran</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleToggleEasyMode}
                className={`ios-tap flex min-h-[40px] items-center gap-2 rounded-xl border px-3 text-xs font-semibold ${
                  easyMode
                    ? 'border-[#30d158]/50 bg-[#30d158]/20 text-[#30d158]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>Mudah: {easyMode ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  closeAllMenus();
                  setSettingsOpen(true);
                }}
                className="ios-tap flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold hover:border-[var(--accent)]"
              >
                <Settings className="h-3.5 w-3.5 shrink-0 text-[#0a84ff]" />
                <span>Pengaturan</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  closeAllMenus();
                  setAudioOpen(true);
                }}
                className="ios-tap flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold hover:border-[var(--accent)]"
              >
                <Volume2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>Suara &amp; Musik</span>
              </button>

              {room.gameType === 'pool' && (
                <button
                  type="button"
                  onClick={() => {
                    closeAllMenus();
                    setShopOpen(true);
                  }}
                  className="col-span-2 ios-tap flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-[#ff9f0a]/40 bg-[#ff9f0a]/15 px-3 text-xs font-bold text-[#ff9f0a] hover:bg-[#ff9f0a]/25"
                >
                  <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
                  <span>Toko Stik &amp; Meja Pool</span>
                </button>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
              Pemain di Meja ({room.players.length}/{room.maxPlayers})
            </div>
            <div className="space-y-1">
              {room.players.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <PlayerAvatar
                      displayName={p.displayName}
                      avatarColor={p.avatarColor}
                      avatarUrl={p.avatarUrl}
                      isBot={p.isBot}
                      showBotTag
                      highlightRing={p.id === user.id ? 'self' : 'enemy'}
                      size="xs"
                    />
                    <span className="truncate font-medium">
                      {p.displayName}
                      {p.isBot ? ' (Bot)' : p.id === user.id ? ' (Anda)' : ''}
                    </span>
                  </div>
                  {p.micEnabled && <Mic className="h-3.5 w-3.5 text-emerald-400 shrink-0" />}
                </div>
              ))}
            </div>
          </div>

          {supportsPawnColor && myPlayer && (
            <div>
              <div className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-[var(--text-secondary)]">
                <Palette className="h-3.5 w-3.5 text-[var(--accent)]" />
                Ganti Warna Pion Anda
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {PAWN_COLOR_OPTIONS.map((opt) => {
                  const selected = myPlayer.pawnColor === opt.hex;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      title={opt.name}
                      onClick={() => onSetPawnColor(opt.hex)}
                      className={`flex h-9 items-center justify-center rounded-lg border transition-transform ${
                        selected
                          ? 'scale-105 border-white ring-2 ring-[var(--accent)]'
                          : 'border-white/20 hover:scale-105'
                      }`}
                      style={{ backgroundColor: opt.hex }}
                    >
                      {selected && <Check className="h-4 w-4 text-white drop-shadow" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <div className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-[var(--text-secondary)]">
              <Smile className="h-3.5 w-3.5 text-[var(--accent)]" />
              Kirim Emote Cepat
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {GAME_EMOTES.map((em) => (
                <button
                  key={em.emoji}
                  type="button"
                  title={em.label}
                  onClick={() => {
                    onSendEmote(em.emoji, em.label);
                    setMenuOpen(false);
                  }}
                  className="flex min-h-[40px] items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-base hover:border-[var(--accent)]"
                >
                  {em.emoji}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Panel Pengaturan (Grafik & Orientasi) */}
      {settingsOpen && (
        <div className="surface-card absolute left-2.5 top-14 z-40 w-64 rounded-2xl p-4 shadow-2xl space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold text-[var(--accent)]">Pengaturan Permainan</div>
            <button
              type="button"
              onClick={() => {
                setSettingsOpen(false);
                setMenuOpen(true);
              }}
              className="text-[11px] font-semibold text-[var(--text-secondary)] hover:text-white"
            >
              Menu
            </button>
          </div>

          <button
            type="button"
            onClick={handleToggleOrientation}
            className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold hover:border-[var(--accent)]"
          >
            <span className="flex items-center gap-2">
              {viewMode === 'landscape' ? <Monitor className="h-4 w-4" /> : <Smartphone className="h-4 w-4" />}
              Tampilan Layar
            </span>
            <span className="capitalize text-[var(--accent)]">{viewMode}</span>
          </button>

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-[var(--text-secondary)]">Kualitas Grafik</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['hd', 'sedang', 'petato'] as const).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onChangeGraphics(q)}
                  className={`min-h-[40px] rounded-xl text-xs font-bold uppercase transition-colors ${
                    graphicsQuality === q
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-elevated)]'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Panel Suara & Musik */}
      {audioOpen && (
        <div className="surface-card absolute left-2.5 top-14 z-40 w-64 rounded-2xl p-4 shadow-2xl space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold text-[var(--accent)]">Kontrol Suara & Musik</div>
            <button
              type="button"
              onClick={() => {
                setAudioOpen(false);
                setMenuOpen(true);
              }}
              className="text-[11px] font-semibold text-[var(--text-secondary)] hover:text-white"
            >
              Menu
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleMic}
            className={`flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 text-xs font-bold transition-colors ${
              micEnabled
                ? 'bg-emerald-500 text-black'
                : 'border border-[var(--border-hairline)] bg-[var(--bg-elevated)]'
            }`}
          >
            <span className="flex items-center gap-2">
              {micEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
              Open Mic
            </span>
            <span>{micEnabled ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleSpeaker}
            className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold hover:border-[var(--accent)]"
          >
            <span className="flex items-center gap-2">
              {speakerMuted ? <VolumeX className="h-4 w-4 text-red-400" /> : <Volume2 className="h-4 w-4" />}
              Suara Pemain Lain
            </span>
            <span>{speakerMuted ? 'Bisu' : 'Aktif'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMusic}
            className={`flex min-h-[44px] w-full items-center justify-between rounded-xl border px-3 text-xs font-semibold transition-colors ${
              musicOn
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]'
            }`}
          >
            <span className="flex items-center gap-2">
              <Music className="h-4 w-4" />
              Musik Upload
            </span>
            <span>{musicOn ? 'ON' : 'OFF'}</span>
          </button>

          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-2.5 space-y-2">
            {musicState.currentTrack ? (
              <>
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="truncate font-semibold text-[var(--text-primary)]">
                    {musicState.currentTrack.title}
                  </span>
                  <span className="shrink-0 font-mono-num text-[10px] text-[var(--text-secondary)]">
                    {musicState.currentIndex + 1}/{musicState.tracks.length}
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-mono-num text-[var(--text-secondary)]">
                    <span>{formatMusicDuration(musicState.currentTimeSec)}</span>
                    <span>
                      {musicState.durationSec > 0
                        ? formatMusicDuration(musicState.durationSec)
                        : '--:--'}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                    <div
                      className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                      style={{
                        width: `${
                          musicState.durationSec > 0
                            ? Math.min(100, Math.round((musicState.currentTimeSec / musicState.durationSec) * 100))
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2 rounded-lg bg-[var(--bg-surface)] px-2 py-1.5">
                  <button
                    type="button"
                    onClick={() => setMusicVolume(musicState.volume > 0 ? 0 : 0.6)}
                    className="text-[var(--text-secondary)] hover:text-white"
                    title="Bisukan / Nyalakan Musik"
                  >
                    {musicState.volume <= 0 ? (
                      <VolumeX className="h-3.5 w-3.5 text-red-400" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(musicState.volume * 100)}
                    onChange={(e) => setMusicVolume(Number(e.target.value) / 100)}
                    aria-label="Volume musik"
                    className="h-1 flex-1 cursor-pointer accent-[var(--accent)]"
                  />
                  <span className="w-8 text-right font-mono-num text-[10px] font-bold text-[var(--text-primary)]">
                    {Math.round(musicState.volume * 100)}%
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onVoteSkipMusic}
                  className={`flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-lg border text-[11px] font-bold transition-colors ${
                    musicState.syncState.skipVotes.includes(user.id)
                      ? 'border-amber-500 bg-amber-500 text-black'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent)]'
                  }`}
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                  <span>
                    Vote Skip ({musicState.syncState.skipVotes.length}/
                    {musicState.syncState.skipThreshold})
                  </span>
                </button>
              </>
            ) : (
              <div className="text-center text-[11px] text-[var(--text-secondary)]">
                Belum ada lagu diunggah Owner
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setAudioOpen(false);
                onOpenMusicPanel();
              }}
              className="flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 text-[11px] font-bold text-[var(--accent-fg)]"
            >
              <Music className="h-3.5 w-3.5" />
              <span>Panel Musik &amp; Request Lagu</span>
            </button>
          </div>
        </div>
      )}

      {micError && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 rounded-xl bg-red-950/95 border border-red-500/40 px-4 py-2 text-xs text-red-300 shadow-xl">
          {micError}
        </div>
      )}

      {/* Viewport Utama 3D Responsif (Top-Down Terkunci, Tanpa Zoom/Geser Kamera) */}
      <div className="relative flex-1 overflow-hidden flex items-center justify-center">
        <div
          className={
            viewMode === 'portrait'
              ? 'relative h-full w-full max-w-[460px] border-x border-[var(--border-hairline)] bg-[#06080c] shadow-2xl overflow-hidden'
              : 'relative h-full w-full overflow-hidden bg-[#06080c]'
          }
        >
          {refreshNotice && (
            <div className="pointer-events-none absolute left-1/2 top-3 z-30 -translate-x-1/2 rounded-xl border border-emerald-400/40 bg-emerald-950/90 px-3 py-1.5 text-xs font-semibold text-emerald-200 shadow-lg whitespace-nowrap">
              Game disegarkan tanpa keluar meja
            </div>
          )}
          {/* Notifikasi pesan masuk super ringkas & tembus klik agar tidak menutupi game */}
          {room.status === 'playing' && showLiveChatFeed && chatToastVisible && !chatComposerOpen && visibleFeedMessages.length > 0 && (
            <div className="pointer-events-none absolute right-2 top-2 z-20 flex flex-col gap-1 w-[min(52vw,200px)] rounded-xl bg-black/55 px-2 py-1 drop-shadow">
              {visibleFeedMessages.slice(-2).map((m) => (
                <div key={m.id} className="flex items-start gap-1 text-[10px] leading-tight text-white">
                  <PlayerAvatar
                    displayName={m.senderName}
                    avatarColor={m.senderColor}
                    avatarUrl={m.senderAvatar}
                    isBot={m.senderIsBot}
                    size="xs"
                    className="mt-0.5 shrink-0"
                  />
                  <div className="min-w-0 truncate">
                    <span className="font-bold" style={{ color: m.senderColor || '#fbbf24' }}>
                      {m.senderName}:
                    </span>{' '}
                    <span className={m.isEmote ? 'text-amber-300 font-semibold' : 'text-white/95'}>
                      {m.text}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Balon Emote Melayang */}
          {activeEmotes.length > 0 && (
            <div className="pointer-events-none absolute right-3 top-14 z-20 flex flex-col gap-2">
              {activeEmotes.map((em) => (
                <div
                  key={em.id}
                  className="emote-pop-float surface-card flex items-center gap-2 rounded-xl px-3 py-1.5 shadow-xl"
                >
                  <span className="text-xl leading-none">{em.emoji}</span>
                  <div className="leading-tight">
                    <div className="text-[11px] font-bold text-[var(--accent)]">{em.senderName}</div>
                    {em.label && <div className="text-xs font-semibold">{em.label}</div>}
                  </div>
                </div>
              ))}
            </div>
          )}

          {room.status === 'waiting' ? (
            <div className="flex h-full items-center justify-center p-4 overflow-y-auto">
              <div className="surface-card w-full max-w-lg rounded-[26px] p-6 text-center shadow-2xl space-y-4">
                <div>
                  <div className="text-xs font-semibold text-[var(--accent)]">
                    Kode Room: <span className="font-mono-num text-sm">{room.id}</span>
                  </div>
                  <h2 className="font-display mt-1.5 text-2xl font-bold">{room.name}</h2>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Bagikan kode room ke teman (maksimal {room.maxPlayers} pemain) atau tambahkan Bot untuk mulai bermain.
                  </p>
                </div>

                {room.gameType === 'pool' && (
                  <div className="rounded-[18px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5 text-left space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--text-secondary)]">Mode &amp; Taruhan Pool</span>
                      <span className="flex items-center gap-1 font-mono-num font-bold text-amber-400">
                        <Coins className="h-3.5 w-3.5" />
                        Saldo: {user.points.toLocaleString('id-ID')} Poin
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-1 rounded-[12px] bg-[var(--bg-surface)] p-1">
                      {(
                        [
                          { id: '8ball', label: '8 Ball (2P)' },
                          { id: '9ball', label: '9 Ball (2P)' },
                          { id: 'tournament', label: 'Turnamen' },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          disabled={!isHost}
                          onClick={() =>
                            onConfigPool(
                              m.id,
                              room.betAmount ?? 0,
                              m.id === 'tournament'
                                ? Math.max(3, Math.min(16, room.maxPlayers >= 3 ? room.maxPlayers : 4))
                                : 2
                            )
                          }
                          className={`ios-tap min-h-[36px] rounded-[9px] px-2 text-[11px] font-semibold transition-all ${
                            (room.poolMode || '8ball') === m.id
                              ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-sm'
                              : 'text-[var(--text-secondary)]'
                          } disabled:opacity-75`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>

                    {room.poolMode === 'tournament' && (
                      <div className="space-y-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="flex items-center gap-1 font-semibold text-[var(--text-secondary)]">
                            <Users className="h-3.5 w-3.5 text-[var(--accent)]" />
                            Peserta Turnamen (3–16)
                          </span>
                          <span className="font-mono-num font-bold text-[var(--accent)]">
                            {room.maxPlayers} Pemain
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          {[4, 6, 8, 12, 16].map((cnt) => {
                            const humanCount = room.players.filter((p) => !p.isBot).length;
                            return (
                              <button
                                key={cnt}
                                type="button"
                                disabled={!isHost || cnt < humanCount}
                                onClick={() => onConfigPool('tournament', room.betAmount ?? 0, cnt)}
                                className={`min-h-[32px] flex-1 rounded-lg text-[11px] font-bold font-mono-num transition-colors ${
                                  room.maxPlayers === cnt
                                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                                    : 'border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                                } disabled:opacity-40`}
                              >
                                {cnt}P
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            disabled={!isHost || room.maxPlayers <= Math.max(3, room.players.filter((p) => !p.isBot).length)}
                            onClick={() =>
                              onConfigPool('tournament', room.betAmount ?? 0, Math.max(3, room.maxPlayers - 1))
                            }
                            aria-label="Kurangi pemain"
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] disabled:opacity-40"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={!isHost || room.maxPlayers >= 16}
                            onClick={() =>
                              onConfigPool('tournament', room.betAmount ?? 0, Math.min(16, room.maxPlayers + 1))
                            }
                            aria-label="Tambah pemain"
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] disabled:opacity-40"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-1.5">
                      {POOL_BET_OPTIONS.map((bet) => (
                        <button
                          key={bet}
                          type="button"
                          disabled={!isHost || (bet > 0 && user.points < bet)}
                          onClick={() => onConfigPool(room.poolMode || '8ball', bet, room.maxPlayers)}
                          className={`ios-tap min-h-[34px] rounded-[10px] px-2.5 text-[11px] font-bold font-mono-num transition-colors ${
                            (room.betAmount ?? 0) === bet
                              ? 'bg-amber-500 text-black'
                              : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                          } disabled:opacity-45`}
                        >
                          {bet === 0 ? 'Gratis' : `${bet.toLocaleString('id-ID')} Poin`}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {room.gameType === 'chess' && (
                  <div className="rounded-[18px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5 text-left space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--text-secondary)]">Mode Catur &amp; Turnamen</span>
                      <span className="font-mono-num text-[11px] font-bold text-[var(--accent)]">
                        {room.chessMode === 'tournament' ? `Turnamen ${room.maxPlayers}P` : 'Duel 1v1 (2P)'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-1 rounded-[12px] bg-[var(--bg-surface)] p-1">
                      {(
                        [
                          { id: '1v1', label: 'Duel 1v1 (2P)' },
                          { id: 'tournament', label: 'Turnamen Custom' },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          disabled={!isHost}
                          onClick={() =>
                            onConfigChess(
                              m.id,
                              m.id === 'tournament'
                                ? Math.max(3, Math.min(16, room.maxPlayers >= 3 ? room.maxPlayers : 4))
                                : 2
                            )
                          }
                          className={`ios-tap min-h-[36px] rounded-[9px] px-2 text-[11px] font-semibold transition-all ${
                            (room.chessMode || '1v1') === m.id
                              ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-sm'
                              : 'text-[var(--text-secondary)]'
                          } disabled:opacity-75`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>

                    {room.chessMode === 'tournament' && (
                      <div className="space-y-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="flex items-center gap-1 font-semibold text-[var(--text-secondary)]">
                            <Users className="h-3.5 w-3.5 text-[var(--accent)]" />
                            Peserta Turnamen (3–16)
                          </span>
                          <span className="font-mono-num font-bold text-[var(--accent)]">
                            {room.maxPlayers} Pemain
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          {[4, 6, 8, 12, 16].map((cnt) => {
                            const humanCount = room.players.filter((p) => !p.isBot).length;
                            return (
                              <button
                                key={cnt}
                                type="button"
                                disabled={!isHost || cnt < humanCount}
                                onClick={() => onConfigChess('tournament', cnt)}
                                className={`min-h-[32px] flex-1 rounded-lg text-[11px] font-bold font-mono-num transition-colors ${
                                  room.maxPlayers === cnt
                                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                                    : 'border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                                } disabled:opacity-40`}
                              >
                                {cnt}P
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            disabled={!isHost || room.maxPlayers <= Math.max(3, room.players.filter((p) => !p.isBot).length)}
                            onClick={() => onConfigChess('tournament', Math.max(3, room.maxPlayers - 1))}
                            aria-label="Kurangi pemain"
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] disabled:opacity-40"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={!isHost || room.maxPlayers >= 16}
                            onClick={() => onConfigChess('tournament', Math.min(16, room.maxPlayers + 1))}
                            aria-label="Tambah pemain"
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] disabled:opacity-40"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {supportsPawnColor && myPlayer && (
                  <div className="rounded-[18px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5 text-left space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 font-semibold text-[var(--text-secondary)]">
                        <Palette className="h-3.5 w-3.5 text-[var(--accent)]" />
                        Pilih Warna Pion Anda
                      </span>
                      <span className="text-[11px] font-semibold text-[var(--text-primary)]">
                        {PAWN_COLOR_OPTIONS.find((c) => c.hex === myPlayer.pawnColor)?.name || 'Standar Kursi'}
                      </span>
                    </div>
                    <div className="grid grid-cols-8 gap-1.5">
                      {PAWN_COLOR_OPTIONS.map((opt) => {
                        const selected = myPlayer.pawnColor === opt.hex;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            title={opt.name}
                            onClick={() => onSetPawnColor(opt.hex)}
                            className={`flex h-9 w-full items-center justify-center rounded-xl border transition-transform ${
                              selected
                                ? 'scale-105 border-white ring-2 ring-[var(--accent)]'
                                : 'border-white/20 hover:scale-105'
                            }`}
                            style={{ backgroundColor: opt.hex }}
                          >
                            {selected && <Check className="h-4 w-4 text-white drop-shadow" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {(room.gameType === 'ludo' ||
                  room.gameType === 'snakes' ||
                  room.gameType === 'sambungkata' ||
                  room.gameType === 'tebakkata' ||
                  room.gameType === 'tts') && (
                  <div className="rounded-[18px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5 text-left space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--text-secondary)]">
                        Jumlah Pemain Meja
                      </span>
                      <span className="font-mono-num text-[11px] font-bold text-[var(--accent)]">
                        {room.maxPlayers} Pemain
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[2, 3, 4].map((slotCount) => {
                        const humanCount = room.players.filter((p) => !p.isBot).length;
                        return (
                          <button
                            key={slotCount}
                            type="button"
                            disabled={!isHost || slotCount < humanCount}
                            onClick={() => onConfigSlots(slotCount, undefined)}
                            className={`ios-tap min-h-[38px] rounded-[10px] px-2.5 text-xs font-bold font-mono-num transition-colors ${
                              room.maxPlayers === slotCount
                                ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                                : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                            } disabled:opacity-45`}
                          >
                            {slotCount} Orang
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {(room.gameType === 'gaple' || room.gameType === 'qiuqiu' || room.gameType === 'cangkul') && (
                  <div className="rounded-[18px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5 text-left space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--text-secondary)]">
                        Slot Pemain & Taruhan Koin
                      </span>
                      <span className="flex items-center gap-1 font-mono-num font-bold text-amber-400">
                        <Coins className="h-3.5 w-3.5" />
                        Saldo: {user.points.toLocaleString('id-ID')} Poin
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(room.gameType === 'gaple'
                        ? [2, 4]
                        : room.gameType === 'qiuqiu'
                          ? [2, 4, 6]
                          : [2, 4, 6, 8]
                      ).map((slotCount) => {
                        const humanCount = room.players.filter((p) => !p.isBot).length;
                        return (
                          <button
                            key={slotCount}
                            type="button"
                            disabled={!isHost || slotCount < humanCount}
                            onClick={() => onConfigSlots(slotCount, undefined)}
                            className={`ios-tap min-h-[38px] flex-1 min-w-[68px] rounded-[10px] px-2.5 text-xs font-bold font-mono-num transition-colors ${
                              room.maxPlayers === slotCount
                                ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                                : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                            } disabled:opacity-45`}
                          >
                            {slotCount} Slot
                          </button>
                        );
                      })}
                    </div>
                    <div className="space-y-1.5 pt-1 border-t border-[var(--border-hairline)]">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-[var(--text-secondary)]">Taruhan Meja</span>
                        {(room.betAmount ?? 0) > 0 && (
                          <span className="font-mono-num font-bold text-emerald-400">
                            Pot: {((room.betAmount ?? 0) * room.maxPlayers).toLocaleString('id-ID')} Poin
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {POOL_BET_OPTIONS.map((bet) => (
                          <button
                            key={bet}
                            type="button"
                            disabled={!isHost || (bet > 0 && user.points < bet)}
                            onClick={() => onConfigSlots(undefined, bet)}
                            className={`ios-tap min-h-[34px] rounded-[10px] px-2.5 text-[11px] font-bold font-mono-num transition-colors ${
                              (room.betAmount ?? 0) === bet
                                ? 'bg-amber-500 text-black'
                                : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                            } disabled:opacity-45`}
                          >
                            {bet === 0 ? 'Gratis' : `${bet.toLocaleString('id-ID')} Poin`}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                <div className="max-h-56 overflow-y-auto divide-y divide-[var(--border-hairline)] rounded-[18px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-left">
                  {Array.from({ length: room.maxPlayers }).map((_, idx) => {
                    const p = room.players.find((pl) => pl.seatIndex === idx);
                    return (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                      >
                        <span className="text-xs text-[var(--text-secondary)] font-mono-num shrink-0">
                          Kursi {idx + 1}
                          {room.gameType === 'chess' &&
                            ` · ${
                              room.chessMode === 'tournament'
                                ? 'Peserta'
                                : idx === 0
                                  ? 'Tim Putih'
                                  : 'Tim Hitam'
                            }`}
                        </span>
                        {p ? (
                          <div className="flex items-center gap-2.5 min-w-0">
                            {supportsPawnColor && p.pawnColor && (
                              <span
                                className="h-3 w-3 shrink-0 rounded-full border border-white/80"
                                style={{ backgroundColor: p.pawnColor }}
                                title="Warna Pion"
                              />
                            )}
                            <span className="truncate font-semibold text-right">
                              {p.displayName} {p.id === room.hostId ? '(Host)' : p.isBot ? '(Bot)' : ''}
                            </span>
                            <PlayerAvatar
                              displayName={p.displayName}
                              avatarColor={p.avatarColor}
                              avatarUrl={p.avatarUrl}
                              isBot={p.isBot}
                              showBotTag
                              highlightRing={p.id === user.id ? 'self' : 'enemy'}
                              size="sm"
                            />
                          </div>
                        ) : (
                          <span className="text-xs text-[var(--text-secondary)]">Menunggu pemain...</span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {isHost ? (
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                    {room.gameType === 'pool' && (
                      <button
                        type="button"
                        onClick={() => setShopOpen(true)}
                        className="ios-tap flex min-h-[44px] items-center gap-1.5 rounded-[14px] border border-amber-400/45 bg-amber-500/15 px-4 text-xs font-bold text-amber-300 hover:bg-amber-500/25 transition-colors"
                      >
                        <ShoppingBag className="h-4 w-4" />
                        Toko Stik & Meja
                      </button>
                    )}
                    {room.players.length < room.maxPlayers && (
                      <button
                        type="button"
                        onClick={onAddBot}
                        className="ios-tap flex min-h-[44px] items-center gap-1.5 rounded-[14px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-4 text-xs font-semibold hover:border-[var(--accent)] transition-colors"
                      >
                        <Bot className="h-4 w-4" />
                        Tambah Bot
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={
                        room.players.length <
                        ((room.gameType === 'pool' && room.poolMode === 'tournament') ||
                        (room.gameType === 'chess' && room.chessMode === 'tournament')
                          ? 3
                          : 2)
                      }
                      onClick={onStartGame}
                      className="ios-tap flex min-h-[44px] items-center gap-2 rounded-[14px] bg-[var(--accent)] px-6 text-sm font-bold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-40 transition-colors"
                    >
                      <Play className="h-4 w-4" />
                      Mulai Permainan 3D
                    </button>
                  </div>
                ) : (
                  <div className="pt-1 text-xs text-[var(--text-secondary)]">
                    Menunggu Host memulai permainan...
                  </div>
                )}
              </div>
            </div>
          ) : (
            <>
              <React.Fragment key={`${room.id}-${refreshKey}`}>
                {room.gameType === 'pool' && room.poolState && (
                  <Pool3DGame
                    poolState={room.poolState}
                    mySeat={mySeat}
                    players={room.players}
                    graphicsQuality={graphicsQuality}
                    easyMode={easyMode}
                    cueId={user.equipped_cue}
                    tableId={user.equipped_table}
                    decalId={user.equipped_decal}
                    hintSignal={hintSignal}
                    onOpenShop={() => setShopOpen(true)}
                    onAction={onGameAction}
                  />
                )}
                {room.gameType === 'chess' && room.chessState && (
                  <Chess3DGame
                    chessState={room.chessState}
                    mySeat={mySeat}
                    players={room.players}
                    graphicsQuality={graphicsQuality}
                    easyMode={easyMode}
                    hintSignal={hintSignal}
                    onAction={onGameAction}
                  />
                )}
                {room.gameType === 'ludo' && room.ludoState && (
                  <Ludo3DGame
                    ludoState={room.ludoState}
                    mySeat={mySeat}
                    players={room.players}
                    graphicsQuality={graphicsQuality}
                    easyMode={easyMode}
                    hintSignal={hintSignal}
                    onAction={onGameAction}
                  />
                )}
                {room.gameType === 'monopoly' && room.monopolyState && (
                  <Monopoly3DGame
                    monopolyState={room.monopolyState}
                    mySeat={mySeat}
                    players={room.players}
                    graphicsQuality={graphicsQuality}
                    easyMode={easyMode}
                    hintSignal={hintSignal}
                    onAction={onGameAction}
                  />
                )}
                {room.gameType === 'snakes' && room.snakesState && (
                  <SnakesLadders3DGame
                    snakesState={room.snakesState}
                    mySeat={mySeat}
                    players={room.players}
                    graphicsQuality={graphicsQuality}
                    easyMode={easyMode}
                    hintSignal={hintSignal}
                    onAction={onGameAction}
                  />
                )}
                {room.gameType === 'gaple' && room.gapleState && (
                  <GapleGame
                    gapleState={room.gapleState}
                    mySeat={mySeat}
                    players={room.players}
                    easyMode={easyMode}
                    hintSignal={hintSignal}
                    onAction={onGameAction}
                  />
                )}
                {room.gameType === 'qiuqiu' && room.qiuqiuState && (
                  <QiuQiuGame
                    qiuqiuState={room.qiuqiuState}
                    mySeat={mySeat}
                    players={room.players}
                    easyMode={easyMode}
                    hintSignal={hintSignal}
                    onAction={onGameAction}
                  />
                )}
                {room.gameType === 'cangkul' && room.cangkulState && (
                  <CangkulGame
                    cangkulState={room.cangkulState}
                    mySeat={mySeat}
                    players={room.players}
                    easyMode={easyMode}
                    hintSignal={hintSignal}
                    onAction={onGameAction}
                  />
                )}
                {room.gameType === 'sambungkata' && room.sambungkataState && (
                  <SambungKataGame
                    sambungkataState={room.sambungkataState}
                    mySeat={mySeat}
                    players={room.players}
                    easyMode={easyMode}
                    hintSignal={hintSignal}
                    onAction={onGameAction}
                  />
                )}
                {room.gameType === 'tebakkata' && room.tebakkataState && (
                  <TebakKataGame
                    tebakkataState={room.tebakkataState}
                    mySeat={mySeat}
                    players={room.players}
                    easyMode={easyMode}
                    hintSignal={hintSignal}
                    onAction={onGameAction}
                  />
                )}
                {room.gameType === 'tts' && room.ttsState && (
                  <TtsGame
                    ttsState={room.ttsState}
                    mySeat={mySeat}
                    players={room.players}
                    easyMode={easyMode}
                    hintSignal={hintSignal}
                    onAction={onGameAction}
                  />
                )}
              </React.Fragment>

              {room.status === 'finished' && (
                <div className="pointer-events-auto absolute inset-x-4 bottom-16 z-30 mx-auto max-w-md rounded-[26px] border border-white/15 bg-[#1c1c1e]/95 p-5 text-center shadow-2xl">
                  <div className="flex items-center justify-center gap-2 text-xs font-semibold text-[#ff9f0a]">
                    <Trophy className="h-4 w-4" />
                    <span>Pertandingan Selesai</span>
                  </div>
                  <div className="font-display mt-1 text-base font-bold text-white">
                    {room.poolState?.statusMessage ||
                      room.chessState?.statusMessage ||
                      room.ludoState?.statusMessage ||
                      room.monopolyState?.statusMessage ||
                      room.snakesState?.statusMessage ||
                      room.gapleState?.statusMessage ||
                      room.qiuqiuState?.statusMessage ||
                      room.cangkulState?.statusMessage ||
                      room.sambungkataState?.statusMessage ||
                      room.tebakkataState?.statusMessage ||
                      room.ttsState?.statusMessage ||
                      'Permainan telah selesai.'}
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                    {isHost && (
                      <button
                        type="button"
                        onClick={onStartGame}
                        className="ios-tap flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-[14px] bg-[#0a84ff] px-5 text-xs font-bold text-white hover:bg-[#409cff] transition-colors"
                      >
                        <RotateCcw className="h-4 w-4" />
                        Main Lagi
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onLeaveRoom}
                      className="ios-tap flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-[14px] border border-[#ff453a]/40 bg-[#ff453a]/20 px-5 text-xs font-bold text-[#ff6961] hover:bg-[#ff453a]/30 transition-colors"
                    >
                      <LogOut className="h-4 w-4" />
                      Keluar ke Lobi
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Modal Cara Main & Tutorial Pertama Kali */}
      <HowToPlayModal
        gameType={room.gameType}
        isOpen={guideOpen}
        isFirstTime={isFirstTutorial}
        onClose={handleCloseGuide}
      />

      {/* Toko Stik & Meja Biliar */}
      <PoolShopModal
        isOpen={shopOpen}
        user={user}
        authToken={authToken}
        onClose={() => setShopOpen(false)}
        onUserUpdated={onUserUpdated}
      />
    </div>
  );
};
