import { useMemo, useState } from 'react';
import { ArrowUpRight, Download } from 'lucide-react';
import { EditorialImage } from '../components/EditorialImage';
import type { ContentItem } from '../shared/types';

export function TalksEventsPage({ initialItems = [] }: { initialItems?: ContentItem[] }) {
  const items = initialItems;
  const loading = false;

  return (
    <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 lg:py-20">
      <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-7">
          <p className="text-xs font-medium text-[#0F5C5E]">Speaking &amp; Institutional Engagements</p>
          <h1 className="mt-2 font-serif text-4xl font-medium tracking-tight text-[#14212B] sm:text-5xl">
            Talks &amp; Events
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#4A5B68]">
            Selected keynotes, academic symposia, policy dialogues, and university lectures across
            climate science and higher education leadership.
          </p>
        </div>
        <div className="lg:col-span-5">
          <EditorialImage
            src="/api/assets/ast-university-lecture"
            alt="Sunlit university auditorium and research hall"
            aspectClass="aspect-[16/9]"
          />
        </div>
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
  const items = useMemo(
    () => [...initialItems].sort((a, b) => (b.award?.year ?? 0) - (a.award?.year ?? 0)),
    [initialItems]
  );
  const loading = false;

  return (
    <div className="mx-auto max-w-5xl px-5 py-14 sm:px-8 lg:py-20">
      <div className="max-w-3xl">
        <p className="text-xs font-medium text-[#0F5C5E]">Honors &amp; Fellowships</p>
        <h1 className="mt-2 font-serif text-4xl font-medium tracking-tight text-[#14212B] sm:text-5xl">
          Awards &amp; Recognition
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#4A5B68]">
          Elected science academy fellowships, lifetime meteorological honors, and international
          advisory distinctions with verified institutional attribution.
        </p>
      </div>

      <div className="mt-12 divide-y divide-[#E5E0D5] border-y border-[#E5E0D5] bg-white">
        {loading ? (
          <div className="h-44 animate-pulse bg-[#EFECE4]" />
        ) : (
          items.map((item) => (
            <article key={item.id} className="grid gap-4 px-6 py-7 md:grid-cols-12">
              <div className="font-mono text-sm tabular-nums text-[#4A5B68] md:col-span-2">
                {item.award?.year}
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

export function ResourcesPage({ initialItems = [] }: { initialItems?: ContentItem[] }) {
  const sortedItems = useMemo(
    () =>
      [...initialItems].sort((a, b) => {
        const yDiff = (b.resource?.publishedYear ?? 0) - (a.resource?.publishedYear ?? 0);
        if (yDiff !== 0) return yDiff;
        return (b.publishedAt || b.createdAt).localeCompare(a.publishedAt || a.createdAt);
      }),
    [initialItems]
  );

  const availableTabs = useMemo(() => {
    const order: ResourceTab[] = ['Presentations', 'Reports', 'Guides'];
    return order.filter((tab) => sortedItems.some((item) => mapResourceToTab(item) === tab));
  }, [sortedItems]);

  const [activeTab, setActiveTab] = useState<ResourceTab | 'All'>('All');
  const filteredItems = useMemo(() => {
    if (activeTab === 'All' || !availableTabs.includes(activeTab)) {
      return sortedItems;
    }
    return sortedItems.filter((item) => mapResourceToTab(item) === activeTab);
  }, [sortedItems, activeTab, availableTabs]);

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

      {availableTabs.length > 0 && (
        <div
          role="tablist"
          aria-label="Resource categories"
          className="mt-10 flex flex-wrap items-center gap-2 border-y border-[#E5E0D5] py-4"
        >
          {availableTabs.length > 1 && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'All'}
              onClick={() => setActiveTab('All')}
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
            const selected = activeTab === tab || (availableTabs.length === 1 && activeTab === 'All');
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab)}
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

      <div className="mt-8 divide-y divide-[#E5E0D5] border-y border-[#E5E0D5] bg-white">
        {filteredItems.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#4A5B68]">No public resources available yet.</div>
        ) : (
          filteredItems.map((item) => (
            <article key={item.id} className="flex flex-col justify-between gap-5 px-6 py-7 sm:flex-row sm:items-center">
              <div className="max-w-2xl">
                <p className="text-xs text-[#4A5B68]">
                  <span className="font-medium text-[#0F5C5E]">{mapResourceToTab(item)}</span>
                  {item.resource?.resourceType &&
                  !['Report', 'Presentation'].includes(item.resource.resourceType)
                    ? ` · ${item.resource.resourceType}`
                    : ''}
                  {' · '}
                  <span className="font-mono tabular-nums">{item.resource?.publishedYear}</span>
                  {item.resource?.fileSizeLabel ? ` · ${item.resource.fileSizeLabel}` : ''}
                </p>
                <h2 className="mt-1.5 font-serif text-2xl font-medium text-[#14212B]">
                  {item.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#4A5B68]">{item.summary}</p>
              </div>
              <div className="shrink-0">
                {item.resource?.distributionAuthorized && item.resource.assetId ? (
                  <a
                    href={`/api/assets/${item.resource.assetId}`}
                    className="inline-flex items-center gap-2 bg-[#0F5C5E] px-4 py-2.5 text-sm font-medium text-white whitespace-nowrap hover:bg-[#0B4648]"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {mapResourceToTab(item) === 'Presentations' ? 'Download File' : 'Download PDF'}
                    </span>
                  </a>
                ) : item.resource?.externalUrl ? (
                  <a
                    href={item.resource.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 border border-[#14212B]/25 bg-[#FBF9F4] px-4 py-2.5 text-sm font-medium text-[#14212B] whitespace-nowrap hover:border-[#0F5C5E] hover:text-[#0F5C5E]"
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
    </div>
  );
}
