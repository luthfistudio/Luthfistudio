import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Bot,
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
  POOL_BET_OPTIONS,
  PoolMode,
  PublicUserInfo,
  RoomSnapshot,
} from '../../shared/gameTypes';
import { Chess3DGame } from '../games/Chess3DGame';
import { Ludo3DGame } from '../games/Ludo3DGame';
import { Monopoly3DGame } from '../games/Monopoly3DGame';
import { Pool3DGame } from '../games/Pool3DGame';
import { SnakesLadders3DGame } from '../games/SnakesLadders3DGame';
import { startCalmMusic, stopCalmMusic } from '../utils/soundFx';
import { HowToPlayModal } from './GameOverlayChrome';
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
  onToggleMic: () => void;
  onToggleSpeaker: () => void;
  onAddBot: () => void;
  onStartGame: () => void;
  onLeaveRoom: () => void;
  onGameAction: (action: Record<string, unknown>) => void;
  onSendChat: (text: string) => void;
  onSendEmote: (emoji: string, label: string) => void;
}

const GAME_LABELS: Record<RoomSnapshot['gameType'], string> = {
  pool: '8 / 9 Ball & Turnamen Pool',
  chess: 'Catur 3D (2 Pemain)',
  ludo: 'Ludo 3D',
  monopoly: 'Monopoly 3D (2 Pemain)',
  snakes: 'Ular Tangga 3D',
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
  onToggleMic,
  onToggleSpeaker,
  onAddBot,
  onStartGame,
  onLeaveRoom,
  onGameAction,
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

  // Sembunyikan otomatis notifikasi chat setelah 5 detik agar tidak mengganggu permainan
  useEffect(() => {
    if (!chatToastVisible || chatComposerOpen) return;
    const t = window.setTimeout(() => setChatToastVisible(false), 5000);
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
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: p.avatarColor }}
                    />
                    <span className="truncate font-medium">{p.displayName}</span>
                  </div>
                  {p.micEnabled && <Mic className="h-3.5 w-3.5 text-emerald-400 shrink-0" />}
                </div>
              ))}
            </div>
          </div>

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
          {/* Fitur Chat Ringkas Non-Intrusif: muncul sebentar tanpa kotak gelap, atau saat panel Chat dibuka */}
          {room.status === 'playing' && ((showLiveChatFeed && chatToastVisible) || chatComposerOpen) && (
            <div className="pointer-events-none absolute left-2 top-11 z-20 flex flex-col gap-1 w-[min(60vw,230px)]">
              {showLiveChatFeed && visibleFeedMessages.length > 0 && (
                <div className="px-1.5 py-1 space-y-0.5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                  {visibleFeedMessages.map((m) => (
                    <div key={m.id} className="text-[11px] leading-tight text-white">
                      <span className="font-bold" style={{ color: m.senderColor || '#fbbf24' }}>
                        {m.senderName}:
                      </span>{' '}
                      <span className={m.isEmote ? 'text-amber-300 font-semibold' : 'text-white/95 break-words'}>
                        {m.text}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {chatComposerOpen && (
                <div className="pointer-events-auto rounded-xl border border-white/15 bg-black/70 p-2 shadow-xl space-y-1.5">
                  <div className="flex items-center gap-1 overflow-x-auto pb-1">
                    {GAME_EMOTES.map((em) => (
                      <button
                        key={em.emoji}
                        type="button"
                        title={em.label}
                        onClick={() => onSendEmote(em.emoji, em.label)}
                        className="shrink-0 rounded-lg border border-white/10 bg-[#141926] px-2 py-1 text-xs hover:border-amber-400"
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
                      placeholder="Ketik pesan..."
                      className="min-w-0 flex-1 rounded-lg border border-white/15 bg-[#141926] px-2.5 py-1.5 text-xs text-white outline-none focus:border-amber-400"
                    />
                    <button
                      type="submit"
                      className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg bg-amber-500 text-black"
                      title="Kirim"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setChatComposerOpen(false)}
                      className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-white/15 text-white/75 hover:text-white"
                      title="Tutup ketik"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </form>
                </div>
              )}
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

                <div className="divide-y divide-[var(--border-hairline)] rounded-[18px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-left overflow-hidden">
                  {Array.from({ length: room.maxPlayers }).map((_, idx) => {
                    const p = room.players.find((pl) => pl.seatIndex === idx);
                    return (
                      <div
                        key={idx}
                        className="flex items-center justify-between px-4 py-3 text-sm"
                      >
                        <span className="text-xs text-[var(--text-secondary)] font-mono-num">
                          Kursi {idx + 1}
                          {room.gameType === 'chess' && ` · ${idx === 0 ? 'Tim Putih' : 'Tim Hitam'}`}
                        </span>
                        {p ? (
                          <span className="font-semibold">
                            {p.displayName} {p.id === room.hostId ? '(Host)' : ''}
                          </span>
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
                  onAction={onGameAction}
                />
              )}
              {room.gameType === 'chess' && room.chessState && (
                <Chess3DGame
                  chessState={room.chessState}
                  mySeat={mySeat}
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
                  graphicsQuality={graphicsQuality}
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
