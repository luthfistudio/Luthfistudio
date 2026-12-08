import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DominoTile, GapleState, RoomPlayer } from '../../shared/gameTypes';
import { GameOverlayChrome } from '../components/GameOverlayChrome';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { playChime, playDominoClack } from '../utils/soundFx';

interface GapleGameProps {
  gapleState: GapleState;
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

const DominoHalf: React.FC<{ value: number; size: 'xs' | 'compact' | 'normal' }> = ({
  value,
  size,
}) => {
  const dots = PIP_LAYOUTS[value] || [];
  const color = PIP_COLORS[value] || '#0f172a';
  const dotSize = size === 'xs' ? 'w-1 h-1' : size === 'compact' ? 'w-1.5 h-1.5' : 'w-2 h-2';

  return (
    <div className="relative flex-1 w-full h-full">
      {dots.map(([x, y], idx) => (
        <span
          key={idx}
          className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${dotSize}`}
          style={{
            left: `${x}%`,
            top: `${y}%`,
            backgroundColor: color,
          }}
        />
      ))}
    </div>
  );
};

const DominoTileView: React.FC<{
  a: number;
  b: number;
  orientation?: 'vertical' | 'horizontal';
  size?: 'xs' | 'compact' | 'normal';
  highlighted?: boolean;
  playable?: boolean;
  dimmed?: boolean;
  hinted?: boolean;
  onClick?: () => void;
}> = ({
  a,
  b,
  orientation = 'vertical',
  size = 'normal',
  highlighted = false,
  playable = false,
  dimmed = false,
  hinted = false,
  onClick,
}) => {
  const isHoriz = orientation === 'horizontal';
  const sizeClass =
    size === 'xs'
      ? isHoriz
        ? 'w-[42px] h-[22px] p-0.5 rounded-[5px]'
        : 'w-[22px] h-[42px] p-0.5 rounded-[5px]'
      : size === 'compact'
        ? isHoriz
          ? 'w-[50px] h-[26px] p-1 rounded-[7px]'
          : 'w-[26px] h-[50px] p-1 rounded-[7px]'
        : isHoriz
          ? 'w-[66px] h-[36px] p-1 rounded-[8px]'
          : 'w-[40px] sm:w-[46px] h-[76px] sm:h-[88px] p-1 rounded-[8px]';

  return (
    <button
      type="button"
      disabled={!onClick}
      onClick={onClick}
      className={`relative flex ${isHoriz ? 'flex-row' : 'flex-col'} ${sizeClass} shrink-0 border bg-gradient-to-b from-[#fffdf7] to-[#efe7d6] shadow-md transition-all duration-150 ${
        hinted
          ? 'border-amber-400 ring-2 ring-amber-400 -translate-y-1.5 shadow-amber-500/35'
          : highlighted
            ? 'border-amber-400 ring-2 ring-amber-300/95 shadow-lg scale-105'
            : playable
              ? 'border-emerald-400 ring-2 ring-emerald-400/75 -translate-y-1 hover:-translate-y-1.5 cursor-pointer'
              : 'border-[#c8bea6]'
      } ${dimmed ? 'opacity-45 cursor-not-allowed' : ''}`}
    >
      <DominoHalf value={a} size={size} />
      <div
        className={`shrink-0 bg-[#9b8d74]/70 ${
          isHoriz ? 'w-[1.5px] h-[76%] my-auto mx-0.5' : 'h-[1.5px] w-[76%] mx-auto my-0.5'
        }`}
      />
      <DominoHalf value={b} size={size} />
    </button>
  );
};

function getPlayableSides(tile: DominoTile, leftEnd: number | null, rightEnd: number | null): Array<'left' | 'right'> {
  if (leftEnd === null || rightEnd === null) return ['right'];
  const sides: Array<'left' | 'right'> = [];
  if (tile.a === leftEnd || tile.b === leftEnd) sides.push('left');
  if (tile.a === rightEnd || tile.b === rightEnd) sides.push('right');
  return sides;
}

export const GapleGame: React.FC<GapleGameProps> = ({
  gapleState,
  mySeat,
  players,
  easyMode,
  hintSignal,
  onAction,
}) => {
  const [selectedTileId, setSelectedTileId] = useState<number | null>(null);
  const [eventBanner, setEventBanner] = useState<string | null>(null);
  const [hintTileId, setHintTileId] = useState<number | null>(null);
  const prevChainLenRef = useRef(gapleState.chain.length);
  const prevWinRef = useRef(gapleState.winnerSeat);

  const isMyTurn = mySeat !== null && gapleState.currentSeat === mySeat && gapleState.winnerSeat === null;
  const myHand = mySeat !== null ? gapleState.hands[mySeat] || [] : [];

  const playableMap = useMemo(() => {
    const map = new Map<number, Array<'left' | 'right'>>();
    for (const t of myHand) {
      map.set(t.id, getPlayableSides(t, gapleState.leftEnd, gapleState.rightEnd));
    }
    return map;
  }, [myHand, gapleState.leftEnd, gapleState.rightEnd]);

  const hasAnyPlayable = useMemo(
    () => myHand.some((t) => (playableMap.get(t.id)?.length || 0) > 0),
    [myHand, playableMap]
  );

  useEffect(() => {
    if (gapleState.chain.length > prevChainLenRef.current) {
      playDominoClack();
    }
    prevChainLenRef.current = gapleState.chain.length;
  }, [gapleState.chain.length]);

  useEffect(() => {
    if (gapleState.winnerSeat !== null && prevWinRef.current === null) {
      playChime();
      setEventBanner(gapleState.winReason === 'gaple' ? 'GAPLE! Batu Habis!' : 'Meja Terkunci — Adu Biji!');
    }
    prevWinRef.current = gapleState.winnerSeat;
  }, [gapleState.winnerSeat, gapleState.winReason]);

  useEffect(() => {
    if (!isMyTurn) setSelectedTileId(null);
  }, [isMyTurn]);

  useEffect(() => {
    if (hintSignal === 0 || !isMyTurn) return;
    const candidates = myHand.filter((t) => (playableMap.get(t.id)?.length || 0) > 0);
    if (candidates.length > 0) {
      const best = [...candidates].sort((a, b) => b.a + b.b - (a.a + a.b))[0];
      setHintTileId(best.id);
      setEventBanner(`Saran: Pasang batu [${best.a}|${best.b}]`);
    } else if (gapleState.boneyardCount > 0) {
      setEventBanner('Saran: Tidak ada batu cocok — Ambil dari Tumpukan.');
    } else {
      setEventBanner('Saran: Tekan Lewat karena tumpukan habis.');
    }
    const tid = window.setTimeout(() => {
      setHintTileId(null);
      setEventBanner(null);
    }, 2400);
    return () => clearTimeout(tid);
  }, [hintSignal]); // eslint-disable-line react-hooks/exhaustive-deps

  const activePlayer = players.find((p) => p.seatIndex === gapleState.currentSeat);
  const turnHint =
    gapleState.winnerSeat !== null
      ? `Menang: ${players.find((p) => p.seatIndex === gapleState.winnerSeat)?.displayName || `Pemain ${gapleState.winnerSeat + 1}`}`
      : isMyTurn
        ? 'Giliran Anda Pasang Batu!'
        : `Giliran ${activePlayer?.displayName || `Pemain ${gapleState.currentSeat + 1}`}`;

  const opponents = useMemo(() => {
    return gapleState.activeSeats
      .filter((s) => s !== mySeat)
      .map((seat) => ({
        seat,
        player: players.find((p) => p.seatIndex === seat),
        count: gapleState.handCounts[seat] ?? 0,
        isCurrent: gapleState.currentSeat === seat && gapleState.winnerSeat === null,
      }));
  }, [gapleState.activeSeats, gapleState.handCounts, gapleState.currentSeat, gapleState.winnerSeat, mySeat, players]);

  const handleTileClick = (tile: DominoTile) => {
    if (!isMyTurn) return;
    const sides = playableMap.get(tile.id) || [];
    if (sides.length === 0) return;

    if (
      sides.length === 2 &&
      gapleState.chain.length > 0 &&
      gapleState.leftEnd !== gapleState.rightEnd
    ) {
      setSelectedTileId((prev) => (prev === tile.id ? null : tile.id));
      return;
    }

    setSelectedTileId(null);
    onAction({ type: 'play', tileId: tile.id, side: sides[0] });
  };

  const selectedTile = myHand.find((t) => t.id === selectedTileId) || null;
  const selectedSides = selectedTile ? playableMap.get(selectedTile.id) || [] : [];
  const chainTileSize: 'xs' | 'compact' = gapleState.chain.length > 14 ? 'xs' : 'compact';
  const handTileSize: 'compact' | 'normal' = myHand.length > 8 ? 'compact' : 'normal';
  const hasPot = (gapleState.potAmount ?? 0) > 0;

  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-b from-[#16100c] via-[#0c1b14] to-[#08130e] p-2 sm:p-4">
      <GameOverlayChrome
        turnHint={turnHint}
        subInfo={
          gapleState.leftEnd !== null
            ? `Ujung ${gapleState.leftEnd} · ${gapleState.rightEnd}${hasPot ? ` · Pot ${gapleState.potAmount?.toLocaleString('id-ID')}` : ''}`
            : `${gapleState.maxSlots} Pemain${hasPot ? ` · Pot ${gapleState.potAmount?.toLocaleString('id-ID')}` : ''}`
        }
        isMyTurn={isMyTurn}
        isFinished={gapleState.winnerSeat !== null}
        eventBanner={eventBanner}
      />

      {/* Kursi Lawan di Atas */}
      <div className="mt-9 sm:mt-10 flex flex-wrap items-center justify-center gap-2 sm:gap-3 z-10">
        {opponents.map((opp) => (
          <div
            key={opp.seat}
            className={`flex items-center gap-2 rounded-2xl border px-2.5 py-1.5 backdrop-blur-sm transition-colors ${
              opp.isCurrent
                ? 'border-rose-400/80 bg-rose-950/60 shadow-lg shadow-rose-950/40'
                : 'border-white/10 bg-black/45'
            }`}
          >
            <PlayerAvatar
              displayName={opp.player?.displayName || `Pemain ${opp.seat + 1}`}
              avatarColor={opp.player?.avatarColor}
              avatarUrl={opp.player?.avatarUrl}
              isBot={opp.player?.isBot}
              highlightRing={opp.isCurrent ? 'enemy' : 'none'}
              size="xs"
            />
            <div className="min-w-0">
              <div className="truncate max-w-[92px] text-[11px] font-bold text-white">
                {opp.player?.displayName || `Pemain ${opp.seat + 1}`}
              </div>
              <div className="flex items-center gap-1">
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: Math.min(7, opp.count) }).map((_, i) => (
                    <span
                      key={i}
                      className="inline-block h-3 w-1.5 rounded-[1px] border border-amber-200/40 bg-gradient-to-b from-[#3d2518] to-[#23140c]"
                    />
                  ))}
                </div>
                <span className="font-mono-num text-[10px] font-bold text-amber-300 ml-0.5">
                  {opp.count} batu
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Meja Kayu Mahoni & Karpet Beludru Zamrud — Semua Batu yang Dikeluarkan Terlihat Sekaligus */}
      <div className="relative my-1.5 flex-1 min-h-[155px] flex flex-col justify-between rounded-[24px] border-[6px] border-[#4b2714] bg-gradient-to-br from-[#0e5735] via-[#0a4328] to-[#062d1b] shadow-[inset_0_0_40px_rgba(0,0,0,0.55),0_16px_40px_rgba(0,0,0,0.6)] p-2.5 sm:p-4 overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/90 pb-1.5 border-b border-white/10">
          <div className="flex items-center gap-2 font-mono-num">
            {gapleState.leftEnd !== null ? (
              <>
                <span className="text-emerald-200">
                  Ujung Kiri: <strong className="text-amber-300 text-sm">{gapleState.leftEnd}</strong>
                </span>
                <span className="text-white/35">·</span>
                <span className="text-emerald-200">
                  Ujung Kanan: <strong className="text-emerald-300 text-sm">{gapleState.rightEnd}</strong>
                </span>
                <span className="text-white/35">·</span>
                <span className="text-white/80 text-[11px]">{gapleState.chain.length}/28 batu keluar</span>
              </>
            ) : (
              <span className="text-emerald-200/90">Meja kosong — turunkan batu pertama</span>
            )}
          </div>

          <div className="flex items-center gap-3 font-mono-num text-xs">
            {hasPot && (
              <span className="font-bold text-amber-300">
                Pot: {gapleState.potAmount?.toLocaleString('id-ID')} Poin
              </span>
            )}
            {gapleState.maxSlots === 2 && (
              <span className="font-bold text-emerald-200">
                Tumpukan: {gapleState.boneyardCount}
              </span>
            )}
          </div>
        </div>

        {/* Rantai Batu Domino Mengalir Multi-Baris agar Semua Batu Keluar Terlihat Penuh */}
        <div className="flex-1 flex items-center justify-center py-2">
          {gapleState.chain.length === 0 ? (
            <div className="mx-auto rounded-2xl border border-dashed border-emerald-200/35 px-6 py-5 text-center text-xs text-emerald-100/80">
              {isMyTurn ? 'Pilih salah satu batu domino Anda di bawah untuk memulai!' : 'Menunggu pemain pertama menurunkan batu...'}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5 max-w-full">
              {selectedTile && selectedSides.includes('left') ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTileId(null);
                    onAction({ type: 'play', tileId: selectedTile.id, side: 'left' });
                  }}
                  className="flex h-10 min-w-[56px] shrink-0 flex-col items-center justify-center rounded-xl border-2 border-dashed border-amber-300 bg-amber-400/25 px-2 text-[10px] font-extrabold text-amber-200 hover:bg-amber-400/40"
                >
                  <span>← Kiri [{gapleState.leftEnd}]</span>
                </button>
              ) : (
                <span className="font-mono-num text-[10px] font-extrabold text-amber-300 px-1">
                  KIRI [{gapleState.leftEnd}] →
                </span>
              )}

              {gapleState.chain.map((tile) => (
                <DominoTileView
                  key={tile.id}
                  a={tile.left}
                  b={tile.right}
                  orientation={tile.isDouble ? 'vertical' : 'horizontal'}
                  size={chainTileSize}
                  highlighted={tile.id === gapleState.lastPlayedTileId}
                />
              ))}

              {selectedTile && selectedSides.includes('right') ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTileId(null);
                    onAction({ type: 'play', tileId: selectedTile.id, side: 'right' });
                  }}
                  className="flex h-10 min-w-[56px] shrink-0 flex-col items-center justify-center rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-400/25 px-2 text-[10px] font-extrabold text-emerald-200 hover:bg-emerald-400/40"
                >
                  <span>Kanan [{gapleState.rightEnd}] →</span>
                </button>
              ) : (
                <span className="font-mono-num text-[10px] font-extrabold text-emerald-300 px-1">
                  ← KANAN [{gapleState.rightEnd}]
                </span>
              )}
            </div>
          )}
        </div>

        {/* Ringkasan adu biji saat game selesai */}
        {gapleState.winnerSeat !== null && (
          <div className="mt-1 flex flex-wrap items-center justify-center gap-3 border-t border-white/15 pt-1.5 text-xs text-white">
            {gapleState.activeSeats.map((s) => {
              const pl = players.find((p) => p.seatIndex === s);
              const pts = gapleState.scores[s] ?? 0;
              return (
                <div key={s} className="font-mono-num">
                  <span className={s === gapleState.winnerSeat ? 'font-bold text-amber-300' : 'text-white/80'}>
                    {pl?.displayName || `P${s + 1}`}: {pts} titik
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bar Pilih Sisi atau Ambil Batu / Lewat + Tangan Pemain (Wrap agar semua batu terlihat) */}
      <div className="z-10 space-y-1.5 pb-1">
        {isMyTurn && selectedTile && selectedSides.length === 2 && gapleState.leftEnd !== gapleState.rightEnd && (
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedTileId(null);
                onAction({ type: 'play', tileId: selectedTile.id, side: 'left' });
              }}
              className="min-h-[42px] rounded-xl bg-amber-400 px-4 text-xs font-extrabold text-black shadow-lg hover:bg-amber-300 whitespace-nowrap"
            >
              Pasang ke Kiri ({gapleState.leftEnd})
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedTileId(null);
                onAction({ type: 'play', tileId: selectedTile.id, side: 'right' });
              }}
              className="min-h-[42px] rounded-xl bg-emerald-400 px-4 text-xs font-extrabold text-black shadow-lg hover:bg-emerald-300 whitespace-nowrap"
            >
              Pasang ke Kanan ({gapleState.rightEnd})
            </button>
          </div>
        )}

        {isMyTurn && !hasAnyPlayable && (
          <div className="flex items-center justify-center">
            {gapleState.boneyardCount > 0 ? (
              <button
                type="button"
                onClick={() => {
                  playDominoClack();
                  onAction({ type: 'draw' });
                }}
                className="min-h-[44px] rounded-xl bg-amber-400 px-5 text-xs font-extrabold text-black shadow-lg hover:bg-amber-300 transition-transform active:scale-95 whitespace-nowrap"
              >
                Ambil Batu dari Tumpukan ({gapleState.boneyardCount})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onAction({ type: 'pass' })}
                className="min-h-[44px] rounded-xl bg-rose-500 px-5 text-xs font-extrabold text-white shadow-lg hover:bg-rose-400 transition-transform active:scale-95 whitespace-nowrap"
              >
                Tidak Ada Cocok — Lewat Giliran
              </button>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 py-1 px-1">
          {myHand.map((tile) => {
            const sides = playableMap.get(tile.id) || [];
            const canPlay = isMyTurn && sides.length > 0;
            return (
              <DominoTileView
                key={tile.id}
                a={tile.a}
                b={tile.b}
                orientation="vertical"
                size={handTileSize}
                playable={canPlay && easyMode}
                highlighted={selectedTileId === tile.id}
                hinted={hintTileId === tile.id}
                dimmed={isMyTurn && !canPlay}
                onClick={canPlay ? () => handleTileClick(tile) : undefined}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};
