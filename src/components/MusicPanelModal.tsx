import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Link2,
  ListMusic,
  Music,
  Play,
  Plus,
  Search,
  SkipForward,
  ThumbsUp,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { MusicTrackItem, PublicUserInfo } from '../../shared/gameTypes';
import {
  getMusicPlayerState,
  resumeMusicPlayback,
  seekMusicTo,
  setMusicVolume,
  setPlaylistTracks,
  subscribeMusicChange,
} from '../utils/soundFx';

function formatMusicTime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '00:00';
  const sec = Math.floor(totalSeconds);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

interface MusicPanelModalProps {
  isOpen: boolean;
  user: PublicUserInfo | null;
  authToken: string | null;
  musicOn: boolean;
  onToggleMusic: () => void;
  onRequestTrack: (trackId: string) => void;
  onVoteSkip: () => void;
  onOwnerSelectTrack?: (trackId?: string) => void;
  onRequireLogin?: () => void;
  onClose: () => void;
}

export const MusicPanelModal: React.FC<MusicPanelModalProps> = ({
  isOpen,
  user,
  authToken,
  musicOn,
  onToggleMusic,
  onRequestTrack,
  onVoteSkip,
  onOwnerSelectTrack,
  onRequireLogin,
  onClose,
}) => {
  const [playerState, setPlayerState] = useState(() => getMusicPlayerState());
  const [search, setSearch] = useState('');
  const [requestedFeedbackId, setRequestedFeedbackId] = useState<string | null>(null);
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [youtubeTitle, setYoutubeTitle] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setPlayerState(getMusicPlayerState());
    return subscribeMusicChange(() => {
      setPlayerState(getMusicPlayerState());
    });
  }, []);

  const { tracks, currentTrack, syncState } = playerState;
  const isOwner = user?.role === 'owner';

  const filteredTracks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tracks;
    return tracks.filter((t) => t.title.toLowerCase().includes(q));
  }, [tracks, search]);

  if (!isOpen) return null;

  const hasVotedSkip = Boolean(user && syncState.skipVotes.includes(user.id));
  const skipPct =
    syncState.skipThreshold > 0
      ? Math.min(100, Math.round((syncState.skipVotes.length / syncState.skipThreshold) * 100))
      : 0;

  const handleRequest = (trackId: string) => {
    if (!user) {
      onRequireLogin?.();
      return;
    }
    onRequestTrack(trackId);
    setRequestedFeedbackId(trackId);
    window.setTimeout(() => {
      setRequestedFeedbackId((cur) => (cur === trackId ? null : cur));
    }, 1400);
  };

  const handleYoutubeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireLogin?.();
      return;
    }
    const cleanUrl = youtubeUrl.trim();
    if (!cleanUrl) return;
    setUploading(true);
    setUploadError(null);
    setUploadStatus('Mengambil lagu dari link YouTube & menyimpan permanen...');

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch('/api/music/youtube', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          url: cleanUrl,
          title: youtubeTitle.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setUploadError(data.error || 'Gagal mengimpor link YouTube.');
        setUploadStatus(null);
        return;
      }
      if (Array.isArray(data.tracks)) {
        setPlaylistTracks(data.tracks as MusicTrackItem[]);
      }
      setYoutubeUrl('');
      setYoutubeTitle('');
      setUploadStatus(
        data.downloaded
          ? `"${data.track?.title || 'Lagu'}" berhasil didownload & tersimpan permanen di server!`
          : `"${data.track?.title || 'Lagu YouTube'}" ditambahkan & diputar lewat stream YouTube.`
      );
    } catch {
      setUploadError('Koneksi gagal saat menyimpan link YouTube.');
      setUploadStatus(null);
    } finally {
      setUploading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    e.target.value = '';

    if (!user) {
      onRequireLogin?.();
      return;
    }

    setUploading(true);
    setUploadError(null);
    setUploadStatus(null);

    let successCount = 0;
    const failed: string[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setUploadStatus(`Mengunggah lagu ${i + 1} dari ${files.length}: ${file.name}`);
      try {
        const cleanTitle = file.name.replace(/\.[^.]+$/, '').trim() || file.name;
        const headers: Record<string, string> = {
          'Content-Type': file.type && file.type.length > 0 ? file.type : 'application/octet-stream',
          'X-Requested-With': 'XMLHttpRequest',
          'X-Audio-Filename': encodeURIComponent(file.name),
          'X-Audio-Title': encodeURIComponent(cleanTitle),
        };
        if (authToken) headers.Authorization = `Bearer ${authToken}`;

        const res = await fetch('/api/music/upload', {
          method: 'POST',
          credentials: 'include',
          headers,
          body: file,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          failed.push(`${file.name}: ${data.error || 'gagal'}`);
          continue;
        }
        successCount += 1;
        if (Array.isArray(data.tracks)) {
          setPlaylistTracks(data.tracks as MusicTrackItem[]);
        }
      } catch {
        failed.push(`${file.name} (jaringan)`);
      }
    }

    setUploading(false);
    if (successCount > 0) {
      setUploadStatus(`${successCount} lagu berhasil diunggah & tersimpan permanen.`);
    } else {
      setUploadStatus(null);
    }
    if (failed.length > 0) {
      setUploadError(`Sebagian gagal: ${failed.join(', ')}`);
    }
  };

  const handleDeleteTrack = async (track: MusicTrackItem) => {
    if (!user) return;
    try {
      const headers: Record<string, string> = { 'X-Requested-With': 'XMLHttpRequest' };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch(`/api/music/${encodeURIComponent(track.id)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setUploadError(data.error || 'Gagal menghapus lagu.');
        return;
      }
      if (Array.isArray(data.tracks)) {
        setPlaylistTracks(data.tracks as MusicTrackItem[]);
      }
      setUploadStatus(`Lagu "${track.title}" dihapus dari daftar.`);
    } catch {
      setUploadError('Gagal menghapus lagu.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 sm:p-4"
      onClick={onClose}
    >
      <div
        className="surface-card flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-[28px] sm:rounded-[26px] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-white/25 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-5 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <Music className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold truncate">
                Panel Musik Online
              </h2>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {syncState.onlineCount} pemain online · Putar acak otomatis · Request lagu &amp; vote skip
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Panel Musik"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Now Playing + Vote Skip Card */}
          <div className="rounded-[20px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4 space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                  Sedang Diputar (Acak Otomatis)
                </div>
                <div className="mt-1 truncate font-display text-base font-bold">
                  {currentTrack
                    ? currentTrack.title
                    : isOwner
                      ? 'Belum ada lagu — unggah file atau tempel link YouTube'
                      : 'Belum ada lagu dari Owner'}
                </div>
                {currentTrack && (
                  <div className="mt-0.5 text-[11px] text-[var(--text-secondary)] font-mono-num">
                    Track {playerState.currentIndex + 1} dari {tracks.length} ·{' '}
                    {currentTrack.source_type === 'youtube' || currentTrack.url.startsWith('youtube://')
                      ? 'YouTube Stream'
                      : `${(currentTrack.size_bytes / (1024 * 1024)).toFixed(1)} MB`}
                    {currentTrack.uploaded_by_name ? ` · oleh ${currentTrack.uploaded_by_name}` : ''}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={onToggleMusic}
                className={`ios-tap flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-colors ${
                  musicOn
                    ? 'bg-emerald-500 text-black'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                {musicOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                <span>{musicOn ? 'Musik ON' : 'Mute'}</span>
              </button>
            </div>

            {currentTrack && (
              <div className="space-y-3 border-t border-[var(--border-hairline)] pt-3">
                {/* Durasi Lagu & Progres Putar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono-num text-[var(--text-secondary)]">
                    <span>{formatMusicTime(playerState.currentTimeSec)}</span>
                    <span>
                      {playerState.durationSec > 0
                        ? formatMusicTime(playerState.durationSec)
                        : '--:--'}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, Math.floor(playerState.durationSec || 100))}
                    value={Math.min(
                      Math.max(1, Math.floor(playerState.durationSec || 100)),
                      Math.floor(playerState.currentTimeSec || 0)
                    )}
                    disabled={!playerState.durationSec}
                    onChange={(e) => seekMusicTo(Number(e.target.value))}
                    aria-label="Durasi lagu"
                    className="h-1.5 w-full cursor-pointer accent-[var(--accent)] disabled:opacity-50"
                  />
                </div>

                {/* Pengaturan Besar / Kecil Volume Musik */}
                <div className="flex items-center gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2">
                  <button
                    type="button"
                    onClick={() => setMusicVolume(playerState.volume > 0 ? 0 : 0.6)}
                    className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    title={playerState.volume > 0 ? 'Bisukan Musik' : 'Nyalakan Volume Musik'}
                  >
                    {playerState.volume <= 0 ? (
                      <VolumeX className="h-4 w-4 text-red-400" />
                    ) : (
                      <Volume2 className="h-4 w-4 text-[var(--accent)]" />
                    )}
                  </button>
                  <span className="text-[11px] font-semibold text-[var(--text-secondary)] whitespace-nowrap">
                    Volume
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(playerState.volume * 100)}
                    onChange={(e) => setMusicVolume(Number(e.target.value) / 100)}
                    aria-label="Volume musik"
                    className="h-1.5 flex-1 cursor-pointer accent-[var(--accent)]"
                  />
                  <span className="w-9 text-right font-mono-num text-[11px] font-bold text-[var(--text-primary)]">
                    {Math.round(playerState.volume * 100)}%
                  </span>
                </div>

                {musicOn && playerState.autoplayBlocked && (
                  <button
                    type="button"
                    onClick={() => resumeMusicPlayback()}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/20 px-3 py-2 text-xs font-bold text-amber-300"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>Ketuk di sini untuk mengaktifkan suara musik</span>
                  </button>
                )}

                {playerState.playbackError && (
                  <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-[11px] font-medium text-red-300">
                    {playerState.playbackError}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[var(--text-primary)]">
                    Vote Skip Lagu:{' '}
                    <span className="font-mono-num text-[var(--accent)]">
                      {syncState.skipVotes.length} / {syncState.skipThreshold}
                    </span>
                  </span>
                  <span className="text-[11px] text-[var(--text-secondary)]">
                    Min. 2 · Maks. 20 sesuai pemain online
                  </span>
                </div>

                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                    style={{ width: `${skipPct}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (!user) {
                        onRequireLogin?.();
                        return;
                      }
                      onVoteSkip();
                    }}
                    className={`ios-tap flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold transition-colors ${
                      hasVotedSkip
                        ? 'bg-amber-500 text-black'
                        : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent)]'
                    }`}
                  >
                    <ThumbsUp className="h-3.5 w-3.5" />
                    <span>{hasVotedSkip ? 'Sudah Vote Skip (Ketuk Batal)' : 'Vote Skip Lagu'}</span>
                  </button>

                  {isOwner && onOwnerSelectTrack && (
                    <button
                      type="button"
                      onClick={() => onOwnerSelectTrack()}
                      className="ios-tap flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 text-xs font-bold text-[var(--accent-fg)]"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                      <span>Skip Owner</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Upload Musik Khusus Owner (File Audio + Link YouTube/URL) — Pemain lain tidak dapat melihat bagian ini */}
          {isOwner && (
            <div className="rounded-[20px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                    <Link2 className="h-4 w-4 text-[var(--accent)]" />
                    Upload &amp; Tambah Lagu (Khusus Owner)
                  </div>
                  <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    Tempel link audio (.mp3/.m4a/.ogg/.wav) atau link YouTube, maupun unggah file langsung.
                  </p>
                </div>
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="audio/*,.mp3,.m4a,.aac,.ogg,.wav,.flac,.webm"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="ios-tap flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-bold hover:border-[var(--accent)] disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <span>Upload File</span>
                  </button>
                </div>
              </div>

              <form onSubmit={handleYoutubeSubmit} className="space-y-2">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={youtubeUrl}
                    onChange={(e) => setYoutubeUrl(e.target.value)}
                    placeholder="Tempel link audio (.mp3/.m4a) atau YouTube..."
                    className="min-w-0 flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                    required
                  />
                  <button
                    type="submit"
                    disabled={uploading || !youtubeUrl.trim()}
                    className="ios-tap flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-xs font-bold text-[var(--accent-fg)] disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{uploading ? 'Mengunduh...' : 'Ambil Link'}</span>
                  </button>
                </div>
                <input
                  type="text"
                  value={youtubeTitle}
                  onChange={(e) => setYoutubeTitle(e.target.value)}
                  maxLength={80}
                  placeholder="Judul lagu kustom (opsional — otomatis jika kosong)"
                  className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-[11px] outline-none focus:border-[var(--accent)]"
                />
              </form>

              {uploadStatus && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-[11px] font-semibold text-emerald-400">
                  {uploadStatus}
                </div>
              )}
              {uploadError && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-[11px] font-semibold text-red-400">
                  {uploadError}
                </div>
              )}
            </div>
          )}

          {/* Antrean Request Lagu */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
                <ListMusic className="h-4 w-4 text-[var(--accent)]" />
                Antrean Request Lagu ({syncState.requestQueue.length})
              </span>
              <span className="text-[11px] text-[var(--text-secondary)]">
                Diputar otomatis berikutnya
              </span>
            </div>

            {syncState.requestQueue.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border-hairline)] px-4 py-3 text-center text-xs text-[var(--text-secondary)]">
                Belum ada request lagu di antrean. Pilih lagu di bawah untuk merequest!
              </div>
            ) : (
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] divide-y divide-[var(--border-hairline)] overflow-hidden">
                {syncState.requestQueue.map((reqItem, idx) => (
                  <div
                    key={reqItem.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono-num flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-surface)] text-[11px] font-bold text-[var(--accent)]">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate font-semibold">{reqItem.trackTitle}</div>
                        <div className="truncate text-[11px] text-[var(--text-secondary)]">
                          Diminta oleh {reqItem.requestedByName}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Daftar Lagu Tersimpan */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--text-primary)]">
                Daftar Lagu Tersimpan ({tracks.length})
              </span>
              {tracks.length > 5 && (
                <div className="relative w-full sm:w-52">
                  <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)]" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari judul lagu..."
                    className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] pl-8 pr-3 py-1.5 text-xs outline-none focus:border-[var(--accent)]"
                  />
                </div>
              )}
            </div>

            {tracks.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6 text-center text-xs text-[var(--text-secondary)]">
                {isOwner
                  ? 'Belum ada musik tersimpan. Tempel link YouTube atau unggah file audio di atas!'
                  : 'Belum ada musik yang diunggah oleh Owner.'}
              </div>
            ) : filteredTracks.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-5 text-center text-xs text-[var(--text-secondary)]">
                Tidak ada judul lagu yang cocok dengan pencarian Anda.
              </div>
            ) : (
              <div className="space-y-2">
                {filteredTracks.map((track, idx) => {
                  const isCurrent = currentTrack?.id === track.id;
                  const justRequested = requestedFeedbackId === track.id;
                  const canDelete = isOwner;
                  const isYt =
                    track.source_type === 'youtube' || track.url.startsWith('youtube://');
                  return (
                    <div
                      key={track.id}
                      className={`flex items-center justify-between gap-3 rounded-2xl border p-3 transition-colors ${
                        isCurrent
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span className="font-mono-num flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-surface)] text-[11px] font-bold text-[var(--accent)]">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold">
                            {track.title}
                            {isCurrent && (
                              <span className="ml-2 text-[10px] font-semibold text-[var(--accent)]">
                                • Sedang Diputar
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[var(--text-secondary)] font-mono-num">
                            {isYt
                              ? 'YouTube Link'
                              : `${(track.size_bytes / (1024 * 1024)).toFixed(1)} MB`}
                            {track.uploaded_by_name ? ` · ${track.uploaded_by_name}` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleRequest(track.id)}
                          className="ios-tap flex min-h-[34px] items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-[11px] font-bold hover:border-[var(--accent)]"
                        >
                          {justRequested ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                              <span className="text-emerald-400">Diminta</span>
                            </>
                          ) : (
                            <>
                              <Plus className="h-3.5 w-3.5 text-[var(--accent)]" />
                              <span>Request</span>
                            </>
                          )}
                        </button>

                        {isOwner && onOwnerSelectTrack && !isCurrent && (
                          <button
                            type="button"
                            onClick={() => onOwnerSelectTrack(track.id)}
                            className="ios-tap flex min-h-[34px] items-center gap-1 rounded-xl bg-[var(--accent)] px-2.5 text-[11px] font-bold text-[var(--accent-fg)]"
                            title="Putar lagu ini sekarang (Owner)"
                          >
                            <Play className="h-3 w-3 fill-current" />
                            <span>Putar</span>
                          </button>
                        )}

                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDeleteTrack(track)}
                            className="flex h-[34px] w-[34px] items-center justify-center rounded-xl border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20"
                            title="Hapus lagu"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
