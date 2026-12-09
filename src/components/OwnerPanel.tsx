import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Download, Link2, Music, Palette, Pencil, Plus, RefreshCw, Search, Shield, Trash2, Upload, Users, X } from 'lucide-react';
import { MusicTrackItem, PublicUserInfo, RoomSummary, ThemePreset } from '../../shared/gameTypes';
import { PlayerAvatar } from './PlayerAvatar';

interface LoginLogEntry {
  id: number;
  user_id: string;
  username: string;
  display_name: string;
  provider: string;
  provider_handle: string | null;
  ip_address: string | null;
  user_agent: string | null;
  status: string;
  logged_in_at: string;
}

interface OwnerStats {
  totalUsers: number;
  totalLogins: number;
  activeRooms: number;
  onlinePlayers: number;
  byProvider: Array<{ provider: string; count: number }>;
}

interface OwnerPanelProps {
  authToken: string | null;
  currentSettings: Record<string, string>;
  callbacks: { instagram: string; tiktok: string };
  providers: { instagramOAuth: boolean; tiktokOAuth: boolean; whatsappCloudApi: boolean };
  syncSignal?: number;
  liveRooms?: RoomSummary[];
  onSettingsSaved: (settings: Record<string, string>) => void;
  onMusicUpdated?: (tracks: MusicTrackItem[]) => void;
  onBackToLobby: () => void;
}

const THEME_OPTIONS: Array<{
  id: ThemePreset;
  name: string;
  desc: string;
  swatchBg: string;
  swatchAccent: string;
}> = [
  {
    id: 'obsidian',
    name: 'Obsidian Lounge',
    desc: 'Gelap elegan dengan aksen emas hangat',
    swatchBg: '#090b10',
    swatchAccent: '#f59e0b',
  },
  {
    id: 'emerald',
    name: 'Emerald Billiard',
    desc: 'Nuansa meja biliar hijau zamrud klasik',
    swatchBg: '#06120e',
    swatchAccent: '#eab308',
  },
  {
    id: 'crimson',
    name: 'Crimson Arena',
    desc: 'Gelap kontras tinggi dengan aksen merah',
    swatchBg: '#0d090d',
    swatchAccent: '#ef4444',
  },
  {
    id: 'ivory',
    name: 'Royal Ivory Light',
    desc: 'Tema terang bersih dengan aksen biru',
    swatchBg: '#f5f6f8',
    swatchAccent: '#1d4ed8',
  },
];

export const OwnerPanel: React.FC<OwnerPanelProps> = ({
  authToken,
  currentSettings,
  callbacks,
  providers,
  syncSignal = 0,
  liveRooms = [],
  onSettingsSaved,
  onMusicUpdated,
  onBackToLobby,
}) => {
  const [users, setUsers] = useState<PublicUserInfo[]>([]);
  const [logs, setLogs] = useState<LoginLogEntry[]>([]);
  const [stats, setStats] = useState<OwnerStats | null>(null);
  const [musicTracks, setMusicTracks] = useState<MusicTrackItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [selectedTheme, setSelectedTheme] = useState<ThemePreset>(
    (currentSettings.ui_theme as ThemePreset) || 'obsidian'
  );
  const [siteTitle, setSiteTitle] = useState(currentSettings.site_title || 'luthfigame');
  const [announcement, setAnnouncement] = useState(currentSettings.announcement || '');
  const [savingTheme, setSavingTheme] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const [musicUploading, setMusicUploading] = useState(false);
  const [musicUploadStatus, setMusicUploadStatus] = useState<string | null>(null);
  const [musicNotice, setMusicNotice] = useState<string | null>(null);
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [youtubeTitle, setYoutubeTitle] = useState('');
  const [editingTrackId, setEditingTrackId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const audioFileInputRef = useRef<HTMLInputElement | null>(null);

  const [search, setSearch] = useState('');
  const [providerFilter, setProviderFilter] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'database' | 'theme' | 'music' | 'logs'>('database');

  // Sinkronkan form tema ketika pengaturan berubah dari sesi lain
  useEffect(() => {
    if (currentSettings.ui_theme) {
      setSelectedTheme(currentSettings.ui_theme as ThemePreset);
    }
    if (currentSettings.site_title !== undefined) {
      setSiteTitle(currentSettings.site_title);
    }
    if (currentSettings.announcement !== undefined) {
      setAnnouncement(currentSettings.announcement);
    }
  }, [currentSettings]);

  const fetchOwnerData = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError(null);
      try {
        const headers: Record<string, string> = { 'X-Requested-With': 'XMLHttpRequest' };
        if (authToken) headers.Authorization = `Bearer ${authToken}`;
        const [uRes, lRes, sRes, mRes] = await Promise.all([
          fetch('/api/owner/users', { credentials: 'include', headers }),
          fetch('/api/owner/login-logs', { credentials: 'include', headers }),
          fetch('/api/owner/stats', { credentials: 'include', headers }),
          fetch('/api/music', { credentials: 'include', headers }),
        ]);
        if (!uRes.ok || !lRes.ok || !sRes.ok) {
          setError('Gagal memuat database Owner Studio. Pastikan Anda masuk sebagai Owner.');
          return;
        }
        const [uJson, lJson, sJson, mJson] = await Promise.all([
          uRes.json(),
          lRes.json(),
          sRes.json(),
          mRes.ok ? mRes.json() : Promise.resolve({ tracks: [] }),
        ]);
        setUsers(uJson.users || []);
        setLogs(lJson.logs || []);
        setStats(sJson);
        if (Array.isArray(mJson.tracks)) {
          setMusicTracks(mJson.tracks);
          onMusicUpdated?.(mJson.tracks);
        }
        setLastSyncedAt(
          new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        );
      } catch {
        setError('Kesalahan jaringan saat menyinkronkan data Owner Studio.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [authToken, onMusicUpdated]
  );

  useEffect(() => {
    fetchOwnerData(false);
  }, [fetchOwnerData]);

  // Sinkronisasi otomatis real-time saat ada pemain masuk/keluar/main atau perubahan studio
  useEffect(() => {
    if (syncSignal <= 0) return;
    const tid = window.setTimeout(() => {
      fetchOwnerData(true);
    }, 280);
    return () => window.clearTimeout(tid);
  }, [syncSignal, fetchOwnerData]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (providerFilter !== 'all' && u.provider !== providerFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        u.username.toLowerCase().includes(q) ||
        u.display_name.toLowerCase().includes(q) ||
        (u.provider_handle || '').toLowerCase().includes(q)
      );
    });
  }, [users, providerFilter, search]);

  const handleSaveTheme = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTheme(true);
    setSaveNotice(null);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch('/api/owner/settings', {
        method: 'PUT',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          ui_theme: selectedTheme,
          site_title: siteTitle,
          announcement,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal menyimpan tema.');
        return;
      }
      onSettingsSaved(data.settings);
      setSaveNotice('Tema UI dan pengaturan berhasil diterapkan ke seluruh pemain.');
    } catch {
      setError('Gagal menyimpan pengaturan.');
    } finally {
      setSavingTheme(false);
    }
  };

  const handleExportCsv = () => {
    const header = ['ID', 'Username', 'Nama Tampilan', 'Metode Login', 'Handle/WA', 'Poin', 'Peran', 'Total Login', 'Login Terakhir', 'Terdaftar'];
    const rows = filteredUsers.map((u) => [
      u.id,
      u.username,
      `"${u.display_name.replace(/"/g, '""')}"`,
      u.provider,
      u.provider_handle || '-',
      String(u.points ?? 10000),
      u.role,
      String(u.login_count),
      u.last_login_at,
      u.created_at,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `luthfigame-users-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUploadAudioFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    e.target.value = '';

    setMusicUploading(true);
    setError(null);
    setMusicNotice(null);

    let successCount = 0;
    const failedNames: string[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setMusicUploadStatus(`Mengunggah lagu ${i + 1} dari ${files.length}: ${file.name}`);

      try {
        const cleanTitle = file.name.replace(/\.[^.]+$/, '').trim() || file.name;
        const headers: Record<string, string> = {
          'Content-Type': file.type && file.type.length > 0 ? file.type : 'application/octet-stream',
          'X-Requested-With': 'XMLHttpRequest',
          'X-Audio-Filename': encodeURIComponent(file.name),
          'X-Audio-Title': encodeURIComponent(cleanTitle),
        };
        if (authToken) headers.Authorization = `Bearer ${authToken}`;

        const res = await fetch('/api/owner/music', {
          method: 'POST',
          credentials: 'include',
          headers,
          body: file,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          failedNames.push(`${file.name}: ${data.error || 'gagal'}`);
          continue;
        }
        successCount += 1;
        if (Array.isArray(data.tracks)) {
          setMusicTracks(data.tracks);
          onMusicUpdated?.(data.tracks);
        }
      } catch {
        failedNames.push(`${file.name} (jaringan)`);
      }
    }

    setMusicUploading(false);
    setMusicUploadStatus(null);
    if (successCount > 0) {
      setMusicNotice(`${successCount} lagu berhasil disimpan ke playlist game secara permanen.`);
    }
    if (failedNames.length > 0) {
      setError(`Sebagian file gagal diunggah: ${failedNames.join(', ')}`);
    }
  };

  const handleAddYoutubeTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = youtubeUrl.trim();
    if (!cleanUrl) return;
    setMusicUploading(true);
    setError(null);
    setMusicNotice(null);
    setMusicUploadStatus('Memeriksa & mengunduh audio dari link...');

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
        setError(data.error || 'Gagal mengambil atau menyimpan lagu dari link tersebut.');
        return;
      }
      if (Array.isArray(data.tracks)) {
        setMusicTracks(data.tracks);
        onMusicUpdated?.(data.tracks);
      }
      setYoutubeUrl('');
      setYoutubeTitle('');
      if (data.downloaded) {
        setMusicNotice(`Lagu "${data.track?.title || 'Audio'}" berhasil didownload & tersimpan di server!`);
      } else {
        setMusicNotice(
          `Lagu YouTube "${data.track?.title || 'YouTube'}" ditambahkan & diputar via stream YouTube (download server YouTube dibatasi proteksi bot).`
        );
      }
    } catch {
      setError('Gagal terhubung ke server saat menambahkan link musik.');
    } finally {
      setMusicUploading(false);
      setMusicUploadStatus(null);
    }
  };

  const handleSaveTrackTitle = async (id: string) => {
    const trimmed = editingTitle.trim();
    if (!trimmed) return;
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch(`/api/owner/music/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers,
        body: JSON.stringify({ title: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal mengubah judul lagu.');
        return;
      }
      if (Array.isArray(data.tracks)) {
        setMusicTracks(data.tracks);
        onMusicUpdated?.(data.tracks);
      }
      setEditingTrackId(null);
      setEditingTitle('');
    } catch {
      setError('Gagal memperbarui judul lagu.');
    }
  };

  const handleDeleteTrack = async (track: MusicTrackItem) => {
    try {
      const headers: Record<string, string> = { 'X-Requested-With': 'XMLHttpRequest' };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch(`/api/owner/music/${encodeURIComponent(track.id)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal menghapus lagu.');
        return;
      }
      if (Array.isArray(data.tracks)) {
        setMusicTracks(data.tracks);
        onMusicUpdated?.(data.tracks);
      }
      setMusicNotice(`Lagu "${track.title}" dihapus dari daftar putar.`);
    } catch {
      setError('Gagal menghapus lagu.');
    }
  };

  const totalMusicMb = useMemo(
    () => (musicTracks.reduce((acc, t) => acc + (t.size_bytes || 0), 0) / (1024 * 1024)).toFixed(1),
    [musicTracks]
  );

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-[var(--accent)] font-semibold">
            <Shield className="h-4 w-4" />
            <span>Owner Studio · Sinkron Otomatis</span>
            {lastSyncedAt && (
              <span className="text-[11px] font-mono-num text-emerald-400">
                • Tersinkron {lastSyncedAt}
              </span>
            )}
          </div>
          <h1 className="font-display mt-1 text-2xl sm:text-3xl font-bold tracking-tight">
            Studio Owner, Database & Pengaturan UI
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => fetchOwnerData(false)}
            className="ios-tap flex min-h-[40px] items-center gap-2 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold hover:bg-[var(--bg-elevated)] transition-colors whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Sinkronkan
          </button>
          <button
            onClick={onBackToLobby}
            className="ios-tap min-h-[40px] rounded-[12px] bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] transition-colors whitespace-nowrap"
          >
            Kembali ke Lobi
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-5 rounded-[14px] border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
          {error}
        </div>
      )}

      {/* iOS Grouped KPI Cards */}
      <div className="mt-6 grid grid-cols-2 gap-3.5 md:grid-cols-4">
        <div className="surface-card rounded-[18px] p-4 sm:p-5">
          <div className="text-xs text-[var(--text-secondary)]">Total Akun Terdaftar</div>
          <div className="font-mono-num mt-1.5 text-2xl sm:text-3xl font-bold">{stats?.totalUsers ?? users.length}</div>
        </div>
        <div className="surface-card rounded-[18px] p-4 sm:p-5">
          <div className="text-xs text-[var(--text-secondary)]">Total Aktivitas Login</div>
          <div className="font-mono-num mt-1.5 text-2xl sm:text-3xl font-bold">{stats?.totalLogins ?? 0}</div>
        </div>
        <div className="surface-card rounded-[18px] p-4 sm:p-5">
          <div className="text-xs text-[var(--text-secondary)]">Pemain Online</div>
          <div className="font-mono-num mt-1.5 text-2xl sm:text-3xl font-bold">{stats?.onlinePlayers ?? 0}</div>
        </div>
        <div className="surface-card rounded-[18px] p-4 sm:p-5">
          <div className="text-xs text-[var(--text-secondary)]">Meja Aktif</div>
          <div className="font-mono-num mt-1.5 text-2xl sm:text-3xl font-bold">
            {liveRooms.length > 0 ? liveRooms.length : (stats?.activeRooms ?? 0)}
          </div>
        </div>
      </div>

      {/* iOS Segmented Control Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-1 rounded-[12px] bg-[var(--bg-elevated)] p-1 border border-[var(--border-hairline)] w-fit">
        <button
          onClick={() => setActiveTab('database')}
          className={`ios-tap flex items-center gap-2 rounded-[9px] px-4 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
            activeTab === 'database'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Users className="h-4 w-4" />
          Database Orang Login
        </button>
        <button
          onClick={() => setActiveTab('theme')}
          className={`ios-tap flex items-center gap-2 rounded-[9px] px-4 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
            activeTab === 'theme'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Palette className="h-4 w-4" />
          Tema UI & Pengaturan
        </button>
        <button
          onClick={() => setActiveTab('music')}
          className={`ios-tap flex items-center gap-2 rounded-[9px] px-4 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
            activeTab === 'music'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Music className="h-4 w-4" />
          Musik Game ({musicTracks.length})
        </button>
        <button
          onClick={() => setActiveTab('logs')}
          className={`ios-tap rounded-[9px] px-4 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
            activeTab === 'logs'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          Riwayat Login ({logs.length})
        </button>
      </div>

      {activeTab === 'database' && (
        <div className="surface-card mt-6 rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, username, nomor WA..."
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] pl-10 pr-4 py-2 text-sm outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {['all', 'whatsapp', 'instagram', 'tiktok', 'local', 'owner'].map((p) => (
                <button
                  key={p}
                  onClick={() => setProviderFilter(p)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    providerFilter === p
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {p === 'all' ? 'Semua' : p}
                </button>
              ))}
              <button
                onClick={handleExportCsv}
                className="flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold hover:border-[var(--accent)] transition-colors whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>
          </div>

          {loading ? (
            <div className="py-12 text-center text-sm text-[var(--text-secondary)]">
              Memuat database pemain...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="py-12 text-center text-sm text-[var(--text-secondary)]">
              Belum ada data akun yang cocok.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] text-xs text-[var(--text-secondary)]">
                    <th className="py-3 pr-4 font-medium">Pemain</th>
                    <th className="py-3 px-4 font-medium">Username</th>
                    <th className="py-3 px-4 font-medium">Metode</th>
                    <th className="py-3 px-4 font-medium">Handle / Nomor WA</th>
                    <th className="py-3 px-4 font-medium">Poin</th>
                    <th className="py-3 px-4 font-medium">Login</th>
                    <th className="py-3 pl-4 font-medium">Terakhir Masuk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-[var(--bg-elevated)]/50">
                      <td className="py-3 pr-4 font-medium">
                        <div className="flex items-center gap-2.5">
                          <PlayerAvatar
                            displayName={u.display_name}
                            avatarColor={u.avatar_color}
                            avatarUrl={u.avatar_url}
                            size="sm"
                          />
                          <span className="truncate max-w-[160px]">{u.display_name}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono-num text-xs text-[var(--text-secondary)]">
                        {u.username}
                      </td>
                      <td className="py-3 px-4 text-xs capitalize">{u.provider}</td>
                      <td className="py-3 px-4 font-mono-num text-xs">
                        {u.provider_handle || '-'}
                      </td>
                      <td className="py-3 px-4 font-mono-num text-xs font-bold text-amber-400">
                        {(u.points ?? 10000).toLocaleString('id-ID')}
                      </td>
                      <td className="py-3 px-4 font-mono-num text-xs">{u.login_count}</td>
                      <td className="py-3 pl-4 font-mono-num text-xs text-[var(--text-secondary)]">
                        {new Date(u.last_login_at).toLocaleString('id-ID')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'theme' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <form onSubmit={handleSaveTheme} className="surface-card rounded-2xl p-6 lg:col-span-2">
            <h2 className="font-display text-lg font-bold">Ganti Tema UI Global</h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Perubahan tema diterapkan secara langsung ke seluruh pemain yang sedang online.
            </p>

            {saveNotice && (
              <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-400">
                {saveNotice}
              </div>
            )}

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {THEME_OPTIONS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTheme(t.id)}
                  className={`flex items-center gap-3.5 rounded-xl border p-4 text-left transition-colors ${
                    selectedTheme === t.id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--text-secondary)]'
                  }`}
                >
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15"
                    style={{ backgroundColor: t.swatchBg }}
                  >
                    <span
                      className="h-4 w-4 rounded-full"
                      style={{ backgroundColor: t.swatchAccent }}
                    />
                  </div>
                  <div>
                    <div className="text-sm font-semibold">{t.name}</div>
                    <div className="text-xs text-[var(--text-secondary)]">{t.desc}</div>
                  </div>
                </button>
              ))}
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Judul Website
                </label>
                <input
                  type="text"
                  value={siteTitle}
                  onChange={(e) => setSiteTitle(e.target.value)}
                  maxLength={32}
                  className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Pengumuman Lobby
                </label>
                <input
                  type="text"
                  value={announcement}
                  onChange={(e) => setAnnouncement(e.target.value)}
                  maxLength={180}
                  className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingTheme}
              className="mt-6 rounded-xl bg-[var(--accent)] px-6 py-2.5 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] transition-colors"
            >
              {savingTheme ? 'Menyimpan...' : 'Simpan & Terapkan Tema'}
            </button>
          </form>

          <div className="surface-card rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-base font-bold">Integrasi OAuth & WhatsApp</h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Tambahkan Client ID & Secret di panel Secrets untuk mengaktifkan login OAuth popup
              eksternal serta OTP WhatsApp otomatis.
            </p>
            <div className="space-y-3 text-xs">
              <div className="rounded-xl bg-[var(--bg-elevated)] p-3 border border-[var(--border-hairline)]">
                <div className="font-semibold">
                  Instagram OAuth: {providers.instagramOAuth ? 'Aktif' : 'Belum Dikonfigurasi'}
                </div>
                <div className="mt-1 font-mono-num break-all text-[11px] text-[var(--text-secondary)]">
                  Callback: {callbacks.instagram}
                </div>
              </div>
              <div className="rounded-xl bg-[var(--bg-elevated)] p-3 border border-[var(--border-hairline)]">
                <div className="font-semibold">
                  TikTok OAuth: {providers.tiktokOAuth ? 'Aktif' : 'Belum Dikonfigurasi'}
                </div>
                <div className="mt-1 font-mono-num break-all text-[11px] text-[var(--text-secondary)]">
                  Callback: {callbacks.tiktok}
                </div>
              </div>
              <div className="rounded-xl bg-[var(--bg-elevated)] p-3 border border-[var(--border-hairline)]">
                <div className="font-semibold">
                  WhatsApp Cloud API: {providers.whatsappCloudApi ? 'Aktif' : 'Belum Dikonfigurasi'}
                </div>
                <div className="mt-1 text-[11px] text-[var(--text-secondary)]">
                  Set WHATSAPP_API_TOKEN & WHATSAPP_PHONE_NUMBER_ID untuk OTP otomatis.
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'music' && (
        <div className="mt-6 space-y-5">
          <div className="surface-card rounded-2xl p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold flex items-center gap-2">
                  <Music className="h-5 w-5 text-[var(--accent)]" />
                  Playlist Musik Latar Game (Durasi & Jumlah Tanpa Batas)
                </h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)] leading-relaxed max-w-2xl">
                  Khusus Owner: unggah file audio Anda sendiri (MP3, M4A, AAC, OGG, WAV, FLAC, WEBM) atau tempel link
                  YouTube musik — semua diputar otomatis secara acak dan dapat di-request oleh pemain di Panel Musik.
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <input
                  ref={audioFileInputRef}
                  type="file"
                  multiple
                  accept="audio/*,.mp3,.m4a,.aac,.ogg,.wav,.flac,.webm"
                  onChange={handleUploadAudioFiles}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={musicUploading}
                  onClick={() => audioFileInputRef.current?.click()}
                  className="ios-tap flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-bold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-60 transition-colors whitespace-nowrap"
                >
                  <Upload className="h-4 w-4" />
                  {musicUploading ? 'Mengunggah...' : 'Upload Lagu (Banyak Sekaligus)'}
                </button>
              </div>
            </div>

            <form
              onSubmit={handleAddYoutubeTrack}
              className="mt-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5 space-y-2"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                <Link2 className="h-4 w-4 text-[var(--accent)]" />
                Auto-Download Link Audio (.mp3/.m4a/.ogg/.wav) atau Link YouTube
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={youtubeUrl}
                  onChange={(e) => setYoutubeUrl(e.target.value)}
                  placeholder="Tempel link file audio (.mp3/.m4a) atau link YouTube..."
                  className="min-w-0 flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                  required
                />
                <input
                  type="text"
                  value={youtubeTitle}
                  onChange={(e) => setYoutubeTitle(e.target.value)}
                  maxLength={80}
                  placeholder="Judul kustom (opsional)"
                  className="sm:w-52 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                />
                <button
                  type="submit"
                  disabled={musicUploading || !youtubeUrl.trim()}
                  className="ios-tap flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-xs font-bold text-[var(--accent-fg)] disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Ambil &amp; Simpan</span>
                </button>
              </div>
            </form>

            {musicUploadStatus && (
              <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs font-medium text-amber-300">
                {musicUploadStatus}
              </div>
            )}

            {musicNotice && (
              <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-400">
                {musicNotice}
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)] border-b border-[var(--border-hairline)] pb-3">
              <span>
                Total Tersimpan: <strong className="text-[var(--text-primary)]">{musicTracks.length} lagu</strong>
              </span>
              <span className="font-mono-num">
                Total Ukuran: <strong className="text-[var(--text-primary)]">{totalMusicMb} MB</strong>
              </span>
            </div>

            {musicTracks.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <Music className="mx-auto h-9 w-9 text-[var(--text-secondary)] opacity-60" />
                <div className="text-sm font-semibold">Belum ada lagu yang diunggah</div>
                <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
                  Belum ada musik latar yang diputar karena tidak memakai melodi bawaan. Klik
                  tombol &ldquo;Upload Lagu&rdquo; di atas untuk menambahkan musik pilihan Anda.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {musicTracks.map((track, idx) => {
                  const isEditing = editingTrackId === track.id;
                  const sizeMb = (track.size_bytes / (1024 * 1024)).toFixed(2);
                  return (
                    <div
                      key={track.id}
                      className="flex flex-col gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-num flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-surface)] text-[11px] font-bold text-[var(--accent)]">
                            {idx + 1}
                          </span>
                          {isEditing ? (
                            <div className="flex flex-1 items-center gap-1.5">
                              <input
                                type="text"
                                value={editingTitle}
                                onChange={(e) => setEditingTitle(e.target.value)}
                                maxLength={80}
                                className="flex-1 rounded-lg border border-[var(--accent)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveTrackTitle(track.id)}
                                className="rounded-lg bg-emerald-500 p-1.5 text-black"
                                title="Simpan judul"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingTrackId(null);
                                  setEditingTitle('');
                                }}
                                className="rounded-lg bg-[var(--bg-surface)] p-1.5"
                                title="Batal"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="truncate text-sm font-semibold">{track.title}</div>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 pl-8 text-[11px] text-[var(--text-secondary)] font-mono-num">
                          <span>
                            {track.source_type === 'youtube' || track.url.startsWith('youtube://')
                              ? 'YouTube Stream'
                              : `${sizeMb} MB`}
                          </span>
                          <span>{track.mime_type}</span>
                          {track.uploaded_by_name && <span>Oleh: {track.uploaded_by_name}</span>}
                          <span>{new Date(track.created_at).toLocaleDateString('id-ID')}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {track.source_type === 'youtube' || track.url.startsWith('youtube://') ? (
                          <span className="rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-[11px] font-semibold text-red-300">
                            YouTube ID: {track.youtube_id || track.url.replace('youtube://', '')}
                          </span>
                        ) : (
                          <audio
                            controls
                            preload="none"
                            src={track.url}
                            className="h-8 max-w-[230px]"
                          />
                        )}
                        {!isEditing && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTrackId(track.id);
                              setEditingTitle(track.title);
                            }}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent)]"
                            title="Ubah judul lagu"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteTrack(track)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20"
                          title="Hapus lagu"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'logs' && (
        <div className="surface-card mt-6 rounded-2xl p-6 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-xs text-[var(--text-secondary)]">
                <th className="py-3 pr-4 font-medium">Waktu</th>
                <th className="py-3 px-4 font-medium">Akun</th>
                <th className="py-3 px-4 font-medium">Metode</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 pl-4 font-medium">IP Address</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 pr-4 font-mono-num text-xs text-[var(--text-secondary)]">
                    {new Date(log.logged_in_at).toLocaleString('id-ID')}
                  </td>
                  <td className="py-2.5 px-4 text-xs font-medium">
                    {log.display_name} ({log.username})
                  </td>
                  <td className="py-2.5 px-4 text-xs capitalize">{log.provider}</td>
                  <td className="py-2.5 px-4 text-xs">
                    <span className={log.status === 'success' ? 'text-emerald-400' : 'text-red-400'}>
                      {log.status === 'success' ? 'Berhasil' : 'Gagal'}
                    </span>
                  </td>
                  <td className="py-2.5 pl-4 font-mono-num text-xs text-[var(--text-secondary)]">
                    {log.ip_address || '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
