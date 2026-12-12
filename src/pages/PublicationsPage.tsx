import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Download, Search, X } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { api, type PublicContentListResponse } from '../lib/api';
import type { ContentItem } from '../shared/types';

export interface PublicationsSearchParams {
  q?: string;
  year?: string;
  type?: string;
  topic?: string;
  author?: string;
  page?: number;
}

export function PublicationsListPage({
  initialData,
  search = {},
  onSearchChange,
}: {
  initialData: PublicContentListResponse;
  search?: PublicationsSearchParams;
  onSearchChange?: (next: PublicationsSearchParams) => void;
}) {
  const [query, setQuery] = useState(search.q || '');
  const [authorInput, setAuthorInput] = useState(search.author || '');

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

  const pageSize = 10;
  const page = search.page ?? 1;
  const year = search.year || '';
  const pubType = search.type || '';
  const topic = search.topic || '';
  const items = initialData.items;
  const total = initialData.total;
  const facets = initialData.facets;
  const loading = false;
  const error: string | null = null;

  const updateSearch = (patch: Partial<PublicationsSearchParams>, resetPage = true) => {
    if (!onSearchChange) return;
    const merged: PublicationsSearchParams = {
      q: search.q,
      year: search.year,
      type: search.type,
      topic: search.topic,
      author: search.author,
      page: resetPage ? undefined : search.page,
      ...patch,
    };
    const cleaned: PublicationsSearchParams = {};
    if (merged.q?.trim()) cleaned.q = merged.q.trim();
    if (merged.year) cleaned.year = merged.year;
    if (merged.type) cleaned.type = merged.type;
    if (merged.topic) cleaned.topic = merged.topic;
    if (merged.author?.trim()) cleaned.author = merged.author.trim();
    if (merged.page && merged.page > 1) cleaned.page = merged.page;
    onSearchChange(cleaned);
  };

  const setYear = (next: string) => updateSearch({ year: next || undefined });
  const setPubType = (next: string) => updateSearch({ type: next || undefined });
  const setTopic = (next: string) => updateSearch({ topic: next || undefined });
  const setPage = (nextPage: number) => updateSearch({ page: nextPage > 1 ? nextPage : undefined }, false);

  const hasFilters = Boolean(query || year || pubType || topic || authorInput);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const clearFilters = () => {
    setQuery('');
    setAuthorInput('');
    onSearchChange?.({});
  };

  return (
    <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 lg:py-20">
      <div className="max-w-3xl">
        <p className="text-xs font-medium text-[#0F5C5E]">Scholarly Archive</p>
        <h1 className="mt-2 font-serif text-4xl font-medium tracking-tight text-[#14212B] sm:text-5xl">
          Publications
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#4A5B68]">
          Peer-reviewed journal articles, edited books, national climate assessments, and technical
          reports. Filter by keyword, publication year, type, author, or research theme.
        </p>
      </div>

      {/* Search & Multi-Facet Filter Bar */}
      <section
        aria-label="Search and filter publications"
        className="mt-10 border border-[#E5E0D5] bg-white p-5 sm:p-6"
      >
        <div className="grid gap-4 md:grid-cols-12">
          <div className="md:col-span-5">
            <label htmlFor="pub-search" className="block text-xs font-medium text-[#4A5B68]">
              Keyword, Title, Abstract or DOI
            </label>
            <div className="relative mt-1.5">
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
                placeholder="Search monsoon, gridded rainfall, DOI..."
                className="w-full border border-[#E5E0D5] bg-[#FBF9F4] py-2.5 pl-9 pr-3 text-sm text-[#14212B] placeholder:text-[#4A5B68]/65 focus:border-[#0F5C5E] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="pub-year" className="block text-xs font-medium text-[#4A5B68]">
              Year
            </label>
            <select
              id="pub-year"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 text-sm text-[#14212B] focus:border-[#0F5C5E] focus:bg-white focus:outline-none"
            >
              <option value="">All years</option>
              {facets.years.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="pub-type" className="block text-xs font-medium text-[#4A5B68]">
              Publication Type
            </label>
            <select
              id="pub-type"
              value={pubType}
              onChange={(e) => setPubType(e.target.value)}
              className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 text-sm text-[#14212B] focus:border-[#0F5C5E] focus:bg-white focus:outline-none"
            >
              <option value="">All types</option>
              {facets.publicationTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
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
              placeholder="e.g. Gadgil"
              className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 text-sm text-[#14212B] placeholder:text-[#4A5B68]/65 focus:border-[#0F5C5E] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E0D5] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#4A5B68]">Research Area:</span>
            <button
              type="button"
              aria-pressed={topic === ''}
              onClick={() => setTopic('')}
              className={`px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                topic === ''
                  ? 'bg-[#0F5C5E] text-white'
                  : 'border border-[#E5E0D5] bg-[#FBF9F4] text-[#4A5B68] hover:text-[#14212B]'
              }`}
            >
              All
            </button>
            {facets.researchAreas.map((area) => (
              <button
                key={area}
                type="button"
                aria-pressed={topic === area}
                onClick={() => setTopic(area)}
                className={`px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  topic === area
                    ? 'bg-[#0F5C5E] text-white'
                    : 'border border-[#E5E0D5] bg-[#FBF9F4] text-[#4A5B68] hover:text-[#14212B]'
                }`}
              >
                {area}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-4 text-xs text-[#4A5B68]">
            <span aria-live="polite" className="font-mono tabular-nums">
              {loading ? 'Searching...' : `${total} record${total === 1 ? '' : 's'}`}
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

      {/* Results List */}
      <div className="mt-10">
        {error ? (
          <div className="border border-[#B91C1C]/30 bg-white p-6 text-sm text-[#B91C1C]">
            {error}
          </div>
        ) : loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-32 animate-pulse border border-[#E5E0D5] bg-white" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="border border-[#E5E0D5] bg-white p-12 text-center">
            <p className="font-serif text-xl text-[#14212B]">No matching publications found</p>
            <p className="mt-2 text-sm text-[#4A5B68]">
              Try adjusting your search keywords or clearing active filters.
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
            {items.map((pub) => (
              <article key={pub.id} className="grid gap-4 px-6 py-7 md:grid-cols-12">
                <div className="font-mono text-sm tabular-nums text-[#4A5B68] md:col-span-2">
                  <div>{pub.publication?.publicationYear}</div>
                  <div className="mt-1 font-sans text-xs text-[#0F5C5E]">
                    {pub.publication?.publicationType}
                  </div>
                </div>
                <div className="md:col-span-10">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4A5B68]">
                    <span>{pub.publication?.journalOrSource}</span>
                    {pub.publication?.researchArea && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{pub.publication.researchArea}</span>
                      </>
                    )}
                    {pub.publication?.doi && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">DOI: {pub.publication.doi}</span>
                      </>
                    )}
                    {pub.verificationStatus === 'pending_office_review' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#9A6B2F]">Pending office verification</span>
                      </>
                    )}
                  </div>

                  <h2 className="mt-2 font-serif text-xl font-medium leading-snug text-[#14212B]">
                    <Link to="/publications/$slug" params={{ slug: pub.slug }} className="hover:text-[#0F5C5E]">
                      {pub.title}
                    </Link>
                  </h2>

                  <p className="mt-2 text-sm text-[#4A5B68]">
                    {pub.publication?.authors.map((a) => a.authorName).join(', ')}
                  </p>
                  <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#4A5B68]">
                    {pub.summary}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center gap-5 text-xs font-medium">
                    <Link
                      to="/publications/$slug"
                      params={{ slug: pub.slug }}
                      className="text-[#0F5C5E] hover:underline"
                    >
                      View full record &amp; abstract →
                    </Link>
                    {pub.publication?.sourceUrl && (
                      <a
                        href={pub.publication.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#4A5B68] hover:text-[#14212B]"
                      >
                        <span>External Source</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                    {pub.publication?.pdfAuthorizedForPublic && pub.publication?.pdfAssetId && (
                      <a
                        href={`/api/assets/${pub.publication.pdfAssetId}`}
                        className="inline-flex items-center gap-1 text-[#0F5C5E] hover:underline"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Download Authorized PDF</span>
                      </a>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {!loading && totalPages > 1 && (
          <nav
            aria-label="Publications pagination"
            className="mt-6 flex items-center justify-between border border-[#E5E0D5] bg-white px-5 py-3 text-xs text-[#4A5B68]"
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
  useEffect(() => {
    if (item?.slug) {
      api.trackAnalyticsEvent('publication_view', item.slug);
    }
  }, [item?.slug]);

  if (!item || !item.publication) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-20 text-center sm:px-8">
        <h1 className="font-serif text-3xl text-[#14212B]">Publication record not found</h1>
        <Link
          to="/publications"
          className="mt-5 inline-block text-sm font-medium text-[#0F5C5E] hover:underline"
        >
          ← Back to Publications Archive
        </Link>
      </div>
    );
  }

  const pub = item.publication;

  return (
    <article className="mx-auto max-w-5xl px-5 py-14 sm:px-8 lg:py-20">
      <Link
        to="/publications"
        className="inline-flex items-center gap-1.5 text-sm text-[#4A5B68] hover:text-[#0F5C5E]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Publications</span>
      </Link>

      <header className="mt-6 border-b border-[#E5E0D5] pb-8">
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

        <p className="mt-4 text-sm text-[#4A5B68]">
          {pub.authors
            .map((a) => (a.affiliation ? `${a.authorName} (${a.affiliation})` : a.authorName))
            .join(' · ')}
        </p>
      </header>

      <div className="mt-10 grid gap-12 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-8">
          <section>
            <h2 className="font-serif text-2xl font-medium text-[#14212B]">Abstract</h2>
            <p className="mt-4 max-w-prose text-base leading-[1.8] text-[#4A5B68]">
              {pub.abstract || item.summary}
            </p>
          </section>

          {item.body && item.body !== pub.abstract && (
            <section className="border-t border-[#E5E0D5] pt-8">
              <h2 className="font-serif text-xl font-medium text-[#14212B]">Notes &amp; Context</h2>
              <p className="mt-3 max-w-prose text-base leading-[1.8] text-[#4A5B68]">{item.body}</p>
            </section>
          )}
        </div>

        <aside className="space-y-6 lg:col-span-4">
          <div className="border border-[#E5E0D5] bg-white p-6">
            <h2 className="font-serif text-lg font-medium text-[#14212B]">Bibliographic Record</h2>
            <dl className="mt-4 divide-y divide-[#E5E0D5] text-sm">
              <div className="py-3">
                <dt className="text-xs text-[#4A5B68]">Journal / Publisher</dt>
                <dd className="mt-0.5 text-[#14212B]">{pub.journalOrSource}</dd>
              </div>
              <div className="py-3">
                <dt className="text-xs text-[#4A5B68]">Year</dt>
                <dd className="mt-0.5 font-mono tabular-nums text-[#14212B]">
                  {pub.publicationYear}
                </dd>
              </div>
              {(pub.volume || pub.issue || pub.pages) && (
                <div className="py-3">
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
              {pub.doi && (
                <div className="py-3">
                  <dt className="text-xs text-[#4A5B68]">DOI</dt>
                  <dd className="mt-0.5 break-all font-mono text-xs text-[#0F5C5E]">
                    <a
                      href={pub.doi.startsWith('http') ? pub.doi : `https://doi.org/${pub.doi}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:underline"
                    >
                      {pub.doi}
                    </a>
                  </dd>
                </div>
              )}
              <div className="py-3">
                <dt className="text-xs text-[#4A5B68]">Research Theme</dt>
                <dd className="mt-0.5 text-[#14212B]">{pub.researchArea}</dd>
              </div>
              {item.tags.length > 0 && (
                <div className="py-3">
                  <dt className="text-xs text-[#4A5B68]">Keywords</dt>
                  <dd className="mt-1 text-xs leading-relaxed text-[#4A5B68]">
                    {item.tags.join(' · ')}
                  </dd>
                </div>
              )}
            </dl>

            <div className="mt-5 space-y-3 border-t border-[#E5E0D5] pt-5">
              {pub.sourceUrl && (
                <a
                  href={pub.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 bg-[#0F5C5E] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0B4648]"
                >
                  <span>Open Publisher / Index Link</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </a>
              )}
              {pub.pdfAuthorizedForPublic && pub.pdfAssetId ? (
                <a
                  href={`/api/assets/${pub.pdfAssetId}`}
                  className="inline-flex w-full items-center justify-center gap-2 border border-[#14212B]/25 bg-white px-4 py-2.5 text-sm font-medium text-[#14212B] hover:border-[#0F5C5E] hover:text-[#0F5C5E]"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Download Authorized PDF</span>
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
                {rel.contentType === 'publication' ? (
                  <Link
                    to="/publications/$slug"
                    params={{ slug: rel.slug }}
                    className="mt-1 block font-serif text-lg text-[#14212B] hover:text-[#0F5C5E]"
                  >
                    {rel.title}
                  </Link>
                ) : rel.contentType === 'research' ? (
                  <Link
                    to="/research/$slug"
                    params={{ slug: rel.slug }}
                    className="mt-1 block font-serif text-lg text-[#14212B] hover:text-[#0F5C5E]"
                  >
                    {rel.title}
                  </Link>
                ) : rel.contentType === 'media' ? (
                  <Link
                    to="/media/$slug"
                    params={{ slug: rel.slug }}
                    className="mt-1 block font-serif text-lg text-[#14212B] hover:text-[#0F5C5E]"
                  >
                    {rel.title}
                  </Link>
                ) : rel.contentType === 'blog' ? (
                  <Link
                    to="/blog/$slug"
                    params={{ slug: rel.slug }}
                    className="mt-1 block font-serif text-lg text-[#14212B] hover:text-[#0F5C5E]"
                  >
                    {rel.title}
                  </Link>
                ) : (
                  <Link
                    to="/articles/$slug"
                    params={{ slug: rel.slug }}
                    className="mt-1 block font-serif text-lg text-[#14212B] hover:text-[#0F5C5E]"
                  >
                    {rel.title}
                  </Link>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
