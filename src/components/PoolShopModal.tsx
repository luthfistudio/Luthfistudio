import React, { useState } from 'react';
import { Award, Check, Coins, Minus, Paintbrush, Plus, ShoppingBag, Swords, Trophy, Users, X } from 'lucide-react';
import {
  ChessMode,
  POOL_BET_OPTIONS,
  POOL_CUES,
  POOL_DECALS,
  POOL_TABLES,
  PoolMode,
  PublicUserInfo,
} from '../../shared/gameTypes';

interface PoolShopModalProps {
  isOpen: boolean;
  user: PublicUserInfo;
  authToken: string | null;
  onClose: () => void;
  onUserUpdated: (user: PublicUserInfo) => void;
}

/**
 * Toko perlengkapan Pool: Stik Biliar, Warna Meja, dan Gambar Tengah Meja menggunakan Poin pemain.
 */
export const PoolShopModal: React.FC<PoolShopModalProps> = ({
  isOpen,
  user,
  authToken,
  onClose,
  onUserUpdated,
}) => {
  const [tab, setTab] = useState<'cue' | 'table' | 'decal'>('cue');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const callShopApi = async (endpoint: '/api/shop/buy' | '/api/shop/equip', category: 'cue' | 'table' | 'decal', itemId: string) => {
    setError(null);
    setBusyId(itemId);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;

      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ category, itemId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal memproses toko.');
        return;
      }
      if (data.user) {
        onUserUpdated(data.user);
      }
    } catch {
      setError('Gagal terhubung ke server.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4">
      <div className="surface-card flex max-h-[90dvh] w-full max-w-2xl flex-col rounded-t-[28px] sm:rounded-[26px] p-6 pb-8 sm:pb-6 shadow-2xl">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/25 sm:hidden" />
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[var(--accent)] text-[var(--accent-fg)] shadow-sm">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold">Toko Stik & Meja Biliar</h2>
              <div className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-amber-400 font-mono-num">
                <Coins className="h-3.5 w-3.5" />
                <span>Saldo Anda: {user.points.toLocaleString('id-ID')} Poin</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Toko"
            className="ios-tap flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-1 rounded-[12px] bg-[var(--bg-elevated)] p-1">
          {(
            [
              { id: 'cue', label: 'Stik Biliar' },
              { id: 'table', label: 'Warna Meja' },
              { id: 'decal', label: 'Gambar Meja' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setError(null);
              }}
              className={`ios-tap min-h-[38px] rounded-[9px] text-xs font-semibold transition-all ${
                tab === t.id
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs text-red-400">
            {error}
          </div>
        )}

        <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1">
          {tab === 'cue' &&
            POOL_CUES.map((item) => {
              const owned = user.owned_cues.includes(item.id);
              const equipped = user.equipped_cue === item.id;
              return (
                <div
                  key={item.id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border p-3.5 ${
                    equipped
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]'
                  }`}
                >
                  <div className="flex flex-col gap-2 min-w-0 flex-1">
                    {/* Pratinjau Stik Biliar Real-Life Memanjang */}
                    <div className="flex h-11 w-full items-center rounded-xl border border-white/10 bg-[#070a11] px-3 shadow-inner">
                      <svg
                        viewBox="0 0 360 28"
                        className="h-5 w-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                      >
                        <defs>
                          <linearGradient id={`cue-shine-${item.id}`} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.35" />
                            <stop offset="45%" stopColor="#ffffff" stopOpacity="0.06" />
                            <stop offset="100%" stopColor="#000000" stopOpacity="0.4" />
                          </linearGradient>
                        </defs>
                        {/* Karet bumper pangkal */}
                        <rect x="2" y="7" width="8" height="14" rx="2" fill="#09090b" />
                        {/* Pangkal kayu & butt */}
                        <polygon points="10,7 175,9.5 175,18.5 10,21" fill={item.buttHex} />
                        {/* Cincin pangkal */}
                        <rect x="14" y="7.2" width="4" height="13.6" fill={item.ringHex} />
                        {/* Lilitan pegangan (wrap) */}
                        <polygon points="48,7.8 112,8.8 112,19.2 48,20.2" fill={item.wrapHex} />
                        <rect x="46" y="7.8" width="3" height="12.4" fill={item.ringHex} />
                        <rect x="111" y="8.8" width="3" height="10.4" fill={item.ringHex} />
                        {/* Pola tatah mata tombak / api / cincin / karbon */}
                        {(item.stylePattern === 'points' || item.stylePattern === 'royal') && (
                          <>
                            <polygon points="116,9.5 164,11.5 116,13.5" fill={item.ringHex} opacity="0.92" />
                            <polygon points="116,14.5 164,16.5 116,18.5" fill={item.ringHex} opacity="0.92" />
                          </>
                        )}
                        {item.stylePattern === 'flame' && (
                          <>
                            <path d="M115 9.5 Q140 8 168 12 Q140 13.5 115 12.5 Z" fill={item.ringHex} />
                            <path d="M115 15.5 Q140 14.5 168 16 Q140 20 115 18.5 Z" fill={item.ringHex} />
                          </>
                        )}
                        {item.stylePattern === 'rings' && (
                          <>
                            <rect x="124" y="9" width="3" height="10" fill={item.ringHex} />
                            <rect x="138" y="9.2" width="3" height="9.6" fill={item.ringHex} />
                            <rect x="154" y="9.4" width="3" height="9.2" fill={item.ringHex} />
                          </>
                        )}
                        {item.stylePattern === 'carbon' && (
                          <>
                            <rect x="120" y="9.5" width="46" height="9" fill="#1e293b" opacity="0.65" />
                            <rect x="128" y="9.5" width="3" height="9" fill={item.ringHex} opacity="0.85" />
                            <rect x="148" y="9.5" width="3" height="9" fill={item.ringHex} opacity="0.85" />
                          </>
                        )}
                        {/* Sambungan logam (joint collar) */}
                        <rect x="171" y="9.4" width="7" height="9.2" fill={item.ringHex} />
                        {/* Shaft tirus maple/karbon */}
                        <polygon points="178,9.6 342,11.5 342,16.5 178,18.4" fill={item.shaftHex} />
                        {/* Ferrule putih */}
                        <rect x="342" y="11.5" width="9" height="5" fill="#f8fafc" />
                        {/* Tip kapur */}
                        <rect x="351" y="11.6" width="6" height="4.8" rx="1.8" fill={item.tipHex} />
                        {/* Kilap silinder 3D */}
                        <polygon points="10,7 357,11.6 357,16.4 10,21" fill={`url(#cue-shine-${item.id})`} />
                      </svg>
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold">{item.name}</div>
                      <div className="text-xs text-[var(--text-secondary)]">{item.desc}</div>
                    </div>
                  </div>
                  <ShopActionButton
                    owned={owned}
                    equipped={equipped}
                    price={item.price}
                    userPoints={user.points}
                    busy={busyId === item.id}
                    onBuy={() => callShopApi('/api/shop/buy', 'cue', item.id)}
                    onEquip={() => callShopApi('/api/shop/equip', 'cue', item.id)}
                  />
                </div>
              );
            })}

          {tab === 'table' &&
            POOL_TABLES.map((item) => {
              const owned = user.owned_tables.includes(item.id);
              const equipped = user.equipped_table === item.id;
              return (
                <div
                  key={item.id}
                  className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-3.5 ${
                    equipped
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    {/* Pratinjau Meja Biliar Real-Life (Tampak Atas seperti Foto Turnamen) */}
                    <div className="relative flex h-16 w-28 shrink-0 items-center justify-center rounded-xl bg-[#07090f] p-1.5 border border-white/10">
                      <div
                        className="relative h-full w-22 rounded-[7px] p-[5px] shadow-md"
                        style={{ backgroundColor: item.woodHex }}
                      >
                        {/* 4 Siku logam pojok & 2 jembatan tengah */}
                        <span className="absolute -top-0.5 -left-0.5 h-2.5 w-2.5 rounded-tl-[6px]" style={{ backgroundColor: item.pocketTrimHex }} />
                        <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-tr-[6px]" style={{ backgroundColor: item.pocketTrimHex }} />
                        <span className="absolute -bottom-0.5 -left-0.5 h-2.5 w-2.5 rounded-bl-[6px]" style={{ backgroundColor: item.pocketTrimHex }} />
                        <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-br-[6px]" style={{ backgroundColor: item.pocketTrimHex }} />
                        <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 h-1.5 w-2.5 rounded-b-sm" style={{ backgroundColor: item.pocketTrimHex }} />
                        <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 h-1.5 w-2.5 rounded-t-sm" style={{ backgroundColor: item.pocketTrimHex }} />

                        {/* Karpet meja + garis baulk + 6 lubang */}
                        <div
                          className="relative h-full w-full rounded-[3px] overflow-hidden"
                          style={{
                            background: `radial-gradient(circle at 50% 50%, ${item.feltHiHex}, ${item.feltBaseHex})`,
                          }}
                        >
                          <div className="absolute inset-y-0 left-[26%] w-px bg-white/30" />
                          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-4 w-4 rounded-full border border-white/25" />
                          <span className="absolute top-0 left-0 h-2 w-2 rounded-full bg-black -translate-x-1/3 -translate-y-1/3" />
                          <span className="absolute top-0 right-0 h-2 w-2 rounded-full bg-black translate-x-1/3 -translate-y-1/3" />
                          <span className="absolute bottom-0 left-0 h-2 w-2 rounded-full bg-black -translate-x-1/3 translate-y-1/3" />
                          <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-black translate-x-1/3 translate-y-1/3" />
                          <span className="absolute top-0 left-1/2 h-1.5 w-1.5 rounded-full bg-black -translate-x-1/2 -translate-y-1/3" />
                          <span className="absolute bottom-0 left-1/2 h-1.5 w-1.5 rounded-full bg-black -translate-x-1/2 translate-y-1/3" />
                        </div>
                      </div>
                      {/* Rel kembalian bola krom di kanan meja */}
                      <div className="ml-1 flex h-11 w-2 flex-col items-center justify-end gap-0.5 rounded-full border border-slate-300/60 bg-slate-900/90 py-0.5">
                        <span className="h-1 w-1 rounded-full bg-amber-400" />
                        <span className="h-1 w-1 rounded-full bg-red-500" />
                      </div>
                    </div>

                    <div className="min-w-0">
                      <div className="text-sm font-bold">{item.name}</div>
                      <div className="text-xs text-[var(--text-secondary)]">{item.desc}</div>
                    </div>
                  </div>
                  <ShopActionButton
                    owned={owned}
                    equipped={equipped}
                    price={item.price}
                    userPoints={user.points}
                    busy={busyId === item.id}
                    onBuy={() => callShopApi('/api/shop/buy', 'table', item.id)}
                    onEquip={() => callShopApi('/api/shop/equip', 'table', item.id)}
                  />
                </div>
              );
            })}

          {tab === 'decal' &&
            POOL_DECALS.map((item) => {
              const owned = user.owned_decals.includes(item.id);
              const equipped = user.equipped_decal === item.id;
              return (
                <div
                  key={item.id}
                  className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 ${
                    equipped
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl border-2 bg-[#083824] shadow-inner"
                      style={{ borderColor: item.accentHex, color: item.accentHex }}
                    >
                      <Paintbrush className="h-4 w-4" />
                      <span className="mt-0.5 text-[8px] font-black tracking-wider uppercase">DECAL</span>
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold">{item.name}</div>
                      <div className="text-xs text-[var(--text-secondary)]">{item.desc}</div>
                    </div>
                  </div>
                  <ShopActionButton
                    owned={owned}
                    equipped={equipped}
                    price={item.price}
                    userPoints={user.points}
                    busy={busyId === item.id}
                    onBuy={() => callShopApi('/api/shop/buy', 'decal', item.id)}
                    onEquip={() => callShopApi('/api/shop/equip', 'decal', item.id)}
                  />
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
};

const ShopActionButton: React.FC<{
  owned: boolean;
  equipped: boolean;
  price: number;
  userPoints: number;
  busy: boolean;
  onBuy: () => void;
  onEquip: () => void;
}> = ({ owned, equipped, price, userPoints, busy, onBuy, onEquip }) => {
  if (equipped) {
    return (
      <span className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--accent)] px-3.5 text-xs font-bold text-[var(--accent)] whitespace-nowrap">
        <Check className="h-3.5 w-3.5" />
        Dipakai
      </span>
    );
  }
  if (owned) {
    return (
      <button
        type="button"
        disabled={busy}
        onClick={onEquip}
        className="min-h-[40px] rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] px-4 text-xs font-bold hover:border-[var(--accent)] transition-colors whitespace-nowrap"
      >
        {busy ? 'Memasang...' : 'Pasang'}
      </button>
    );
  }
  const affordable = userPoints >= price;
  return (
    <button
      type="button"
      disabled={busy || !affordable}
      onClick={onBuy}
      className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-bold text-black hover:bg-amber-400 disabled:opacity-40 transition-colors whitespace-nowrap font-mono-num"
    >
      <Coins className="h-3.5 w-3.5" />
      {busy ? 'Membeli...' : `Beli ${price.toLocaleString('id-ID')}`}
    </button>
  );
};

interface PoolRoomConfigModalProps {
  isOpen: boolean;
  withBot: boolean;
  userPoints: number;
  onClose: () => void;
  onConfirm: (poolMode: PoolMode, betAmount: number, withBot: boolean, maxPlayers?: number) => void;
}

const TOURNAMENT_PRESETS = [4, 6, 8, 12, 16];

/**
 * Dialog pengaturan Mode (8 Ball / 9 Ball / Turnamen Custom) dan Pilihan Taruhan Poin sebelum membuat meja Pool.
 */
export const PoolRoomConfigModal: React.FC<PoolRoomConfigModalProps> = ({
  isOpen,
  withBot,
  userPoints,
  onClose,
  onConfirm,
}) => {
  const [poolMode, setPoolMode] = useState<PoolMode>('8ball');
  const [betAmount, setBetAmount] = useState<number>(100);
  const [playBot, setPlayBot] = useState<boolean>(withBot);
  const [tournamentPlayers, setTournamentPlayers] = useState<number>(4);

  React.useEffect(() => {
    setPlayBot(withBot);
  }, [withBot, isOpen]);

  if (!isOpen) return null;

  const clampTournament = (val: number) => Math.max(3, Math.min(16, Math.round(val || 4)));

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4">
      <div className="surface-card max-h-[92dvh] overflow-y-auto w-full max-w-lg rounded-t-[28px] sm:rounded-[26px] p-6 pb-8 sm:pb-6 shadow-2xl space-y-5">
        <div className="mx-auto -mt-1 h-1 w-10 rounded-full bg-white/25 sm:hidden" />
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-4">
          <div>
            <h2 className="font-display text-xl font-bold">Pilih Mode &amp; Taruhan Pool</h2>
            <div className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-amber-400 font-mono-num">
              <Coins className="h-3.5 w-3.5" />
              <span>Poin Anda: {userPoints.toLocaleString('id-ID')}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="ios-tap flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold text-[var(--text-secondary)]">Pilih Mode Permainan</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(
              [
                { id: '8ball', title: '8 Ball', desc: '2 Pemain · Klasik 15 Bola', icon: Award },
                { id: '9ball', title: '9 Ball', desc: '2 Pemain · Bola Terkecil', icon: Award },
                { id: 'tournament', title: 'Turnamen', desc: '3–16 Pemain · Sistem Gugur', icon: Trophy },
              ] as const
            ).map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPoolMode(m.id)}
                  className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors ${
                    poolMode === m.id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--text-secondary)]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-sm font-bold">
                    <Icon className="h-4 w-4 text-[var(--accent)]" />
                    <span>{m.title}</span>
                  </div>
                  <span className="text-[11px] text-[var(--text-secondary)]">{m.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        {poolMode === 'tournament' && (
          <div className="space-y-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-[var(--text-secondary)]">
                <Users className="h-3.5 w-3.5 text-[var(--accent)]" />
                Jumlah Peserta Turnamen (3–16)
              </span>
              <span className="font-mono-num font-bold text-[var(--accent)]">
                {tournamentPlayers} Orang
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {TOURNAMENT_PRESETS.map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setTournamentPlayers(cnt)}
                  className={`min-h-[36px] rounded-lg border text-xs font-bold font-mono-num transition-colors ${
                    tournamentPlayers === cnt
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  {cnt}P
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span className="text-[11px] text-[var(--text-secondary)]">Atur Custom:</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTournamentPlayers((n) => clampTournament(n - 1))}
                  aria-label="Kurangi peserta"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent)]"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <input
                  type="number"
                  min={3}
                  max={16}
                  value={tournamentPlayers}
                  onChange={(e) => setTournamentPlayers(clampTournament(Number(e.target.value)))}
                  className="h-8 w-14 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-center font-mono-num text-xs font-bold outline-none focus:border-[var(--accent)]"
                />
                <button
                  type="button"
                  onClick={() => setTournamentPlayers((n) => clampTournament(n + 1))}
                  aria-label="Tambah peserta"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <div className="text-xs font-semibold text-[var(--text-secondary)]">
            Taruhan Poin (Pemenang Ambil Semua Pot)
          </div>
          <div className="grid grid-cols-3 gap-2">
            {POOL_BET_OPTIONS.map((bet) => {
              const affordable = bet === 0 || userPoints >= bet;
              return (
                <button
                  key={bet}
                  type="button"
                  disabled={!affordable}
                  onClick={() => setBetAmount(bet)}
                  className={`min-h-[42px] rounded-xl border px-3 text-xs font-bold font-mono-num transition-colors disabled:opacity-35 ${
                    betAmount === bet
                      ? 'border-amber-400 bg-amber-500 text-black'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-amber-400'
                  }`}
                >
                  {bet === 0 ? 'Gratis (0)' : `${bet.toLocaleString('id-ID')} Poin`}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-4 py-3">
          <span className="text-xs font-semibold">Lawan Awal</span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setPlayBot(false)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                !playBot ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'text-[var(--text-secondary)]'
              }`}
            >
              Multiplayer Online
            </button>
            <button
              type="button"
              onClick={() => setPlayBot(true)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                playBot ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'text-[var(--text-secondary)]'
              }`}
            >
              Otomatis + Bot
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            onConfirm(
              poolMode,
              betAmount,
              playBot,
              poolMode === 'tournament' ? tournamentPlayers : 2
            )
          }
          className="min-h-[46px] w-full rounded-xl bg-[var(--accent)] py-3 text-sm font-bold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] transition-colors"
        >
          Buat Meja{' '}
          {poolMode === '9ball'
            ? '9 Ball'
            : poolMode === 'tournament'
              ? `Turnamen Pool (${tournamentPlayers} Pemain)`
              : '8 Ball Pool'}
        </button>
      </div>
    </div>
  );
};

interface ChessRoomConfigModalProps {
  isOpen: boolean;
  withBot: boolean;
  onClose: () => void;
  onConfirm: (chessMode: ChessMode, withBot: boolean, maxPlayers: number) => void;
}

/**
 * Dialog pengaturan Mode Catur (Duel 1v1 atau Turnamen Custom 3–16 Pemain) sebelum membuat meja Catur.
 */
export const ChessRoomConfigModal: React.FC<ChessRoomConfigModalProps> = ({
  isOpen,
  withBot,
  onClose,
  onConfirm,
}) => {
  const [chessMode, setChessMode] = useState<ChessMode>('1v1');
  const [playBot, setPlayBot] = useState<boolean>(withBot);
  const [tournamentPlayers, setTournamentPlayers] = useState<number>(4);

  React.useEffect(() => {
    setPlayBot(withBot);
  }, [withBot, isOpen]);

  if (!isOpen) return null;

  const clampTournament = (val: number) => Math.max(3, Math.min(16, Math.round(val || 4)));

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4">
      <div className="surface-card max-h-[92dvh] overflow-y-auto w-full max-w-lg rounded-t-[28px] sm:rounded-[26px] p-6 pb-8 sm:pb-6 shadow-2xl space-y-5">
        <div className="mx-auto -mt-1 h-1 w-10 rounded-full bg-white/25 sm:hidden" />
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-4">
          <div>
            <h2 className="font-display text-xl font-bold">Pilih Mode Catur 3D</h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Main duel 1v1 atau adakan Turnamen Sistem Gugur hingga 16 pemain.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="ios-tap flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold text-[var(--text-secondary)]">Mode Permainan</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setChessMode('1v1')}
              className={`flex flex-col items-start gap-1 rounded-xl border p-3.5 text-left transition-colors ${
                chessMode === '1v1'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--text-secondary)]'
              }`}
            >
              <div className="flex items-center gap-1.5 text-sm font-bold">
                <Swords className="h-4 w-4 text-[var(--accent)]" />
                <span>Duel 1v1</span>
              </div>
              <span className="text-[11px] text-[var(--text-secondary)]">2 Pemain · Putih vs Hitam</span>
            </button>

            <button
              type="button"
              onClick={() => setChessMode('tournament')}
              className={`flex flex-col items-start gap-1 rounded-xl border p-3.5 text-left transition-colors ${
                chessMode === 'tournament'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--text-secondary)]'
              }`}
            >
              <div className="flex items-center gap-1.5 text-sm font-bold">
                <Trophy className="h-4 w-4 text-[var(--accent)]" />
                <span>Turnamen Custom</span>
              </div>
              <span className="text-[11px] text-[var(--text-secondary)]">3–16 Pemain · Sistem Gugur</span>
            </button>
          </div>
        </div>

        {chessMode === 'tournament' && (
          <div className="space-y-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-[var(--text-secondary)]">
                <Users className="h-3.5 w-3.5 text-[var(--accent)]" />
                Jumlah Peserta Turnamen (3–16)
              </span>
              <span className="font-mono-num font-bold text-[var(--accent)]">
                {tournamentPlayers} Orang
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {TOURNAMENT_PRESETS.map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setTournamentPlayers(cnt)}
                  className={`min-h-[36px] rounded-lg border text-xs font-bold font-mono-num transition-colors ${
                    tournamentPlayers === cnt
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  {cnt}P
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span className="text-[11px] text-[var(--text-secondary)]">Atur Custom:</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTournamentPlayers((n) => clampTournament(n - 1))}
                  aria-label="Kurangi peserta"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent)]"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <input
                  type="number"
                  min={3}
                  max={16}
                  value={tournamentPlayers}
                  onChange={(e) => setTournamentPlayers(clampTournament(Number(e.target.value)))}
                  className="h-8 w-14 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-center font-mono-num text-xs font-bold outline-none focus:border-[var(--accent)]"
                />
                <button
                  type="button"
                  onClick={() => setTournamentPlayers((n) => clampTournament(n + 1))}
                  aria-label="Tambah peserta"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-4 py-3">
          <span className="text-xs font-semibold">Lawan Awal</span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setPlayBot(false)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                !playBot ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'text-[var(--text-secondary)]'
              }`}
            >
              Multiplayer Online
            </button>
            <button
              type="button"
              onClick={() => setPlayBot(true)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                playBot ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'text-[var(--text-secondary)]'
              }`}
            >
              Otomatis + Bot
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onConfirm(chessMode, playBot, chessMode === 'tournament' ? tournamentPlayers : 2)}
          className="min-h-[46px] w-full rounded-xl bg-[var(--accent)] py-3 text-sm font-bold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] transition-colors"
        >
          {chessMode === 'tournament'
            ? `Buat Turnamen Catur (${tournamentPlayers} Pemain)`
            : 'Buat Meja Catur 1v1'}
        </button>
      </div>
    </div>
  );
};

interface TableBetConfigModalProps {
  isOpen: boolean;
  gameType: 'gaple' | 'qiuqiu' | 'cangkul';
  initialSlots: number;
  withBot: boolean;
  userPoints: number;
  onClose: () => void;
  onConfirm: (slots: number, betAmount: number, withBot: boolean) => void;
}

const TABLE_GAME_TITLES: Record<'gaple' | 'qiuqiu' | 'cangkul', string> = {
  gaple: 'Gaple Domino',
  qiuqiu: 'Domino Qiu Qiu',
  cangkul: 'Kartu Remi Cangkul',
};

/**
 * Dialog pengaturan Slot Pemain & Taruhan Poin / Koin sebelum game Gaple, QiuQiu, atau Cangkul dimulai.
 */
export const TableBetConfigModal: React.FC<TableBetConfigModalProps> = ({
  isOpen,
  gameType,
  initialSlots,
  withBot,
  userPoints,
  onClose,
  onConfirm,
}) => {
  const slotOptions = gameType === 'gaple' ? [2, 4] : gameType === 'qiuqiu' ? [2, 4, 6] : [2, 4, 6, 8];
  const [slots, setSlots] = useState<number>(initialSlots);
  const [betAmount, setBetAmount] = useState<number>(100);
  const [playBot, setPlayBot] = useState<boolean>(withBot);

  React.useEffect(() => {
    setSlots(slotOptions.includes(initialSlots) ? initialSlots : slotOptions[0]);
    setPlayBot(withBot);
    if (betAmount > userPoints) setBetAmount(0);
  }, [gameType, initialSlots, withBot, isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isOpen) return null;

  const estimatedPot = betAmount * slots;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4">
      <div className="surface-card max-h-[92dvh] overflow-y-auto w-full max-w-lg rounded-t-[28px] sm:rounded-[26px] p-6 pb-8 sm:pb-6 shadow-2xl space-y-5">
        <div className="mx-auto -mt-1 h-1 w-10 rounded-full bg-white/25 sm:hidden" />
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-4">
          <div>
            <h2 className="font-display text-xl font-bold">
              Taruhan & Slot {TABLE_GAME_TITLES[gameType]}
            </h2>
            <div className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-amber-400 font-mono-num">
              <Coins className="h-3.5 w-3.5" />
              <span>Saldo Anda: {userPoints.toLocaleString('id-ID')} Poin</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="ios-tap flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold text-[var(--text-secondary)]">Pilih Jumlah Pemain</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {slotOptions.map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => setSlots(cnt)}
                className={`min-h-[42px] rounded-xl border px-3 text-xs font-bold font-mono-num transition-colors ${
                  slots === cnt
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--accent)]'
                }`}
              >
                {cnt} Pemain
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--text-secondary)]">
              Taruhan Poin / Koin (Sebelum Mulai)
            </span>
            {betAmount > 0 && (
              <span className="font-mono-num font-bold text-emerald-400">
                Pot Hadiah: {estimatedPot.toLocaleString('id-ID')} Poin
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {POOL_BET_OPTIONS.map((bet) => {
              const affordable = bet === 0 || userPoints >= bet;
              return (
                <button
                  key={bet}
                  type="button"
                  disabled={!affordable}
                  onClick={() => setBetAmount(bet)}
                  className={`min-h-[42px] rounded-xl border px-3 text-xs font-bold font-mono-num transition-colors disabled:opacity-35 ${
                    betAmount === bet
                      ? 'border-amber-400 bg-amber-500 text-black'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-amber-400'
                  }`}
                >
                  {bet === 0 ? 'Gratis (0)' : `${bet.toLocaleString('id-ID')} Poin`}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-4 py-3">
          <span className="text-xs font-semibold">Mode Meja</span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setPlayBot(false)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                !playBot ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'text-[var(--text-secondary)]'
              }`}
            >
              Multiplayer Online
            </button>
            <button
              type="button"
              onClick={() => setPlayBot(true)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                playBot ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'text-[var(--text-secondary)]'
              }`}
            >
              Otomatis + Bot
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onConfirm(slots, betAmount, playBot)}
          className="min-h-[46px] w-full rounded-xl bg-[var(--accent)] py-3 text-sm font-bold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] transition-colors"
        >
          {playBot
            ? `Mulai Lawan Bot (${slots} Pemain · ${betAmount === 0 ? 'Gratis' : `${betAmount.toLocaleString('id-ID')} Poin`})`
            : `Buat Meja Online (${slots} Pemain)`}
        </button>
      </div>
    </div>
  );
};
