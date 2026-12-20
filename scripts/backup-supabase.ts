import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

/**
 * Supabase Database + Storage Backup & Checksum Verification Script
 * Satisfies PRD Section 13.5 & AC-17 (separate Storage object export + restore verification).
 *
 * Usage:
 *   npx tsx scripts/backup-supabase.ts [--db-only] [--out backups/...]
 *   npx tsx scripts/backup-supabase.ts --verify backups/2026-12-09T12-00-00Z
 */

const TABLES = [
  'profiles',
  'content_items',
  'publications',
  'publication_authors',
  'research_projects',
  'media_items',
  'events',
  'gallery_photos',
  'assets',
  'meeting_requests',
  'enquiries',
  'site_settings',
  'audit_logs',
] as const;

function sha256(buf: Buffer | string): string {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

export function verifyBackupDirectory(targetDir: string): number {
  const manifestPath = path.join(targetDir, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Manifest not found at ${manifestPath}`);
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8')) as {
    files: Array<{ relativePath: string; sha256: string; sizeBytes: number }>;
  };

  let checked = 0;
  for (const entry of manifest.files) {
    const filePath = path.join(targetDir, entry.relativePath);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Missing backup file: ${entry.relativePath}`);
    }
    const buf = fs.readFileSync(filePath);
    const actualHash = sha256(buf);
    if (actualHash !== entry.sha256) {
      throw new Error(
        `Checksum mismatch for ${entry.relativePath} (expected ${entry.sha256}, got ${actualHash})`
      );
    }
    checked += 1;
  }
  return checked;
}

async function runRestoreDrill(targetDir: string): Promise<void> {
  const url = process.env.SUPABASE_URL?.trim();
  const serviceKey =
    process.env.SUPABASE_SECRET_KEY?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) {
    throw new Error(
      'SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) are required for restore.'
    );
  }

  const verifiedCount = verifyBackupDirectory(targetDir);
  console.log(`Verified ${verifiedCount} backup artifact(s) against SHA-256 manifest.`);

  const client = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Restore normalized tables in foreign-key dependency order
  for (const table of TABLES) {
    const jsonPath = path.join(targetDir, 'tables', `${table}.json`);
    if (!fs.existsSync(jsonPath)) continue;
    const rows = JSON.parse(fs.readFileSync(jsonPath, 'utf-8')) as Array<Record<string, unknown>>;
    if (rows.length === 0) continue;

    // Strip generated tsvector column on content_items before upsert
    const sanitizedRows =
      table === 'content_items'
        ? rows.map(({ search_vector: _sv, ...rest }) => rest)
        : rows;

    const { error } = await client.from(table).upsert(sanitizedRows);
    if (error) {
      throw new Error(`Restore failed for table ${table}: ${error.message}`);
    }
    console.log(`Restored ${sanitizedRows.length} row(s) into ${table}.`);
  }

  // Restore Storage objects
  const buckets = [
    process.env.SUPABASE_STORAGE_PUBLIC_BUCKET?.trim() || 'portfolio-public',
  ];
  for (const bucket of buckets) {
    const bucketDir = path.join(targetDir, 'storage', bucket);
    if (!fs.existsSync(bucketDir)) continue;
    for (const fileName of fs.readdirSync(bucketDir)) {
      const buf = fs.readFileSync(path.join(bucketDir, fileName));
      const { error } = await client.storage.from(bucket).upload(fileName, buf, { upsert: true });
      if (error) {
        throw new Error(`Storage restore failed for ${bucket}/${fileName}: ${error.message}`);
      }
    }
    console.log(`Restored Storage objects into bucket ${bucket}.`);
  }
}

async function runBackup(outDirArg?: string, dbOnly = false): Promise<string> {
  const url = process.env.SUPABASE_URL?.trim();
  const serviceKey =
    process.env.SUPABASE_SECRET_KEY?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) {
    throw new Error(
      'SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) are required to run a Supabase backup.'
    );
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = path.resolve(process.cwd(), outDirArg || path.join('backups', stamp));
  fs.mkdirSync(path.join(backupDir, 'tables'), { recursive: true });
  if (!dbOnly) {
    fs.mkdirSync(path.join(backupDir, 'storage'), { recursive: true });
  }

  const client = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const manifestFiles: Array<{ relativePath: string; sha256: string; sizeBytes: number }> = [];

  for (const table of TABLES) {
    const { data, error } = await client.from(table).select('*');
    if (error) {
      console.warn(`[warn] Skipping table ${table}: ${error.message}`);
      continue;
    }
    const payload = JSON.stringify(data ?? [], null, 2);
    const rel = path.join('tables', `${table}.json`);
    const abs = path.join(backupDir, rel);
    fs.writeFileSync(abs, payload, 'utf-8');
    const buf = Buffer.from(payload, 'utf-8');
    manifestFiles.push({ relativePath: rel, sha256: sha256(buf), sizeBytes: buf.byteLength });
  }

  if (!dbOnly) {
    const buckets = [
      process.env.SUPABASE_STORAGE_PUBLIC_BUCKET?.trim() || 'portfolio-public',
    ];

    for (const bucket of buckets) {
      const { data: objects, error } = await client.storage.from(bucket).list('', { limit: 1000 });
      if (error) {
        console.warn(`[warn] Could not list bucket ${bucket}: ${error.message}`);
        continue;
      }
      const bucketDir = path.join(backupDir, 'storage', bucket);
      fs.mkdirSync(bucketDir, { recursive: true });

      for (const obj of objects ?? []) {
        if (!obj.name) continue;
        const { data: fileData, error: dlErr } = await client.storage.from(bucket).download(obj.name);
        if (dlErr || !fileData) {
          console.warn(`[warn] Failed downloading ${bucket}/${obj.name}: ${dlErr?.message}`);
          continue;
        }
        const buf = Buffer.from(await fileData.arrayBuffer());
        const rel = path.join('storage', bucket, path.basename(obj.name));
        const abs = path.join(backupDir, rel);
        fs.writeFileSync(abs, buf);
        manifestFiles.push({ relativePath: rel, sha256: sha256(buf), sizeBytes: buf.byteLength });
      }
    }
  }

  const manifest = {
    createdAt: new Date().toISOString(),
    supabaseHost: new URL(url).hostname,
    dbOnly,
    fileCount: manifestFiles.length,
    files: manifestFiles,
  };
  fs.writeFileSync(path.join(backupDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf-8');
  console.log(
    `Supabase backup completed at ${backupDir} (${manifestFiles.length} files${dbOnly ? ', DB only' : ''}).`
  );
  return backupDir;
}

async function main() {
  const args = process.argv.slice(2);
  const verifyIdx = args.indexOf('--verify');
  if (verifyIdx !== -1) {
    const dir = args[verifyIdx + 1];
    if (!dir) throw new Error('Provide a backup directory path after --verify');
    const checked = verifyBackupDirectory(path.resolve(process.cwd(), dir));
    console.log(`Backup verification passed: ${checked} file(s) matched SHA-256 manifest.`);
    return;
  }
  const restoreIdx = args.indexOf('--restore');
  if (restoreIdx !== -1) {
    const dir = args[restoreIdx + 1];
    if (!dir) throw new Error('Provide a backup directory path after --restore');
    if (!args.includes('--confirm')) {
      throw new Error('Pass --confirm to execute database & storage restore.');
    }
    await runRestoreDrill(path.resolve(process.cwd(), dir));
    return;
  }
  const outIdx = args.indexOf('--out');
  const outDir = outIdx !== -1 ? args[outIdx + 1] : undefined;
  const dbOnly = args.includes('--db-only');
  await runBackup(outDir, dbOnly);
}

const isCliEntry =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  path.resolve(process.argv[1]).endsWith(path.join('scripts', 'backup-supabase.ts'));

if (isCliEntry) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
