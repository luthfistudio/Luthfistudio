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
  Monitor,
  Music,
  Palette,
  Play,
  RotateCcw,
  Send,
  Settings,
  ShoppingBag,
  Smartphone,
  Smile,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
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
import { SnakesLadders3DGame } from '../games/SnakesLadders3DGame';
import { startCalmMusic, stopCalmMusic } from '../utils/soundFx';
import { HowToPlayModal } from './GameOverlayChrome';
import { PlayerAvatar } from './PlayerAvatar';
import { PoolShopModal } from './PoolShopModal';

interface GameRoomViewProps {
  room: RoomSnapshot;
  user: PublicUserInfo;
  authToken: string | null;
  graphicsQuality: GraphicsQuality;
  micEnabled: boolean;
  speakerMuted: boolean;
  micError: string | null;
  activeEmotes: EmoteEvent[];
  onChangeGraphics: (q: GraphicsQuality) => void;
  onUserUpdated: (user: PublicUserInfo) => void;
  onConfigPool: (poolMode: PoolMode, betAmount: number) => void;
  onConfigSlots: (maxPlayers?: number, betAmount?: number) => void;
  onToggleMic: () => void;
  onToggleSpeaker: () => void;
  onAddBot: () => void;
  onStartGame: () => void;
  onLeaveRoom: () => void;
  onGameAction: (action: Record<string, unknown>) => void;
  onSetPawnColor: (color: string) => void;
  onSendChat: (text: string) => void;
  onSendEmote: (emoji: string, label: string) => void;
}

const GAME_LABELS: Record<RoomSnapshot['gameType'], string> = {
  pool: '8 / 9 Ball & Turnamen Pool',
  chess: 'Catur 3D (2 Pemain)',
  ludo: 'Ludo 3D',
  monopoly: 'Monopoly 3D (2 Pemain)',
  snakes: 'Ular Tangga 3D',
  gaple: 'Gaple Domino',
  qiuqiu: 'Domino Qiu Qiu',
  cangkul: 'Kartu Remi Cangkul',
};

export const GameRoomView: React.FC<GameRoomViewProps> = ({
  room,
  user,
  authToken,
  graphicsQuality,
  micEnabled,
  speakerMuted,
  micError,
  activeEmotes,
  onChangeGraphics,
  onUserUpdated,
  onConfigPool,
  onConfigSlots,
  onToggleMic,
  onToggleSpeaker,
  onAddBot,
  onStartGame,
  onLeaveRoom,
  onGameAction,
  onSetPawnColor,
  onSendChat,
  onSendEmote,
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

  const [chatInput, setChatInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [musicOn, setMusicOn] = useState(true);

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

  // Nyalakan musik santai otomatis saat berada di ruang permainan
  useEffect(() => {
    if (musicOn) startCalmMusic();
    else stopCalmMusic();
    return () => stopCalmMusic();
  }, [musicOn]);

  useEffect(() => {
    if (!musicOn) return;
    const resume = () => {
      if (musicOn) startCalmMusic();
    };
    window.addEventListener('pointerdown', resume, { once: true });
    return () => window.removeEventListener('pointerdown', resume);
  }, [musicOn]);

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

  const visibleFeedMessages = room.chatMessages.slice(chatComposerOpen ? -4 : -2);

  return (
    <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-black select-none">
      {/* iOS Control Bar Terpadu di Atas Layar */}
      <header className="relative z-30 flex shrink-0 items-center justify-between gap-1.5 border-b border-white/10 bg-[#1c1c1e]/95 px-2.5 py-1.5 overflow-x-auto">
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              stopCalmMusic();
              onLeaveRoom();
            }}
            className="ios-tap flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-[#ff453a]/40 bg-[#ff453a]/15 px-3.5 text-xs font-bold text-[#ff6961] hover:bg-[#ff453a]/25 transition-colors whitespace-nowrap"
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
            className="ios-tap flex min-h-[42px] min-w-[42px] items-center justify-center gap-1 rounded-full border border-white/10 bg-[#2c2c2e] px-3 text-xs font-semibold text-white hover:bg-[#3a3a3c] transition-colors"
            title="Menu Room & Pemain"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            <span className="hidden sm:inline">Menu</span>
          </button>

          <button
            type="button"
            onClick={() => {
              closeAllMenus();
              setGuideOpen(true);
            }}
            className="ios-tap flex min-h-[42px] min-w-[42px] items-center justify-center gap-1 rounded-full border border-white/10 bg-[#2c2c2e] px-3 text-xs font-semibold text-white hover:bg-[#3a3a3c] transition-colors"
            title="Cara Main"
          >
            <BookOpen className="h-4 w-4 text-[#0a84ff]" />
            <span className="hidden md:inline">Aturan</span>
          </button>

          {room.gameType === 'pool' && (
            <button
              type="button"
              onClick={() => {
                closeAllMenus();
                setShopOpen(true);
              }}
              className="ios-tap flex min-h-[42px] min-w-[42px] items-center justify-center gap-1 rounded-full border border-[#ff9f0a]/35 bg-[#2c2c2e] px-3 text-xs font-semibold text-[#ff9f0a] hover:bg-[#3a3a3c] transition-colors"
              title="Toko Stik & Meja Biliar"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden md:inline">Toko</span>
            </button>
          )}
        </div>

        {/* Bagian Kanan Control Bar: Hint, Mode Mudah, Pengaturan, Suara, Chat */}
        <div className="flex items-center gap-1.5 shrink-0">
          {room.status === 'playing' && (
            <button
              type="button"
              onClick={() => setHintSignal((n) => n + 1)}
              className="ios-tap flex min-h-[42px] min-w-[42px] items-center justify-center gap-1 rounded-full border border-[#ff9f0a]/35 bg-[#2c2c2e] px-3 text-xs font-semibold text-[#ff9f0a] hover:bg-[#3a3a3c] transition-colors"
              title="Saran Langkah (Hint)"
            >
              <Lightbulb className="h-4 w-4" />
              <span className="hidden sm:inline">Hint</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleEasyMode}
            className={`ios-tap flex min-h-[42px] min-w-[42px] items-center justify-center gap-1 rounded-full border px-3 text-xs font-semibold transition-colors ${
              easyMode
                ? 'border-[#30d158]/50 bg-[#30d158]/20 text-[#30d158]'
                : 'border-white/10 bg-[#2c2c2e] text-white/85 hover:bg-[#3a3a3c]'
            }`}
            title="Mode Mudah (Petunjuk Otomatis)"
          >
            <Sparkles className="h-4 w-4" />
            <span className="hidden sm:inline">Mudah</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !settingsOpen;
              closeAllMenus();
              setSettingsOpen(next);
            }}
            className="ios-tap flex min-h-[42px] min-w-[42px] items-center justify-center gap-1 rounded-full border border-white/10 bg-[#2c2c2e] px-3 text-xs font-semibold text-white hover:bg-[#3a3a3c] transition-colors"
            title="Pengaturan Grafik & Layar"
          >
            <Settings className="h-4 w-4 text-[#0a84ff]" />
            <span className="hidden lg:inline">Pengaturan</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !audioOpen;
              closeAllMenus();
              setAudioOpen(next);
            }}
            className={`ios-tap flex min-h-[42px] min-w-[42px] items-center justify-center gap-1 rounded-full border px-3 text-xs font-semibold transition-colors ${
              micEnabled
                ? 'border-[#30d158] bg-[#30d158] text-black'
                : 'border-white/10 bg-[#2c2c2e] text-white hover:bg-[#3a3a3c]'
            }`}
            title="Suara, Open Mic & Musik"
          >
            {micEnabled ? <Mic className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            <span className="hidden lg:inline">Suara</span>
          </button>

          <button
            type="button"
            onClick={() => {
              closeAllMenus();
              setShowLiveChatFeed(true);
              setChatComposerOpen((o) => !o);
            }}
            className={`ios-tap relative flex min-h-[42px] min-w-[42px] items-center justify-center gap-1 rounded-full border px-3 text-xs font-semibold transition-colors ${
              chatComposerOpen
                ? 'border-[#0a84ff] bg-[#0a84ff] text-white'
                : 'border-white/10 bg-[#2c2c2e] text-white hover:bg-[#3a3a3c]'
            }`}
            title="Chat & Emote"
          >
            <MessageSquare className="h-4 w-4" />
            <span className="hidden sm:inline">Chat</span>
            {unreadCount > 0 && !chatComposerOpen && (
              <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#ff453a] px-1 font-mono-num text-[10px] font-bold text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Panel Dropdown Menu Room */}
      {menuOpen && (
        <div className="surface-card absolute left-2.5 top-16 z-40 w-72 max-w-[calc(100vw-20px)] rounded-2xl p-4 shadow-2xl space-y-3">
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
              {showLiveChatFeed ? 'Feed Chat ON' : 'Feed Chat OFF'}
            </button>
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
        <div className="surface-card absolute right-2.5 top-16 z-40 w-64 rounded-2xl p-4 shadow-2xl space-y-3">
          <div className="text-xs font-bold text-[var(--accent)]">Pengaturan Permainan</div>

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
        <div className="surface-card absolute right-2.5 top-16 z-40 w-64 rounded-2xl p-4 shadow-2xl space-y-2.5">
          <div className="text-xs font-bold text-[var(--accent)]">Kontrol Suara & Musik</div>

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
            onClick={() => setMusicOn((m) => !m)}
            className={`flex min-h-[44px] w-full items-center justify-between rounded-xl border px-3 text-xs font-semibold transition-colors ${
              musicOn
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]'
            }`}
          >
            <span className="flex items-center gap-2">
              <Music className="h-4 w-4" />
              Musik Santai
            </span>
            <span>{musicOn ? 'ON' : 'OFF'}</span>
          </button>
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
                      <span className="font-semibold text-[var(--text-secondary)]">Mode & Taruhan Pool</span>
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
                          { id: 'tournament', label: 'Turnamen (4P)' },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          disabled={!isHost}
                          onClick={() => onConfigPool(m.id, room.betAmount ?? 0)}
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

                    <div className="flex flex-wrap gap-1.5">
                      {POOL_BET_OPTIONS.map((bet) => (
                        <button
                          key={bet}
                          type="button"
                          disabled={!isHost || (bet > 0 && user.points < bet)}
                          onClick={() => onConfigPool(room.poolMode || '8ball', bet)}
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
                      ).map((slotCount) => (
                        <button
                          key={slotCount}
                          type="button"
                          disabled={!isHost || slotCount < room.players.length}
                          onClick={() => onConfigSlots(slotCount, undefined)}
                          className={`ios-tap min-h-[38px] flex-1 min-w-[68px] rounded-[10px] px-2.5 text-xs font-bold font-mono-num transition-colors ${
                            room.maxPlayers === slotCount
                              ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                              : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                          } disabled:opacity-45`}
                        >
                          {slotCount} Slot
                        </button>
                      ))}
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
                          {room.gameType === 'chess' && ` · ${idx === 0 ? 'Tim Putih' : 'Tim Hitam'}`}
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
                      disabled={room.players.length < (room.gameType === 'pool' && room.poolMode === 'tournament' ? 4 : 2)}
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
                      onClick={() => {
                        stopCalmMusic();
                        onLeaveRoom();
                      }}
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

      {/* Bar Ketik Chat & Emote di Bawah Layar (Terpisah dari Papan Game — Tidak Menutupi Permainan) */}
      {chatComposerOpen && (
        <div className="z-30 shrink-0 border-t border-white/10 bg-[#141722] px-2.5 py-1.5 text-white">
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
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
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
              placeholder="Ketik pesan chat tanpa menutup papan..."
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
