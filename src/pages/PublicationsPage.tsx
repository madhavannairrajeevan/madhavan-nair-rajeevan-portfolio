import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Copy, Search, X } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { EditorialImage } from '../components/EditorialImage';
import { api } from '../lib/api';
import { formatDisplayDate } from '../lib/date';
import type { ContentItem } from '../shared/types';

export type WritingTab = 'all' | 'papers' | 'books';
export type ResearchSection = 'programs' | 'publications';

export interface PublicationsSearchParams {
  section?: ResearchSection;
  tab?: WritingTab;
  q?: string;
  year?: string;
  topic?: string;
  author?: string;
  page?: number;
}

export interface ResearchPublicationsData {
  items: ContentItem[];
  total: number;
  researchItems: ContentItem[];
  researchAreas: Array<{
    area: string;
    summary: string;
    count: number;
  }>;
  tabCounts: {
    all: number;
    papers: number;
    books: number;
  };
  years: number[];
}

export function classifyWritingTab(item: ContentItem): Exclude<WritingTab, 'all'> {
  if (item.writingType === 'Book' || item.publication?.publicationType === 'Book') return 'books';
  return 'papers';
}

export function resolveItemResearchArea(item: ContentItem): string {
  return (
    item.researchArea ||
    item.publication?.researchArea ||
    item.research?.researchArea ||
    ''
  ).trim();
}

export function PublicationsListPage({
  initialData,
  search = {},
  onSearchChange,
}: {
  initialData: ResearchPublicationsData;
  search?: PublicationsSearchParams;
  onSearchChange?: (next: PublicationsSearchParams) => void;
}) {
  const [query, setQuery] = useState(search.q || '');
  const [authorInput, setAuthorInput] = useState(search.author || '');
  const [selectedProgramArea, setSelectedProgramArea] = useState('');

  useEffect(() => {
    setQuery(search.q || '');
  }, [search.q]);

  useEffect(() => {
    setAuthorInput(search.author || '');
  }, [search.author]);

  useEffect(() => {
    if (search.q && search.q.trim().length >= 3) {
      api.trackAnalyticsEvent('search_query', search.q.trim());
    }
  }, [search.q]);

  const pageSize = 20;
  const page = search.page ?? 1;
  const year = search.year || '';
  const activeTab: WritingTab = search.tab || 'all';
  const topic = search.topic || '';
  const { items, total, researchItems, researchAreas, tabCounts, years } = initialData;

  const activeSection: ResearchSection =
    search.section === 'programs' ? 'programs' : 'publications';

  const programAreas = Array.from(
    new Set(
      researchItems
        .map((item) => item.research?.researchArea?.trim())
        .filter((a): a is string => Boolean(a))
    )
  ).sort((a, b) => a.localeCompare(b));

  const filteredPrograms = selectedProgramArea
    ? researchItems.filter((item) => item.research?.researchArea === selectedProgramArea)
    : researchItems;

  const updateSearch = (patch: Partial<PublicationsSearchParams>, resetPage = true) => {
    if (!onSearchChange) return;
    const merged: PublicationsSearchParams = {
      section: search.section,
      tab: search.tab,
      q: search.q,
      year: search.year,
      topic: search.topic,
      author: search.author,
      page: resetPage ? undefined : search.page,
      ...patch,
    };
    const cleaned: PublicationsSearchParams = {};
    if (merged.section) cleaned.section = merged.section;
    if (merged.tab && merged.tab !== 'all') cleaned.tab = merged.tab;
    if (merged.q?.trim()) cleaned.q = merged.q.trim();
    if (merged.year) cleaned.year = merged.year;
    if (merged.topic) cleaned.topic = merged.topic;
    if (merged.author?.trim()) cleaned.author = merged.author.trim();
    if (merged.page && merged.page > 1) cleaned.page = merged.page;
    onSearchChange(cleaned);
  };

  const setSection = (next: ResearchSection) => {
    if (next === 'programs') {
      onSearchChange?.({ section: 'programs' });
    } else {
      updateSearch({ section: 'publications' }, false);
    }
  };
  const setTab = (next: WritingTab) =>
    updateSearch({ section: 'publications', tab: next === 'all' ? undefined : next });
  const setYear = (next: string) => updateSearch({ section: 'publications', year: next || undefined });
  const setTopic = (next: string) =>
    updateSearch({ section: 'publications', topic: next === topic ? undefined : next || undefined });
  const setPage = (nextPage: number) =>
    updateSearch({ section: 'publications', page: nextPage > 1 ? nextPage : undefined }, false);

  const hasFilters = Boolean(
    query || year || topic || authorInput || (search.tab && search.tab !== 'all')
  );
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const clearFilters = () => {
    setQuery('');
    setAuthorInput('');
    onSearchChange?.({ section: 'publications' });
  };

  const visibleTabs: Array<{ id: WritingTab; label: string; count: number }> = (
    [
      { id: 'all' as const, label: 'All Works', count: tabCounts.all },
      { id: 'papers' as const, label: 'Papers', count: tabCounts.papers },
      { id: 'books' as const, label: 'Books', count: tabCounts.books },
    ] as const
  ).filter((t) => t.id === 'all' || t.count > 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-8 lg:py-12">
      <div className="max-w-3xl">
        <p className="text-xs font-medium text-[#0F5C5E]">Scholarly Archive &amp; Monographs</p>
        <h1 className="mt-1.5 font-serif text-3xl font-medium tracking-tight text-[#14212B] sm:text-5xl">
          Research &amp; Publications
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#4A5B68]">
          Core climate research areas alongside peer-reviewed journal papers, edited books, and
          national climate assessments—sorted newest first.
        </p>
      </div>

      {/* Option 1 Primary Section Tabs (URL-persisted across refreshes) */}
      <div
        role="tablist"
        aria-label="Research and Publications sections"
        className="mt-7 flex flex-wrap items-center gap-2 border-b border-[#E5E0D5]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeSection === 'publications'}
          onClick={() => setSection('publications')}
          className={`relative -mb-px px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
            activeSection === 'publications'
              ? 'border-[#0F5C5E] text-[#0F5C5E]'
              : 'border-transparent text-[#4A5B68] hover:text-[#14212B]'
          }`}
        >
          Publications{' '}
          <span className="ml-1 font-mono text-xs tabular-nums text-[#4A5B68]">
            ({tabCounts.all})
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeSection === 'programs'}
          onClick={() => setSection('programs')}
          className={`relative -mb-px px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
            activeSection === 'programs'
              ? 'border-[#0F5C5E] text-[#0F5C5E]'
              : 'border-transparent text-[#4A5B68] hover:text-[#14212B]'
          }`}
        >
          Research Programmes{' '}
          <span className="ml-1 font-mono text-xs tabular-nums text-[#4A5B68]">
            ({researchItems.length})
          </span>
        </button>
      </div>

      {activeSection === 'programs' ? (
        <section aria-label="Research Programmes" className="mt-6">
          {programAreas.length > 0 && (
            <div className="mb-8 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedProgramArea('')}
                className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  selectedProgramArea === ''
                    ? 'bg-[#0F5C5E] text-white'
                    : 'border border-[#E5E0D5] bg-white text-[#4A5B68] hover:text-[#14212B]'
                }`}
              >
                All Themes
              </button>
              {programAreas.map((area) => (
                <button
                  key={area}
                  type="button"
                  onClick={() => setSelectedProgramArea(area)}
                  className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                    selectedProgramArea === area
                      ? 'bg-[#0F5C5E] text-white'
                      : 'border border-[#E5E0D5] bg-white text-[#4A5B68] hover:text-[#14212B]'
                  }`}
                >
                  {area}
                </button>
              ))}
            </div>
          )}

          {filteredPrograms.length === 0 ? (
            <div className="border border-[#E5E0D5] bg-white p-10 text-center">
              <p className="font-serif text-xl text-[#14212B]">
                No research entries match this theme.
              </p>
              {selectedProgramArea && (
                <button
                  type="button"
                  onClick={() => setSelectedProgramArea('')}
                  className="mt-4 text-sm font-medium text-[#0F5C5E] hover:underline"
                >
                  Reset filter
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-12">
              {filteredPrograms.map((item) => {
                const hasImage = Boolean(item.research?.imageUrl);
                return (
                <article
                  key={item.id}
                  className="grid gap-8 border-b border-[#E5E0D5] pb-12 lg:grid-cols-12 lg:items-start"
                >
                  {hasImage && (
                    <div className="lg:col-span-5">
                      <EditorialImage
                        src={item.research?.imageUrl}
                        alt={`${item.title} — Research visual`}
                        aspectClass="aspect-[4/3]"
                      />
                    </div>
                  )}
                  <div className={hasImage ? 'lg:col-span-7' : 'max-w-3xl lg:col-span-12'}>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4A5B68]">
                      <span className="font-medium text-[#0F5C5E]">
                        {item.research?.researchArea}
                      </span>
                      {item.research?.projectStatus && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{item.research.projectStatus.replace('Program', 'Programme')}</span>
                        </>
                      )}
                      {item.research?.startDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {item.research.startDate} – {item.research.endDate || 'Present'}
                          </span>
                        </>
                      )}
                    </div>
                    <h2 className="mt-2 font-serif text-2xl font-medium leading-snug text-[#14212B] sm:text-3xl">
                      {item.title}
                    </h2>
                    <div className="mt-3 space-y-3 text-sm leading-relaxed text-[#4A5B68]">
                      {(item.body || item.summary)
                        .split('\n\n')
                        .filter(Boolean)
                        .map((para, pIdx) => (
                          <p key={pIdx}>{para}</p>
                        ))}
                    </div>
                    {item.research?.collaborators && item.research.collaborators.length > 0 && (
                      <p className="mt-4 text-xs text-[#4A5B68]">
                        <span className="font-medium text-[#14212B]">Key Collaborators: </span>
                        {item.research.collaborators.join(' · ')}
                      </p>
                    )}
                    <div className="mt-5">
                      <button
                        type="button"
                        onClick={() =>
                          updateSearch({
                            section: 'publications',
                            topic: item.research?.researchArea || undefined,
                          })
                        }
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0F5C5E] hover:text-[#0B4648]"
                      >
                        <span>View related publications</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        <>
          {/* Research Areas Pill Tags + Single-Row Filter Controls */}
      <section aria-label="Filter publications" className="mt-6 space-y-3">
        {researchAreas.length > 0 && (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Research areas">
            <button
              type="button"
              aria-pressed={!topic}
              onClick={() => updateSearch({ topic: undefined })}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                !topic
                  ? 'bg-[#0F5C5E] text-white'
                  : 'border border-[#E5E0D5] bg-white text-[#4A5B68] hover:border-[#0F5C5E] hover:text-[#14212B]'
              }`}
            >
              All
            </button>
            {researchAreas.map((areaItem) => {
              const selected = topic.toLowerCase() === areaItem.area.toLowerCase();
              return (
                <button
                  key={areaItem.area}
                  type="button"
                  title={areaItem.summary}
                  aria-pressed={selected}
                  onClick={() => setTopic(areaItem.area)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    selected
                      ? 'bg-[#0F5C5E] text-white'
                      : 'border border-[#E5E0D5] bg-white text-[#4A5B68] hover:border-[#0F5C5E] hover:text-[#14212B]'
                  }`}
                >
                  {areaItem.area}
                </button>
              );
            })}
          </div>
        )}

        <div className="border border-[#E5E0D5] bg-white p-4 sm:p-5">
          <div className="grid gap-3 md:grid-cols-12">
            <div className="md:col-span-5">
              <label htmlFor="pub-search" className="block text-xs font-medium text-[#4A5B68]">
                Search
              </label>
              <div className="relative mt-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4A5B68]"
                  aria-hidden="true"
                />
                <input
                  id="pub-search"
                  type="search"
                  value={query}
                  onChange={(e) => {
                    const next = e.target.value;
                    setQuery(next);
                    updateSearch({ q: next || undefined });
                  }}
                  placeholder="Keyword, title, abstract or DOI..."
                  className="w-full border border-[#E5E0D5] bg-[#FBF9F4] py-2 pl-9 pr-3 text-sm text-[#14212B] placeholder:text-[#4A5B68]/65 focus:border-[#0F5C5E] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="md:col-span-3">
              <label htmlFor="pub-type" className="block text-xs font-medium text-[#4A5B68]">
                Type
              </label>
              <select
                id="pub-type"
                value={activeTab}
                onChange={(e) => setTab(e.target.value as WritingTab)}
                className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm text-[#14212B] focus:border-[#0F5C5E] focus:bg-white focus:outline-none"
              >
                {visibleTabs.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label} ({t.count})
                  </option>
                ))}
              </select>
            </div>

            {years.length > 0 && (
              <div className="md:col-span-2">
                <label htmlFor="pub-year" className="block text-xs font-medium text-[#4A5B68]">
                  Year
                </label>
                <select
                  id="pub-year"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm text-[#14212B] focus:border-[#0F5C5E] focus:bg-white focus:outline-none"
                >
                  <option value="">All years</option>
                  {years.map((y) => (
                    <option key={y} value={String(y)}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className={years.length > 0 ? 'md:col-span-2' : 'md:col-span-4'}>
              <label htmlFor="pub-author" className="block text-xs font-medium text-[#4A5B68]">
                Author
              </label>
              <input
                id="pub-author"
                type="text"
                value={authorInput}
                onChange={(e) => {
                  const next = e.target.value;
                  setAuthorInput(next);
                  updateSearch({ author: next || undefined });
                }}
                placeholder="e.g. Rajeevan, Gadgil"
                className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm text-[#14212B] placeholder:text-[#4A5B68]/65 focus:border-[#0F5C5E] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E0D5] pt-3 text-xs text-[#4A5B68]">
            <span aria-live="polite" className="font-mono tabular-nums">
              {total} record{total === 1 ? '' : 's'}
              {topic ? ` in ${topic}` : ''}
            </span>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 font-medium text-[#0F5C5E] hover:underline"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear filters</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Combined Newest-First List */}
      <div className="mt-6">
        {items.length === 0 ? (
          <div className="border border-[#E5E0D5] bg-white p-12 text-center">
            <p className="font-serif text-xl text-[#14212B]">No matching works found</p>
            <p className="mt-2 text-sm text-[#4A5B68]">
              Try adjusting your search keywords, tab, or research area filter.
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-5 bg-[#0F5C5E] px-4 py-2 text-sm font-medium text-white hover:bg-[#0B4648]"
              >
                Reset all filters
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[#E5E0D5] border-y border-[#E5E0D5] bg-white">
            {items.map((item) => {
              const pub = item.publication;
              const yearDisplay =
                pub?.publicationYear ||
                (item.publishedAt || item.createdAt).slice(0, 4);
              const tabCategory = classifyWritingTab(item);
              const categoryLabel =
                tabCategory === 'books'
                  ? 'Book'
                  : pub?.publicationType || 'Paper';
              const areaLabel = resolveItemResearchArea(item);

              return (
                <article key={item.id} className="grid gap-4 px-6 py-7 md:grid-cols-12">
                  <div className="font-mono text-sm tabular-nums text-[#4A5B68] md:col-span-2">
                    <div>{yearDisplay}</div>
                    <div className="mt-1 font-sans text-xs text-[#0F5C5E]">{categoryLabel}</div>
                  </div>
                  <div className="md:col-span-10">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4A5B68]">
                      {pub?.journalOrSource && <span>{pub.journalOrSource}</span>}
                      {areaLabel && (
                        <>
                          {pub?.journalOrSource && <span aria-hidden="true">·</span>}
                          <span>{areaLabel}</span>
                        </>
                      )}
                      {pub?.doi && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">DOI: {pub.doi}</span>
                        </>
                      )}
                      {item.verificationStatus === 'pending_office_review' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#9A6B2F]">Pending office verification</span>
                        </>
                      )}
                    </div>

                    <h2 className="mt-2 font-serif text-xl font-medium leading-snug text-[#14212B]">
                      <Link
                        to="/publications/$slug"
                        params={{ slug: item.slug }}
                        className="hover:text-[#0F5C5E]"
                      >
                        {item.title}
                      </Link>
                    </h2>

                    {pub?.authors && pub.authors.length > 0 && (
                      <p className="mt-2 text-sm text-[#4A5B68]">
                        {pub.authors.map((a) => a.authorName).join(', ')}
                      </p>
                    )}
                    <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#4A5B68]">
                      {item.summary}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-5 text-xs font-medium">
                      <Link
                        to="/publications/$slug"
                        params={{ slug: item.slug }}
                        className="text-[#0F5C5E] hover:underline"
                      >
                        {pub ? 'View full record & abstract →' : 'Read full piece →'}
                      </Link>
                      {(pub?.sourceUrl || item.externalSourceUrl) && (
                        <a
                          href={pub?.sourceUrl || item.externalSourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#4A5B68] hover:text-[#14212B]"
                        >
                          <span>External Source</span>
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      )}
                      {pub?.pdfAuthorizedForPublic && pub?.pdfAssetId && (
                        <a
                          href={`/api/assets/${pub.pdfAssetId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#0F5C5E] hover:underline"
                        >
                          <span>View Authorized PDF</span>
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <nav
            aria-label="Publications pagination"
            className="mt-6 flex flex-col gap-3 border border-[#E5E0D5] bg-white px-4 py-3 text-xs text-[#4A5B68] sm:flex-row sm:items-center sm:justify-between sm:px-5"
          >
            <span className="font-mono tabular-nums">
              Page {page} of {totalPages} ({total} records)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage(Math.max(1, page - 1))}
                className="border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-1.5 font-medium text-[#14212B] hover:border-[#0F5C5E] disabled:opacity-45"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage(Math.min(totalPages, page + 1))}
                className="border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-1.5 font-medium text-[#14212B] hover:border-[#0F5C5E] disabled:opacity-45"
              >
                Next
              </button>
            </div>
          </nav>
        )}
      </div>
        </>
      )}
    </div>
  );
}

export function PublicationDetailPage({
  item,
  related = [],
}: {
  item: ContentItem | null;
  related?: ContentItem[];
}) {
  const [copiedCitation, setCopiedCitation] = useState(false);

  useEffect(() => {
    if (item?.slug) {
      api.trackAnalyticsEvent('publication_view', item.slug);
    }
  }, [item?.slug]);

  if (!item) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-20 text-center sm:px-8">
        <h1 className="font-serif text-3xl text-[#14212B]">Record not found</h1>
        <Link
          to="/publications"
          className="mt-5 inline-block text-sm font-medium text-[#0F5C5E] hover:underline"
        >
          ← Back to Research &amp; Publications
        </Link>
      </div>
    );
  }

  const pub = item.publication;

  // Articles & Essays or Blog detail presentation
  if (!pub) {
    const areaLabel = resolveItemResearchArea(item);
    return (
      <article className="mx-auto max-w-3xl px-5 py-14 sm:px-8 lg:py-20">
        <Link
          to="/publications"
          className="inline-flex items-center gap-1.5 text-sm text-[#4A5B68] hover:text-[#0F5C5E]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Research &amp; Publications</span>
        </Link>

        <header className="mt-6 border-b border-[#E5E0D5] pb-8">
          <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#4A5B68]">
            <span className="font-medium text-[#0F5C5E]">Article &amp; Essay</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {formatDisplayDate(item.publishedAt || item.createdAt)}
            </span>
            {areaLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span>{areaLabel}</span>
              </>
            )}
          </div>
          <h1 className="mt-3 font-serif text-3xl font-medium leading-tight text-[#14212B] sm:text-5xl">
            {item.title}
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-[#4A5B68]">{item.summary}</p>
          {item.externalSourceUrl && (
            <a
              href={item.externalSourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-[#0F5C5E] hover:underline"
            >
              <span>Read at original external publication</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          )}
        </header>

        <div className="mt-10 space-y-6 text-base leading-[1.85] text-[#14212B]">
          {item.body
            .split('\n\n')
            .filter(Boolean)
            .map((para, idx) => (
              <p key={idx} className={idx === 0 ? 'text-[#14212B]' : 'text-[#4A5B68]'}>
                {para}
              </p>
            ))}
        </div>

        {related.length > 0 && (
          <section className="mt-16 border-t border-[#E5E0D5] pt-10">
            <h2 className="font-serif text-2xl font-medium text-[#14212B]">Related Reading</h2>
            <div className="mt-5 divide-y divide-[#E5E0D5] border-y border-[#E5E0D5] bg-white">
              {related.map((rel) => (
                <div key={rel.id} className="px-5 py-4">
                  <RelatedRecordLink item={rel} />
                </div>
              ))}
            </div>
          </section>
        )}
      </article>
    );
  }

  return (
    <article className="mx-auto max-w-5xl px-5 py-14 sm:px-8 lg:py-20">
      <Link
        to="/publications"
        className="inline-flex items-center gap-1.5 text-sm text-[#4A5B68] hover:text-[#0F5C5E]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Research &amp; Publications</span>
      </Link>

      <div className="mt-6 grid items-start gap-8 lg:grid-cols-12 lg:gap-10">
        <div className="space-y-6 lg:col-span-8">
          <header className="border-b border-[#E5E0D5] pb-5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4A5B68]">
              <span className="font-medium text-[#0F5C5E]">{pub.publicationType}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{pub.publicationYear}</span>
              <span aria-hidden="true">·</span>
              <span>{pub.journalOrSource}</span>
              {item.verificationStatus === 'pending_office_review' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#9A6B2F]">Bibliographic fields pending office review</span>
                </>
              )}
            </div>

            <h1 className="mt-3 font-serif text-3xl font-medium leading-tight text-[#14212B] sm:text-4xl">
              {item.title}
            </h1>

            {pub.authors && pub.authors.length > 0 && (
              <p className="mt-3 text-sm text-[#4A5B68]">
                {pub.authors
                  .map((a) => (a.affiliation ? `${a.authorName} (${a.affiliation})` : a.authorName))
                  .join(' · ')}
              </p>
            )}
          </header>

          {(() => {
            const normText = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
            const isCitationLike = (text: string) => {
              const t = text.trim();
              if (!t) return true;
              const tn = normText(item.title);
              if (tn.length >= 20 && normText(t).includes(tn) && t.length < item.title.length + 320) {
                return true;
              }
              if (/^\s*[A-Z][A-Za-z'-]+,\s*[A-Z]\./.test(t) && t.length < 480) return true;
              return false;
            };

            const rawAbstract = (pub.abstract || '').trim();
            const hasRealAbstract =
              rawAbstract.length >= 60 && !isCitationLike(rawAbstract);

            const citationText = (
              pub.citation ||
              (isCitationLike(rawAbstract) ? rawAbstract : '') ||
              (isCitationLike(item.summary || '') ? (item.summary || '').trim() : '')
            ).trim();

            const rawBody = (item.body || '').trim();
            let notesText = '';
            if (rawBody) {
              let cleaned = rawBody;
              if (rawAbstract && cleaned.startsWith(rawAbstract)) {
                cleaned = cleaned.slice(rawAbstract.length).trim();
              }
              if (citationText && cleaned.startsWith(citationText)) {
                cleaned = cleaned.slice(citationText.length).trim();
              }
              // Hide trivial "Published in <Journal> (<Year>)." since it's already in Bibliographic Record
              if (cleaned && !/^Published in .+\(\d{4}\)\.?$/i.test(cleaned)) {
                notesText = cleaned;
              }
            }

            const handleCopyCitation = async () => {
              if (!citationText || typeof navigator === 'undefined' || !navigator.clipboard) return;
              try {
                await navigator.clipboard.writeText(citationText);
                setCopiedCitation(true);
                setTimeout(() => setCopiedCitation(false), 2000);
              } catch {
                // Ignore clipboard errors in restricted contexts
              }
            };

            return (
              <>
                {hasRealAbstract && (
                  <section>
                    <h2 className="font-serif text-2xl font-medium text-[#14212B]">Abstract</h2>
                    <p className="mt-3 max-w-prose text-base leading-[1.75] text-[#4A5B68]">
                      {rawAbstract}
                    </p>
                  </section>
                )}

                {citationText && (
                  <section className={hasRealAbstract ? 'border-t border-[#E5E0D5] pt-6' : ''}>
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="font-serif text-xl font-medium text-[#14212B]">Citation</h2>
                      <button
                        type="button"
                        onClick={handleCopyCitation}
                        className="inline-flex items-center gap-1.5 border border-[#E5E0D5] bg-white px-2.5 py-1 text-xs font-medium text-[#4A5B68] transition-colors hover:border-[#0F5C5E] hover:text-[#0F5C5E]"
                      >
                        {copiedCitation ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#0F5C5E]" aria-hidden="true" />
                            <span className="text-[#0F5C5E]">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                    <p className="mt-2.5 max-w-prose border border-[#E5E0D5] bg-white px-4 py-3 text-sm leading-relaxed text-[#4A5B68]">
                      {citationText}
                    </p>
                  </section>
                )}

                {notesText && (
                  <section className="border-t border-[#E5E0D5] pt-6">
                    <h2 className="font-serif text-xl font-medium text-[#14212B]">
                      Notes &amp; Context
                    </h2>
                    <p className="mt-2.5 max-w-prose text-base leading-[1.75] text-[#4A5B68]">
                      {notesText}
                    </p>
                  </section>
                )}
              </>
            );
          })()}
        </div>

        <aside className="lg:col-span-4">
          <div className="border border-[#E5E0D5] bg-white p-5">
            <h2 className="font-serif text-lg font-medium text-[#14212B]">Bibliographic Record</h2>
            <dl className="mt-3 divide-y divide-[#E5E0D5] text-sm">
              <div className="py-2.5">
                <dt className="text-xs text-[#4A5B68]">Journal / Publisher</dt>
                <dd className="mt-0.5 text-[#14212B]">{pub.journalOrSource}</dd>
              </div>
              <div className="py-2.5">
                <dt className="text-xs text-[#4A5B68]">Year</dt>
                <dd className="mt-0.5 font-mono tabular-nums text-[#14212B]">
                  {pub.publicationYear}
                </dd>
              </div>
              {(pub.volume || pub.issue || pub.pages) && (
                <div className="py-2.5">
                  <dt className="text-xs text-[#4A5B68]">Volume / Issue / Pages</dt>
                  <dd className="mt-0.5 font-mono tabular-nums text-[#14212B]">
                    {[
                      pub.volume ? `Vol. ${pub.volume}` : null,
                      pub.issue ? `No. ${pub.issue}` : null,
                      pub.pages ? `pp. ${pub.pages}` : null,
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </dd>
                </div>
              )}
              <div className="py-2.5">
                <dt className="text-xs text-[#4A5B68]">Research Area</dt>
                <dd className="mt-0.5 text-[#14212B]">{pub.researchArea}</dd>
              </div>
              {item.tags.length > 0 && (
                <div className="py-2.5">
                  <dt className="text-xs text-[#4A5B68]">Keywords</dt>
                  <dd className="mt-0.5 text-xs leading-relaxed text-[#4A5B68]">
                    {item.tags.join(' · ')}
                  </dd>
                </div>
              )}
            </dl>

            <div className="mt-4 space-y-2.5 border-t border-[#E5E0D5] pt-4">
              {pub.sourceUrl && (
                <a
                  href={pub.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 bg-[#0F5C5E] px-4 py-2 text-sm font-medium text-white hover:bg-[#0B4648]"
                >
                  <span>Open Publisher / Index Link</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </a>
              )}
              {pub.pdfAuthorizedForPublic && pub.pdfAssetId ? (
                <a
                  href={`/api/assets/${pub.pdfAssetId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 border border-[#14212B]/25 bg-white px-4 py-2 text-sm font-medium text-[#14212B] hover:border-[#0F5C5E] hover:text-[#0F5C5E]"
                >
                  <span>View Authorized PDF</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </a>
              ) : (
                <p className="text-xs leading-relaxed text-[#4A5B68]">
                  Full-text PDF downloads are enabled only when publisher copyright permissions
                  allow public distribution.
                </p>
              )}
            </div>
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="mt-16 border-t border-[#E5E0D5] pt-10">
          <h2 className="font-serif text-2xl font-medium text-[#14212B]">Related Work</h2>
          <div className="mt-6 divide-y divide-[#E5E0D5] border-y border-[#E5E0D5] bg-white">
            {related.map((rel) => (
              <div key={rel.id} className="px-5 py-4">
                <p className="text-xs text-[#4A5B68]">
                  {rel.contentType.replace('_', ' ')}
                  {rel.publication?.publicationYear ? ` · ${rel.publication.publicationYear}` : ''}
                </p>
                <RelatedRecordLink item={rel} />
              </div>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}

function RelatedRecordLink({ item }: { item: ContentItem }) {
  if (item.contentType === 'media' || item.contentType === 'talk_event') {
    return (
      <Link
        to="/media/$slug"
        params={{ slug: item.slug }}
        className="mt-1 block font-serif text-lg text-[#14212B] hover:text-[#0F5C5E]"
      >
        {item.title}
      </Link>
    );
  }
  if (item.contentType === 'research') {
    return (
      <Link
        to="/publications"
        search={{ topic: item.research?.researchArea || item.researchArea }}
        className="mt-1 block font-serif text-lg text-[#14212B] hover:text-[#0F5C5E]"
      >
        {item.title}
      </Link>
    );
  }
  return (
    <Link
      to="/publications/$slug"
      params={{ slug: item.slug }}
      className="mt-1 block font-serif text-lg text-[#14212B] hover:text-[#0F5C5E]"
    >
      {item.title}
    </Link>
  );
}
