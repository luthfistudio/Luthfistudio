import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, ImagePlus, Trash2, Upload, X } from 'lucide-react';
import { PublicUserInfo } from '../../shared/gameTypes';

export const AVATAR_PRESETS: Array<{
  id: string;
  label: string;
  bg: string;
  ring: string;
  svg: React.ReactNode;
}> = [
  {
    id: 'preset:pro_cue',
    label: 'Billiard Pro',
    bg: 'linear-gradient(135deg, #065f46 0%, #10b981 100%)',
    ring: '#34d399',
    svg: (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <circle cx="32" cy="32" r="22" fill="#0f172a" stroke="#f8fafc" strokeWidth="2.5" />
        <circle cx="32" cy="32" r="10" fill="#f8fafc" />
        <text x="32" y="37" textAnchor="middle" fontSize="14" fontWeight="900" fill="#0f172a">
          8
        </text>
      </svg>
    ),
  },
  {
    id: 'preset:crown_vip',
    label: 'Raja Arena',
    bg: 'linear-gradient(135deg, #78350f 0%, #f59e0b 100%)',
    ring: '#fbbf24',
    svg: (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <path
          d="M12 44 L16 22 L26 32 L32 18 L38 32 L48 22 L52 44 Z"
          fill="#fef08a"
          stroke="#92400e"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <rect x="14" y="46" width="36" height="5" rx="2.5" fill="#fde047" />
        <circle cx="32" cy="15" r="3" fill="#fffbeb" />
      </svg>
    ),
  },
  {
    id: 'preset:cyber_ace',
    label: 'Cyber Ace',
    bg: 'linear-gradient(135deg, #1e1b4b 0%, #3b82f6 100%)',
    ring: '#60a5fa',
    svg: (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <circle cx="32" cy="24" r="11" fill="#e0f2fe" />
        <rect x="20" y="20" width="24" height="8" rx="4" fill="#0f172a" />
        <circle cx="27" cy="24" r="2.2" fill="#38bdf8" />
        <circle cx="37" cy="24" r="2.2" fill="#38bdf8" />
        <path d="M16 52 C16 41, 48 41, 48 52 Z" fill="#93c5fd" />
      </svg>
    ),
  },
  {
    id: 'preset:batik_master',
    label: 'Garuda Emas',
    bg: 'linear-gradient(135deg, #7f1d1d 0%, #dc2626 100%)',
    ring: '#fca5a5',
    svg: (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <polygon
          points="32,12 40,26 54,28 43,38 46,52 32,44 18,52 21,38 10,28 24,26"
          fill="#fbbf24"
          stroke="#78350f"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: 'preset:emerald_king',
    label: 'Grandmaster',
    bg: 'linear-gradient(135deg, #064e3b 0%, #14b8a6 100%)',
    ring: '#5eead4',
    svg: (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <rect x="29" y="10" width="6" height="14" rx="1.5" fill="#fef3c7" />
        <rect x="25" y="14" width="14" height="5" rx="1.5" fill="#fef3c7" />
        <path d="M22 26 L42 26 L46 48 L18 48 Z" fill="#f8fafc" stroke="#0f766e" strokeWidth="2" />
        <rect x="16" y="48" width="32" height="6" rx="2" fill="#cbd5e1" />
      </svg>
    ),
  },
  {
    id: 'preset:ruby_star',
    label: 'Strategis VIP',
    bg: 'linear-gradient(135deg, #4c1d95 0%, #a855f7 100%)',
    ring: '#d8b4fe',
    svg: (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <polygon
          points="32,12 50,26 42,50 22,50 14,26"
          fill="#f3e8ff"
          stroke="#6b21a8"
          strokeWidth="2.5"
        />
        <circle cx="32" cy="33" r="7" fill="#a855f7" />
      </svg>
    ),
  },
];

function BotPortraitSvg() {
  return (
    <svg viewBox="0 0 64 64" className="w-full h-full bg-gradient-to-br from-slate-700 via-slate-800 to-slate-950">
      {/* Antena Robot */}
      <line x1="32" y1="7" x2="32" y2="15" stroke="#38bdf8" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="6.5" r="3.5" fill="#22d3ee" />
      {/* Telinga Samping */}
      <rect x="8" y="25" width="6" height="15" rx="2.5" fill="#64748b" />
      <rect x="50" y="25" width="6" height="15" rx="2.5" fill="#64748b" />
      {/* Kepala Metalik Bot */}
      <rect x="13" y="15" width="38" height="34" rx="10" fill="#cbd5e1" stroke="#475569" strokeWidth="2.2" />
      {/* Visor Mata LED */}
      <rect x="18" y="24" width="28" height="12" rx="5.5" fill="#0f172a" />
      <circle cx="25.5" cy="30" r="3.3" fill="#22d3ee" />
      <circle cx="38.5" cy="30" r="3.3" fill="#22d3ee" />
      {/* Mulut Grid */}
      <rect x="23" y="40" width="18" height="4.5" rx="2" fill="#334155" />
      <line x1="27.5" y1="40" x2="27.5" y2="44.5" stroke="#94a3b8" strokeWidth="1.2" />
      <line x1="32" y1="40" x2="32" y2="44.5" stroke="#94a3b8" strokeWidth="1.2" />
      <line x1="36.5" y1="40" x2="36.5" y2="44.5" stroke="#94a3b8" strokeWidth="1.2" />
      {/* Bahu Chassis */}
      <path d="M16 58 C16 51, 48 51, 48 58 Z" fill="#475569" />
    </svg>
  );
}

export interface PlayerAvatarProps {
  displayName: string;
  avatarColor?: string;
  avatarUrl?: string | null;
  isBot?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  showBotTag?: boolean;
  highlightRing?: 'self' | 'enemy' | 'none';
}

const SIZE_CLASSES: Record<NonNullable<PlayerAvatarProps['size']>, string> = {
  xs: 'w-6 h-6 text-[10px] rounded-lg',
  sm: 'w-8 h-8 text-xs rounded-xl',
  md: 'w-10 h-10 text-sm rounded-xl',
  lg: 'w-12 h-12 text-base rounded-2xl',
  xl: 'w-16 h-16 text-xl rounded-2xl',
};

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  displayName,
  avatarColor = '#F59E0B',
  avatarUrl,
  isBot = false,
  size = 'md',
  className = '',
  showBotTag = false,
  highlightRing = 'none',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  const ringClass =
    highlightRing === 'self'
      ? 'ring-2 ring-emerald-400 ring-offset-1 ring-offset-slate-950'
      : highlightRing === 'enemy'
        ? 'ring-2 ring-rose-400 ring-offset-1 ring-offset-slate-950'
        : 'ring-1 ring-white/20';

  const preset = !isBot && avatarUrl?.startsWith('preset:')
    ? AVATAR_PRESETS.find((p) => p.id === avatarUrl)
    : undefined;

  const showUploadedImage =
    !isBot &&
    !preset &&
    !imgFailed &&
    Boolean(avatarUrl) &&
    avatarUrl !== 'bot:arena' &&
    (avatarUrl!.startsWith('data:image/') || avatarUrl!.startsWith('http') || avatarUrl!.startsWith('/'));

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      <div
        className={`${SIZE_CLASSES[size]} ${ringClass} overflow-hidden flex items-center justify-center font-bold text-white shadow-sm select-none`}
        style={{
          background: preset ? preset.bg : isBot ? '#1e293b' : avatarColor,
        }}
      >
        {isBot || avatarUrl === 'bot:arena' ? (
          <BotPortraitSvg />
        ) : preset ? (
          preset.svg
        ) : showUploadedImage ? (
          <img
            src={avatarUrl!}
            alt={displayName}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <span>{(displayName || '?').slice(0, 1).toUpperCase()}</span>
        )}
      </div>

      {isBot && showBotTag && (
        <span className="absolute -bottom-1 -right-1 px-1 py-0.2 rounded bg-cyan-500 text-[8px] font-black uppercase tracking-wider text-slate-950 shadow border border-slate-950">
          BOT
        </span>
      )}
    </div>
  );
};

interface ProfileAvatarModalProps {
  user: PublicUserInfo;
  authToken: string | null;
  onClose: () => void;
  onUpdated: (user: PublicUserInfo) => void;
}

/** Resize gambar upload ke kotak 192x192 JPEG ringan agar tersimpan cepat di database & sinkron ke room */
async function compressImageToAvatarDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File bukan gambar yang valid.'));
      img.onload = () => {
        const size = 192;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia.'));
          return;
        }
        // Crop tengah berbentuk persegi
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const ProfileAvatarModal: React.FC<ProfileAvatarModalProps> = ({
  user,
  authToken,
  onClose,
  onUpdated,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [preview, setPreview] = useState<string | null>(user.avatar_url ?? null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (!file.type.startsWith('image/')) {
      setError('Pilih file gambar (JPG, PNG, atau WebP).');
      return;
    }
    try {
      const compressed = await compressImageToAvatarDataUrl(file);
      setPreview(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses gambar.');
    }
  };

  const handleSave = async (nextValue: string | null) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/profile/avatar', {
        method: 'PUT',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({ avatarUrl: nextValue }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal menyimpan foto profil.');
        setSaving(false);
        return;
      }
      onUpdated(data.user);
      onClose();
    } catch {
      setError('Terjadi gangguan koneksi saat menyimpan foto profil.');
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4">
      <div className="w-full max-w-md rounded-3xl bg-[#111827] border border-white/15 shadow-2xl overflow-hidden text-white">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-300">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold leading-tight">Foto Profil Pemain</h3>
              <p className="text-[11px] text-white/60">Tampil di lobi, ruang main, chat & profil</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Preview Avatar Saat Ini */}
          <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-white/5 border border-white/10">
            <PlayerAvatar
              displayName={user.display_name}
              avatarColor={user.avatar_color}
              avatarUrl={preview}
              size="xl"
              highlightRing="self"
            />
            <div className="min-w-0 flex-1">
              <p className="font-bold text-sm truncate">{user.display_name}</p>
              <p className="text-xs text-white/60 truncate">@{user.username}</p>
              <div className="flex flex-wrap gap-2 mt-2.5">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Pilih Foto
                </button>
                {preview && (
                  <button
                    type="button"
                    onClick={() => setPreview(null)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-rose-500/20 text-rose-200 text-xs font-semibold transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Preset Avatar Pilihan Cepat */}
          <div>
            <p className="text-xs font-semibold text-white/70 mb-2 flex items-center gap-1.5">
              <ImagePlus className="w-3.5 h-3.5 text-amber-300" />
              Atau Pilih Avatar Arena
            </p>
            <div className="grid grid-cols-3 gap-2">
              {AVATAR_PRESETS.map((preset) => {
                const selected = preview === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setPreview(preset.id)}
                    className={`flex flex-col items-center gap-1.5 p-2.5 rounded-2xl border transition ${
                      selected
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-white/5 border-white/10 hover:bg-white/10 text-white/80'
                    }`}
                  >
                    <div
                      className="w-11 h-11 rounded-xl overflow-hidden shadow"
                      style={{ background: preset.bg }}
                    >
                      {preset.svg}
                    </div>
                    <span className="text-[11px] font-semibold truncate max-w-full">{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-medium">
              {error}
            </div>
          )}

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 font-semibold text-sm transition"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave(preview)}
              className="flex-1 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-1.5 transition"
            >
              <Check className="w-4 h-4" />
              {saving ? 'Menyimpan...' : 'Simpan Profil'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
