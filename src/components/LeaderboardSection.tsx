import React, { useCallback, useEffect, useState } from 'react';
import { Clock, Coins, RefreshCw, Trophy } from 'lucide-react';
import { LeaderboardData } from '../../shared/gameTypes';
import { PlayerAvatar } from './PlayerAvatar';

interface LeaderboardSectionProps {
  refreshSignal: number;
  currentUserId?: string | null;
}

export function formatPlayDuration(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  if (sec < 60) return `${sec}d`;
  const hours = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const remSec = sec % 60;
  if (hours > 0) {
    return mins > 0 ? `${hours}j ${mins}m` : `${hours}j`;
  }
  return remSec > 0 ? `${mins}m ${remSec}d` : `${mins}m`;
}

export const LeaderboardSection: React.FC<LeaderboardSectionProps> = ({
  refreshSignal,
  currentUserId,
}) => {
  const [data, setData] = useState<LeaderboardData>({ topPlayTime: [], topPoints: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLeaderboard = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch('/api/leaderboard', { credentials: 'include' });
      if (!res.ok) {
        throw new Error('Gagal memuat papan peringkat.');
      }
      const json = (await res.json()) as LeaderboardData;
      setData({
        topPlayTime: Array.isArray(json.topPlayTime) ? json.topPlayTime : [],
        topPoints: Array.isArray(json.topPoints) ? json.topPoints : [],
      });
    } catch {
      setError('Tidak dapat memuat data papan peringkat.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLeaderboard();
  }, [loadLeaderboard, refreshSignal]);

  const maxPlaySec = Math.max(1, ...data.topPlayTime.map((e) => e.play_seconds || 0));
  const maxPoints = Math.max(1, ...data.topPoints.map((e) => e.points || 0));

  return (
    <section aria-label="Papan Peringkat Pemain" className="space-y-3 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight flex items-center gap-2">
            <Trophy className="h-5 w-5 text-[#ff9f0a] shrink-0" />
            <span>Papan Peringkat &amp; Bagan Pemain</span>
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Pemain dengan total waktu bermain terbanyak dan perolehan poin tertinggi.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setLoading(true);
            loadLeaderboard();
          }}
          className="ios-tap flex min-h-[40px] items-center gap-1.5 rounded-full surface-card px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-[var(--accent)] ${loading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {error ? (
        <div className="surface-card rounded-[20px] p-5 text-center text-xs text-[#ff453a]">
          {error}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {/* Bagan 1: Total Waktu Bermain Terbanyak */}
          <div className="surface-card rounded-[24px] p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
              <div className="flex items-center gap-2 min-w-0">
                <Clock className="h-4 w-4 text-[#30d158] shrink-0" />
                <h3 className="font-display text-sm sm:text-base font-bold truncate">
                  Waktu Main Terbanyak
                </h3>
              </div>
              <span className="font-mono-num text-[11px] font-medium text-[var(--text-secondary)] whitespace-nowrap shrink-0">
                {data.topPlayTime.length} Pemain
              </span>
            </div>

            {loading && data.topPlayTime.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--text-secondary)]">
                Memuat bagan waktu main...
              </div>
            ) : data.topPlayTime.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--text-secondary)]">
                Belum ada catatan waktu bermain. Mulai bertanding untuk masuk peringkat.
              </div>
            ) : (
              <div className="space-y-3">
                {data.topPlayTime.map((entry, idx) => {
                  const isMe = Boolean(currentUserId && entry.id === currentUserId);
                  const pct =
                    entry.play_seconds > 0
                      ? Math.max(8, Math.round((entry.play_seconds / maxPlaySec) * 100))
                      : 0;
                  return (
                    <div key={entry.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-6 text-center font-mono-num text-xs font-bold shrink-0 ${
                              idx === 0
                                ? 'text-[#ff9f0a]'
                                : idx === 1
                                  ? 'text-slate-300'
                                  : idx === 2
                                    ? 'text-amber-600'
                                    : 'text-[var(--text-secondary)]'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <PlayerAvatar
                            displayName={entry.display_name}
                            avatarColor={entry.avatar_color}
                            avatarUrl={entry.avatar_url}
                            size="xs"
                            highlightRing={isMe ? 'self' : 'none'}
                          />
                          <div className="min-w-0 truncate text-xs font-semibold">
                            <span>{entry.display_name}</span>
                            {isMe && (
                              <span className="text-[var(--accent)]"> · Anda</span>
                            )}
                          </div>
                        </div>

                        <span className="font-mono-num text-xs font-bold text-[#30d158] whitespace-nowrap shrink-0">
                          {formatPlayDuration(entry.play_seconds)}
                        </span>
                      </div>

                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#30d158] to-[#0a84ff]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bagan 2: Poin Terbanyak */}
          <div className="surface-card rounded-[24px] p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
              <div className="flex items-center gap-2 min-w-0">
                <Coins className="h-4 w-4 text-[#ff9f0a] shrink-0" />
                <h3 className="font-display text-sm sm:text-base font-bold truncate">
                  Poin Terbanyak
                </h3>
              </div>
              <span className="font-mono-num text-[11px] font-medium text-[var(--text-secondary)] whitespace-nowrap shrink-0">
                {data.topPoints.length} Pemain
              </span>
            </div>

            {loading && data.topPoints.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--text-secondary)]">
                Memuat bagan poin...
              </div>
            ) : data.topPoints.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--text-secondary)]">
                Belum ada data poin pemain.
              </div>
            ) : (
              <div className="space-y-3">
                {data.topPoints.map((entry, idx) => {
                  const isMe = Boolean(currentUserId && entry.id === currentUserId);
                  const pct =
                    entry.points > 0
                      ? Math.max(8, Math.round((entry.points / maxPoints) * 100))
                      : 0;
                  return (
                    <div key={entry.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-6 text-center font-mono-num text-xs font-bold shrink-0 ${
                              idx === 0
                                ? 'text-[#ff9f0a]'
                                : idx === 1
                                  ? 'text-slate-300'
                                  : idx === 2
                                    ? 'text-amber-600'
                                    : 'text-[var(--text-secondary)]'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <PlayerAvatar
                            displayName={entry.display_name}
                            avatarColor={entry.avatar_color}
                            avatarUrl={entry.avatar_url}
                            size="xs"
                            highlightRing={isMe ? 'self' : 'none'}
                          />
                          <div className="min-w-0 truncate text-xs font-semibold">
                            <span>{entry.display_name}</span>
                            {isMe && (
                              <span className="text-[var(--accent)]"> · Anda</span>
                            )}
                          </div>
                        </div>

                        <span className="font-mono-num text-xs font-bold text-[#ff9f0a] whitespace-nowrap shrink-0">
                          {entry.points.toLocaleString('id-ID')} Poin
                        </span>
                      </div>

                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#ff9f0a] to-[#ff453a]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
