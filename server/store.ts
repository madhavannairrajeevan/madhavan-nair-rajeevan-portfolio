import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  AnalyticsSummary,
  AssetRecord,
  AuditLogRecord,
  ContentItem,
  EnquiryRecord,
  MeetingRequestRecord,
  SiteSettings,
  UserProfile,
} from '../src/shared/types.ts';
import {
  isSupabaseConfigured,
  loadPortfolioStateFromSupabase,
  syncPortfolioStateToSupabase,
} from './supabase.ts';

export interface StoredCredential {
  userId: string;
  passwordSalt: string;
  passwordHash: string;
}

export interface PortfolioDatabase {
  schemaVersion: number;
  adminBootstrapped: boolean;
  sessionSecret?: string;
  revokedSessions?: Array<{ sid: string; expiresAt: string }>;
  profiles: UserProfile[];
  credentials: StoredCredential[];
  contentItems: ContentItem[];
  assets: AssetRecord[];
  meetingRequests: MeetingRequestRecord[];
  enquiries: EnquiryRecord[];
  siteSettings: SiteSettings;
  auditLogs: AuditLogRecord[];
  analytics?: AnalyticsSummary;
  counters: {
    meetingSeq: number;
    enquirySeq: number;
  };
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'portfolio-db.json');
export const UPLOADS_DIR = path.resolve(process.cwd(), 'data', 'uploads');

export function createEmptyDatabase(): PortfolioDatabase {
  const now = new Date().toISOString();

  const siteSettings: SiteSettings = {
    profile: {
      fullName: '',
      shortName: '',
      designation: '',
      institution: '',
      location: '',
      heroStatement: '',
      biographyLead: '',
      biographyParagraphs: [],
      researchPhilosophy: '',
      googleScholarUrl: '',
      linkedInUrl: '',
      facebookUrl: '',
      xUrl: '',
      portraitAssetId: null,
      cvAssetId: null,
      cvApprovedForPublic: false,
      officeEmailDisplay: '',
      officeAddressDisplay: '',
      careerMilestones: [],
      education: [],
      highlights: [],
      quotes: [],
    },
    routing: {
      routingMode: 'PA_EMAIL',
      paEmail: '',
      vcEmail: '',
      officeTimezone: 'Asia/Kolkata',
      acknowledgementEnabled: true,
    },
    updatedBy: 'system',
    updatedAt: now,
  };

  return {
    schemaVersion: 2,
    adminBootstrapped: false,
    revokedSessions: [],
    profiles: [],
    credentials: [],
    contentItems: [],
    assets: [],
    meetingRequests: [],
    enquiries: [],
    siteSettings,
    auditLogs: [],
    analytics: {
      pageViews: {},
      publicationViews: {},
      searchTerms: {},
      outboundClicks: {},
      meetingCompletions: 0,
      enquiryCompletions: 0,
      updatedAt: now,
    },
    counters: {
      meetingSeq: 0,
      enquirySeq: 0,
    },
  };
}

let cachedDb: PortfolioDatabase | null = null;
let supabaseInitialized = false;
let lastHydratedAt = 0;
let inFlightHydration: Promise<void> | null = null;
const SUPABASE_REFRESH_TTL_MS = 120000;
const SUPABASE_HYDRATION_TIMEOUT_MS = 15000;
const SUPABASE_RETRY_COOLDOWN_MS = 15000;

export function isStoreHydrated(): boolean {
  return !isSupabaseConfigured() || (supabaseInitialized && Boolean(cachedDb));
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return new Promise<T>((resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${ms}ms`));
    }, ms);
    promise.then(
      (value) => {
        if (timer) clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        if (timer) clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function ensureDirectories() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
  } catch {
    // Serverless read-only filesystems (e.g. Vercel) rely on Supabase PostgreSQL + Storage
  }
}

export async function hydrateStoreFromSupabase(force = false): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const now = Date.now();
  if (!force && supabaseInitialized && now - lastHydratedAt < SUPABASE_REFRESH_TTL_MS) {
    return;
  }

  if (inFlightHydration) {
    await inFlightHydration;
    return;
  }

  inFlightHydration = (async () => {
    try {
      const remote = await withTimeout(
        loadPortfolioStateFromSupabase(),
        SUPABASE_HYDRATION_TIMEOUT_MS,
        'Supabase hydration'
      );
      if (remote && Array.isArray(remote.contentItems)) {
        cachedDb = remote;
        supabaseInitialized = true;
        lastHydratedAt = Date.now();
        return;
      }

      // Do NOT overwrite live Supabase with createEmptyDatabase() when a read returns null
      // due to a transient error or empty response. Keep serving stale cache if present.
      if (!supabaseInitialized) {
        console.warn('[store] Supabase hydration returned no data; refusing to overwrite with empty defaults.');
      } else {
        // Apply brief cooldown so concurrent requests do not stampede Supabase
        lastHydratedAt = Date.now() - SUPABASE_REFRESH_TTL_MS + SUPABASE_RETRY_COOLDOWN_MS;
      }
    } catch (err) {
      if (supabaseInitialized && cachedDb) {
        console.warn('[store] Refresh failed; continuing with warm cache briefly:', (err as Error).message);
        lastHydratedAt = Date.now() - SUPABASE_REFRESH_TTL_MS + SUPABASE_RETRY_COOLDOWN_MS;
        return;
      }
      throw err;
    } finally {
      inFlightHydration = null;
    }
  })();

  await inFlightHydration;
}

export function getDb(): PortfolioDatabase {
  if (cachedDb) return cachedDb;
  ensureDirectories();
  if (!isSupabaseConfigured() && fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      cachedDb = JSON.parse(raw) as PortfolioDatabase;
      return cachedDb;
    } catch (error) {
      console.error('Failed to read local store; initializing empty database:', error);
    }
  }
  const empty = createEmptyDatabase();
  if (!isSupabaseConfigured()) {
    cachedDb = empty;
    saveDb(cachedDb);
  }
  // When Supabase is configured but not yet hydrated, do NOT cache the empty fallback
  // so subsequent requests still retry hydration and never persist blank defaults.
  return empty;
}

export function saveDb(db: PortfolioDatabase): void {
  if (isSupabaseConfigured()) {
    if (!supabaseInitialized) {
      console.warn('[store] Ignoring saveDb() while Supabase store is not yet hydrated.');
      return;
    }
    cachedDb = db;
    lastHydratedAt = Date.now();
    void syncPortfolioStateToSupabase(db);
    return;
  }

  cachedDb = db;
  lastHydratedAt = Date.now();
  try {
    ensureDirectories();
    const tempPath = `${DB_FILE}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(db, null, 2), 'utf-8');
    fs.renameSync(tempPath, DB_FILE);
  } catch (err) {
    console.error('Local store write failed:', err);
  }
}

export async function saveDbAsync(db: PortfolioDatabase): Promise<void> {
  if (isSupabaseConfigured()) {
    if (!supabaseInitialized) {
      console.warn('[store] Ignoring saveDbAsync() while Supabase store is not yet hydrated.');
      return;
    }
    cachedDb = db;
    lastHydratedAt = Date.now();
    await syncPortfolioStateToSupabase(db);
    return;
  }

  cachedDb = db;
  lastHydratedAt = Date.now();
  try {
    ensureDirectories();
    const tempPath = `${DB_FILE}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(db, null, 2), 'utf-8');
    fs.renameSync(tempPath, DB_FILE);
  } catch (err) {
    console.error('Local store write failed:', err);
  }
}

export function recordAuditLog(
  db: PortfolioDatabase,
  entry: Omit<AuditLogRecord, 'id' | 'timestamp'>
): AuditLogRecord {
  const full: AuditLogRecord = {
    id: `aud-${crypto.randomUUID().slice(0, 8)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  db.auditLogs.unshift(full);
  if (db.auditLogs.length > 500) {
    db.auditLogs.length = 500;
  }
  return full;
}
