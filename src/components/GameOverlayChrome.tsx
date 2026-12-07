import React from 'react';
import { Camera, Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import { GameType } from '../../shared/gameTypes';
import { GAME_GUIDES } from '../games/gameGuides';

interface GameOverlayChromeProps {
  /** Teks petunjuk giliran singkat dan jelas untuk pemain */
  turnHint: string;
  /** Sub-info singkat (misal warna bidak atau skor) */
  subInfo?: string;
  /** Apakah giliran pemain lokal sekarang */
  isMyTurn: boolean;
  /** Notifikasi kejadian penting ("Skak!", "Bidak dimakan!", dll.) */
  eventBanner: string | null;
  /** Slot kontrol aksi di sisi KIRI papan (misal Geser Stik & Tembak Pool) */
  leftControls?: React.ReactNode;
  /** Slot kontrol transparan di sisi KANAN (misal rak bola masuk di Pool) */
  rightControls?: React.ReactNode;
  /** Slot tombol utama di bawah tengah (opsional, dibuat transparan agar tidak menutupi papan) */
  bottomControls?: React.ReactNode;
  /** Kontrol kamera 3D & Zoom +/- (aktif untuk Catur 3D dan Monopoly 3D) */
  cameraControls?: {
    isTopCamera: boolean;
    onZoomIn: () => void;
    onZoomOut: () => void;
    onResetView: () => void;
    onToggleTopCamera: () => void;
  };
}

/**
 * Kerangka HUD transparan untuk semua game 3D agar tidak menghalangi papan permainan.
 */
export const GameOverlayChrome: React.FC<GameOverlayChromeProps> = ({
  turnHint,
  subInfo,
  isMyTurn,
  eventBanner,
  leftControls,
  rightControls,
  bottomControls,
  cameraControls,
}) => {
  return (
    <>
      {/* Petunjuk giliran transparan di atas papan */}
      <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-1.5 w-[min(92%,460px)]">
        <div
          className={`flex flex-wrap items-center justify-center gap-2 rounded-xl border px-3 py-1 text-[11px] shadow-md text-center ${
            isMyTurn
              ? 'bg-emerald-950/55 border-emerald-400/35 text-emerald-100'
              : 'bg-black/45 border-white/15 text-white/95'
          }`}
        >
          <span className="font-bold">{turnHint}</span>
          {subInfo && (
            <span className="text-[10px] text-white/80 font-mono-num">· {subInfo}</span>
          )}
        </div>

        {eventBanner && (
          <div className="rounded-xl border border-amber-400/50 bg-amber-500/90 px-3.5 py-1 text-xs font-extrabold text-black shadow-xl">
            {eventBanner}
          </div>
        )}
      </div>

      {/* Sisi Kiri Layar (transparan) */}
      {leftControls && (
        <div className="pointer-events-auto absolute left-2 top-1/2 -translate-y-1/2 z-20">
          {leftControls}
        </div>
      )}

      {/* Sisi Kanan Layar (rak bola atau tombol kamera Zoom +/- & 3D untuk Catur/Monopoly) */}
      {(rightControls || cameraControls) && (
        <div className="pointer-events-auto absolute right-2 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-1.5">
          {rightControls}
          {cameraControls && (
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={cameraControls.onZoomIn}
                title="Perbesar (Zoom +)"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-white/15 bg-black/35 text-white/90 hover:bg-black/60 hover:border-amber-400 transition-colors"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={cameraControls.onZoomOut}
                title="Perkecil (Zoom -)"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-white/15 bg-black/35 text-white/90 hover:bg-black/60 hover:border-amber-400 transition-colors"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={cameraControls.onResetView}
                title="Reset kamera"
                className="flex min-h-[40px] min-w-[40px] flex-col items-center justify-center rounded-xl border border-white/15 bg-black/35 px-1.5 text-[9px] font-bold text-amber-300 hover:bg-black/60 hover:border-amber-400 transition-colors"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span>Pas</span>
              </button>
              <button
                type="button"
                onClick={cameraControls.onToggleTopCamera}
                title="Ganti sudut kamera 3D / Atas"
                className={`flex min-h-[40px] min-w-[40px] flex-col items-center justify-center rounded-xl border px-1.5 text-[9px] font-bold transition-colors ${
                  cameraControls.isTopCamera
                    ? 'border-amber-400/60 bg-amber-500/25 text-amber-200'
                    : 'border-white/15 bg-black/35 text-white/90 hover:bg-black/60'
                }`}
              >
                <Camera className="h-3.5 w-3.5" />
                <span>{cameraControls.isTopCamera ? '3D' : 'Atas'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Bawah Tengah (transparan agar papan terlihat jelas) */}
      {bottomControls && (
        <div className="pointer-events-auto absolute bottom-2 left-1/2 -translate-x-1/2 z-20 w-[min(94%,520px)]">
          {bottomControls}
        </div>
      )}
    </>
  );
};

interface HowToPlayModalProps {
  gameType: GameType;
  isOpen: boolean;
  isFirstTime?: boolean;
  onClose: () => void;
}

/**
 * Modal "Cara Main" berisi maksimal 5 poin singkat dan tutorial sekali saat pertama dibuka.
 */
export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({
  gameType,
  isOpen,
  isFirstTime = false,
  onClose,
}) => {
  if (!isOpen) return null;
  const guide = GAME_GUIDES[gameType];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4">
      <div className="surface-card w-full max-w-md rounded-t-[28px] sm:rounded-[26px] p-6 pb-8 sm:pb-6 shadow-2xl">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/25 sm:hidden" />
        <div className="text-xs font-semibold text-[var(--accent)]">
          {isFirstTime ? 'Panduan Pemula' : 'Cara Main'}
        </div>
        <h2 className="font-display mt-0.5 text-xl font-bold">{guide.title}</h2>

        <ol className="mt-4 divide-y divide-[var(--border-hairline)] rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs">
          {guide.rules.slice(0, 5).map((rule, idx) => (
            <li key={idx} className="flex items-start gap-3 px-4 py-3 leading-relaxed">
              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] font-mono-num text-[11px] font-bold text-[var(--accent-fg)]">
                {idx + 1}
              </span>
              <span className="text-[var(--text-primary)]">{rule}</span>
            </li>
          ))}
        </ol>

        <button
          type="button"
          onClick={onClose}
          className="ios-tap mt-5 min-h-[46px] w-full rounded-[14px] bg-[var(--accent)] py-3 text-sm font-bold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] transition-colors"
        >
          Mengerti, Mulai Main
        </button>
      </div>
    </div>
  );
};
