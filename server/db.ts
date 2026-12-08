import Database from 'better-sqlite3';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { PublicUserInfo } from '../shared/gameTypes.ts';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.resolve(dataDir, 'luthfigame.db');
export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    provider TEXT NOT NULL DEFAULT 'local',
    provider_handle TEXT,
    password_hash TEXT,
    role TEXT NOT NULL DEFAULT 'player',
    avatar_color TEXT NOT NULL DEFAULT '#F59E0B',
    avatar_url TEXT,
    points INTEGER NOT NULL DEFAULT 10000,
    owned_cues TEXT NOT NULL DEFAULT '["classic"]',
    owned_tables TEXT NOT NULL DEFAULT '["emerald_classic"]',
    owned_decals TEXT NOT NULL DEFAULT '["crown_8"]',
    equipped_cue TEXT NOT NULL DEFAULT 'classic',
    equipped_table TEXT NOT NULL DEFAULT 'emerald_classic',
    equipped_decal TEXT NOT NULL DEFAULT 'crown_8',
    created_at TEXT NOT NULL,
    last_login_at TEXT NOT NULL,
    login_count INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS login_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    username TEXT NOT NULL,
    display_name TEXT NOT NULL,
    provider TEXT NOT NULL,
    provider_handle TEXT,
    ip_address TEXT,
    user_agent TEXT,
    status TEXT NOT NULL,
    logged_in_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS site_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

// Safe migration for existing database files missing points/shop/avatar columns
const existingCols = new Set(
  (db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>).map((c) => c.name)
);
const columnMigrations: Array<[string, string]> = [
  ['avatar_url', 'TEXT'],
  ['points', 'INTEGER NOT NULL DEFAULT 10000'],
  ['owned_cues', `TEXT NOT NULL DEFAULT '["classic"]'`],
  ['owned_tables', `TEXT NOT NULL DEFAULT '["emerald_classic"]'`],
  ['owned_decals', `TEXT NOT NULL DEFAULT '["crown_8"]'`],
  ['equipped_cue', `TEXT NOT NULL DEFAULT 'classic'`],
  ['equipped_table', `TEXT NOT NULL DEFAULT 'emerald_classic'`],
  ['equipped_decal', `TEXT NOT NULL DEFAULT 'crown_8'`],
];
for (const [colName, colDef] of columnMigrations) {
  if (!existingCols.has(colName)) {
    db.exec(`ALTER TABLE users ADD COLUMN ${colName} ${colDef}`);
  }
}

const defaultSettings: Record<string, string> = {
  ui_theme: 'obsidian',
  site_title: 'luthfigame',
  announcement:
    'Selamat datang di luthfigame — Pilih arena 3D, aktifkan Open Mic, dan bermain bersama pemain online.',
};

const insertSettingStmt = db.prepare(
  'INSERT OR IGNORE INTO site_settings (key, value, updated_at) VALUES (?, ?, ?)'
);
const nowIso = new Date().toISOString();
for (const [k, v] of Object.entries(defaultSettings)) {
  insertSettingStmt.run(k, v, nowIso);
}

export interface DbUser {
  id: string;
  username: string;
  display_name: string;
  provider: 'local' | 'whatsapp' | 'instagram' | 'tiktok' | 'owner';
  provider_handle: string | null;
  password_hash: string | null;
  role: 'player' | 'owner';
  avatar_color: string;
  avatar_url: string | null;
  points: number;
  owned_cues: string;
  owned_tables: string;
  owned_decals: string;
  equipped_cue: string;
  equipped_table: string;
  equipped_decal: string;
  created_at: string;
  last_login_at: string;
  login_count: number;
}

export type PublicUser = PublicUserInfo;

function parseJsonStringArray(raw: string | null | undefined, fallback: string[]): string[] {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : fallback;
  } catch {
    return fallback;
  }
}

export function toPublicUser(user: DbUser): PublicUser {
  return {
    id: user.id,
    username: user.username,
    display_name: user.display_name,
    provider: user.provider,
    provider_handle: user.provider_handle,
    role: user.role,
    avatar_color: user.avatar_color,
    avatar_url: user.avatar_url ?? null,
    points: typeof user.points === 'number' ? user.points : 10000,
    owned_cues: parseJsonStringArray(user.owned_cues, ['classic']),
    owned_tables: parseJsonStringArray(user.owned_tables, ['emerald_classic']),
    owned_decals: parseJsonStringArray(user.owned_decals, ['crown_8']),
    equipped_cue: user.equipped_cue || 'classic',
    equipped_table: user.equipped_table || 'emerald_classic',
    equipped_decal: user.equipped_decal || 'crown_8',
    created_at: user.created_at,
    last_login_at: user.last_login_at,
    login_count: user.login_count,
  };
}

export function getPublicUserById(userId: string): PublicUser | null {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as DbUser | undefined;
  return row ? toPublicUser(row) : null;
}

export function updateUserAvatar(userId: string, avatarUrl: string | null): PublicUser | null {
  db.prepare('UPDATE users SET avatar_url = ? WHERE id = ?').run(avatarUrl, userId);
  return getPublicUserById(userId);
}

export function adjustUserPoints(userId: string, delta: number): number {
  const tx = db.transaction(() => {
    const row = db.prepare('SELECT points FROM users WHERE id = ?').get(userId) as
      | { points: number }
      | undefined;
    if (!row) return 0;
    const next = Math.max(0, Math.round((row.points ?? 10000) + delta));
    db.prepare('UPDATE users SET points = ? WHERE id = ?').run(next, userId);
    return next;
  });
  return tx();
}

export function buyPoolShopItem(
  userId: string,
  category: 'cue' | 'table' | 'decal',
  itemId: string,
  price: number
): { ok: boolean; error?: string; user?: PublicUser } {
  const ownedCol =
    category === 'cue' ? 'owned_cues' : category === 'table' ? 'owned_tables' : 'owned_decals';
  const equippedCol =
    category === 'cue' ? 'equipped_cue' : category === 'table' ? 'equipped_table' : 'equipped_decal';
  const fallback =
    category === 'cue' ? ['classic'] : category === 'table' ? ['emerald_classic'] : ['crown_8'];

  const tx = db.transaction(() => {
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as DbUser | undefined;
    if (!row) return { ok: false, error: 'Akun tidak ditemukan.' };
    const owned = parseJsonStringArray(row[ownedCol], fallback);
    if (owned.includes(itemId)) {
      db.prepare(`UPDATE users SET ${equippedCol} = ? WHERE id = ?`).run(itemId, userId);
      const refreshed = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as DbUser;
      return { ok: true, user: toPublicUser(refreshed) };
    }
    if ((row.points ?? 0) < price) {
      return { ok: false, error: 'Poin tidak cukup untuk membeli item ini.' };
    }
    const nextPoints = row.points - price;
    const nextOwned = JSON.stringify([...owned, itemId]);
    db.prepare(
      `UPDATE users SET points = ?, ${ownedCol} = ?, ${equippedCol} = ? WHERE id = ?`
    ).run(nextPoints, nextOwned, itemId, userId);
    const refreshed = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as DbUser;
    return { ok: true, user: toPublicUser(refreshed) };
  });
  return tx();
}

export function equipPoolShopItem(
  userId: string,
  category: 'cue' | 'table' | 'decal',
  itemId: string
): { ok: boolean; error?: string; user?: PublicUser } {
  const ownedCol =
    category === 'cue' ? 'owned_cues' : category === 'table' ? 'owned_tables' : 'owned_decals';
  const equippedCol =
    category === 'cue' ? 'equipped_cue' : category === 'table' ? 'equipped_table' : 'equipped_decal';
  const fallback =
    category === 'cue' ? ['classic'] : category === 'table' ? ['emerald_classic'] : ['crown_8'];

  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as DbUser | undefined;
  if (!row) return { ok: false, error: 'Akun tidak ditemukan.' };
  const owned = parseJsonStringArray(row[ownedCol], fallback);
  if (!owned.includes(itemId)) {
    return { ok: false, error: 'Anda belum memiliki item ini.' };
  }
  db.prepare(`UPDATE users SET ${equippedCol} = ? WHERE id = ?`).run(itemId, userId);
  const refreshed = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as DbUser;
  return { ok: true, user: toPublicUser(refreshed) };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function timingSafeStringMatch(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createSession(userId: string): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = Date.now() + 1000 * 60 * 60 * 24 * 7; // 7 days
  db.prepare(
    'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
  ).run(tokenHash, userId, expiresAt, new Date().toISOString());
  return rawToken;
}

export function getUserByToken(rawToken: string | undefined): PublicUser | null {
  if (!rawToken) return null;
  const tokenHash = hashToken(rawToken);
  const row = db
    .prepare(
      `SELECT u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`
    )
    .get(tokenHash, Date.now()) as DbUser | undefined;
  return row ? toPublicUser(row) : null;
}

export function revokeSession(rawToken: string): void {
  const tokenHash = hashToken(rawToken);
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
}

export function recordLoginLog(params: {
  userId: string;
  username: string;
  displayName: string;
  provider: string;
  providerHandle: string | null;
  ipAddress: string;
  userAgent: string;
  status: 'success' | 'failed';
}): void {
  db.prepare(
    `INSERT INTO login_logs (user_id, username, display_name, provider, provider_handle, ip_address, user_agent, status, logged_in_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    params.userId,
    params.username,
    params.displayName,
    params.provider,
    params.providerHandle,
    params.ipAddress,
    params.userAgent.slice(0, 240),
    params.status,
    new Date().toISOString()
  );
}

export function getSiteSettings(): Record<string, string> {
  const rows = db.prepare('SELECT key, value FROM site_settings').all() as Array<{
    key: string;
    value: string;
  }>;
  const result: Record<string, string> = { ...defaultSettings };
  for (const row of rows) {
    result[row.key] = row.value;
  }
  return result;
}

export function updateSiteSetting(key: string, value: string): void {
  db.prepare(
    `INSERT INTO site_settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  ).run(key, value, new Date().toISOString());
}

export function hasOwnerAccount(): boolean {
  const row = db
    .prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'owner'")
    .get() as { cnt: number };
  return row.cnt > 0;
}
