import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Search, X } from 'lucide-react';
import type { ContentItem } from '../shared/types';

export function TalksEventsPage({ initialItems = [] }: { initialItems?: ContentItem[] }) {
  const items = initialItems;
  const loading = false;

  return (
    <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 lg:py-20">
      <div className="max-w-3xl">
        <p className="text-xs font-medium text-[#0F5C5E]">Speaking &amp; Institutional Engagements</p>
        <h1 className="mt-2 font-serif text-4xl font-medium tracking-tight text-[#14212B] sm:text-5xl">
          Talks &amp; Events
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#4A5B68]">
          Selected keynotes, academic symposia, policy dialogues, and university lectures across
          climate science and higher education leadership.
        </p>
      </div>

      <div className="mt-12 divide-y divide-[#E5E0D5] border-y border-[#E5E0D5] bg-white">
        {loading ? (
          <div className="h-44 animate-pulse bg-[#EFECE4]" />
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#4A5B68]">No talks published yet.</div>
        ) : (
          items.map((item) => (
            <article key={item.id} className="grid gap-4 px-6 py-7 md:grid-cols-12">
              <div className="md:col-span-3">
                <p className="font-mono text-sm tabular-nums text-[#14212B]">
                  {item.talkEvent?.eventDate}
                </p>
                <p className="mt-1 text-xs font-medium text-[#0F5C5E]">
                  {item.talkEvent?.eventType}
                </p>
                <p className="mt-0.5 text-xs text-[#4A5B68]">{item.talkEvent?.role}</p>
              </div>
              <div className="md:col-span-9">
                <p className="text-xs text-[#4A5B68]">
                  {item.talkEvent?.eventName} · {item.talkEvent?.venue}
                </p>
                <h2 className="mt-1.5 font-serif text-2xl font-medium text-[#14212B]">
                  {item.title}
                </h2>
                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#4A5B68]">
                  {item.summary}
                </p>
                {item.talkEvent?.externalUrl && (
                  <a
                    href={item.talkEvent.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#0F5C5E] hover:underline"
                  >
                    <span>Event Reference</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}

export function AwardsPage({ initialItems = [] }: { initialItems?: ContentItem[] }) {
  const { primaryAwards, otherHonours } = useMemo(() => {
    const sortByYear = (a: ContentItem, b: ContentItem) => {
      const yDiff = (b.award?.year ?? 0) - (a.award?.year ?? 0);
      if (yDiff !== 0) return yDiff;
      return a.title.localeCompare(b.title);
    };
    const primary = initialItems.filter((i) => i.award?.section !== 'honours').sort(sortByYear);
    const honours = initialItems.filter((i) => i.award?.section === 'honours').sort(sortByYear);
    return { primaryAwards: primary, otherHonours: honours };
  }, [initialItems]);
  const loading = false;

  useEffect(() => {
    if (typeof window === 'undefined' || !window.location.hash) return;
    const targetId = decodeURIComponent(window.location.hash.slice(1));
    if (!targetId) return;
    const el = document.getElementById(targetId);
    if (el) {
      requestAnimationFrame(() => {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-5 py-14 sm:px-8 lg:py-20">
      <div className="max-w-3xl">
        <p className="text-xs font-medium text-[#0F5C5E]">Honours &amp; Fellowships</p>
        <h1 className="mt-2 font-serif text-4xl font-medium tracking-tight text-[#14212B] sm:text-5xl">
          Awards &amp; Recognition
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#4A5B68]">
          Elected science academy fellowships, lifetime meteorological honours, and international
          advisory distinctions with verified institutional attribution.
        </p>
      </div>

      <div className="mt-12 divide-y divide-[#E5E0D5] border-y border-[#E5E0D5] bg-white">
        {loading ? (
          <div className="h-44 animate-pulse bg-[#EFECE4]" />
        ) : (
          primaryAwards.map((item) => (
            <article
              key={item.id}
              id={item.slug || item.id}
              className="scroll-mt-24 grid gap-4 px-6 py-7 transition-colors target:bg-[#0F5C5E]/[0.04] md:grid-cols-12"
            >
              <div className="font-mono text-sm tabular-nums text-[#4A5B68] md:col-span-2">
                {item.award?.displayYear || (item.award?.year ? String(item.award.year) : '—')}
              </div>
              <div className="md:col-span-10">
                <p className="text-xs text-[#4A5B68]">
                  <span className="font-medium text-[#0F5C5E]">{item.award?.category}</span> ·{' '}
                  {item.award?.awardingBody}
                  {item.verificationStatus === 'pending_office_review' && (
                    <span className="text-[#9A6B2F]"> · Year pending office confirmation</span>
                  )}
                </p>
                <h2 className="mt-1.5 font-serif text-2xl font-medium text-[#14212B]">
                  {item.title}
                </h2>
                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#4A5B68]">
                  {item.summary}
                </p>
              </div>
            </article>
          ))
        )}
      </div>

      {otherHonours.length > 0 && (
        <section id="honours" className="mt-16 scroll-mt-24 border-t border-[#E5E0D5] pt-14">
          <div className="max-w-3xl">
            <p className="text-xs font-medium text-[#0F5C5E]">Advisory, Academic &amp; Editorial Service</p>
            <h2 className="mt-2 font-serif text-3xl font-medium tracking-tight text-[#14212B]">
              Other Honours &amp; Recognition
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#4A5B68]">
              National and international committee memberships, board chairmanships, honorary
              doctorates, and scientific editorial appointments.
            </p>
          </div>

          <div className="mt-8 divide-y divide-[#E5E0D5] border-y border-[#E5E0D5] bg-white">
            {otherHonours.map((item) => (
              <article
                key={item.id}
                id={item.slug || item.id}
                className="scroll-mt-24 grid gap-3 px-6 py-5 transition-colors target:bg-[#0F5C5E]/[0.04] md:grid-cols-12"
              >
                <div className="font-mono text-sm tabular-nums text-[#0F5C5E] md:col-span-2">
                  {item.award?.displayYear || (item.award?.year ? String(item.award.year) : '—')}
                </div>
                <div className="md:col-span-10">
                  <h3 className="font-serif text-lg font-medium text-[#14212B]">{item.title}</h3>
                  <p className="mt-1 text-xs text-[#4A5B68]">{item.award?.awardingBody}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

type ResourceTab = 'Presentations' | 'Reports' | 'Guides';

function mapResourceToTab(item: ContentItem): ResourceTab {
  const rt = item.resource?.resourceType;
  if (rt === 'Presentation') return 'Presentations';
  if (rt === 'Report' || rt === 'Policy Brief') return 'Reports';
  return 'Guides';
}

const VALID_RESOURCE_TABS: ReadonlySet<ResourceTab | 'All'> = new Set([
  'All',
  'Presentations',
  'Reports',
  'Guides',
]);

const RESOURCES_PER_PAGE = 20;

export function ResourcesPage({ initialItems = [] }: { initialItems?: ContentItem[] }) {
  const listTopRef = useRef<HTMLDivElement>(null);
  const sortedItems = useMemo(
    () =>
      [...initialItems].sort((a, b) => {
        const yDiff = (b.resource?.publishedYear ?? 0) - (a.resource?.publishedYear ?? 0);
        if (yDiff !== 0) return yDiff;
        return a.title.localeCompare(b.title);
      }),
    [initialItems]
  );

  const availableTabs = useMemo(() => {
    const order: ResourceTab[] = ['Presentations', 'Reports', 'Guides'];
    return order.filter((tab) => sortedItems.some((item) => mapResourceToTab(item) === tab));
  }, [sortedItems]);

  const availableYears = useMemo(() => {
    const years = Array.from(
      new Set(
        sortedItems
          .map((item) => item.resource?.publishedYear)
          .filter((y): y is number => typeof y === 'number' && y > 0)
      )
    ).sort((a, b) => b - a);
    return years;
  }, [sortedItems]);

  const hasUndated = useMemo(
    () => sortedItems.some((item) => !item.resource?.publishedYear),
    [sortedItems]
  );

  const [activeTab, setActiveTab] = useState<ResourceTab | 'All'>('All');
  const [query, setQuery] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    const qParam = params.get('q');
    const yearParam = params.get('year');
    const pageParam = Number(params.get('page'));
    if (tabParam && VALID_RESOURCE_TABS.has(tabParam as ResourceTab | 'All')) {
      setActiveTab(tabParam as ResourceTab | 'All');
    }
    if (qParam) setQuery(qParam);
    if (yearParam) setSelectedYear(yearParam);
    if (Number.isInteger(pageParam) && pageParam > 0) setPage(pageParam);
  }, []);

  const syncUrl = (
    nextTab: ResourceTab | 'All',
    nextQuery: string,
    nextYear: string,
    nextPage: number
  ) => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (nextTab === 'All') url.searchParams.delete('tab');
    else url.searchParams.set('tab', nextTab);
    if (!nextQuery.trim()) url.searchParams.delete('q');
    else url.searchParams.set('q', nextQuery.trim());
    if (!nextYear) url.searchParams.delete('year');
    else url.searchParams.set('year', nextYear);
    if (nextPage <= 1) url.searchParams.delete('page');
    else url.searchParams.set('page', String(nextPage));
    window.history.replaceState(
      window.history.state,
      '',
      `${url.pathname}${url.search}${url.hash}`
    );
  };

  const handleTabChange = (nextTab: ResourceTab | 'All') => {
    setActiveTab(nextTab);
    setPage(1);
    syncUrl(nextTab, query, selectedYear, 1);
  };

  const handleQueryChange = (nextQuery: string) => {
    setQuery(nextQuery);
    setPage(1);
    syncUrl(activeTab, nextQuery, selectedYear, 1);
  };

  const handleYearChange = (nextYear: string) => {
    setSelectedYear(nextYear);
    setPage(1);
    syncUrl(activeTab, query, nextYear, 1);
  };

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage);
    syncUrl(activeTab, query, selectedYear, nextPage);
    listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const clearFilters = () => {
    setActiveTab('All');
    setQuery('');
    setSelectedYear('');
    setPage(1);
    syncUrl('All', '', '', 1);
  };

  const hasFilters = Boolean(activeTab !== 'All' || query.trim() || selectedYear);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortedItems.filter((item) => {
      if (activeTab !== 'All' && availableTabs.includes(activeTab)) {
        if (mapResourceToTab(item) !== activeTab) return false;
      }
      if (selectedYear === 'undated') {
        if (item.resource?.publishedYear) return false;
      } else if (selectedYear) {
        if (String(item.resource?.publishedYear ?? '') !== selectedYear) return false;
      }
      if (q) {
        const haystack = [
          item.title,
          item.summary,
          item.resource?.resourceType,
          item.resource?.publishedYear ? String(item.resource.publishedYear) : '',
          ...(item.tags ?? []),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [sortedItems, activeTab, availableTabs, query, selectedYear]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / RESOURCES_PER_PAGE));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (safePage - 1) * RESOURCES_PER_PAGE;
  const pagedItems = filteredItems.slice(startIndex, startIndex + RESOURCES_PER_PAGE);
  const rangeStart = filteredItems.length === 0 ? 0 : startIndex + 1;
  const rangeEnd = Math.min(filteredItems.length, startIndex + RESOURCES_PER_PAGE);

  return (
    <div className="mx-auto max-w-5xl px-5 py-14 sm:px-8 lg:py-20">
      <div className="max-w-3xl">
        <p className="text-xs font-medium text-[#0F5C5E]">Public Reference Documents</p>
        <h1 className="mt-2 font-serif text-4xl font-medium tracking-tight text-[#14212B] sm:text-5xl">
          Resources
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#4A5B68]">
          Downloadable presentations, climate reports, briefings, and reference guides curated by
          the Office of Dr. Madhavan Nair Rajeevan.
        </p>
      </div>

      {/* Category Tabs + Search & Year Filter */}
      <div className="mt-10 space-y-4">
        {availableTabs.length > 0 && (
          <div
            role="tablist"
            aria-label="Resource categories"
            className="flex flex-wrap items-center gap-2 border-y border-[#E5E0D5] py-4"
          >
            {availableTabs.length > 1 && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'All'}
                onClick={() => handleTabChange('All')}
                className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  activeTab === 'All'
                    ? 'bg-[#0F5C5E] text-white'
                    : 'border border-[#E5E0D5] bg-white text-[#4A5B68] hover:text-[#14212B]'
                }`}
              >
                All ({sortedItems.length})
              </button>
            )}
            {availableTabs.map((tab) => {
              const count = sortedItems.filter((i) => mapResourceToTab(i) === tab).length;
              const selected =
                activeTab === tab || (availableTabs.length === 1 && activeTab === 'All');
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => handleTabChange(tab)}
                  className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                    selected
                      ? 'bg-[#0F5C5E] text-white'
                      : 'border border-[#E5E0D5] bg-white text-[#4A5B68] hover:text-[#14212B]'
                  }`}
                >
                  {tab} ({count})
                </button>
              );
            })}
          </div>
        )}

        <div className="border border-[#E5E0D5] bg-white p-4">
          <div className="grid gap-3 sm:grid-cols-12">
            <div className="sm:col-span-8">
              <label htmlFor="rsc-search" className="block text-xs font-medium text-[#4A5B68]">
                Search resources
              </label>
              <div className="relative mt-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4A5B68]"
                  aria-hidden="true"
                />
                <input
                  id="rsc-search"
                  type="search"
                  value={query}
                  onChange={(e) => handleQueryChange(e.target.value)}
                  placeholder="Search monsoon, climate change, NCPOR, IISc, NSSS..."
                  className="w-full border border-[#E5E0D5] bg-[#FBF9F4] py-2 pl-9 pr-3 text-sm text-[#14212B] placeholder:text-[#4A5B68]/65 focus:border-[#0F5C5E] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="rsc-year" className="block text-xs font-medium text-[#4A5B68]">
                Year
              </label>
              <select
                id="rsc-year"
                value={selectedYear}
                onChange={(e) => handleYearChange(e.target.value)}
                className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm text-[#14212B] focus:border-[#0F5C5E] focus:bg-white focus:outline-none"
              >
                <option value="">All years</option>
                {availableYears.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
                {hasUndated && <option value="undated">Undated</option>}
              </select>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E0D5] pt-3 text-xs text-[#4A5B68]">
            <span aria-live="polite" className="font-mono tabular-nums">
              {filteredItems.length === 0
                ? `0 of ${sortedItems.length} resource${sortedItems.length === 1 ? '' : 's'}`
                : totalPages > 1
                  ? `Showing ${rangeStart}–${rangeEnd} of ${filteredItems.length} resource${filteredItems.length === 1 ? '' : 's'}`
                  : `${filteredItems.length} of ${sortedItems.length} resource${sortedItems.length === 1 ? '' : 's'}`}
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
      </div>

      <div
        ref={listTopRef}
        className="mt-6 scroll-mt-20 divide-y divide-[#E5E0D5] border-y border-[#E5E0D5] bg-white"
      >
        {filteredItems.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#4A5B68]">
            <p>No resources match your current filters.</p>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-3 font-medium text-[#0F5C5E] hover:underline"
              >
                Reset all filters
              </button>
            )}
          </div>
        ) : (
          pagedItems.map((item) => (
            <article
              key={item.id}
              className="flex flex-col justify-between gap-4 px-4 py-6 sm:flex-row sm:items-center sm:gap-5 sm:px-6 sm:py-7"
            >
              <div className="min-w-0 max-w-2xl">
                <p className="text-xs text-[#4A5B68]">
                  <span className="font-medium text-[#0F5C5E]">{mapResourceToTab(item)}</span>
                  {item.resource?.resourceType &&
                  !['Report', 'Presentation'].includes(item.resource.resourceType)
                    ? ` · ${item.resource.resourceType}`
                    : ''}
                  {item.resource?.publishedYear ? (
                    <>
                      {' · '}
                      <span className="font-mono tabular-nums">{item.resource.publishedYear}</span>
                    </>
                  ) : null}
                  {item.resource?.fileSizeLabel ? ` · ${item.resource.fileSizeLabel}` : ''}
                </p>
                <h2 className="mt-1.5 font-serif text-xl font-medium leading-snug text-[#14212B] sm:text-2xl">
                  {item.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#4A5B68]">{item.summary}</p>
              </div>
              <div className="shrink-0">
                {item.resource?.distributionAuthorized && item.resource.assetId ? (
                  <a
                    href={`/api/assets/${item.resource.assetId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-full items-center justify-center gap-2 bg-[#0F5C5E] px-4 py-2.5 text-sm font-medium text-white whitespace-nowrap hover:bg-[#0B4648] sm:w-auto"
                  >
                    <span>View PDF</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                ) : item.resource?.externalUrl ? (
                  <a
                    href={item.resource.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-full items-center justify-center gap-2 border border-[#14212B]/25 bg-[#FBF9F4] px-4 py-2.5 text-sm font-medium text-[#14212B] whitespace-nowrap hover:border-[#0F5C5E] hover:text-[#0F5C5E] sm:w-auto"
                  >
                    <span>Open Reference</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                ) : null}
              </div>
            </article>
          ))
        )}
      </div>

      {totalPages > 1 && (
        <nav
          aria-label="Resources pagination"
          className="mt-6 flex flex-col gap-3 border border-[#E5E0D5] bg-white px-4 py-3 text-xs text-[#4A5B68] sm:flex-row sm:items-center sm:justify-between sm:px-5"
        >
          <span className="font-mono tabular-nums">
            Page {safePage} of {totalPages} ({filteredItems.length} resources)
          </span>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => handlePageChange(safePage - 1)}
              className="border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-1.5 font-medium text-[#14212B] hover:border-[#0F5C5E] disabled:opacity-45"
            >
              Previous
            </button>
            <div className="flex flex-wrap items-center gap-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-current={p === safePage ? 'page' : undefined}
                  onClick={() => handlePageChange(p)}
                  className={`min-w-[2.1rem] border px-2 py-1.5 font-mono tabular-nums font-medium transition-colors ${
                    p === safePage
                      ? 'border-[#0F5C5E] bg-[#0F5C5E] text-white'
                      : 'border-[#E5E0D5] bg-white text-[#4A5B68] hover:border-[#0F5C5E] hover:text-[#14212B]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => handlePageChange(safePage + 1)}
              className="border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-1.5 font-medium text-[#14212B] hover:border-[#0F5C5E] disabled:opacity-45"
            >
              Next
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
