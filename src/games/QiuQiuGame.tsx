import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DominoTile, QiuQiuState, RoomPlayer } from '../../shared/gameTypes';
import { GameOverlayChrome } from '../components/GameOverlayChrome';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { playChime, playDominoClack } from '../utils/soundFx';

interface QiuQiuGameProps {
  qiuqiuState: QiuQiuState;
  mySeat: number | null;
  players: RoomPlayer[];
  easyMode: boolean;
  hintSignal: number;
  onAction: (action: Record<string, unknown>) => void;
}

const PIP_LAYOUTS: Record<number, Array<[number, number]>> = {
  0: [],
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [26, 26],
    [74, 26],
    [26, 50],
    [74, 50],
    [26, 74],
    [74, 74],
  ],
};

const PIP_COLORS: Record<number, string> = {
  0: '#1e293b',
  1: '#dc2626',
  2: '#1d4ed8',
  3: '#15803d',
  4: '#b45309',
  5: '#7e22ce',
  6: '#0f172a',
};

const QiuTile: React.FC<{ tile: DominoTile; small?: boolean; hidden?: boolean }> = ({
  tile,
  small = false,
  hidden = false,
}) => {
  if (hidden || tile.a < 0) {
    return (
      <div
        className={`${
          small ? 'w-5 h-10 rounded-[4px]' : 'w-10 sm:w-12 h-20 sm:h-24 rounded-[8px]'
        } shrink-0 border border-amber-300/40 bg-gradient-to-b from-[#4a2617] to-[#231008] shadow-md flex items-center justify-center`}
      >
        <div className="h-2 w-2 rotate-45 border border-amber-300/60" />
      </div>
    );
  }

  const renderHalf = (val: number) => (
    <div className="relative flex-1 w-full">
      {(PIP_LAYOUTS[val] || []).map(([x, y], i) => (
        <span
          key={i}
          className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${
            small ? 'w-1 h-1' : 'w-2 h-2'
          }`}
          style={{ left: `${x}%`, top: `${y}%`, backgroundColor: PIP_COLORS[val] || '#0f172a' }}
        />
      ))}
    </div>
  );

  return (
    <div
      className={`${
        small ? 'w-6 h-12 rounded-[5px] p-0.5' : 'w-11 sm:w-12 h-21 sm:h-24 rounded-[8px] p-1'
      } shrink-0 flex flex-col border border-[#c8bea6] bg-gradient-to-b from-[#fffdf7] to-[#efe7d6] shadow-md`}
    >
      {renderHalf(tile.a)}
      <div className="h-[1.5px] w-[76%] mx-auto my-0.5 bg-[#9b8d74]/70 shrink-0" />
      {renderHalf(tile.b)}
    </div>
  );
};

export const QiuQiuGame: React.FC<QiuQiuGameProps> = ({
  qiuqiuState,
  mySeat,
  players,
  easyMode,
  hintSignal,
  onAction,
}) => {
  const [eventBanner, setEventBanner] = useState<string | null>(null);
  const prevPhaseRef = useRef(qiuqiuState.phase);
  const prevRoundRef = useRef(qiuqiuState.roundNumber);

  const myPlayerState = qiuqiuState.players.find((p) => p.seat === mySeat) || null;
  const isBettingPhase = qiuqiuState.phase === 'bet_3' || qiuqiuState.phase === 'bet_4';
  const isMyTurn =
    isBettingPhase &&
    mySeat !== null &&
    qiuqiuState.currentSeat === mySeat &&
    Boolean(myPlayerState && !myPlayerState.folded && !myPlayerState.allIn);

  useEffect(() => {
    if (qiuqiuState.phase !== prevPhaseRef.current || qiuqiuState.roundNumber !== prevRoundRef.current) {
      if (qiuqiuState.phase === 'showdown' || qiuqiuState.phase === 'finished') {
        playChime();
      } else {
        playDominoClack();
      }
      prevPhaseRef.current = qiuqiuState.phase;
      prevRoundRef.current = qiuqiuState.roundNumber;
    }
  }, [qiuqiuState.phase, qiuqiuState.roundNumber]);

  useEffect(() => {
    if (hintSignal === 0 || !isMyTurn || !myPlayerState?.evalResult) return;
    const ev = myPlayerState.evalResult;
    const toCall = Math.max(0, qiuqiuState.currentBet - myPlayerState.roundBet);
    let advice = 'Saran: Cek / Ikut aman untuk melihat kartu ke-4.';
    if (ev.category >= 3 || ev.pairA === 9) {
      advice = `Saran: Kartu Anda tinggi (${ev.categoryLabel}) — pertimbangkan Naik taruhan!`;
    } else if (toCall > myPlayerState.chips * 0.4 && ev.pairA < 6) {
      advice = 'Saran: Nilai rendah & taruhan besar — pertimbangkan Tutup Kartu (Fold).';
    }
    setEventBanner(advice);
    const tid = window.setTimeout(() => setEventBanner(null), 2600);
    return () => clearTimeout(tid);
  }, [hintSignal]); // eslint-disable-line react-hooks/exhaustive-deps

  const activePlayer = players.find((p) => p.seatIndex === qiuqiuState.currentSeat);
  const turnHint =
    qiuqiuState.phase === 'finished'
      ? `Juara Akhir: ${players.find((p) => p.seatIndex === qiuqiuState.winnerSeat)?.displayName || 'Pemenang'}`
      : qiuqiuState.phase === 'showdown'
        ? 'Semua Kartu Terbuka!'
        : isMyTurn
          ? 'Giliran Anda Pilih Taruhan!'
          : `Giliran ${activePlayer?.displayName || `Pemain ${qiuqiuState.currentSeat + 1}`}`;

  const toCall = myPlayerState ? Math.max(0, qiuqiuState.currentBet - myPlayerState.roundBet) : 0;

  const myOrderedHand = useMemo(() => {
    if (!myPlayerState) return { left: [] as DominoTile[], right: [] as DominoTile[] };
    const hand = myPlayerState.hand;
    if (hand.length === 4 && myPlayerState.evalResult) {
      const [a, b, c, d] = myPlayerState.evalResult.orderedIndices;
      return { left: [hand[a], hand[b]], right: [hand[c], hand[d]] };
    }
    if (hand.length === 3 && myPlayerState.evalResult) {
      const [a, b, rem] = myPlayerState.evalResult.orderedIndices;
      return { left: [hand[a], hand[b]], right: [hand[rem]] };
    }
    return { left: hand.slice(0, 2), right: hand.slice(2) };
  }, [myPlayerState]);

  const opponents = qiuqiuState.players.filter((p) => p.seat !== mySeat);
  const hasMatchPot = (qiuqiuState.potAmount ?? 0) > 0;
  const activeStep =
    qiuqiuState.phase === 'bet_3' ? 1 : qiuqiuState.phase === 'bet_4' ? 2 : 3;

  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-y-auto bg-gradient-to-b from-[#1a0f12] via-[#111917] to-[#08130e] p-2 sm:p-4">
      <GameOverlayChrome
        turnHint={turnHint}
        subInfo={`Ronde ${qiuqiuState.roundNumber}/${qiuqiuState.maxRounds}${hasMatchPot ? ` · Hadiah ${qiuqiuState.potAmount?.toLocaleString('id-ID')} Poin` : ''}`}
        isMyTurn={isMyTurn}
        isFinished={qiuqiuState.phase === 'finished'}
        eventBanner={eventBanner}
      />

      {/* Daftar Lawan yang Rapi & Jelas di Atas */}
      <div className="mt-9 sm:mt-10 grid grid-cols-2 sm:flex sm:flex-wrap items-stretch justify-center gap-2 z-10">
        {opponents.map((op) => {
          const pl = players.find((p) => p.seatIndex === op.seat);
          const isCurrent = isBettingPhase && qiuqiuState.currentSeat === op.seat;
          const isWinner = qiuqiuState.roundWinnerSeats.includes(op.seat);
          const reveal = qiuqiuState.phase === 'showdown' || qiuqiuState.phase === 'finished';

          const statusText = op.folded
            ? 'Tutup Kartu'
            : op.allIn
              ? 'All-In'
              : op.roundBet > 0
                ? `Pasang +${op.roundBet}`
                : op.actedThisPhase
                  ? 'Cek'
                  : 'Menunggu';

          return (
            <div
              key={op.seat}
              className={`flex items-center justify-between gap-2 rounded-2xl border px-2.5 py-2 backdrop-blur-sm transition-colors ${
                isWinner
                  ? 'border-amber-400 bg-amber-950/65 ring-1 ring-amber-400'
                  : isCurrent
                    ? 'border-rose-400/80 bg-rose-950/60'
                    : op.folded
                      ? 'border-white/5 bg-black/30 opacity-55'
                      : 'border-white/10 bg-black/45'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <PlayerAvatar
                  displayName={pl?.displayName || `P${op.seat + 1}`}
                  avatarColor={pl?.avatarColor}
                  avatarUrl={pl?.avatarUrl}
                  isBot={pl?.isBot}
                  highlightRing={isCurrent ? 'enemy' : 'none'}
                  size="xs"
                />
                <div className="min-w-0">
                  <div className="truncate max-w-[92px] text-xs font-bold text-white">
                    {pl?.displayName || `P${op.seat + 1}`}
                    {op.seat === qiuqiuState.dealerSeat ? ' (Bandar)' : ''}
                  </div>
                  <div className="font-mono-num text-[10px] text-amber-300 font-semibold">
                    {op.chips} Koin · <span className="text-white/80">{statusText}</span>
                  </div>
                  {reveal && !op.folded && op.evalResult && (
                    <div className="text-[11px] font-extrabold text-emerald-300 truncate">
                      {op.evalResult.categoryLabel}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-0.5 shrink-0">
                {op.hand.map((tile) => (
                  <QiuTile key={tile.id} tile={tile} small hidden={tile.a < 0} />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Meja Tengah Sederhana: Alur 3 Langkah + Pot Ronde + Hadiah Poin */}
      <div className="relative my-2 flex-1 min-h-[140px] flex flex-col items-center justify-center rounded-[32px] border-[6px] border-[#4b2714] bg-gradient-to-br from-[#0e5735] via-[#0a4328] to-[#062d1b] shadow-[inset_0_0_40px_rgba(0,0,0,0.55),0_16px_40px_rgba(0,0,0,0.6)] p-3 sm:p-4 text-center">
        {/* Penanda Alur Tahapan yang Mudah Dipahami */}
        <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-semibold mb-2">
          <span className={activeStep === 1 ? 'text-amber-300 font-extrabold underline underline-offset-4' : 'text-white/55'}>
            1. Taruhan (3 Kartu)
          </span>
          <span className="text-white/35">→</span>
          <span className={activeStep === 2 ? 'text-amber-300 font-extrabold underline underline-offset-4' : 'text-white/55'}>
            2. Kartu Ke-4 & Taruhan
          </span>
          <span className="text-white/35">→</span>
          <span className={activeStep === 3 ? 'text-amber-300 font-extrabold underline underline-offset-4' : 'text-white/55'}>
            3. Buka Kartu
          </span>
        </div>

        <div className="font-display text-2xl sm:text-3xl font-extrabold text-amber-300 font-mono-num drop-shadow">
          POT RONDE: {qiuqiuState.pot.toLocaleString('id-ID')} Koin
        </div>
        <div className="mt-0.5 font-mono-num text-xs text-emerald-200 font-semibold">
          Taruhan saat ini: {qiuqiuState.currentBet} Koin
          {hasMatchPot ? ` · Hadiah Meja: ${qiuqiuState.potAmount?.toLocaleString('id-ID')} Poin` : ''}
        </div>
        <p className="mt-1.5 max-w-md text-xs text-white/95 leading-relaxed">
          {qiuqiuState.statusMessage}
        </p>

        {qiuqiuState.phase === 'showdown' && (
          <button
            type="button"
            onClick={() => onAction({ type: 'next_round' })}
            className="mt-3 min-h-[44px] rounded-xl bg-amber-400 px-6 text-xs font-extrabold text-black shadow-lg hover:bg-amber-300 transition-transform active:scale-95"
          >
            Lanjut Ronde {qiuqiuState.roundNumber + 1} / {qiuqiuState.maxRounds}
          </button>
        )}
      </div>

      {/* Area Kartu Kita: Dikelompokkan Jelas Kiri + Kanan beserta Nilai Angka Belakangnya */}
      {myPlayerState && (
        <div className="z-10 space-y-2 pb-1">
          <div className="mx-auto max-w-xl rounded-2xl border border-white/15 bg-black/55 p-2.5 sm:p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10 text-xs">
              <div>
                <span className="text-white/75">Kartu Anda: </span>
                <strong className="text-emerald-300 text-sm">
                  {myPlayerState.evalResult?.categoryLabel || 'Menghitung...'}
                </strong>
              </div>
              <div className="font-mono-num font-bold text-amber-300">
                Koin Anda: {myPlayerState.chips.toLocaleString('id-ID')}
                {myPlayerState.folded && <span className="ml-2 text-rose-400">(Sudah Tutup)</span>}
              </div>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-2.5 sm:gap-4">
              {/* Pasangan Kiri */}
              <div className="flex flex-col items-center rounded-xl bg-white/5 p-2">
                <div className="text-[11px] font-bold text-emerald-300 mb-1.5">
                  Pasangan Kiri · Nilai {myPlayerState.evalResult?.pairA ?? '-'}
                </div>
                <div className="flex items-center justify-center gap-1.5">
                  {myOrderedHand.left.map((t) => (
                    <QiuTile key={t.id} tile={t} />
                  ))}
                </div>
              </div>

              {/* Pasangan Kanan */}
              <div className="flex flex-col items-center rounded-xl bg-white/5 p-2">
                <div className="text-[11px] font-bold text-amber-300 mb-1.5">
                  Pasangan Kanan · Nilai {myPlayerState.evalResult?.pairB ?? '-'}
                </div>
                <div className="flex items-center justify-center gap-1.5">
                  {myOrderedHand.right.map((t) => (
                    <QiuTile key={t.id} tile={t} />
                  ))}
                </div>
              </div>
            </div>

            {easyMode && (
              <div className="mt-1.5 text-center text-[11px] text-white/70">
                Cara hitung: jumlah titik tiap pasang diambil angka belakangnya (maksimal 9 · 9 QiuQiu).
              </div>
            )}
          </div>

          {isMyTurn && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => onAction({ type: 'check_call' })}
                className="min-h-[44px] rounded-xl bg-emerald-500 px-4 text-xs font-extrabold text-black shadow-lg hover:bg-emerald-400 whitespace-nowrap"
              >
                {toCall === 0 ? 'Cek (Gratis)' : `Ikut (+${Math.min(toCall, myPlayerState.chips)})`}
              </button>

              {myPlayerState.chips > toCall && (
                <button
                  type="button"
                  onClick={() => onAction({ type: 'raise', raiseAmount: qiuqiuState.minRaise })}
                  className="min-h-[44px] rounded-xl bg-amber-400 px-4 text-xs font-extrabold text-black shadow-lg hover:bg-amber-300 whitespace-nowrap"
                >
                  Naik +{qiuqiuState.minRaise} Koin
                </button>
              )}

              {myPlayerState.chips > 0 && (
                <button
                  type="button"
                  onClick={() => onAction({ type: 'all_in' })}
                  className="min-h-[44px] rounded-xl bg-sky-500 px-4 text-xs font-extrabold text-white shadow-lg hover:bg-sky-400 whitespace-nowrap"
                >
                  All-In ({myPlayerState.chips})
                </button>
              )}

              <button
                type="button"
                onClick={() => onAction({ type: 'fold' })}
                className="min-h-[44px] rounded-xl bg-rose-600 px-4 text-xs font-extrabold text-white shadow-lg hover:bg-rose-500 whitespace-nowrap"
              >
                Tutup Kartu (Fold)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
