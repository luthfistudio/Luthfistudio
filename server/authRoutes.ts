import crypto from 'crypto';
import express, { NextFunction, Request, Response } from 'express';
import { POOL_CUES, POOL_DECALS, POOL_TABLES } from '../shared/gameTypes.ts';
import {
  buyPoolShopItem,
  createSession,
  db,
  DbUser,
  equipPoolShopItem,
  getSiteSettings,
  getUserByToken,
  hashPassword,
  hasOwnerAccount,
  PublicUser,
  recordLoginLog,
  revokeSession,
  timingSafeStringMatch,
  toPublicUser,
  updateSiteSetting,
  updateUserAvatar,
  verifyPassword,
} from './db.ts';

export interface AuthenticatedRequest extends Request {
  user?: PublicUser;
  authToken?: string;
  authViaCookie?: boolean;
}

const SESSION_COOKIE = 'luthfi_session';

const AVATAR_PALETTE = [
  '#F59E0B',
  '#10B981',
  '#3B82F6',
  '#EF4444',
  '#8B5CF6',
  '#EC4899',
  '#14B8A6',
];

const VALID_THEMES = ['obsidian', 'emerald', 'ivory', 'crimson'] as const;

// In-memory WhatsApp OTP store when Meta Cloud API is configured
const whatsappOtps = new Map<
  string,
  { code: string; expiresAt: number; attempts: number }
>();

// Short-lived OAuth state tokens
const oauthStates = new Map<string, { provider: 'instagram' | 'tiktok'; expiresAt: number }>();

function extractBearer(req: Request): string | undefined {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return undefined;
  return auth.slice(7).trim();
}

export function parseCookieValue(cookieHeader: string | undefined, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(eqIdx + 1).trim());
      } catch {
        return part.slice(eqIdx + 1).trim();
      }
    }
  }
  return undefined;
}

function setSessionCookie(req: Request, res: Response, rawToken: string): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${60 * 60 * 24 * 7}`,
  ];
  if (isHttps) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [`${SESSION_COOKIE}=`, 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (isHttps) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function isSameOriginMutation(req: Request): boolean {
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

export function attachAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const bearer = extractBearer(req);
  const cookieToken = !bearer ? parseCookieValue(req.headers.cookie, SESSION_COOKIE) : undefined;
  const token = bearer || cookieToken;
  if (token) {
    const user = getUserByToken(token);
    if (user) {
      if (!bearer && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !isSameOriginMutation(req)) {
        res.status(403).json({ error: 'Origin permintaan tidak valid.' });
        return;
      }
      req.user = user;
      req.authToken = token;
      req.authViaCookie = !bearer;
    }
  }
  next();
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Silakan login terlebih dahulu.' });
    return;
  }
  next();
}

export function requireOwner(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'owner') {
    res.status(403).json({ error: 'Akses ditolak. Hanya Owner yang dapat melihat halaman ini.' });
    return;
  }
  next();
}

function getAppBaseUrl(req: Request): string {
  const envUrl = process.env.APP_URL;
  if (envUrl && envUrl !== 'MY_APP_URL' && envUrl.startsWith('http')) {
    return envUrl.replace(/\/$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || 'localhost:3000';
  return `${proto}://${host}`;
}

function normalizeHandle(raw: string): string {
  return raw.trim().replace(/^@+/, '').toLowerCase();
}

function normalizePhone(raw: string): string {
  return raw.replace(/[^\d+]/g, '');
}

export function createAuthRouter(options: {
  onThemeUpdated: (settings: Record<string, string>) => void;
  getLiveLobbyStats: () => { activeRooms: number; onlinePlayers: number };
  onProfileUpdated?: (user: PublicUser) => void;
  onOwnerDataChanged?: (reason: string) => void;
}) {
  const router = express.Router();
  router.use(attachAuth);

  /** Memverifikasi kredensial Owner dari Server Secrets (OWNER_PASSCODE + OWNER_USERNAME atau OWNER_EMAIL) dan menyinkronkan akun Owner di database. */
  function authenticateEnvOwner(cleanIdentifier: string, rawPw: string): DbUser | null {
    const envPasscode = process.env.OWNER_PASSCODE?.trim();
    if (!envPasscode || !timingSafeStringMatch(rawPw, envPasscode)) {
      return null;
    }
    const envOwnerUser = process.env.OWNER_USERNAME?.trim().toLowerCase();
    const envOwnerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();
    if (envOwnerUser || envOwnerEmail) {
      if (!cleanIdentifier) return null;
      const matchesUser = Boolean(envOwnerUser && timingSafeStringMatch(cleanIdentifier, envOwnerUser));
      const matchesEmail = Boolean(envOwnerEmail && timingSafeStringMatch(cleanIdentifier, envOwnerEmail));
      if (!matchesUser && !matchesEmail) {
        return null;
      }
    }

    let owner = db.prepare("SELECT * FROM users WHERE role = 'owner' LIMIT 1").get() as
      | DbUser
      | undefined;
    const targetUsername = envOwnerUser || owner?.username || 'owner';
    const targetHandle = envOwnerEmail || owner?.provider_handle || 'owner';
    const now = new Date().toISOString();

    if (!owner) {
      const collision = db.prepare('SELECT id FROM users WHERE username = ?').get(targetUsername) as
        | { id: string }
        | undefined;
      const safeUsername = collision ? `owner_${targetUsername}` : targetUsername;
      const id = crypto.randomUUID();
      db.prepare(
        `INSERT INTO users (id, username, display_name, provider, provider_handle, password_hash, role, avatar_color, created_at, last_login_at, login_count)
         VALUES (?, ?, 'Owner luthfigame', 'owner', ?, NULL, 'owner', '#F59E0B', ?, ?, 1)`
      ).run(id, safeUsername, targetHandle, now, now);
      owner = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as DbUser;
    } else {
      if (envOwnerUser && owner.username !== envOwnerUser) {
        const collision = db
          .prepare('SELECT id FROM users WHERE username = ? AND id != ?')
          .get(envOwnerUser, owner.id) as { id: string } | undefined;
        if (!collision) {
          db.prepare('UPDATE users SET username = ? WHERE id = ?').run(envOwnerUser, owner.id);
        }
      }
      if (envOwnerEmail && owner.provider_handle !== envOwnerEmail) {
        db.prepare('UPDATE users SET provider_handle = ? WHERE id = ?').run(envOwnerEmail, owner.id);
      }
      db.prepare('UPDATE users SET last_login_at = ?, login_count = login_count + 1 WHERE id = ?').run(
        now,
        owner.id
      );
      owner = db.prepare('SELECT * FROM users WHERE id = ?').get(owner.id) as DbUser;
    }
    return owner;
  }

  // Public settings
  router.get('/api/settings', (_req, res) => {
    res.json({ settings: getSiteSettings() });
  });

  // Auth status & provider availability
  router.get('/api/auth/me', (req: AuthenticatedRequest, res) => {
    const envPasscodeSet = Boolean(process.env.OWNER_PASSCODE && process.env.OWNER_PASSCODE.trim().length > 0);
    const envOwnerUsernameSet = Boolean(
      (process.env.OWNER_USERNAME && process.env.OWNER_USERNAME.trim().length > 0) ||
      (process.env.OWNER_EMAIL && process.env.OWNER_EMAIL.trim().length > 0)
    );
    const ownerClaimed = envPasscodeSet || hasOwnerAccount();
    const baseUrl = getAppBaseUrl(req);
    res.json({
      user: req.user || null,
      ownerClaimed,
      ownerEnvConfigured: envPasscodeSet,
      ownerUsernameRequired: envOwnerUsernameSet,
      providers: {
        instagramOAuth: Boolean(process.env.INSTAGRAM_CLIENT_ID && process.env.INSTAGRAM_CLIENT_SECRET),
        tiktokOAuth: Boolean(process.env.TIKTOK_CLIENT_ID && process.env.TIKTOK_CLIENT_SECRET),
        whatsappCloudApi: Boolean(process.env.WHATSAPP_API_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
      },
      callbacks: {
        instagram: `${baseUrl}/auth/instagram/callback`,
        tiktok: `${baseUrl}/auth/tiktok/callback`,
      },
    });
  });

  // Standard or Social-handle Registration (Local / WhatsApp / Instagram / TikTok / Gmail)
  router.post('/api/auth/register', (req, res) => {
    try {
      const { username, displayName, password, provider, providerHandle } = req.body ?? {};
      const allowedProviders = ['local', 'whatsapp', 'instagram', 'tiktok', 'gmail'] as const;
      const chosenProvider = allowedProviders.includes(provider) ? provider : 'local';

      const cleanDisplay = typeof displayName === 'string' ? displayName.trim().slice(0, 40) : '';
      const rawPassword = typeof password === 'string' ? password : '';
      let cleanUsername = typeof username === 'string' ? username.trim().toLowerCase() : '';
      let cleanHandle: string | null =
        typeof providerHandle === 'string' ? providerHandle.trim().slice(0, 64) : null;

      if (chosenProvider === 'whatsapp') {
        const phone = normalizePhone(cleanHandle || cleanUsername);
        if (phone.length < 8 || phone.length > 18) {
          res.status(400).json({ error: 'Nomor WhatsApp tidak valid (8–18 digit).' });
          return;
        }
        cleanHandle = phone;
        if (!cleanUsername) cleanUsername = `wa_${phone.replace(/\+/g, '')}`;
      } else if (chosenProvider === 'instagram' || chosenProvider === 'tiktok') {
        const handle = normalizeHandle(cleanHandle || cleanUsername);
        if (!/^[a-z0-9._]{3,32}$/.test(handle)) {
          res.status(400).json({ error: `Username ${chosenProvider} harus 3–32 karakter (huruf, angka, titik, underscore).` });
          return;
        }
        cleanHandle = `@${handle}`;
        if (!cleanUsername) cleanUsername = `${chosenProvider === 'instagram' ? 'ig' : 'tt'}_${handle}`;
      } else if (chosenProvider === 'gmail') {
        const email = (cleanHandle || cleanUsername).trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          res.status(400).json({ error: 'Alamat email Gmail tidak valid.' });
          return;
        }
        cleanHandle = email;
        if (!cleanUsername) {
          cleanUsername = `gm_${email.split('@')[0].replace(/[^a-z0-9_.-]/g, '').slice(0, 22) || 'user'}`;
        }
      } else {
        if (!/^[a-z0-9_.-]{3,28}$/.test(cleanUsername)) {
          res.status(400).json({ error: 'Username harus 3–28 karakter (huruf kecil, angka, _ . -).' });
          return;
        }
      }

      if (rawPassword.length < 6 || rawPassword.length > 128) {
        res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
        return;
      }

      const finalDisplay = cleanDisplay || cleanHandle || cleanUsername;
      const existing = db
        .prepare('SELECT id FROM users WHERE username = ?')
        .get(cleanUsername) as { id: string } | undefined;
      if (existing) {
        res.status(409).json({ error: 'Akun sudah terdaftar. Silakan login.' });
        return;
      }

      const userId = crypto.randomUUID();
      const now = new Date().toISOString();
      const color = AVATAR_PALETTE[Math.floor(Math.random() * AVATAR_PALETTE.length)];
      const pwHash = hashPassword(rawPassword);

      const dbProvider = chosenProvider === 'gmail' ? 'local' : chosenProvider;
      db.prepare(
        `INSERT INTO users (id, username, display_name, provider, provider_handle, password_hash, role, avatar_color, created_at, last_login_at, login_count)
         VALUES (?, ?, ?, ?, ?, ?, 'player', ?, ?, ?, 1)`
      ).run(userId, cleanUsername, finalDisplay, dbProvider, cleanHandle, pwHash, color, now, now);

      const created = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as DbUser;
      recordLoginLog({
        userId: created.id,
        username: created.username,
        displayName: created.display_name,
        provider: created.provider,
        providerHandle: created.provider_handle,
        ipAddress: getClientIp(req),
        userAgent: req.headers['user-agent'] || '',
        status: 'success',
      });

      const token = createSession(created.id);
      setSessionCookie(req, res, token);
      options.onOwnerDataChanged?.('user_registered');
      res.status(201).json({ token, user: toPublicUser(created) });
    } catch (err) {
      console.error('Register error:', err);
      res.status(500).json({ error: 'Gagal mendaftar. Coba lagi.' });
    }
  });

  // Player & Owner Login (Local / Gmail / WhatsApp / Instagram / TikTok)
  router.post('/api/auth/login', (req, res) => {
    try {
      const { identifier, password, provider } = req.body ?? {};
      const rawId = typeof identifier === 'string' ? identifier.trim() : '';
      const rawPw = typeof password === 'string' ? password : '';
      if (!rawId || !rawPw) {
        res.status(400).json({ error: 'Username/akun dan kata sandi wajib diisi.' });
        return;
      }

      if (!provider || provider === 'local' || provider === 'gmail') {
        const cleanLocal = rawId.toLowerCase();
        const envOwner = authenticateEnvOwner(cleanLocal, rawPw);
        if (envOwner) {
          recordLoginLog({
            userId: envOwner.id,
            username: envOwner.username,
            displayName: envOwner.display_name,
            provider: 'owner',
            providerHandle: envOwner.provider_handle || 'owner',
            ipAddress: getClientIp(req),
            userAgent: req.headers['user-agent'] || '',
            status: 'success',
          });
          const token = createSession(envOwner.id);
          setSessionCookie(req, res, token);
          options.onOwnerDataChanged?.('owner_login');
          res.json({ token, user: toPublicUser(envOwner) });
          return;
        }
      }

      let candidate: DbUser | undefined;
      if (provider === 'whatsapp') {
        const phone = normalizePhone(rawId);
        candidate = db
          .prepare(
            "SELECT * FROM users WHERE (provider_handle = ? OR username = ?) AND role = 'player'"
          )
          .get(phone, `wa_${phone.replace(/\+/g, '')}`) as DbUser | undefined;
      } else if (provider === 'instagram' || provider === 'tiktok') {
        const handle = normalizeHandle(rawId);
        const prefix = provider === 'instagram' ? 'ig_' : 'tt_';
        candidate = db
          .prepare(
            "SELECT * FROM users WHERE (provider_handle = ? OR username = ?) AND role = 'player'"
          )
          .get(`@${handle}`, `${prefix}${handle}`) as DbUser | undefined;
      } else {
        const clean = rawId.toLowerCase();
        candidate = db
          .prepare('SELECT * FROM users WHERE username = ? OR lower(provider_handle) = ?')
          .get(clean, clean) as DbUser | undefined;
      }

      if (!candidate || !candidate.password_hash || !verifyPassword(rawPw, candidate.password_hash)) {
        if (candidate) {
          recordLoginLog({
            userId: candidate.id,
            username: candidate.username,
            displayName: candidate.display_name,
            provider: candidate.provider,
            providerHandle: candidate.provider_handle,
            ipAddress: getClientIp(req),
            userAgent: req.headers['user-agent'] || '',
            status: 'failed',
          });
        }
        res.status(401).json({ error: 'Akun atau kata sandi salah.' });
        return;
      }

      const now = new Date().toISOString();
      db.prepare(
        'UPDATE users SET last_login_at = ?, login_count = login_count + 1 WHERE id = ?'
      ).run(now, candidate.id);

      const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(candidate.id) as DbUser;
      recordLoginLog({
        userId: updated.id,
        username: updated.username,
        displayName: updated.display_name,
        provider: updated.provider,
        providerHandle: updated.provider_handle,
        ipAddress: getClientIp(req),
        userAgent: req.headers['user-agent'] || '',
        status: 'success',
      });

      const token = createSession(updated.id);
      setSessionCookie(req, res, token);
      options.onOwnerDataChanged?.('user_login');
      res.json({ token, user: toPublicUser(updated) });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Gagal login.' });
    }
  });

  // First-Run Owner Bootstrap (atomic, locks once an owner exists or OWNER_PASSCODE is set)
  router.post('/api/owner/bootstrap', (req, res) => {
    const envPasscode = process.env.OWNER_PASSCODE?.trim();
    if (envPasscode) {
      res.status(403).json({ error: 'Passcode Owner sudah dikonfigurasi di server Secrets.' });
      return;
    }

    const { username, email, displayName, password } = req.body ?? {};
    const cleanUser =
      typeof username === 'string' && /^[a-z0-9_.-]{3,28}$/.test(username.trim().toLowerCase())
        ? username.trim().toLowerCase()
        : 'owner';
    const cleanEmail =
      typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim().toLowerCase())
        ? email.trim().toLowerCase()
        : 'owner';
    const cleanDisplay =
      typeof displayName === 'string' && displayName.trim().length > 0
        ? displayName.trim().slice(0, 40)
        : 'Owner luthfigame';
    const rawPw = typeof password === 'string' ? password : '';

    if (rawPw.length < 8) {
      res.status(400).json({ error: 'Kata sandi Owner minimal 8 karakter.' });
      return;
    }

    const bootstrapTx = db.transaction(() => {
      if (hasOwnerAccount()) {
        return null;
      }
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      const pwHash = hashPassword(rawPw);
      db.prepare(
        `INSERT INTO users (id, username, display_name, provider, provider_handle, password_hash, role, avatar_color, created_at, last_login_at, login_count)
         VALUES (?, ?, ?, 'owner', ?, ?, 'owner', '#F59E0B', ?, ?, 1)`
      ).run(id, cleanUser, cleanDisplay, cleanEmail, pwHash, now, now);
      return db.prepare('SELECT * FROM users WHERE id = ?').get(id) as DbUser;
    });

    const owner = bootstrapTx();
    if (!owner) {
      res.status(403).json({ error: 'Akun Owner sudah diklaim sebelumnya.' });
      return;
    }

    recordLoginLog({
      userId: owner.id,
      username: owner.username,
      displayName: owner.display_name,
      provider: 'owner',
      providerHandle: owner.provider_handle || 'owner',
      ipAddress: getClientIp(req),
      userAgent: req.headers['user-agent'] || '',
      status: 'success',
    });

    const token = createSession(owner.id);
    setSessionCookie(req, res, token);
    options.onOwnerDataChanged?.('owner_bootstrap');
    res.status(201).json({ token, user: toPublicUser(owner) });
  });

  // Owner Login (mendukung username maupun email Gmail Owner)
  router.post('/api/owner/login', (req, res) => {
    const { username, password } = req.body ?? {};
    const rawPw = typeof password === 'string' ? password : '';
    const cleanUser = typeof username === 'string' ? username.trim().toLowerCase() : '';

    if (!rawPw) {
      res.status(400).json({ error: 'Kata sandi Owner wajib diisi.' });
      return;
    }

    const envPasscode = process.env.OWNER_PASSCODE?.trim();
    if (envPasscode) {
      const envOwner = authenticateEnvOwner(cleanUser, rawPw);
      if (!envOwner) {
        res.status(401).json({ error: 'Username/Gmail atau kata sandi Owner tidak valid.' });
        return;
      }
      recordLoginLog({
        userId: envOwner.id,
        username: envOwner.username,
        displayName: envOwner.display_name,
        provider: 'owner',
        providerHandle: envOwner.provider_handle || 'owner',
        ipAddress: getClientIp(req),
        userAgent: req.headers['user-agent'] || '',
        status: 'success',
      });
      const token = createSession(envOwner.id);
      setSessionCookie(req, res, token);
      options.onOwnerDataChanged?.('owner_login');
      res.json({ token, user: toPublicUser(envOwner) });
      return;
    }

    if (!cleanUser) {
      res.status(400).json({ error: 'Username atau Gmail Owner wajib diisi.' });
      return;
    }

    const ownerRecord = db
      .prepare("SELECT * FROM users WHERE (username = ? OR lower(provider_handle) = ?) AND role = 'owner'")
      .get(cleanUser, cleanUser) as DbUser | undefined;

    if (!ownerRecord || !ownerRecord.password_hash || !verifyPassword(rawPw, ownerRecord.password_hash)) {
      res.status(401).json({ error: 'Username/Gmail atau kata sandi Owner tidak valid.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare('UPDATE users SET last_login_at = ?, login_count = login_count + 1 WHERE id = ?').run(
      now,
      ownerRecord.id
    );
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(ownerRecord.id) as DbUser;

    recordLoginLog({
      userId: updated.id,
      username: updated.username,
      displayName: updated.display_name,
      provider: 'owner',
      providerHandle: updated.provider_handle || 'owner',
      ipAddress: getClientIp(req),
      userAgent: req.headers['user-agent'] || '',
      status: 'success',
    });

    const token = createSession(updated.id);
    setSessionCookie(req, res, token);
    options.onOwnerDataChanged?.('owner_login');
    res.json({ token, user: toPublicUser(updated) });
  });

  router.post('/api/auth/logout', (req: AuthenticatedRequest, res) => {
    if (req.authToken) {
      revokeSession(req.authToken);
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // WhatsApp Cloud API OTP (real API call when WHATSAPP_API_TOKEN is configured)
  router.post('/api/auth/whatsapp/send-otp', async (req, res) => {
    const apiToken = process.env.WHATSAPP_API_TOKEN;
    const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const phone = normalizePhone(String(req.body?.phone || ''));
    if (phone.length < 8 || phone.length > 18) {
      res.status(400).json({ error: 'Nomor WhatsApp tidak valid.' });
      return;
    }
    if (!apiToken || !phoneId) {
      res.status(501).json({
        configured: false,
        error: 'WhatsApp Cloud API OTP belum dikonfigurasi di server Secrets. Gunakan tab daftar/masuk dengan Nomor WhatsApp + Kata Sandi.',
      });
      return;
    }

    const code = String(crypto.randomInt(100000, 999999));
    whatsappOtps.set(phone, { code, expiresAt: Date.now() + 5 * 60 * 1000, attempts: 0 });

    try {
      const resp = await fetch(`https://graph.facebook.com/v20.0/${phoneId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: phone.replace(/^\+/, ''),
          type: 'text',
          text: { body: `Kode verifikasi luthfigame Anda: ${code} (berlaku 5 menit).` },
        }),
      });
      if (!resp.ok) {
        const text = await resp.text();
        res.status(502).json({ error: `Gagal mengirim OTP WhatsApp: ${text.slice(0, 120)}` });
        return;
      }
      res.json({ ok: true, message: 'Kode OTP dikirim ke WhatsApp Anda.' });
    } catch {
      res.status(502).json({ error: 'Gagal terhubung ke WhatsApp Cloud API.' });
    }
  });

  router.post('/api/auth/whatsapp/verify-otp', (req, res) => {
    const phone = normalizePhone(String(req.body?.phone || ''));
    const code = String(req.body?.code || '').trim();
    const displayName = String(req.body?.displayName || '').trim().slice(0, 40);
    const entry = whatsappOtps.get(phone);
    if (!entry || entry.expiresAt < Date.now()) {
      res.status(400).json({ error: 'Kode OTP kedaluwarsa atau belum diminta.' });
      return;
    }
    entry.attempts += 1;
    if (entry.attempts > 5) {
      whatsappOtps.delete(phone);
      res.status(429).json({ error: 'Terlalu banyak percobaan OTP.' });
      return;
    }
    if (!timingSafeStringMatch(code, entry.code)) {
      res.status(401).json({ error: 'Kode OTP salah.' });
      return;
    }
    whatsappOtps.delete(phone);

    const username = `wa_${phone.replace(/\+/g, '')}`;
    const now = new Date().toISOString();
    let user = db.prepare('SELECT * FROM users WHERE username = ?').get(username) as DbUser | undefined;
    if (!user) {
      const id = crypto.randomUUID();
      const color = AVATAR_PALETTE[Math.floor(Math.random() * AVATAR_PALETTE.length)];
      db.prepare(
        `INSERT INTO users (id, username, display_name, provider, provider_handle, password_hash, role, avatar_color, created_at, last_login_at, login_count)
         VALUES (?, ?, ?, 'whatsapp', ?, NULL, 'player', ?, ?, ?, 1)`
      ).run(id, username, displayName || phone, phone, color, now, now);
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as DbUser;
    } else {
      db.prepare('UPDATE users SET last_login_at = ?, login_count = login_count + 1 WHERE id = ?').run(
        now,
        user.id
      );
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as DbUser;
    }

    recordLoginLog({
      userId: user.id,
      username: user.username,
      displayName: user.display_name,
      provider: 'whatsapp',
      providerHandle: phone,
      ipAddress: getClientIp(req),
      userAgent: req.headers['user-agent'] || '',
      status: 'success',
    });

    const token = createSession(user.id);
    setSessionCookie(req, res, token);
    options.onOwnerDataChanged?.('whatsapp_login');
    res.json({ token, user: toPublicUser(user) });
  });

  // Instagram OAuth popup URL + callback
  router.get('/api/auth/oauth/instagram/url', (req, res) => {
    const clientId = process.env.INSTAGRAM_CLIENT_ID;
    const redirectUri = `${getAppBaseUrl(req)}/auth/instagram/callback`;
    if (!clientId) {
      res.status(501).json({
        configured: false,
        callbackUrl: redirectUri,
        error: 'Instagram OAuth belum dikonfigurasi di server Secrets.',
      });
      return;
    }
    const state = crypto.randomBytes(16).toString('hex');
    oauthStates.set(state, { provider: 'instagram', expiresAt: Date.now() + 10 * 60 * 1000 });
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: 'user_profile',
      response_type: 'code',
      state,
    });
    res.json({ url: `https://api.instagram.com/oauth/authorize?${params.toString()}` });
  });

  router.get(['/auth/instagram/callback', '/auth/instagram/callback/'], async (req, res) => {
    const code = String(req.query.code || '');
    const state = String(req.query.state || '');
    const savedState = oauthStates.get(state);
    if (!code || !savedState || savedState.provider !== 'instagram' || savedState.expiresAt < Date.now()) {
      res.status(400).send('Invalid or expired OAuth state.');
      return;
    }
    oauthStates.delete(state);

    const clientId = process.env.INSTAGRAM_CLIENT_ID || '';
    const clientSecret = process.env.INSTAGRAM_CLIENT_SECRET || '';
    const redirectUri = `${getAppBaseUrl(req)}/auth/instagram/callback`;

    try {
      const form = new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
        code,
      });
      const tokenRes = await fetch('https://api.instagram.com/oauth/access_token', {
        method: 'POST',
        body: form,
      });
      const tokenData = (await tokenRes.json()) as { access_token?: string; user_id?: string | number };
      if (!tokenData.access_token) {
        res.status(400).send('Instagram token exchange failed.');
        return;
      }

      const profileRes = await fetch(
        `https://graph.instagram.com/me?fields=id,username&access_token=${encodeURIComponent(tokenData.access_token)}`
      );
      const profile = (await profileRes.json()) as { id?: string; username?: string };
      const handle = normalizeHandle(profile.username || `ig_${profile.id || 'user'}`);
      const username = `ig_${handle}`;
      const now = new Date().toISOString();

      let user = db.prepare('SELECT * FROM users WHERE username = ?').get(username) as DbUser | undefined;
      if (!user) {
        const id = crypto.randomUUID();
        const color = AVATAR_PALETTE[Math.floor(Math.random() * AVATAR_PALETTE.length)];
        db.prepare(
          `INSERT INTO users (id, username, display_name, provider, provider_handle, password_hash, role, avatar_color, created_at, last_login_at, login_count)
           VALUES (?, ?, ?, 'instagram', ?, NULL, 'player', ?, ?, ?, 1)`
        ).run(id, username, `@${handle}`, `@${handle}`, color, now, now);
        user = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as DbUser;
      } else {
        db.prepare('UPDATE users SET last_login_at = ?, login_count = login_count + 1 WHERE id = ?').run(
          now,
          user.id
        );
        user = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as DbUser;
      }

      recordLoginLog({
        userId: user.id,
        username: user.username,
        displayName: user.display_name,
        provider: 'instagram',
        providerHandle: `@${handle}`,
        ipAddress: getClientIp(req),
        userAgent: req.headers['user-agent'] || '',
        status: 'success',
      });

      const sessionToken = createSession(user.id);
      setSessionCookie(req, res, sessionToken);
      options.onOwnerDataChanged?.('instagram_login');
      res.send(`<!doctype html><html><body><script>
        if (window.opener) {
          window.opener.postMessage({ type: 'LUTHFIAUTH_SUCCESS', token: ${JSON.stringify(sessionToken)} }, '*');
          window.close();
        } else {
          window.location.href = '/';
        }
      </script><p>Login Instagram berhasil. Jendela ini akan tertutup otomatis.</p></body></html>`);
    } catch {
      res.status(500).send('Instagram authentication error.');
    }
  });

  // TikTok OAuth popup URL + callback
  router.get('/api/auth/oauth/tiktok/url', (req, res) => {
    const clientKey = process.env.TIKTOK_CLIENT_ID;
    const redirectUri = `${getAppBaseUrl(req)}/auth/tiktok/callback`;
    if (!clientKey) {
      res.status(501).json({
        configured: false,
        callbackUrl: redirectUri,
        error: 'TikTok OAuth belum dikonfigurasi di server Secrets.',
      });
      return;
    }
    const state = crypto.randomBytes(16).toString('hex');
    oauthStates.set(state, { provider: 'tiktok', expiresAt: Date.now() + 10 * 60 * 1000 });
    const params = new URLSearchParams({
      client_key: clientKey,
      redirect_uri: redirectUri,
      scope: 'user.info.basic',
      response_type: 'code',
      state,
    });
    res.json({ url: `https://www.tiktok.com/v2/auth/authorize/?${params.toString()}` });
  });

  router.get(['/auth/tiktok/callback', '/auth/tiktok/callback/'], async (req, res) => {
    const code = String(req.query.code || '');
    const state = String(req.query.state || '');
    const savedState = oauthStates.get(state);
    if (!code || !savedState || savedState.provider !== 'tiktok' || savedState.expiresAt < Date.now()) {
      res.status(400).send('Invalid or expired TikTok OAuth state.');
      return;
    }
    oauthStates.delete(state);

    const clientKey = process.env.TIKTOK_CLIENT_ID || '';
    const clientSecret = process.env.TIKTOK_CLIENT_SECRET || '';
    const redirectUri = `${getAppBaseUrl(req)}/auth/tiktok/callback`;

    try {
      const form = new URLSearchParams({
        client_key: clientKey,
        client_secret: clientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
      });
      const tokenRes = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form,
      });
      const tokenData = (await tokenRes.json()) as { access_token?: string; open_id?: string };
      if (!tokenData.access_token) {
        res.status(400).send('TikTok token exchange failed.');
        return;
      }

      const infoRes = await fetch(
        'https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name',
        { headers: { Authorization: `Bearer ${tokenData.access_token}` } }
      );
      const infoJson = (await infoRes.json()) as {
        data?: { user?: { open_id?: string; display_name?: string } };
      };
      const openId = infoJson.data?.user?.open_id || tokenData.open_id || crypto.randomBytes(4).toString('hex');
      const display = infoJson.data?.user?.display_name || `TikTok_${openId.slice(0, 6)}`;
      const username = `tt_${openId.slice(0, 16).toLowerCase()}`;
      const now = new Date().toISOString();

      let user = db.prepare('SELECT * FROM users WHERE username = ?').get(username) as DbUser | undefined;
      if (!user) {
        const id = crypto.randomUUID();
        const color = AVATAR_PALETTE[Math.floor(Math.random() * AVATAR_PALETTE.length)];
        db.prepare(
          `INSERT INTO users (id, username, display_name, provider, provider_handle, password_hash, role, avatar_color, created_at, last_login_at, login_count)
           VALUES (?, ?, ?, 'tiktok', ?, NULL, 'player', ?, ?, ?, 1)`
        ).run(id, username, display, `@${display.replace(/\s+/g, '').toLowerCase()}`, color, now, now);
        user = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as DbUser;
      } else {
        db.prepare('UPDATE users SET last_login_at = ?, login_count = login_count + 1 WHERE id = ?').run(
          now,
          user.id
        );
        user = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as DbUser;
      }

      recordLoginLog({
        userId: user.id,
        username: user.username,
        displayName: user.display_name,
        provider: 'tiktok',
        providerHandle: user.provider_handle,
        ipAddress: getClientIp(req),
        userAgent: req.headers['user-agent'] || '',
        status: 'success',
      });

      const sessionToken = createSession(user.id);
      setSessionCookie(req, res, sessionToken);
      options.onOwnerDataChanged?.('tiktok_login');
      res.send(`<!doctype html><html><body><script>
        if (window.opener) {
          window.opener.postMessage({ type: 'LUTHFIAUTH_SUCCESS', token: ${JSON.stringify(sessionToken)} }, '*');
          window.close();
        } else {
          window.location.href = '/';
        }
      </script><p>Login TikTok berhasil. Jendela ini akan tertutup otomatis.</p></body></html>`);
    } catch {
      res.status(500).send('TikTok authentication error.');
    }
  });

  // ============================================================================
  // POOL SHOP (BELI STIK, MEJA, DAN GAMBAR MEJA PAKAI POIN)
  // ============================================================================
  router.post('/api/shop/buy', requireAuth, (req: AuthenticatedRequest, res) => {
    const category = req.body?.category;
    const itemId = String(req.body?.itemId || '');
    if (category !== 'cue' && category !== 'table' && category !== 'decal') {
      res.status(400).json({ error: 'Kategori toko tidak valid.' });
      return;
    }

    const item =
      category === 'cue'
        ? POOL_CUES.find((c) => c.id === itemId)
        : category === 'table'
          ? POOL_TABLES.find((t) => t.id === itemId)
          : POOL_DECALS.find((d) => d.id === itemId);

    if (!item) {
      res.status(404).json({ error: 'Item tidak ditemukan.' });
      return;
    }

    const result = buyPoolShopItem(req.user!.id, category, item.id, item.price);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    options.onOwnerDataChanged?.('shop_buy');
    res.json({ user: result.user });
  });

  router.post('/api/shop/equip', requireAuth, (req: AuthenticatedRequest, res) => {
    const category = req.body?.category;
    const itemId = String(req.body?.itemId || '');
    if (category !== 'cue' && category !== 'table' && category !== 'decal') {
      res.status(400).json({ error: 'Kategori tidak valid.' });
      return;
    }

    const result = equipPoolShopItem(req.user!.id, category, itemId);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ user: result.user });
  });

  // ============================================================================
  // PROFILE AVATAR UPDATE (UPLOAD FOTO PROFIL / PILIH AVATAR PRESET)
  // ============================================================================
  router.put('/api/profile/avatar', requireAuth, (req: AuthenticatedRequest, res) => {
    const rawAvatar = req.body?.avatarUrl;
    let cleanAvatar: string | null = null;

    if (rawAvatar !== null && rawAvatar !== undefined && rawAvatar !== '') {
      if (typeof rawAvatar !== 'string') {
        res.status(400).json({ error: 'Format avatar tidak valid.' });
        return;
      }
      const trimmed = rawAvatar.trim();
      const isPreset = /^preset:[a-z0-9_-]{2,24}$/.test(trimmed);
      const isValidDataUri =
        trimmed.length <= 350_000 &&
        /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed);

      if (!isPreset && !isValidDataUri) {
        res.status(400).json({
          error: 'Format foto profil tidak didukung atau ukuran terlalu besar (maks ~250KB).',
        });
        return;
      }
      cleanAvatar = trimmed;
    }

    const updated = updateUserAvatar(req.user!.id, cleanAvatar);
    if (!updated) {
      res.status(404).json({ error: 'Akun tidak ditemukan.' });
      return;
    }
    options.onProfileUpdated?.(updated);
    options.onOwnerDataChanged?.('avatar_updated');
    res.json({ user: updated });
  });

  // ============================================================================
  // OWNER-ONLY ROUTES (Database Orang Login & Pengaturan Tema UI Owner)
  // ============================================================================
  router.get('/api/owner/users', requireAuth, requireOwner, (_req, res) => {
    const users = db
      .prepare(
        `SELECT id, username, display_name, provider, provider_handle, role, avatar_color, avatar_url, points, created_at, last_login_at, login_count
         FROM users ORDER BY last_login_at DESC`
      )
      .all();
    res.json({ users });
  });

  router.get('/api/owner/login-logs', requireAuth, requireOwner, (_req, res) => {
    const logs = db
      .prepare(
        `SELECT id, user_id, username, display_name, provider, provider_handle, ip_address, user_agent, status, logged_in_at
         FROM login_logs ORDER BY id DESC LIMIT 200`
      )
      .all();
    res.json({ logs });
  });

  router.get('/api/owner/stats', requireAuth, requireOwner, (_req, res) => {
    const totalUsers = (
      db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number }
    ).cnt;
    const totalLogins = (
      db.prepare("SELECT COUNT(*) as cnt FROM login_logs WHERE status = 'success'").get() as {
        cnt: number;
      }
    ).cnt;
    const byProvider = db
      .prepare('SELECT provider, COUNT(*) as count FROM users GROUP BY provider')
      .all() as Array<{ provider: string; count: number }>;
    const live = options.getLiveLobbyStats();

    res.json({
      totalUsers,
      totalLogins,
      byProvider,
      activeRooms: live.activeRooms,
      onlinePlayers: live.onlinePlayers,
    });
  });

  router.put('/api/owner/settings', requireAuth, requireOwner, (req, res) => {
    const { ui_theme, site_title, announcement } = req.body ?? {};
    if (ui_theme && VALID_THEMES.includes(ui_theme)) {
      updateSiteSetting('ui_theme', ui_theme);
    }
    if (typeof site_title === 'string' && site_title.trim().length > 0) {
      updateSiteSetting('site_title', site_title.trim().slice(0, 32));
    }
    if (typeof announcement === 'string') {
      updateSiteSetting('announcement', announcement.trim().slice(0, 180));
    }
    const updated = getSiteSettings();
    options.onThemeUpdated(updated);
    options.onOwnerDataChanged?.('settings_updated');
    res.json({ settings: updated });
  });

  return router;
}
