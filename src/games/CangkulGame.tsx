import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CangkulState, RemiCard, RemiSuit, RoomPlayer } from '../../shared/gameTypes';
import { GameOverlayChrome } from '../components/GameOverlayChrome';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { playCardSnap, playChime } from '../utils/soundFx';

interface CangkulGameProps {
  cangkulState: CangkulState;
  mySeat: number | null;
  players: RoomPlayer[];
  easyMode: boolean;
  hintSignal: number;
  onAction: (action: Record<string, unknown>) => void;
}

const SUIT_META: Record<RemiSuit, { symbol: string; name: string; color: string }> = {
  S: { symbol: '♠', name: 'Sekop', color: '#0f172a' },
  H: { symbol: '♥', name: 'Hati', color: '#dc2626' },
  D: { symbol: '♦', name: 'Wajik', color: '#dc2626' },
  C: { symbol: '♣', name: 'Keriting', color: '#0f172a' },
};

function formatRank(rank: number): string {
  if (rank === 14) return 'A';
  if (rank === 13) return 'K';
  if (rank === 12) return 'Q';
  if (rank === 11) return 'J';
  return String(rank);
}

const RemiCardView: React.FC<{
  card: RemiCard;
  size?: 'xs' | 'compact' | 'normal';
  playable?: boolean;
  dimmed?: boolean;
  hinted?: boolean;
  onClick?: () => void;
}> = ({ card, size = 'normal', playable = false, dimmed = false, hinted = false, onClick }) => {
  const meta = SUIT_META[card.suit];
  const rankStr = formatRank(card.rank);

  const sizeClass =
    size === 'xs'
      ? 'w-[40px] h-[58px] p-0.5 rounded-[6px]'
      : size === 'compact'
        ? 'w-[48px] h-[68px] p-1 rounded-[8px]'
        : 'w-[54px] sm:w-[60px] h-[78px] sm:h-[88px] p-1.5 rounded-[10px]';

  return (
    <button
      type="button"
      disabled={!onClick}
      onClick={onClick}
      className={`relative flex flex-col justify-between shrink-0 border bg-gradient-to-b from-white to-[#f5f3ec] shadow-md transition-all duration-150 ${sizeClass} ${
        hinted
          ? 'border-amber-400 ring-2 ring-amber-400 -translate-y-2 shadow-amber-500/35'
          : playable
            ? 'border-emerald-400 ring-2 ring-emerald-400/75 -translate-y-1 hover:-translate-y-2 cursor-pointer'
            : 'border-stone-300'
      } ${dimmed ? 'opacity-40 cursor-not-allowed' : ''}`}
      style={{ color: meta.color }}
    >
      <div className="flex flex-col items-start leading-none font-bold">
        <span className={size === 'xs' ? 'text-[10px]' : size === 'compact' ? 'text-[11px]' : 'text-xs sm:text-sm'}>
          {rankStr}
        </span>
        <span className={size === 'xs' ? 'text-[9px]' : size === 'compact' ? 'text-[10px]' : 'text-xs'}>
          {meta.symbol}
        </span>
      </div>
      <div
        className={`self-center leading-none ${
          size === 'xs' ? 'text-base' : size === 'compact' ? 'text-lg' : 'text-2xl sm:text-3xl'
        }`}
      >
        {meta.symbol}
      </div>
      <div className="flex flex-col items-end leading-none font-bold rotate-180">
        <span className={size === 'xs' ? 'text-[10px]' : size === 'compact' ? 'text-[11px]' : 'text-xs sm:text-sm'}>
          {rankStr}
        </span>
        <span className={size === 'xs' ? 'text-[9px]' : size === 'compact' ? 'text-[10px]' : 'text-xs'}>
          {meta.symbol}
        </span>
      </div>
    </button>
  );
};

export const CangkulGame: React.FC<CangkulGameProps> = ({
  cangkulState,
  mySeat,
  players,
  easyMode,
  hintSignal,
  onAction,
}) => {
  const [eventBanner, setEventBanner] = useState<string | null>(null);
  const [hintCardId, setHintCardId] = useState<string | null>(null);
  const prevTrickCountRef = useRef(cangkulState.trickCards.length);
  const prevDrawCountRef = useRef(cangkulState.drawPileCount);
  const prevWinRef = useRef(cangkulState.winnerSeat);

  const isMyTurn = mySeat !== null && cangkulState.currentSeat === mySeat && cangkulState.winnerSeat === null;
  const myHand = mySeat !== null ? cangkulState.hands[mySeat] || [] : [];

  const playableIds = useMemo(() => {
    const set = new Set<string>();
    for (const c of myHand) {
      if (cangkulState.leadSuit === null || c.suit === cangkulState.leadSuit) {
        set.add(c.id);
      }
    }
    return set;
  }, [myHand, cangkulState.leadSuit]);

  const hasMatchingCard = playableIds.size > 0;

  useEffect(() => {
    if (
      cangkulState.trickCards.length !== prevTrickCountRef.current ||
      cangkulState.drawPileCount !== prevDrawCountRef.current
    ) {
      playCardSnap();
      prevTrickCountRef.current = cangkulState.trickCards.length;
      prevDrawCountRef.current = cangkulState.drawPileCount;
    }
  }, [cangkulState.trickCards.length, cangkulState.drawPileCount]);

  useEffect(() => {
    if (cangkulState.winnerSeat !== null && prevWinRef.current === null) {
      playChime();
      setEventBanner('Kartu Habis — Pemenang Cangkul!');
    }
    prevWinRef.current = cangkulState.winnerSeat;
  }, [cangkulState.winnerSeat]);

  useEffect(() => {
    if (hintSignal === 0 || !isMyTurn) return;
    const valid = myHand.filter((c) => playableIds.has(c.id));
    if (valid.length > 0) {
      const maxOnTable = Math.max(0, ...cangkulState.trickCards.map((tc) => tc.card.rank));
      const beating = valid.find((c) => c.rank > maxOnTable);
      const best = beating || valid[0];
      setHintCardId(best.id);
      setEventBanner(`Saran: Mainkan ${formatRank(best.rank)}${SUIT_META[best.suit].symbol}`);
    } else if (cangkulState.drawPileCount > 0) {
      setEventBanner('Saran: Tekan Cangkul Kartu untuk menarik kartu.');
    } else {
      setEventBanner('Saran: Tumpukan habis, tekan Lewat.');
    }
    const tid = window.setTimeout(() => {
      setHintCardId(null);
      setEventBanner(null);
    }, 2400);
    return () => clearTimeout(tid);
  }, [hintSignal]); // eslint-disable-line react-hooks/exhaustive-deps

  const activePlayer = players.find((p) => p.seatIndex === cangkulState.currentSeat);
  const turnHint =
    cangkulState.winnerSeat !== null
      ? `Menang: ${players.find((p) => p.seatIndex === cangkulState.winnerSeat)?.displayName || `Pemain ${cangkulState.winnerSeat + 1}`}`
      : isMyTurn
        ? hasMatchingCard
          ? 'Giliran Anda Turunkan Kartu!'
          : cangkulState.drawPileCount > 0
            ? 'Tidak Cocok — Cangkul Kartu!'
            : 'Tumpukan Habis — Lewat'
        : `Giliran ${activePlayer?.displayName || `Pemain ${cangkulState.currentSeat + 1}`}`;

  const otherSeats = cangkulState.activeSeats.filter((s) => s !== mySeat);
  const playedHistory = cangkulState.playedHistory || [];
  const hasPot = (cangkulState.potAmount ?? 0) > 0;

  // Ukuran kartu tangan adaptif supaya berapapun jumlah kartu hasil mencangkul, SEMUA terlihat tanpa geser horizontal!
  const handSize: 'xs' | 'compact' | 'normal' =
    myHand.length >= 13 ? 'xs' : myHand.length >= 8 ? 'compact' : 'normal';

  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-y-auto bg-gradient-to-b from-[#17110d] via-[#0c1b14] to-[#08130e] p-2 sm:p-4">
      <GameOverlayChrome
        turnHint={turnHint}
        subInfo={`Putaran ${cangkulState.trickNumber} · ${cangkulState.activeSeats.length}/${cangkulState.maxSlots} Slot${hasPot ? ` · Pot ${cangkulState.potAmount?.toLocaleString('id-ID')}` : ''}`}
        isMyTurn={isMyTurn}
        isFinished={cangkulState.winnerSeat !== null}
        eventBanner={eventBanner}
      />

      {/* Kursi Lawan (Mendukung hingga 8 Slot Pemain dengan Grid Kompak) */}
      <div className="mt-9 sm:mt-10 grid grid-cols-2 sm:grid-cols-4 lg:flex lg:flex-wrap items-center justify-center gap-1.5 sm:gap-2 z-10">
        {otherSeats.map((seat) => {
          const pl = players.find((p) => p.seatIndex === seat);
          const count = cangkulState.handCounts[seat] ?? 0;
          const isCurrent = cangkulState.currentSeat === seat && cangkulState.winnerSeat === null;
          const hasPassed = cangkulState.passedSeatsInTrick.includes(seat);

          return (
            <div
              key={seat}
              className={`flex items-center justify-between gap-1.5 rounded-xl border px-2 py-1 backdrop-blur-sm transition-colors ${
                isCurrent
                  ? 'border-rose-400/80 bg-rose-950/60 shadow-lg'
                  : 'border-white/10 bg-black/45'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <PlayerAvatar
                  displayName={pl?.displayName || `P${seat + 1}`}
                  avatarColor={pl?.avatarColor}
                  avatarUrl={pl?.avatarUrl}
                  isBot={pl?.isBot}
                  highlightRing={isCurrent ? 'enemy' : 'none'}
                  size="xs"
                />
                <div className="min-w-0">
                  <div className="truncate max-w-[78px] text-[11px] font-bold text-white">
                    {pl?.displayName || `P${seat + 1}`}
                  </div>
                  <div className="font-mono-num text-[10px] text-amber-300 font-semibold">
                    {count} kartu{hasPassed ? ' · Lewat' : ''}
                  </div>
                </div>
              </div>
              <div className="flex items-center -space-x-1 shrink-0">
                {Array.from({ length: Math.min(4, count) }).map((_, idx) => (
                  <span
                    key={idx}
                    className="inline-block h-4 w-2.5 rounded-[2px] border border-white/60 bg-gradient-to-b from-rose-700 to-rose-950 shadow-sm"
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Meja Felt Tengah: Jenis Wajib, Kartu Putaran Ini & SEMUA Kartu yang Sudah Dikeluarkan Pemain */}
      <div className="relative my-1.5 flex-1 min-h-[160px] flex flex-col justify-between gap-2 rounded-[24px] border-[6px] border-[#4b2714] bg-gradient-to-br from-[#0e5735] via-[#0a4328] to-[#062d1b] shadow-[inset_0_0_40px_rgba(0,0,0,0.55),0_16px_40px_rgba(0,0,0,0.6)] p-2.5 sm:p-4 overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white">
          <div className="flex items-center gap-2">
            {cangkulState.leadSuit ? (
              <div className="flex items-center gap-1.5 rounded-xl bg-white/95 px-2.5 py-1 shadow">
                <span
                  className="text-base font-extrabold leading-none"
                  style={{ color: SUIT_META[cangkulState.leadSuit].color }}
                >
                  {SUIT_META[cangkulState.leadSuit].symbol}
                </span>
                <span className="text-[11px] font-extrabold text-slate-900">
                  Wajib {SUIT_META[cangkulState.leadSuit].name}
                </span>
              </div>
            ) : (
              <span className="text-emerald-200 font-semibold">
                Bebas melempar kartu pembuka
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 font-mono-num">
            {hasPot && (
              <span className="font-bold text-amber-300">
                Pot: {cangkulState.potAmount?.toLocaleString('id-ID')} Poin
              </span>
            )}
            <button
              type="button"
              disabled={!isMyTurn || hasMatchingCard || cangkulState.drawPileCount === 0}
              onClick={() => onAction({ type: 'draw' })}
              className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-bold transition-all ${
                isMyTurn && !hasMatchingCard && cangkulState.drawPileCount > 0
                  ? 'border-amber-300 bg-amber-400 text-black shadow-lg animate-pulse cursor-pointer'
                  : 'border-white/20 bg-black/30 text-amber-200'
              }`}
            >
              <span className="inline-block h-4 w-3 rounded-[2px] border border-white/70 bg-gradient-to-b from-rose-700 to-rose-950" />
              <span>Cangkul: {cangkulState.drawPileCount}</span>
            </button>
          </div>
        </div>

        {/* Kartu yang Sedang Turun pada Putaran Aktif */}
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-200/80 mb-1.5 text-center">
            Putaran Aktif ({cangkulState.trickCards.length} Kartu)
          </div>
          {cangkulState.trickCards.length === 0 ? (
            <div className="mx-auto max-w-md rounded-xl border border-dashed border-emerald-200/30 px-4 py-3 text-center text-xs text-emerald-100/85">
              {cangkulState.statusMessage}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {cangkulState.trickCards.map((entry) => {
                const pl = players.find((p) => p.seatIndex === entry.seat);
                return (
                  <div key={`${entry.seat}-${entry.card.id}`} className="flex flex-col items-center gap-1">
                    <RemiCardView card={entry.card} size="compact" />
                    <span className="max-w-[68px] truncate text-[10px] font-bold text-white/95">
                      {pl?.displayName || `P${entry.seat + 1}`}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Semua Kartu yang Sudah Pernah Dikeluarkan Pemain (Terlihat Semua di Meja) */}
        {playedHistory.length > 0 && (
          <div className="border-t border-white/15 pt-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-200/85 mb-1.5 text-center">
              Semua Kartu Dikeluarkan Pemain ({playedHistory.length})
            </div>
            <div className="flex flex-wrap items-center justify-center gap-1">
              {playedHistory.map((entry, idx) => {
                const pl = players.find((p) => p.seatIndex === entry.seat);
                return (
                  <div
                    key={`${entry.card.id}-${idx}`}
                    title={`${pl?.displayName || `Pemain ${entry.seat + 1}`}`}
                    className="flex flex-col items-center gap-0.5"
                  >
                    <RemiCardView card={entry.card} size="xs" />
                    <span className="max-w-[40px] truncate text-[9px] font-semibold text-white/75">
                      {pl?.displayName?.split(' ')[0] || `P${entry.seat + 1}`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Tombol Cangkul / Lewat + Tangan Kartu Remi Pemain (Wrap Multi-Baris agar Semua Terlihat) */}
      <div className="z-10 space-y-1.5 pb-1">
        {isMyTurn && !hasMatchingCard && (
          <div className="flex items-center justify-center">
            {cangkulState.drawPileCount > 0 ? (
              <button
                type="button"
                onClick={() => onAction({ type: 'draw' })}
                className="min-h-[44px] rounded-xl bg-amber-400 px-6 text-xs font-extrabold text-black shadow-lg hover:bg-amber-300 transition-transform active:scale-95 whitespace-nowrap"
              >
                Cangkul Kartu (+1) · Sisa {cangkulState.drawPileCount}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onAction({ type: 'pass' })}
                className="min-h-[44px] rounded-xl bg-rose-500 px-6 text-xs font-extrabold text-white shadow-lg hover:bg-rose-400 transition-transform active:scale-95 whitespace-nowrap"
              >
                Tumpukan Habis — Lewat Putaran
              </button>
            )}
          </div>
        )}

        <div className="text-center text-[10px] font-semibold text-white/75">
          Kartu di Tangan Anda ({myHand.length} kartu — terlihat semua)
        </div>
        <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5 py-1 px-1">
          {myHand.map((card) => {
            const canPlay = isMyTurn && playableIds.has(card.id);
            return (
              <RemiCardView
                key={card.id}
                card={card}
                size={handSize}
                playable={canPlay && easyMode}
                hinted={hintCardId === card.id}
                dimmed={isMyTurn && !canPlay}
                onClick={canPlay ? () => onAction({ type: 'play', cardId: card.id }) : undefined}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};
