import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import type { UserProfile, UserRole } from '../src/shared/types.ts';
import { canPerformRoleAction, type RoleAction } from '../src/shared/validation.ts';
import { getDb, recordAuditLog, saveDb } from './store.ts';
import {
  isSessionRevokedInSupabase,
  isSupabaseConfigured,
  revokeSessionInSupabase,
  verifySupabaseAuthUser,
} from './supabase.ts';

export const SESSION_COOKIE_NAME = 'mnr_office_session';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

interface SignedSessionPayload {
  uid: string;
  sid: string;
  sat?: string;
  iat: number;
  exp: number;
}

export function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, 'utf-8');
  const bBuf = Buffer.from(b, 'utf-8');
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

export function isEnvPasscodeConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length >= 6);
}

function getSigningSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  const derivedSource =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.ADMIN_PASSCODE?.trim();
  if (derivedSource) {
    return crypto.createHash('sha256').update(`mnr-session:${derivedSource}`).digest('hex');
  }
  const db = getDb();
  if (!db.sessionSecret) {
    db.sessionSecret = crypto.randomBytes(32).toString('hex');
    saveDb(db);
  }
  return db.sessionSecret;
}

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac('sha256', getSigningSecret())
    .update(payloadB64)
    .digest('base64url');
}

export function createSession(
  userId: string,
  supaAccessToken?: string
): { token: string; expiresAt: string; sid: string } {
  const now = Date.now();
  const exp = now + SESSION_TTL_MS;
  const sid = crypto.randomUUID();
  const payload: SignedSessionPayload = {
    uid: userId,
    sid,
    ...(supaAccessToken ? { sat: supaAccessToken } : {}),
    iat: now,
    exp,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = signPayload(payloadB64);
  return {
    token: `${payloadB64}.${sig}`,
    expiresAt: new Date(exp).toISOString(),
    sid,
  };
}

function verifySignedToken(token: string): SignedSessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return null;

  const expectedSig = signPayload(payloadB64);
  if (!timingSafeStringEqual(providedSig, expectedSig)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf-8')
    ) as SignedSessionPayload;
    if (!parsed.uid || !parsed.sid || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function revokeSession(token: string): Promise<void> {
  const parsed = verifySignedToken(token);
  if (!parsed) return;
  const expiresIso = new Date(parsed.exp).toISOString();

  const db = getDb();
  const now = Date.now();
  db.revokedSessions = (db.revokedSessions ?? []).filter(
    (entry) => new Date(entry.expiresAt).getTime() > now
  );
  if (!db.revokedSessions.some((entry) => entry.sid === parsed.sid)) {
    db.revokedSessions.push({ sid: parsed.sid, expiresAt: expiresIso });
  }
  saveDb(db);

  if (isSupabaseConfigured()) {
    await revokeSessionInSupabase(parsed.sid, expiresIso);
  }
}

async function isSessionRevoked(sid: string): Promise<boolean> {
  const db = getDb();
  if ((db.revokedSessions ?? []).some((entry) => entry.sid === sid)) {
    return true;
  }
  if (isSupabaseConfigured()) {
    return isSessionRevokedInSupabase(sid);
  }
  return false;
}

export async function resolveSessionContext(token: string): Promise<{
  user: UserProfile | null;
  supaAccessToken?: string;
}> {
  if (!token) return { user: null };

  // 1. Stateless HMAC-signed session token (cookie or Bearer)
  const parsed = verifySignedToken(token);
  if (parsed) {
    if (await isSessionRevoked(parsed.sid)) {
      return { user: null };
    }
    const db = getDb();
    const user = db.profiles.find((p) => p.id === parsed.uid && p.status === 'active');
    return { user: user ?? null, supaAccessToken: parsed.sat };
  }

  // 2. Supabase Auth JWT fallback (for direct Supabase Auth access tokens)
  if (isSupabaseConfigured() && token.split('.').length === 3) {
    const supaUser = await verifySupabaseAuthUser(token);
    if (!supaUser) return { user: null };
    const db = getDb();
    const profile = db.profiles.find(
      (p) =>
        p.status === 'active' &&
        (p.id === supaUser.id || p.email.toLowerCase() === supaUser.email.toLowerCase())
    );
    return { user: profile ?? null, supaAccessToken: token };
  }

  return { user: null };
}

export async function resolveSessionUser(token: string): Promise<UserProfile | null> {
  const ctx = await resolveSessionContext(token);
  return ctx.user;
}

export async function resolveSessionUserFromProfiles(
  token: string,
  profiles: UserProfile[]
): Promise<UserProfile | null> {
  if (!token) return null;
  const parsed = verifySignedToken(token);
  if (parsed) {
    if (isSupabaseConfigured() && (await isSessionRevokedInSupabase(parsed.sid))) {
      return null;
    }
    return profiles.find((p) => p.id === parsed.uid && p.status === 'active') ?? null;
  }
  if (isSupabaseConfigured() && token.split('.').length === 3) {
    const supaUser = await verifySupabaseAuthUser(token);
    if (!supaUser) return null;
    return (
      profiles.find(
        (p) =>
          p.status === 'active' &&
          (p.id === supaUser.id || p.email.toLowerCase() === supaUser.email.toLowerCase())
      ) ?? null
    );
  }
  return null;
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function isSecureCookieContext(req: Request): boolean {
  if (req.secure) return true;
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.split(',')[0].trim() === 'https') return true;
  if (process.env.VERCEL === '1' || process.env.NODE_ENV === 'production') return true;
  return false;
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ];
  if (isSecureCookieContext(req)) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isSecureCookieContext(req)) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export interface AuthRequest extends Request {
  authUser?: UserProfile;
  authToken?: string;
  authViaCookie?: boolean;
  supaAccessToken?: string;
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    if (token && token !== 'cookie-session') return token;
  }
  return null;
}

export function extractSessionToken(req: Request): { token: string | null; viaCookie: boolean } {
  const bearer = extractBearerToken(req);
  if (bearer) return { token: bearer, viaCookie: false };
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) return { token: cookieToken, viaCookie: true };
  return { token: null, viaCookie: false };
}

function isValidSameOriginForCookieMutation(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;

  if (req.headers['sec-fetch-site'] === 'cross-site') {
    return false;
  }

  // Custom header required on browser fetch mutations to block cross-site form POSTs
  if (req.headers['x-requested-with'] === 'fetch') {
    const origin = req.headers.origin;
    const rawHost =
      (typeof req.headers['x-forwarded-host'] === 'string' && req.headers['x-forwarded-host']) ||
      req.headers.host;
    const host = rawHost ? rawHost.split(',')[0].trim() : undefined;
    if (!origin || !host) return true;
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  return false;
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  const { token, viaCookie } = extractSessionToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (viaCookie && !isValidSameOriginForCookieMutation(req)) {
    res.status(403).json({ error: 'CSRF protection check failed. Reload and try again.' });
    return;
  }
  const ctx = await resolveSessionContext(token);
  if (!ctx.user) {
    if (viaCookie) {
      clearSessionCookie(req, res);
    }
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.authUser = ctx.user;
  req.authToken = token;
  req.authViaCookie = viaCookie;
  req.supaAccessToken = ctx.supaAccessToken;
  next();
}

export function requirePermission(action: RoleAction) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!canPerformRoleAction(req.authUser.role, action)) {
      const db = getDb();
      recordAuditLog(db, {
        actorId: req.authUser.id,
        actorName: req.authUser.displayName,
        actorRole: req.authUser.role,
        action: 'UNAUTHORIZED_ACTION_BLOCKED',
        targetType: 'permission',
        targetId: action,
        summary: `Blocked ${req.authUser.role} attempt to invoke ${action}.`,
      });
      saveDb(db);
      res.status(403).json({
        error: `Access denied. Your assigned role (${formatRoleName(req.authUser.role)}) does not permit this action.`,
      });
      return;
    }
    next();
  };
}

export function formatRoleName(role: UserRole): string {
  switch (role) {
    case 'super_admin':
      return 'Super Admin';
    case 'editor':
      return 'Editor';
    case 'pa_coordinator':
      return 'PA / Coordinator & Approver';
    default:
      return role;
  }
}
