import React, { useEffect, useState } from 'react';
import { CheckCircle2, Lock, Mail, MessageCircle, ShieldCheck, User, UserPlus, X } from 'lucide-react';
import { PublicUserInfo } from '../../shared/gameTypes';

interface AuthProvidersInfo {
  instagramOAuth: boolean;
  tiktokOAuth: boolean;
  whatsappCloudApi: boolean;
}

interface AuthModalProps {
  isOpen: boolean;
  initialTab?: 'player' | 'owner';
  ownerClaimed: boolean;
  ownerEnvConfigured: boolean;
  providers: AuthProvidersInfo;
  onClose: () => void;
  onSuccess: (token: string, user: PublicUserInfo) => void;
}

type ProviderMethod = 'local' | 'gmail' | 'whatsapp' | 'instagram' | 'tiktok';

const PRIMARY_PROVIDERS: Array<{
  id: Exclude<ProviderMethod, 'tiktok'>;
  label: string;
  subtitle: string;
  accentClass: string;
}> = [
  {
    id: 'gmail',
    label: 'Gmail',
    subtitle: 'Email Google',
    accentClass: 'from-[#ea4335] to-[#fbbc05]',
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    subtitle: 'Nomor WA',
    accentClass: 'from-[#25d366] to-[#128c7e]',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    subtitle: 'Akun IG',
    accentClass: 'from-[#f58529] via-[#dd2a7b] to-[#8134af]',
  },
  {
    id: 'local',
    label: 'Username',
    subtitle: 'ID Pemain',
    accentClass: 'from-[#0a84ff] to-[#2563eb]',
  },
];

const ProviderBrandIcon: React.FC<{ provider: ProviderMethod; className?: string }> = ({
  provider,
  className = 'h-4 w-4',
}) => {
  if (provider === 'gmail') {
    return <Mail className={className} />;
  }
  if (provider === 'whatsapp') {
    return <MessageCircle className={className} />;
  }
  if (provider === 'instagram') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
        <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
        <circle cx="12" cy="12" r="4.2" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  return <User className={className} />;
};

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialTab = 'player',
  ownerClaimed,
  ownerEnvConfigured,
  providers,
  onClose,
  onSuccess,
}) => {
  const [section, setSection] = useState<'player' | 'owner'>(initialTab);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [provider, setProvider] = useState<ProviderMethod>('gmail');

  const [identifier, setIdentifier] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  const [ownerUsername, setOwnerUsername] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    setSection(initialTab);
    setError(null);
    setInfoMsg(null);
    if (!isOpen) {
      setPassword('');
      setOwnerPassword('');
    }
  }, [initialTab, isOpen]);

  // Listen for OAuth popup completion
  useEffect(() => {
    const handleMsg = async (event: MessageEvent) => {
      if (
        !event.origin.endsWith('.run.app') &&
        !event.origin.includes('localhost') &&
        event.origin !== window.location.origin
      ) {
        return;
      }
      if (event.data?.type === 'LUTHFIAUTH_SUCCESS' && event.data?.token) {
        try {
          const res = await fetch('/api/auth/me', {
            credentials: 'include',
            headers: {
              Authorization: `Bearer ${event.data.token}`,
              'X-Requested-With': 'XMLHttpRequest',
            },
          });
          const data = await res.json();
          if (data.user) {
            onSuccess(event.data.token, data.user);
            onClose();
          }
        } catch {
          setError('Gagal menyelesaikan sesi OAuth.');
        }
      }
    };
    window.addEventListener('message', handleMsg);
    return () => window.removeEventListener('message', handleMsg);
  }, [onClose, onSuccess]);

  if (!isOpen) return null;

  const handleOAuthPopup = async (target: 'instagram' | 'tiktok') => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/auth/oauth/${target}/url`);
      const data = await res.json();
      if (!res.ok || !data.url) {
        setError(data.error || `OAuth ${target} belum dikonfigurasi.`);
        return;
      }
      const popup = window.open(data.url, `${target}_oauth`, 'width=560,height=680');
      if (!popup) {
        setError('Popup diblokir browser. Izinkan popup untuk melanjutkan.');
      }
    } catch {
      setError('Gagal memulai OAuth.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendWaOtp = async () => {
    setError(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/whatsapp/send-otp', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({ phone: identifier }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal mengirim OTP WhatsApp.');
        return;
      }
      setOtpSent(true);
      setInfoMsg(data.message || 'Kode OTP terkirim ke WhatsApp Anda.');
    } catch {
      setError('Kesalahan jaringan saat mengirim OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyWaOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/whatsapp/verify-otp', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({ phone: identifier, code: otpCode, displayName }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Verifikasi OTP gagal.');
        return;
      }
      onSuccess(data.token, data.user);
      onClose();
    } catch {
      setError('Kesalahan jaringan.');
    } finally {
      setLoading(false);
    }
  };

  const handlePlayerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const body =
        mode === 'register'
          ? {
              username: provider === 'local' ? identifier : '',
              providerHandle: provider !== 'local' ? identifier : undefined,
              displayName,
              password,
              provider,
            }
          : {
              identifier,
              password,
              provider,
            };

      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Autentikasi gagal.');
        return;
      }
      onSuccess(data.token, data.user);
      onClose();
    } catch {
      setError('Terjadi gangguan koneksi server.');
    } finally {
      setLoading(false);
    }
  };

  const handleOwnerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = ownerClaimed ? '/api/owner/login' : '/api/owner/bootstrap';
      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({
          username: ownerUsername,
          email: ownerEmail,
          displayName: 'Owner luthfigame',
          password: ownerPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Autentikasi Owner gagal.');
        return;
      }
      onSuccess(data.token, data.user);
      onClose();
    } catch {
      setError('Gagal terhubung ke server.');
    } finally {
      setLoading(false);
    }
  };

  const providerLabel =
    provider === 'whatsapp'
      ? 'Nomor WhatsApp (cth: +628123456789)'
      : provider === 'instagram'
        ? 'Username Instagram (cth: @luthfi_play)'
        : provider === 'tiktok'
          ? 'Username TikTok (cth: @luthfi.gg)'
          : provider === 'gmail'
            ? 'Alamat Gmail (cth: nama@gmail.com)'
            : 'Username (cth: luthfi_pro)';

  const activeMeta =
    PRIMARY_PROVIDERS.find((p) => p.id === provider) || {
      id: 'tiktok',
      label: 'TikTok',
      subtitle: 'Akun TikTok',
      accentClass: 'from-neutral-700 to-neutral-900',
    };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4">
      <div className="surface-card max-h-[92dvh] overflow-y-auto w-full max-w-md rounded-t-[28px] sm:rounded-[26px] p-6 pb-8 sm:pb-6 shadow-2xl">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/25 sm:hidden" />
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-4">
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight">
              {section === 'owner'
                ? ownerClaimed
                  ? 'Akses Khusus Owner'
                  : 'Klaim Akun Owner Pertama'
                : mode === 'login'
                  ? 'Masuk ke luthfigame'
                  : 'Daftar Akun Pemain'}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {section === 'owner'
                ? 'Database login & pengaturan tema hanya dapat diakses Owner.'
                : 'Hubungkan Gmail, WhatsApp, Instagram, atau Username untuk main 3D & Open Mic.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="ios-tap flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-400">
            {error}
          </div>
        )}
        {infoMsg && (
          <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-400">
            {infoMsg}
          </div>
        )}

        {section === 'player' ? (
          <div className="mt-4">
            {/* Segmented Login vs Register */}
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--bg-elevated)] p-1 mb-4">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors ${
                  mode === 'login'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Masuk Akun
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors ${
                  mode === 'register'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Daftar Baru (+10.000 Poin)
              </button>
            </div>

            {/* 4 Metode Koneksi Utama: Gmail, WhatsApp, Instagram, Username */}
            <div className="mb-3">
              <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-[var(--text-secondary)]">
                <span>Hubungkan Akun Lewat:</span>
                {provider !== 'tiktok' && (
                  <button
                    type="button"
                    onClick={() => {
                      setProvider('tiktok');
                      setError(null);
                      setOtpSent(false);
                    }}
                    className="text-[11px] font-medium text-[var(--accent)] hover:underline"
                  >
                    Pakai TikTok?
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {PRIMARY_PROVIDERS.map((item) => {
                  const active = provider === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setProvider(item.id);
                        setError(null);
                        setOtpSent(false);
                      }}
                      className={`ios-tap flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] shadow-sm'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--text-secondary)]'
                      }`}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${item.accentClass} text-white shadow`}
                      >
                        <ProviderBrandIcon provider={item.id} className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold truncate text-[var(--text-primary)]">
                            {item.label}
                          </span>
                          {active && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />}
                        </div>
                        <div className="text-[10px] text-[var(--text-secondary)] truncate">{item.subtitle}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Banner status koneksi aktif */}
            <div className="mb-3.5 flex items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[11px]">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${activeMeta.accentClass} text-white`}
                >
                  <ProviderBrandIcon provider={provider} className="h-3.5 w-3.5" />
                </span>
                <span className="truncate font-semibold text-[var(--text-primary)]">
                  Terhubung via {activeMeta.label}
                </span>
              </div>
              {provider === 'tiktok' && (
                <button
                  type="button"
                  onClick={() => setProvider('gmail')}
                  className="text-[11px] font-semibold text-[var(--accent)] hover:underline shrink-0"
                >
                  Kembali
                </button>
              )}
            </div>

            {/* Live OAuth Buttons if configured on server */}
            {provider === 'instagram' && providers.instagramOAuth && (
              <button
                type="button"
                onClick={() => handleOAuthPopup('instagram')}
                disabled={loading}
                className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#f58529] via-[#dd2a7b] to-[#8134af] py-2.5 text-sm font-semibold text-white hover:opacity-95 transition-opacity"
              >
                <ProviderBrandIcon provider="instagram" className="h-4 w-4" />
                Masuk Otomatis via Instagram OAuth
              </button>
            )}
            {provider === 'tiktok' && providers.tiktokOAuth && (
              <button
                type="button"
                onClick={() => handleOAuthPopup('tiktok')}
                disabled={loading}
                className="mb-4 w-full rounded-xl bg-neutral-900 border border-white/20 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 transition-colors"
              >
                Masuk Otomatis via TikTok OAuth
              </button>
            )}

            {/* WhatsApp Cloud API OTP option when configured */}
            {provider === 'whatsapp' && providers.whatsappCloudApi ? (
              <form onSubmit={handleVerifyWaOtp} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    {providerLabel}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="+628123456789"
                      className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                    />
                    <button
                      type="button"
                      onClick={handleSendWaOtp}
                      disabled={loading || !identifier}
                      className="rounded-xl bg-[#25d366] px-3 py-2 text-xs font-bold text-black whitespace-nowrap shrink-0"
                    >
                      Kirim OTP
                    </button>
                  </div>
                </div>
                {otpSent && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                        Nama Tampilan
                      </label>
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Nama Anda di meja game"
                        className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                        Kode OTP WhatsApp
                      </label>
                      <input
                        type="text"
                        required
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder="6 digit kode OTP"
                        className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm font-mono-num outline-none focus:border-[var(--accent)]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full rounded-xl bg-[var(--accent)] py-2.5 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] transition-colors"
                    >
                      {loading ? 'Memverifikasi...' : 'Verifikasi & Masuk'}
                    </button>
                  </>
                )}
              </form>
            ) : (
              <form onSubmit={handlePlayerSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    {providerLabel}
                  </label>
                  <input
                    type={provider === 'gmail' ? 'email' : 'text'}
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={
                      provider === 'whatsapp'
                        ? '+628123456789'
                        : provider === 'instagram'
                          ? '@username_ig'
                          : provider === 'tiktok'
                            ? '@username_tiktok'
                            : provider === 'gmail'
                              ? 'nama@gmail.com'
                              : 'username_anda'
                    }
                    className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                  />
                </div>

                {mode === 'register' && (
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                      Nama Tampilan di Game
                    </label>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Contoh: Luthfi Pro"
                      className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Kata Sandi
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] py-2.5 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] transition-colors min-h-[44px]"
                >
                  {mode === 'register' ? (
                    <UserPlus className="h-4 w-4" />
                  ) : (
                    <ProviderBrandIcon provider={provider} className="h-4 w-4" />
                  )}
                  {loading
                    ? 'Memproses...'
                    : mode === 'register'
                      ? `Daftar via ${activeMeta.label}`
                      : `Masuk via ${activeMeta.label}`}
                </button>
              </form>
            )}

            {!ownerClaimed && !ownerEnvConfigured && (
              <div className="mt-4 border-t border-[var(--border-hairline)] pt-3 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setSection('owner');
                    setError(null);
                  }}
                  className="text-xs font-semibold text-[var(--accent)] hover:underline"
                >
                  Pemilik Aplikasi (AI Studio)? Aktivasi Owner Studio
                </button>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleOwnerSubmit} className="mt-4 space-y-3">
            {!ownerClaimed && !ownerEnvConfigured && (
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-secondary)]">
                Belum ada Owner terdaftar. Daftarkan username, Gmail AI Studio, dan kata sandi Owner pertama untuk mengaktifkan Owner Studio.
              </div>
            )}

            {ownerEnvConfigured && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
                Mode Studio Sinkron Aktif: masukkan Username atau Gmail Owner serta Passcode sesuai Server Secrets.
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                {ownerClaimed ? 'Username atau Gmail Owner' : 'Username Owner'}
              </label>
              <input
                type="text"
                required
                autoComplete="username"
                value={ownerUsername}
                onChange={(e) => setOwnerUsername(e.target.value)}
                placeholder={ownerClaimed ? 'Username atau email@gmail.com' : 'Masukkan username Owner'}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
              />
            </div>

            {!ownerClaimed && !ownerEnvConfigured && (
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Gmail AI Studio Owner (opsional)
                </label>
                <input
                  type="email"
                  autoComplete="email"
                  value={ownerEmail}
                  onChange={(e) => setOwnerEmail(e.target.value)}
                  placeholder="email@gmail.com"
                  className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                {ownerEnvConfigured ? 'Passcode Owner' : 'Kata Sandi Owner (min. 8 karakter)'}
              </label>
              <input
                type="password"
                required
                autoComplete="current-password"
                minLength={ownerClaimed ? 1 : 8}
                value={ownerPassword}
                onChange={(e) => setOwnerPassword(e.target.value)}
                placeholder="Masukkan kata sandi Owner"
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] py-2.5 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] transition-colors"
            >
              {ownerClaimed ? <Lock className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
              {loading ? 'Memproses...' : ownerClaimed ? 'Masuk ke Owner Studio' : 'Klaim & Aktifkan Owner Studio'}
            </button>

            <button
              type="button"
              onClick={() => {
                setSection('player');
                setError(null);
              }}
              className="w-full py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Kembali ke Login Pemain
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
