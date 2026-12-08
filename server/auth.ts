import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import type { UserProfile, UserRole } from '../src/shared/types.ts';
import { canPerformRoleAction, type RoleAction } from '../src/shared/validation.ts';
import { getDb, recordAuditLog, saveDb } from './store.ts';

interface SessionRecord {
  token: string;
  userId: string;
  createdAt: number;
  expiresAt: number;
}

const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const activeSessions = new Map<string, SessionRecord>();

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

export function createSession(userId: string): { token: string; expiresAt: string } {
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;
  activeSessions.set(token, { token, userId, createdAt: now, expiresAt });
  return { token, expiresAt: new Date(expiresAt).toISOString() };
}

export function revokeSession(token: string): void {
  activeSessions.delete(token);
}

export function resolveSessionUser(token: string): UserProfile | null {
  const session = activeSessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    activeSessions.delete(token);
    return null;
  }
  const db = getDb();
  const user = db.profiles.find((p) => p.id === session.userId && p.status === 'active');
  return user ?? null;
}

export interface AuthRequest extends Request {
  authUser?: UserProfile;
  authToken?: string;
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const user = resolveSessionUser(token);
  if (!user) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.authUser = user;
  req.authToken = token;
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
    case 'publisher':
      return 'Publisher';
    case 'editor':
      return 'Editor';
    case 'pa_coordinator':
      return 'PA / Meeting Coordinator';
    case 'vc_viewer':
      return 'VC Viewer / Approver';
    default:
      return role;
  }
}
