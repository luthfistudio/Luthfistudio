import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, HelpCircle, Send, Sparkles } from 'lucide-react';
import { RoomPlayer, TebakKataState } from '../../shared/gameTypes';
import { GameOverlayChrome } from '../components/GameOverlayChrome';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { playChime, playWoodTap } from '../utils/soundFx';

interface TebakKataGameProps {
  tebakkataState: TebakKataState;
  mySeat: number | null;
  players: RoomPlayer[];
  easyMode: boolean;
  hintSignal: number;
  onAction: (action: Record<string, unknown>) => void;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const VOWELS = new Set(['A', 'I', 'U', 'E', 'O']);

export const TebakKataGame: React.FC<TebakKataGameProps> = ({
  tebakkataState,
  mySeat,
  players,
  easyMode,
  hintSignal,
  onAction,
}) => {
  const [wordGuess, setWordGuess] = useState('');
  const [manualTipOpen, setManualTipOpen] = useState(false);
  const [eventBanner, setEventBanner] = useState<string | null>(null);

  const isMyTurn =
    mySeat !== null &&
    tebakkataState.currentSeat === mySeat &&
    tebakkataState.winnerSeat === null;

  useEffect(() => {
    if (hintSignal > 0 && isMyTurn && !tebakkataState.roundFinished) {
      setManualTipOpen(true);
    }
  }, [hintSignal, isMyTurn, tebakkataState.roundFinished]);

  useEffect(() => {
    setManualTipOpen(false);
    setWordGuess('');
  }, [tebakkataState.roundNumber]);

  useEffect(() => {
    if (tebakkataState.winnerSeat !== null) {
      playChime();
      setEventBanner(`Juara: Pemain ${tebakkataState.winnerSeat + 1}!`);
    } else if (tebakkataState.roundFinished) {
      playChime();
    } else {
      playWoodTap();
    }
  }, [
    tebakkataState.winnerSeat,
    tebakkataState.roundFinished,
    tebakkataState.guessedLetters.length,
  ]);

  const triedSet = useMemo(
    () => new Set([...tebakkataState.guessedLetters, ...tebakkataState.wrongLetters]),
    [tebakkataState.guessedLetters, tebakkataState.wrongLetters]
  );

  const recommendedVowel = useMemo(() => {
    for (const v of ['A', 'I', 'E', 'U', 'O']) {
      if (!triedSet.has(v)) return v;
    }
    return null;
  }, [triedSet]);

  const activePlayer = players.find((p) => p.seatIndex === tebakkataState.currentSeat);
  const remainingMistakes = Math.max(0, tebakkataState.maxWrong - tebakkataState.wrongLetters.length);

  const handleSubmitWord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isMyTurn || tebakkataState.roundFinished) return;
    const clean = wordGuess.trim();
    if (clean.length < 2) return;
    onAction({ type: 'guess_word', word: clean });
    setWordGuess('');
  };

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-gradient-to-b from-[#111524] via-[#171d31] to-[#0b0e18] text-white">
      <GameOverlayChrome
        turnHint={
          tebakkataState.winnerSeat !== null
            ? tebakkataState.statusMessage
            : tebakkataState.roundFinished
              ? `Ronde ${tebakkataState.roundNumber}/${tebakkataState.maxRounds} selesai!`
              : isMyTurn
                ? 'Giliran Anda menebak huruf atau kata!'
                : `Giliran ${activePlayer?.displayName || `Pemain ${tebakkataState.currentSeat + 1}`}`
        }
        subInfo={`Ronde ${tebakkataState.roundNumber}/${tebakkataState.maxRounds} · Sisa salah: ${remainingMistakes}`}
        isMyTurn={isMyTurn}
        isFinished={tebakkataState.winnerSeat !== null}
        eventBanner={eventBanner}
      />

      <div className="flex flex-1 flex-col items-center justify-between gap-3 px-3 pb-3 pt-12 overflow-y-auto">
        {/* Skor Pemain */}
        <div
          className={`grid w-full max-w-3xl gap-2 ${
            tebakkataState.activeSeats.length === 2
              ? 'grid-cols-2'
              : tebakkataState.activeSeats.length === 3
                ? 'grid-cols-3'
                : 'grid-cols-2 sm:grid-cols-4'
          }`}
        >
          {tebakkataState.activeSeats.map((seat) => {
            const p = players.find((pl) => pl.seatIndex === seat);
            const score = tebakkataState.scores[seat] ?? 0;
            const isTurn = tebakkataState.currentSeat === seat && tebakkataState.winnerSeat === null;
            const isMe = seat === mySeat;
            return (
              <div
                key={seat}
                className={`flex items-center gap-2 rounded-2xl border px-3 py-2 ${
                  isTurn
                    ? 'border-emerald-400 bg-emerald-500/15 shadow-md'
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
                  </div>
                  <div className="font-mono-num text-[11px] font-bold text-amber-300">
                    {score} poin
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Kartu Clue & Kotak Huruf Rahasia */}
        <div className="flex w-full max-w-2xl flex-col items-center gap-3 rounded-[26px] border border-white/12 bg-white/[0.04] p-4 sm:p-5 text-center shadow-2xl">
          <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-bold">
            <span className="rounded-lg bg-sky-500/20 px-2.5 py-1 text-sky-300">
              {tebakkataState.category}
            </span>
            <span className="rounded-lg bg-white/10 px-2.5 py-1 font-mono-num text-white/80">
              {tebakkataState.secretLength} Huruf
            </span>
            <span
              className={`rounded-lg px-2.5 py-1 font-mono-num ${
                remainingMistakes <= 2
                  ? 'bg-rose-500/25 text-rose-300'
                  : 'bg-white/10 text-amber-300'
              }`}
            >
              Salah {tebakkataState.wrongLetters.length}/{tebakkataState.maxWrong}
            </span>
          </div>

          <div className="flex items-start justify-center gap-1.5 text-sm font-medium text-white/90 max-w-lg">
            <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>{tebakkataState.clue}</span>
          </div>

          {/* Baris Kotak Huruf */}
          <div className="my-1 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
            {tebakkataState.revealedMask.map((ch, idx) => (
              <div
                key={idx}
                className={`flex h-11 w-9 sm:h-13 sm:w-11 items-center justify-center rounded-xl border-b-4 font-display text-xl sm:text-2xl font-black transition-all ${
                  ch
                    ? 'border-emerald-400 bg-emerald-500/20 text-white shadow'
                    : 'border-white/25 bg-black/35 text-transparent'
                }`}
              >
                {ch || '_'}
              </div>
            ))}
          </div>

          <div className="text-xs text-white/75">{tebakkataState.statusMessage}</div>

          {(easyMode || manualTipOpen) && !tebakkataState.roundFinished && isMyTurn && recommendedVowel && (
            <div className="flex items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-200">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>
                Saran mudah: Coba buka huruf vokal <strong>{recommendedVowel}</strong> lebih dulu.
              </span>
            </div>
          )}

          {tebakkataState.roundFinished && tebakkataState.winnerSeat === null && (
            <button
              type="button"
              disabled={!isMyTurn}
              onClick={() => onAction({ type: 'next_round' })}
              className="ios-tap flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-400 px-5 text-xs font-extrabold text-black hover:bg-amber-300 disabled:opacity-50 transition-colors"
            >
              <span>Lanjut Ronde {tebakkataState.roundNumber + 1}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Keyboard A-Z & Input Tebak Langsung */}
        <div className="w-full max-w-2xl space-y-2.5">
          <div className="grid grid-cols-9 sm:grid-cols-13 gap-1.5">
            {ALPHABET.map((letter) => {
              const isCorrect = tebakkataState.guessedLetters.includes(letter);
              const isWrong = tebakkataState.wrongLetters.includes(letter);
              const disabled =
                !isMyTurn || tebakkataState.roundFinished || isCorrect || isWrong;

              return (
                <button
                  key={letter}
                  type="button"
                  disabled={disabled}
                  onClick={() => onAction({ type: 'guess_letter', letter })}
                  className={`flex min-h-[38px] items-center justify-center rounded-xl border text-xs font-extrabold transition-all ${
                    isCorrect
                      ? 'border-emerald-400 bg-emerald-500 text-black'
                      : isWrong
                        ? 'border-rose-500/30 bg-rose-950/40 text-rose-400/60 line-through'
                        : VOWELS.has(letter)
                          ? 'border-sky-400/35 bg-sky-500/15 text-sky-200 hover:bg-sky-500/30'
                          : 'border-white/15 bg-white/10 text-white hover:bg-white/20'
                  } disabled:cursor-default disabled:opacity-60`}
                >
                  {isCorrect ? (
                    <span className="flex items-center gap-0.5">
                      {letter}
                      <Check className="h-2.5 w-2.5" />
                    </span>
                  ) : (
                    letter
                  )}
                </button>
              );
            })}
          </div>

          <form
            onSubmit={handleSubmitWord}
            className="flex items-center gap-2 rounded-2xl border border-white/12 bg-[#161c2e] p-2"
          >
            <input
              type="text"
              value={wordGuess}
              disabled={!isMyTurn || tebakkataState.roundFinished}
              onChange={(e) => setWordGuess(e.target.value)}
              maxLength={24}
              placeholder="Tahu jawabannya? Ketik langsung satu kata utuh..."
              className="min-w-0 flex-1 rounded-xl bg-white/5 px-3 py-2 text-xs font-semibold text-white outline-none placeholder:text-white/40 focus:ring-2 focus:ring-amber-400 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!isMyTurn || tebakkataState.roundFinished || wordGuess.trim().length < 2}
              className="ios-tap flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-400 px-4 text-xs font-bold text-black hover:bg-amber-300 disabled:opacity-40 transition-colors"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Tebak Kata</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
