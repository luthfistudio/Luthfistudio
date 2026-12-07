import React, { useEffect, useState } from 'react';
import { Lock, MessageCircle, ShieldCheck, UserPlus, X } from 'lucide-react';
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

type ProviderMethod = 'local' | 'whatsapp' | 'instagram' | 'tiktok';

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
  const [provider, setProvider] = useState<ProviderMethod>('whatsapp');

  const [identifier, setIdentifier] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  const [ownerUsername, setOwnerUsername] = useState('owner');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    setSection(initialTab);
    setError(null);
    setInfoMsg(null);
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
          : 'Username Pemain (cth: luthfi_pro)';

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
                  ? 'Masuk ke Akun'
                  : 'Daftar Akun Pemain'}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {section === 'owner'
                ? 'Database login & pengaturan tema hanya dapat diakses Owner.'
                : 'Bermain 3D online dan bicara lewat Open Mic bersama teman.'}
            </p>
          </div>
          <button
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
            {/* Login vs Register */}
            <div className="flex items-center justify-between text-xs mb-3">
              <span className="text-[var(--text-secondary)]">Pilih metode akun:</span>
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'login' ? 'register' : 'login');
                  setError(null);
                }}
                className="font-semibold text-[var(--accent)] hover:underline"
              >
                {mode === 'login' ? 'Belum punya akun? Daftar' : 'Sudah punya akun? Masuk'}
              </button>
            </div>

            {/* Social / Account Method Selector */}
            <div className="grid grid-cols-4 gap-1.5 mb-4">
              {(
                [
                  { id: 'whatsapp', label: 'WhatsApp' },
                  { id: 'instagram', label: 'Instagram' },
                  { id: 'tiktok', label: 'TikTok' },
                  { id: 'local', label: 'Username' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setProvider(item.id);
                    setError(null);
                    setOtpSent(false);
                  }}
                  className={`rounded-lg border px-2 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    provider === item.id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Live OAuth Buttons if configured on server */}
            {provider === 'instagram' && providers.instagramOAuth && (
              <button
                type="button"
                onClick={() => handleOAuthPopup('instagram')}
                disabled={loading}
                className="mb-4 w-full rounded-xl bg-gradient-to-r from-pink-600 to-amber-500 py-2.5 text-sm font-semibold text-white hover:opacity-95 transition-opacity"
              >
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
                      className="rounded-xl bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-[var(--accent-fg)] whitespace-nowrap shrink-0"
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
                    type="text"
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
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] py-2.5 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] transition-colors"
                >
                  {mode === 'register' ? <UserPlus className="h-4 w-4" /> : <MessageCircle className="h-4 w-4" />}
                  {loading
                    ? 'Memproses...'
                    : mode === 'register'
                      ? `Daftar via ${provider === 'local' ? 'Akun' : provider.toUpperCase()}`
                      : `Masuk via ${provider === 'local' ? 'Akun' : provider.toUpperCase()}`}
                </button>
              </form>
            )}
          </div>
        ) : (
          <form onSubmit={handleOwnerSubmit} className="mt-4 space-y-3">
            {!ownerClaimed && !ownerEnvConfigured && (
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-secondary)]">
                Belum ada Owner terdaftar. Buat kredensial Owner pertama sekarang untuk mengunci panel
                Owner dan database login.
              </div>
            )}

            {!ownerEnvConfigured && (
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Username Owner
                </label>
                <input
                  type="text"
                  required
                  value={ownerUsername}
                  onChange={(e) => setOwnerUsername(e.target.value)}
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
              {loading ? 'Memproses...' : ownerClaimed ? 'Masuk Sebagai Owner' : 'Klaim & Aktifkan Owner'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
