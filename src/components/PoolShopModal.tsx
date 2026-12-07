import React, { useState } from 'react';
import { Award, Check, Coins, Paintbrush, ShoppingBag, Trophy, X } from 'lucide-react';
import {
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
                  className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 ${
                    equipped
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="flex h-10 w-20 shrink-0 items-center rounded-lg border border-white/10 bg-[#07090f] px-2">
                      <div className="h-2 w-8 rounded-l-full" style={{ backgroundColor: item.buttHex }} />
                      <div className="h-1.5 w-7" style={{ backgroundColor: item.shaftHex }} />
                      <div className="h-1.5 w-2 rounded-r-full" style={{ backgroundColor: item.tipHex }} />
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
                  className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 ${
                    equipped
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      className="flex h-11 w-16 shrink-0 items-center justify-center rounded-lg border-4 shadow-inner"
                      style={{ backgroundColor: item.feltBaseHex, borderColor: item.woodHex }}
                    >
                      <span
                        className="h-3 w-3 rounded-full opacity-75"
                        style={{ backgroundColor: item.feltHiHex }}
                      />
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
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-[#0a0f1a]"
                      style={{ color: item.accentHex }}
                    >
                      <Paintbrush className="h-5 w-5" />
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
  onConfirm: (poolMode: PoolMode, betAmount: number, withBot: boolean) => void;
}

/**
 * Dialog pengaturan Mode (8 Ball / 9 Ball / Turnamen) dan Pilihan Taruhan Poin sebelum membuat meja Pool.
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

  React.useEffect(() => {
    setPlayBot(withBot);
  }, [withBot, isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4">
      <div className="surface-card max-h-[92dvh] overflow-y-auto w-full max-w-lg rounded-t-[28px] sm:rounded-[26px] p-6 pb-8 sm:pb-6 shadow-2xl space-y-5">
        <div className="mx-auto -mt-1 h-1 w-10 rounded-full bg-white/25 sm:hidden" />
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-4">
          <div>
            <h2 className="font-display text-xl font-bold">Pilih Mode & Taruhan Pool</h2>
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
                { id: 'tournament', title: 'Turnamen', desc: '4 Pemain · Sistem Gugur', icon: Trophy },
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
          onClick={() => onConfirm(poolMode, betAmount, playBot)}
          className="min-h-[46px] w-full rounded-xl bg-[var(--accent)] py-3 text-sm font-bold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] transition-colors"
        >
          Buat Meja {poolMode === '9ball' ? '9 Ball' : poolMode === 'tournament' ? 'Turnamen Pool' : '8 Ball Pool'}
        </button>
      </div>
    </div>
  );
};
