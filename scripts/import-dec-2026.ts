import fs from 'node:fs';
import path from 'node:path';
import type { ContentItem } from '../src/shared/types';
import type { PortfolioDatabase } from '../server/store';
import { slugify } from '../src/shared/validation';
import {
  ARTICLES_AND_INTERVIEWS,
  ARTICLE_AND_PRESS_UPDATES,
  BOOKS_ITEMS,
  DELETE_IDS,
  GALLERY_UPDATES,
  HERO_STATEMENT_UPDATED,
  IMPORT_ACTOR,
  NOW_ISO,
  PRIMARY_AND_HONOURS_AWARDS,
  PROFILE_HIGHLIGHTS_UPDATED,
  RESEARCH_PROGRAMS,
  SCHOLAR_METRICS_UPDATED,
  UNPUBLISH_IDS,
  VIDEOS_NEW,
  VIDEO_AND_MISC_UPDATES,
} from './data/dec-2026-manifest';

interface ParsedCvPaper {
  cvNo: string;
  year: number;
  title: string;
  authorsRaw: string;
  journalOrSource: string;
  volume?: string;
  pages?: string;
  doi?: string;
  sourceUrl?: string;
  researchArea: string;
  citationEntry: string;
  existingSlugOverride?: string;
  existingIdOverride?: string;
}

interface CliOptions {
  apply: boolean;
  target: 'local' | 'production';
}

function parseArgs(): CliOptions {
  const args = process.argv.slice(2);
  const apply = args.includes('--apply');
  const targetArg = args.find((a) => a.startsWith('--target='));
  const target = targetArg === '--target=production' ? 'production' : 'local';
  return { apply, target };
}

function splitAuthors(raw: string): Array<{ authorName: string; authorOrder: number }> {
  const parts = raw.includes(';')
    ? raw.split(';')
    : raw.split(/\s+and\s+|\s*,\s*(?=[A-Z][a-zA-Z.'-]+\s+[A-Z])|,\s+(?=[A-Z]\.)/);
  const cleaned = parts
    .map((s) => s.trim().replace(/\.$/, '').trim())
    .filter((s) => s.length > 1 && s !== '...');
  const finalList = cleaned.length > 0 ? cleaned : [raw.trim()];
  return finalList.map((name, idx) => ({ authorName: name, authorOrder: idx + 1 }));
}

function cvPaperToContentItem(p: ParsedCvPaper): ContentItem {
  const id = p.existingIdOverride || `pub-cv-${String(p.cvNo).padStart(3, '0')}`;
  const slug =
    p.existingSlugOverride ||
    `${slugify(p.title)}-${p.year || 'paper'}-${String(p.cvNo).toLowerCase()}`;

  return {
    id,
    contentType: 'publication',
    title: p.title,
    slug,
    summary: p.citationEntry,
    body: `${p.citationEntry}\n\nPublished in ${p.journalOrSource} (${p.year}).`,
    status: 'published',
    featured: ['73', '110', '133', '147', '159'].includes(String(p.cvNo)),
    verificationStatus: 'verified',
    tags: ['Journal Article', p.researchArea],
    researchArea: p.researchArea,
    writingType: 'Paper',
    createdBy: IMPORT_ACTOR,
    updatedBy: IMPORT_ACTOR,
    publishedAt: `${p.year || 2020}-01-01T08:00:00+00:00`,
    createdAt: NOW_ISO,
    updatedAt: NOW_ISO,
    publication: {
      publicationType: 'Journal Article',
      journalOrSource: p.journalOrSource,
      publicationYear: p.year,
      ...(p.doi ? { doi: p.doi } : {}),
      ...(p.volume ? { volume: p.volume } : {}),
      ...(p.pages ? { pages: p.pages } : {}),
      ...(p.sourceUrl ? { sourceUrl: p.sourceUrl } : {}),
      abstract: p.citationEntry,
      researchArea: p.researchArea,
      authors: splitAuthors(p.authorsRaw),
    },
  };
}

function applyDeepMerge(existing: ContentItem, patch: Partial<ContentItem>): ContentItem {
  return {
    ...existing,
    ...patch,
    ...(patch.gallery && existing.gallery
      ? { gallery: { ...existing.gallery, ...patch.gallery } }
      : {}),
    ...(patch.publication && existing.publication
      ? { publication: { ...existing.publication, ...patch.publication } }
      : {}),
    ...(patch.media === undefined && 'media' in patch ? { media: undefined } : {}),
    updatedBy: IMPORT_ACTOR,
    updatedAt: NOW_ISO,
  };
}

interface ChangeReport {
  profileChanges: string[];
  deleted: string[];
  unpublished: string[];
  awards: { created: number; updated: number; unchanged: number; items: string[] };
  research: { created: number; updated: number; unchanged: number; items: string[] };
  books: { created: number; updated: number; unchanged: number; items: string[] };
  papers: { created: number; updated: number; unchanged: number };
  articlesAndInterviews: { created: number; updated: number; unchanged: number; items: string[] };
  videos: { created: number; updated: number; unchanged: number; items: string[] };
  photoRenamesAndProofs: { updated: number; unchanged: number; items: string[] };
  miscProofs: { updated: number; unchanged: number; items: string[] };
}

function applyAllUpdates(db: PortfolioDatabase): { nextDb: PortfolioDatabase; report: ChangeReport } {
  const nextDb: PortfolioDatabase = JSON.parse(JSON.stringify(db));
  const report: ChangeReport = {
    profileChanges: [],
    deleted: [],
    unpublished: [],
    awards: { created: 0, updated: 0, unchanged: 0, items: [] },
    research: { created: 0, updated: 0, unchanged: 0, items: [] },
    books: { created: 0, updated: 0, unchanged: 0, items: [] },
    papers: { created: 0, updated: 0, unchanged: 0 },
    articlesAndInterviews: { created: 0, updated: 0, unchanged: 0, items: [] },
    videos: { created: 0, updated: 0, unchanged: 0, items: [] },
    photoRenamesAndProofs: { updated: 0, unchanged: 0, items: [] },
    miscProofs: { updated: 0, unchanged: 0, items: [] },
  };

  // 1. Profile updates (Section 1 & Section 9 British/Indian spelling & hyphenation)
  const p = nextDb.siteSettings.profile;
  if (p.heroStatement !== HERO_STATEMENT_UPDATED) {
    p.heroStatement = HERO_STATEMENT_UPDATED;
    report.profileChanges.push('heroStatement: "monsoon science" -> "monsoon research"');
  }
  if (JSON.stringify(p.scholarMetrics) !== JSON.stringify(SCHOLAR_METRICS_UPDATED)) {
    p.scholarMetrics = SCHOLAR_METRICS_UPDATED;
    report.profileChanges.push('scholarMetrics: updated to 210 / 23,510 / h=69 / i10=188 (21 December 2026)');
  }
  if (JSON.stringify(p.highlights) !== JSON.stringify(PROFILE_HIGHLIGHTS_UPDATED)) {
    p.highlights = PROFILE_HIGHLIGHTS_UPDATED;
    report.profileChanges.push('highlights: updated Scholarly Impact strip & Vice-Chancellor hyphenation');
  }
  if (p.designation !== 'Vice-Chancellor, Atria University · Former Secretary, Ministry of Earth Sciences') {
    p.designation = 'Vice-Chancellor, Atria University · Former Secretary, Ministry of Earth Sciences';
    report.profileChanges.push('designation: hyphenated "Vice-Chancellor"');
  }
  if (p.shortName !== 'Dr. M. N. Rajeevan') {
    p.shortName = 'Dr. M. N. Rajeevan';
    report.profileChanges.push('shortName: normalized to short logo form "Dr. M. N. Rajeevan"');
  }
  if (p.officeAddressDisplay.includes('Vice Chancellor')) {
    p.officeAddressDisplay = p.officeAddressDisplay.replace(/\bVice Chancellor\b/g, 'Vice-Chancellor');
    report.profileChanges.push('officeAddressDisplay: hyphenated "Vice-Chancellor"');
  }
  if (Array.isArray(p.biographyParagraphs)) {
    const fixedParas = p.biographyParagraphs.map((para) =>
      para
        .replace(/\bVice Chancellor\b/g, 'Vice-Chancellor')
        .replace(/\bmodeling\b/g, 'modelling')
        .replace(/\bprograms\b/g, 'programmes')
    );
    if (JSON.stringify(fixedParas) !== JSON.stringify(p.biographyParagraphs)) {
      p.biographyParagraphs = fixedParas;
      report.profileChanges.push('biographyParagraphs: Vice-Chancellor hyphenation & British/Indian spelling');
    }
  }
  for (const m of p.careerMilestones) {
    if (m.role === 'Vice Chancellor') {
      m.role = 'Vice-Chancellor';
      report.profileChanges.push(`careerMilestones[${m.id}].role: "Vice Chancellor" -> "Vice-Chancellor"`);
    }
    if (m.summary.includes('modeling') || m.summary.includes('programs')) {
      m.summary = m.summary
        .replace(/\bmodeling\b/g, 'modelling')
        .replace(/\bprograms\b/g, 'programmes');
      report.profileChanges.push(`careerMilestones[${m.id}].summary: British/Indian spelling`);
    }
  }

  const deleteSet = new Set(DELETE_IDS);
  nextDb.contentItems = nextDb.contentItems.filter((item) => {
    if (deleteSet.has(item.id)) {
      report.deleted.push(`${item.id} (${item.title})`);
      return false;
    }
    return true;
  });

  const byId = new Map<string, number>();
  nextDb.contentItems.forEach((item, idx) => byId.set(item.id, idx));

  const upsertList = (
    items: ContentItem[],
    bucket: { created: number; updated: number; unchanged: number; items?: string[] },
    recordTitles = true
  ) => {
    for (const incoming of items) {
      const existingIdx = byId.get(incoming.id);
      if (existingIdx === undefined) {
        nextDb.contentItems.push(incoming);
        byId.set(incoming.id, nextDb.contentItems.length - 1);
        bucket.created++;
        if (recordTitles && bucket.items) bucket.items.push(`[CREATE] ${incoming.id}: ${incoming.title}`);
      } else {
        const cur = nextDb.contentItems[existingIdx];
        const cmpCur = { ...cur, updatedAt: incoming.updatedAt, updatedBy: incoming.updatedBy };
        if (JSON.stringify(cmpCur) !== JSON.stringify({ ...incoming, createdAt: cur.createdAt, createdBy: cur.createdBy })) {
          nextDb.contentItems[existingIdx] = {
            ...incoming,
            createdAt: cur.createdAt,
            createdBy: cur.createdBy,
          };
          bucket.updated++;
          if (recordTitles && bucket.items) bucket.items.push(`[UPDATE] ${incoming.id}: ${incoming.title}`);
        } else {
          bucket.unchanged++;
        }
      }
    }
  };

  // 2. Unpublish old items (no deletions)
  for (const id of UNPUBLISH_IDS) {
    const idx = byId.get(id);
    if (idx !== undefined && nextDb.contentItems[idx].status !== 'unpublished') {
      nextDb.contentItems[idx] = {
        ...nextDb.contentItems[idx],
        status: 'unpublished',
        updatedBy: IMPORT_ACTOR,
        updatedAt: NOW_ISO,
      };
      report.unpublished.push(`${id} (${nextDb.contentItems[idx].title})`);
    }
  }

  // 3. Upsert Awards & CV Section 10 Honours
  upsertList(PRIMARY_AND_HONOURS_AWARDS, report.awards, true);

  // 4. Upsert Research Summaries (Section 2.1)
  upsertList(RESEARCH_PROGRAMS, report.research, true);

  // 5. Upsert Books (Section 2.3)
  upsertList(BOOKS_ITEMS, report.books, true);

  // 6. Upsert 178 CV Papers (Section 2.2 + 2.4)
  const papersPath = path.resolve(process.cwd(), 'scripts', 'data', 'cv-papers.json');
  const rawPapers = JSON.parse(fs.readFileSync(papersPath, 'utf8')) as ParsedCvPaper[];
  const paperItems = rawPapers.map(cvPaperToContentItem);
  upsertList(paperItems, report.papers, false);

  // 7. Apply Article & Migrated Press updates + Upsert New Authored Articles & Interviews
  for (const [id, patch] of Object.entries(ARTICLE_AND_PRESS_UPDATES)) {
    const idx = byId.get(id);
    if (idx !== undefined) {
      const merged = applyDeepMerge(nextDb.contentItems[idx], patch);
      if (JSON.stringify({ ...nextDb.contentItems[idx], updatedAt: NOW_ISO, updatedBy: IMPORT_ACTOR }) !== JSON.stringify(merged)) {
        nextDb.contentItems[idx] = merged;
        report.articlesAndInterviews.updated++;
        report.articlesAndInterviews.items.push(`[MIGRATE/UPDATE] ${id}: ${merged.title}`);
      } else {
        report.articlesAndInterviews.unchanged++;
      }
    }
  }
  upsertList(ARTICLES_AND_INTERVIEWS, report.articlesAndInterviews, true);

  // 8. Upsert Section 4 Videos / Event
  upsertList(VIDEOS_NEW, report.videos, true);

  // 9. Apply Section 5 & Section 9 Gallery Updates
  for (const [id, patch] of Object.entries(GALLERY_UPDATES)) {
    const idx = byId.get(id);
    if (idx !== undefined) {
      const merged = applyDeepMerge(nextDb.contentItems[idx], patch);
      if (JSON.stringify({ ...nextDb.contentItems[idx], updatedAt: NOW_ISO, updatedBy: IMPORT_ACTOR }) !== JSON.stringify(merged)) {
        nextDb.contentItems[idx] = merged;
        report.photoRenamesAndProofs.updated++;
        report.photoRenamesAndProofs.items.push(`[PHOTO] ${id} -> ${merged.title}`);
      } else {
        report.photoRenamesAndProofs.unchanged++;
      }
    }
  }

  // 10. Apply Section 9 Video/Misc Proofreads
  for (const [id, patch] of Object.entries(VIDEO_AND_MISC_UPDATES)) {
    const idx = byId.get(id);
    if (idx !== undefined) {
      const merged = applyDeepMerge(nextDb.contentItems[idx], patch);
      if (JSON.stringify({ ...nextDb.contentItems[idx], updatedAt: NOW_ISO, updatedBy: IMPORT_ACTOR }) !== JSON.stringify(merged)) {
        nextDb.contentItems[idx] = merged;
        report.miscProofs.updated++;
        report.miscProofs.items.push(`[PROOFREAD] ${id}: ${merged.title}`);
      } else {
        report.miscProofs.unchanged++;
      }
    }
  }

  nextDb.siteSettings.updatedBy = IMPORT_ACTOR;
  nextDb.siteSettings.updatedAt = NOW_ISO;
  return { nextDb, report };
}

async function main() {
  const { apply, target } = parseArgs();
  console.log(`=== import-dec-2026 (mode=${apply ? 'APPLY' : 'DRY-RUN'}, target=${target}) ===`);

  if (target === 'production') {
    await import('dotenv/config');
    const {
      getSupabaseAdminClient,
      isSupabaseConfigured,
      loadPortfolioStateFromSupabase,
      syncPortfolioStateToSupabase,
    } = await import('../server/supabase');
    if (!isSupabaseConfigured()) {
      console.error('Supabase env vars missing for --target=production.');
      process.exit(1);
    }
    const remoteDb = await loadPortfolioStateFromSupabase();
    if (!remoteDb) {
      console.error('Failed to load production Supabase state.');
      process.exit(1);
    }
    const { nextDb, report } = applyAllUpdates(remoteDb);
    console.log(JSON.stringify(report, null, 2));
    if (!apply) {
      console.log('DRY-RUN COMPLETE (target=production): 0 writes performed.');
      return;
    }
    const client = getSupabaseAdminClient();
    if (client && DELETE_IDS.length > 0) {
      const { error: deleteErr } = await client.from('content_items').delete().in('id', DELETE_IDS);
      if (deleteErr) {
        console.error('Failed to delete DELETE_IDS from Supabase:', deleteErr.message);
      } else {
        console.log('Deleted from Supabase content_items:', DELETE_IDS.join(', '));
      }
    }
    const syncRes = await syncPortfolioStateToSupabase(nextDb);
    console.log('Production sync result:', syncRes);
    return;
  }

  // Local store (data/portfolio-db.json)
  const dbPath = path.resolve(process.cwd(), 'data', 'portfolio-db.json');
  const localDb = JSON.parse(fs.readFileSync(dbPath, 'utf8')) as PortfolioDatabase;
  const { nextDb, report } = applyAllUpdates(localDb);
  console.log(JSON.stringify(report, null, 2));

  if (!apply) {
    console.log('DRY-RUN COMPLETE (target=local): 0 writes performed.');
    return;
  }

  fs.writeFileSync(dbPath, JSON.stringify(nextDb, null, 2), 'utf8');
  console.log(`APPLIED to ${dbPath}. Total contentItems=${nextDb.contentItems.length}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
