import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Lightbulb, Send } from 'lucide-react';
import { RoomPlayer, TtsClueItem, TtsState } from '../../shared/gameTypes';
import { GameOverlayChrome } from '../components/GameOverlayChrome';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { playChime, playWoodTap } from '../utils/soundFx';

interface TtsGameProps {
  ttsState: TtsState;
  mySeat: number | null;
  players: RoomPlayer[];
  easyMode: boolean;
  hintSignal: number;
  onAction: (action: Record<string, unknown>) => void;
}

function getCellsForClue(clue: TtsClueItem): Set<string> {
  const cells = new Set<string>();
  for (let i = 0; i < clue.length; i++) {
    const r = clue.direction === 'across' ? clue.row : clue.row + i;
    const c = clue.direction === 'across' ? clue.col + i : clue.col;
    cells.add(`${r},${c}`);
  }
  return cells;
}

export const TtsGame: React.FC<TtsGameProps> = ({
  ttsState,
  mySeat,
  players,
  easyMode,
  hintSignal,
  onAction,
}) => {
  const [selectedClueId, setSelectedClueId] = useState<string>(
    () => ttsState.clues.find((c) => !c.solved)?.id || ttsState.clues[0]?.id || ''
  );
  const [selectedCell, setSelectedCell] = useState<{ row: number; col: number } | null>(null);
  const [answerInput, setAnswerInput] = useState('');
  const [clueTab, setClueTab] = useState<'across' | 'down'>('across');
  const [eventBanner, setEventBanner] = useState<string | null>(null);

  const isMyTurn =
    mySeat !== null && ttsState.currentSeat === mySeat && ttsState.winnerSeat === null;

  const selectedClue = useMemo(
    () =>
      ttsState.clues.find((c) => c.id === selectedClueId) ||
      ttsState.clues.find((c) => !c.solved) ||
      ttsState.clues[0] ||
      null,
    [ttsState.clues, selectedClueId]
  );

  useEffect(() => {
    if (selectedClue && selectedClue.solved) {
      const nextUnsolved = ttsState.clues.find((c) => !c.solved);
      if (nextUnsolved) {
        setSelectedClueId(nextUnsolved.id);
        setClueTab(nextUnsolved.direction);
      }
    }
  }, [ttsState.clues, selectedClue]);

  useEffect(() => {
    if (hintSignal > 0 && isMyTurn) {
      onAction({ type: 'reveal_hint_cell', clueId: selectedClue?.id });
    }
  }, [hintSignal]);

  useEffect(() => {
    if (ttsState.winnerSeat !== null) {
      playChime();
      setEventBanner(`TTS Selesai! Juara Pemain ${ttsState.winnerSeat + 1}!`);
    } else {
      playWoodTap();
    }
  }, [ttsState.winnerSeat, Object.keys(ttsState.filledGrid).length]);

  const highlightedCells = useMemo(
    () => (selectedClue ? getCellsForClue(selectedClue) : new Set<string>()),
    [selectedClue]
  );

  const handleCellClick = (r: number, c: number) => {
    setSelectedCell({ row: r, col: c });
    const matching = ttsState.clues.filter((cl) => getCellsForClue(cl).has(`${r},${c}`));
    if (matching.length === 0) return;

    const another = matching.find((m) => m.id !== selectedClueId);
    const chosen =
      matching.length > 1 && another && matching.some((m) => m.id === selectedClueId)
        ? another
        : matching.find((m) => !m.solved) || matching[0];

    setSelectedClueId(chosen.id);
    setClueTab(chosen.direction);
  };

  const handleAnswerClue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isMyTurn || !selectedClue || selectedClue.solved) return;
    const clean = answerInput.trim();
    if (!clean) return;
    onAction({ type: 'answer_clue', clueId: selectedClue.id, answer: clean });
    setAnswerInput('');
  };

  const acrossClues = useMemo(
    () => ttsState.clues.filter((c) => c.direction === 'across'),
    [ttsState.clues]
  );
  const downClues = useMemo(
    () => ttsState.clues.filter((c) => c.direction === 'down'),
    [ttsState.clues]
  );
  const solvedCount = ttsState.clues.filter((c) => c.solved).length;
  const activePlayer = players.find((p) => p.seatIndex === ttsState.currentSeat);

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-gradient-to-b from-[#0e141f] via-[#131d2d] to-[#080d14] text-white">
      <GameOverlayChrome
        turnHint={
          ttsState.winnerSeat !== null
            ? ttsState.statusMessage
            : isMyTurn
              ? `Giliran Anda! Isi soal TTS`
              : `Giliran ${activePlayer?.displayName || `Pemain ${ttsState.currentSeat + 1}`}`
        }
        subInfo={`${ttsState.puzzleTitle} · ${solvedCount}/${ttsState.clues.length} soal`}
        isMyTurn={isMyTurn}
        isFinished={ttsState.winnerSeat !== null}
        eventBanner={eventBanner}
      />

      <div className="flex flex-1 flex-col items-center gap-2.5 px-3 pb-3 pt-12 overflow-y-auto">
        {/* Skor Pemain */}
        <div
          className={`grid w-full max-w-4xl gap-2 shrink-0 ${
            ttsState.activeSeats.length === 2
              ? 'grid-cols-2'
              : ttsState.activeSeats.length === 3
                ? 'grid-cols-3'
                : 'grid-cols-2 sm:grid-cols-4'
          }`}
        >
          {ttsState.activeSeats.map((seat) => {
            const p = players.find((pl) => pl.seatIndex === seat);
            const score = ttsState.scores[seat] ?? 0;
            const isTurn = ttsState.currentSeat === seat && ttsState.winnerSeat === null;
            const isMe = seat === mySeat;
            return (
              <div
                key={seat}
                className={`flex items-center gap-2 rounded-2xl border px-3 py-1.5 ${
                  isTurn
                    ? 'border-emerald-400 bg-emerald-500/15'
                    : 'border-white/10 bg-white/5'
                }`}
              >
                <PlayerAvatar
                  displayName={p?.displayName || `P${seat + 1}`}
                  avatarColor={p?.avatarColor || '#0a84ff'}
                  avatarUrl={p?.avatarUrl}
                  isBot={p?.isBot}
                  highlightRing={isMe ? 'self' : isTurn ? 'enemy' : 'none'}
                  size="xs"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[11px] font-bold">
                    {p?.displayName || `Pemain ${seat + 1}`}
                  </div>
                  <div className="font-mono-num text-[10px] font-bold text-amber-300">
                    {score} poin
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Grid Papan TTS + Daftar Soal */}
        <div className="grid w-full max-w-4xl flex-1 grid-cols-1 lg:grid-cols-12 gap-3 min-h-0">
          {/* Papan Silang 9x9 */}
          <div className="lg:col-span-6 flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] p-2.5">
            <div
              className="grid gap-1 w-full max-w-[360px] aspect-square"
              style={{ gridTemplateColumns: `repeat(${ttsState.cols}, minmax(0, 1fr))` }}
            >
              {ttsState.layout.map((rowStr, r) =>
                rowStr.split('').map((cell, c) => {
                  const key = `${r},${c}`;
                  if (cell === '#') {
                    return (
                      <div
                        key={key}
                        className="rounded-md bg-[#090c12] border border-white/5"
                      />
                    );
                  }
                  const num = ttsState.numbers[key];
                  const val = ttsState.filledGrid[key] || '';
                  const isHighlighted = highlightedCells.has(key);
                  const isFocused = selectedCell?.row === r && selectedCell?.col === c;

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleCellClick(r, c)}
                      className={`relative flex items-center justify-center rounded-md border font-display text-sm sm:text-base font-black transition-all ${
                        isFocused
                          ? 'border-amber-400 bg-amber-300 text-black ring-2 ring-amber-400'
                          : isHighlighted
                            ? 'border-sky-400 bg-sky-100 text-slate-900'
                            : val
                              ? 'border-emerald-300 bg-white text-slate-900'
                              : 'border-slate-300 bg-[#f5f2eb] text-slate-900 hover:bg-amber-50'
                      }`}
                    >
                      {num && (
                        <span className="absolute left-0.5 top-0 font-mono-num text-[8px] sm:text-[9px] font-bold leading-none text-slate-600">
                          {num}
                        </span>
                      )}
                      <span>{val}</span>
                    </button>
                  );
                })
              )}
            </div>
            <div className="mt-2 text-center text-[11px] text-white/75">{ttsState.statusMessage}</div>
          </div>

          {/* Panel Soal & Jawaban */}
          <div className="lg:col-span-6 flex flex-col gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-3 min-h-[240px]">
            {selectedClue && (
              <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-amber-300">
                    {selectedClue.number}{' '}
                    {selectedClue.direction === 'across' ? 'Mendatar' : 'Menurun'} (
                    {selectedClue.length} huruf)
                  </span>
                  {easyMode && !selectedClue.solved && isMyTurn && (
                    <button
                      type="button"
                      onClick={() =>
                        onAction({ type: 'reveal_hint_cell', clueId: selectedClue.id })
                      }
                      className="flex items-center gap-1 rounded-lg bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-200 hover:bg-amber-400/35"
                    >
                      <Lightbulb className="h-3 w-3" />
                      Buka 1 Huruf
                    </button>
                  )}
                </div>
                <div className="text-xs leading-relaxed text-white">{selectedClue.clue}</div>
                <form onSubmit={handleAnswerClue} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={answerInput}
                    disabled={!isMyTurn || selectedClue.solved}
                    onChange={(e) => setAnswerInput(e.target.value)}
                    maxLength={selectedClue.length + 2}
                    placeholder={
                      selectedClue.solved
                        ? 'Soal ini sudah terpecahkan'
                        : `Ketik jawaban (${selectedClue.length} huruf)...`
                    }
                    className="min-w-0 flex-1 rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs font-bold uppercase text-white outline-none placeholder:normal-case placeholder:font-normal placeholder:text-white/40 focus:border-amber-400 disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={!isMyTurn || selectedClue.solved || answerInput.trim().length === 0}
                    className="ios-tap flex min-h-[38px] items-center gap-1 rounded-xl bg-emerald-500 px-3.5 text-xs font-bold text-black hover:bg-emerald-400 disabled:opacity-40"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Jawab
                  </button>
                </form>
              </div>
            )}

            {/* Tab Mendatar / Menurun */}
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-black/35 p-1 text-xs">
              <button
                type="button"
                onClick={() => setClueTab('across')}
                className={`min-h-[32px] rounded-lg font-bold transition-colors ${
                  clueTab === 'across' ? 'bg-sky-500 text-black' : 'text-white/75'
                }`}
              >
                Mendatar ({acrossClues.filter((c) => c.solved).length}/{acrossClues.length})
              </button>
              <button
                type="button"
                onClick={() => setClueTab('down')}
                className={`min-h-[32px] rounded-lg font-bold transition-colors ${
                  clueTab === 'down' ? 'bg-sky-500 text-black' : 'text-white/75'
                }`}
              >
                Menurun ({downClues.filter((c) => c.solved).length}/{downClues.length})
              </button>
            </div>

            <div className="flex-1 space-y-1.5 overflow-y-auto pr-1 max-h-56">
              {(clueTab === 'across' ? acrossClues : downClues).map((c) => {
                const active = c.id === selectedClue?.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelectedClueId(c.id);
                      setSelectedCell({ row: c.row, col: c.col });
                    }}
                    className={`flex w-full items-start justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                      c.solved
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                        : active
                          ? 'border-amber-400 bg-amber-500/15 text-white'
                          : 'border-white/10 bg-black/25 text-white/85 hover:border-white/25'
                    }`}
                  >
                    <div>
                      <span className="font-mono-num font-bold text-amber-300">{c.number}. </span>
                      <span>{c.clue}</span>
                      <span className="ml-1 font-mono-num text-[10px] text-white/50">
                        ({c.length})
                      </span>
                    </div>
                    {c.solved && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
