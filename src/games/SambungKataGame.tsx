import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Heart, Send, SkipForward, Sparkles } from 'lucide-react';
import { RoomPlayer, SambungKataState } from '../../shared/gameTypes';
import { GameOverlayChrome } from '../components/GameOverlayChrome';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { playChime, playWoodTap } from '../utils/soundFx';

interface SambungKataGameProps {
  sambungkataState: SambungKataState;
  mySeat: number | null;
  players: RoomPlayer[];
  easyMode: boolean;
  hintSignal: number;
  onAction: (action: Record<string, unknown>) => void;
}

const CLIENT_QUICK_WORDS: Record<string, string[]> = {
  A: ['alam', 'api', 'awan', 'angin', 'anak', 'aman', 'akar', 'asam', 'air', 'asri'],
  B: ['bumi', 'bunga', 'bintang', 'bulan', 'batu', 'biru', 'buku', 'baik', 'baru', 'bebas'],
  C: ['cahaya', 'cinta', 'cerah', 'ceria', 'cepat', 'candi', 'cincin', 'coklat'],
  D: ['danau', 'daun', 'damai', 'dunia', 'deras', 'dapur', 'desa', 'dingin'],
  E: ['emas', 'elang', 'embun', 'enak', 'empat', 'ekor', 'elok', 'edukasi'],
  F: ['fajar', 'fakta', 'fokus', 'forum', 'foto', 'fasih', 'fosil'],
  G: ['gunung', 'gajah', 'garuda', 'gemilang', 'gelas', 'gula', 'gerimis', 'gitar'],
  H: ['hujan', 'hutan', 'hati', 'harum', 'hijau', 'hidup', 'hebat', 'hadiah'],
  I: ['ikan', 'indah', 'ilmu', 'impian', 'intan', 'irama', 'istana', 'ikhlas'],
  J: ['jalan', 'jantung', 'jagung', 'jamur', 'jernih', 'jujur', 'juara', 'jembatan'],
  K: ['kencana', 'kota', 'kapal', 'kopi', 'kunci', 'kertas', 'kuning', 'kabar'],
  L: ['langit', 'laut', 'lampu', 'lari', 'lebar', 'lembut', 'lurus', 'lilin'],
  M: ['matahari', 'malam', 'merah', 'melati', 'mimpi', 'manis', 'musik', 'madu'],
  N: ['nusantara', 'nada', 'nasi', 'nyaman', 'nyata', 'naga', 'nilai', 'nikmat'],
  O: ['ombak', 'obat', 'otak', 'orang', 'opini', 'olahraga', 'orbit'],
  P: ['pelangi', 'pantai', 'pohon', 'pagi', 'pasar', 'pintu', 'pintar', 'pulau'],
  Q: ['quran', 'qariah', 'qurban'],
  R: ['rumah', 'rasa', 'ramah', 'rimba', 'roda', 'roti', 'ruang', 'rindu'],
  S: ['sahabat', 'sinar', 'sungai', 'sehat', 'senyum', 'senja', 'sabar', 'suara'],
  T: ['tanah', 'taman', 'angin', 'terang', 'tenang', 'teman', 'tidur', 'tiket'],
  U: ['udara', 'ujan', 'ular', 'ulat', 'ujung', 'umat', 'umur', 'usaha', 'utara'],
  V: ['visi', 'vital', 'vokal', 'voli', 'villa'],
  W: ['warna', 'waktu', 'wajah', 'warung', 'wisata', 'wangi', 'warga'],
  X: ['xenon', 'xilem'],
  Y: ['yakin', 'yatim', 'yaitu', 'yoga'],
  Z: ['zaman', 'zamrud', 'zona', 'zakat', 'ziarah'],
};

export const SambungKataGame: React.FC<SambungKataGameProps> = ({
  sambungkataState,
  mySeat,
  players,
  easyMode,
  hintSignal,
  onAction,
}) => {
  const [wordInput, setWordInput] = useState('');
  const [showManualHint, setShowManualHint] = useState(false);
  const [eventBanner, setEventBanner] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const prevRoundRef = useRef(sambungkataState.roundCount);
  const prevWinRef = useRef(sambungkataState.winnerSeat);

  const isMyTurn =
    mySeat !== null &&
    sambungkataState.currentSeat === mySeat &&
    sambungkataState.winnerSeat === null;

  useEffect(() => {
    if (hintSignal > 0 && isMyTurn) {
      setShowManualHint(true);
    }
  }, [hintSignal, isMyTurn]);

  useEffect(() => {
    setShowManualHint(false);
    if (sambungkataState.roundCount > prevRoundRef.current) {
      playWoodTap();
    }
    prevRoundRef.current = sambungkataState.roundCount;
  }, [sambungkataState.roundCount]);

  useEffect(() => {
    if (sambungkataState.winnerSeat !== null && prevWinRef.current === null) {
      playChime();
      setEventBanner(`Pemenang: Pemain ${sambungkataState.winnerSeat + 1}!`);
    } else if (
      sambungkataState.statusMessage.includes('tidak') ||
      sambungkataState.statusMessage.includes('harus diawali') ||
      sambungkataState.statusMessage.includes('sudah dipakai')
    ) {
      setEventBanner(sambungkataState.statusMessage);
      const t = window.setTimeout(() => setEventBanner(null), 2200);
      return () => clearTimeout(t);
    }
    prevWinRef.current = sambungkataState.winnerSeat;
  }, [sambungkataState.winnerSeat, sambungkataState.statusMessage]);

  const activePlayer = players.find((p) => p.seatIndex === sambungkataState.currentSeat);

  const hintSuggestions = useMemo(() => {
    const startChar = sambungkataState.requiredStart.toUpperCase();
    const list = CLIENT_QUICK_WORDS[startChar] || [];
    const used = new Set(sambungkataState.usedWords.map((w) => w.toLowerCase()));
    return list.filter((w) => !used.has(w.toLowerCase())).slice(0, 4);
  }, [sambungkataState.requiredStart, sambungkataState.usedWords]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isMyTurn) return;
    const clean = wordInput.trim();
    if (!clean) return;
    onAction({ type: 'submit_word', word: clean });
    setWordInput('');
  };

  const wordPrefix = sambungkataState.currentWord.slice(0, -1);
  const wordLastChar = sambungkataState.currentWord.slice(-1);

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-gradient-to-b from-[#0b1320] via-[#0e1b2c] to-[#08101a] text-white">
      <GameOverlayChrome
        turnHint={
          sambungkataState.winnerSeat !== null
            ? sambungkataState.statusMessage
            : isMyTurn
              ? `Giliran Anda! Sambung huruf "${sambungkataState.requiredStart}"`
              : `Giliran ${activePlayer?.displayName || `Pemain ${sambungkataState.currentSeat + 1}`}`
        }
        subInfo={`Ronde ${sambungkataState.roundCount} · ${sambungkataState.activeSeats.length} Pemain`}
        isMyTurn={isMyTurn}
        isFinished={sambungkataState.winnerSeat !== null}
        eventBanner={eventBanner}
      />

      <div className="flex flex-1 flex-col items-center justify-between gap-3 px-3 pb-3 pt-12 overflow-y-auto">
        {/* Daftar Pemain (2, 3, atau 4 Pemain) */}
        <div className="grid w-full max-w-3xl grid-cols-2 sm:grid-cols-4 gap-2">
          {sambungkataState.activeSeats.map((seat) => {
            const p = players.find((pl) => pl.seatIndex === seat);
            const lives = sambungkataState.lives[seat] ?? 0;
            const score = sambungkataState.scores[seat] ?? 0;
            const isElim = sambungkataState.eliminatedSeats.includes(seat);
            const isTurn = sambungkataState.currentSeat === seat && sambungkataState.winnerSeat === null;
            const isMe = seat === mySeat;

            return (
              <div
                key={seat}
                className={`flex items-center gap-2 rounded-2xl border px-2.5 py-2 transition-all ${
                  isElim
                    ? 'border-red-500/25 bg-red-950/25 opacity-55'
                    : isTurn
                      ? 'border-emerald-400 bg-emerald-500/15 shadow-lg shadow-emerald-500/10'
                      : 'border-white/10 bg-white/5'
                }`}
              >
                <PlayerAvatar
                  displayName={p?.displayName || `P${seat + 1}`}
                  avatarColor={p?.avatarColor || '#0a84ff'}
                  avatarUrl={p?.avatarUrl}
                  isBot={p?.isBot}
                  highlightRing={isMe ? 'self' : isTurn ? 'enemy' : 'none'}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-bold">
                    {p?.displayName || `Pemain ${seat + 1}`}
                    {isMe ? ' (Anda)' : ''}
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-[10px]">
                    <span className="flex items-center gap-0.5 text-rose-400">
                      {Array.from({ length: 3 }).map((_, idx) => (
                        <Heart
                          key={idx}
                          className={`h-3 w-3 ${idx < lives ? 'fill-rose-500 text-rose-500' : 'text-white/20'}`}
                        />
                      ))}
                    </span>
                    <span className="font-mono-num font-bold text-amber-300">{score} pt</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Kartu Kata Aktif & Riwayat Rantai Kata */}
        <div className="flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-3">
          <div className="w-full rounded-[26px] border border-white/12 bg-white/[0.04] p-5 text-center shadow-2xl backdrop-blur">
            <div className="text-[11px] font-semibold uppercase tracking-widest text-sky-300">
              Kata Saat Ini · Lanjutkan dari huruf terakhir
            </div>
            <div className="mt-2 font-display text-3xl sm:text-5xl font-black tracking-wider">
              <span className="text-white">{wordPrefix}</span>
              <span className="inline-block rounded-xl bg-amber-400 px-2.5 py-0.5 text-black shadow-lg">
                {wordLastChar}
              </span>
            </div>
            <div className="mt-2.5 text-xs text-white/75">{sambungkataState.statusMessage}</div>
          </div>

          {/* Rantai Riwayat Kata */}
          <div className="flex w-full flex-wrap items-center justify-center gap-1.5 px-2">
            {sambungkataState.history.slice(-8).map((entry, idx) => {
              const p = players.find((pl) => pl.seatIndex === entry.seat);
              return (
                <div
                  key={`${entry.word}-${idx}`}
                  className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/35 px-2.5 py-1 text-[11px]"
                >
                  <span className="font-bold text-white">{entry.word}</span>
                  {entry.points > 0 && (
                    <span className="font-mono-num text-[10px] text-emerald-300">
                      {p?.displayName?.split(' ')[0] || `P${entry.seat + 1}`} +{entry.points}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Saran Kata untuk Mode Mudah / Tombol Hint */}
          {isMyTurn && (easyMode || showManualHint) && hintSuggestions.length > 0 && (
            <div className="flex w-full flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-xs">
              <span className="flex items-center gap-1 font-semibold text-amber-300">
                <Sparkles className="h-3.5 w-3.5" />
                Saran ({sambungkataState.requiredStart}):
              </span>
              {hintSuggestions.map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => {
                    setWordInput(w);
                    inputRef.current?.focus();
                  }}
                  className="rounded-lg border border-amber-300/35 bg-black/40 px-2.5 py-1 text-[11px] font-bold uppercase text-amber-200 hover:bg-amber-400 hover:text-black transition-colors"
                >
                  {w}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Input Jawaban & Lewati */}
        <form
          onSubmit={handleSubmit}
          className="flex w-full max-w-2xl items-center gap-2 rounded-2xl border border-white/12 bg-[#141b29]/95 p-2 shadow-xl"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-400 font-display text-lg font-black text-black">
            {sambungkataState.requiredStart}
          </div>
          <input
            ref={inputRef}
            type="text"
            value={wordInput}
            disabled={!isMyTurn}
            onChange={(e) => setWordInput(e.target.value)}
            maxLength={20}
            placeholder={
              isMyTurn
                ? `Ketik kata berawalan "${sambungkataState.requiredStart}"...`
                : 'Menunggu giliran pemain lain...'
            }
            className="min-w-0 flex-1 rounded-xl bg-white/5 px-3 py-2.5 text-sm font-semibold text-white outline-none placeholder:text-white/40 focus:ring-2 focus:ring-emerald-400 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!isMyTurn || wordInput.trim().length < 2}
            className="ios-tap flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-xs font-bold text-black hover:bg-emerald-400 disabled:opacity-40 transition-colors"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Kirim</span>
          </button>
          <button
            type="button"
            disabled={!isMyTurn}
            onClick={() => onAction({ type: 'pass' })}
            title="Lewati giliran (-1 nyawa)"
            className="ios-tap flex min-h-[44px] items-center gap-1 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 text-xs font-bold text-rose-300 hover:bg-rose-500/25 disabled:opacity-40 transition-colors"
          >
            <SkipForward className="h-4 w-4" />
            <span className="hidden sm:inline">Lewat</span>
          </button>
        </form>
      </div>
    </div>
  );
};
