import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Expand,
  MapPin,
  Newspaper,
  Play,
  X,
} from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { EditorialImage, resolveEditorialImageUrl } from '../components/EditorialImage';
import { normalizeTitle } from '../shared/validation';
import type { ContentItem } from '../shared/types';

export type MediaTab = 'videos' | 'photos' | 'press';

function extractYouTubeId(url?: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'youtu.be') {
      return parsed.pathname.split('/').filter(Boolean)[0] ?? null;
    }
    if (host.includes('youtube')) {
      if (parsed.pathname.startsWith('/watch')) return parsed.searchParams.get('v');
      if (parsed.pathname.startsWith('/embed/') || parsed.pathname.startsWith('/live/')) {
        return parsed.pathname.split('/')[2] ?? null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function resolveGallerySrc(item: ContentItem): string | null {
  if (item.gallery?.imageUrl) {
    return item.gallery.imageUrl;
  }
  if (item.gallery?.assetId) {
    return `/api/assets/${encodeURIComponent(item.gallery.assetId)}`;
  }
  return null;
}

function derivePhotoEventGroup(item: ContentItem): string {
  const titleMatch = item.title.match(/^(.+?)\s+[—-]\s+Photo\s+\d+$/i);
  if (titleMatch?.[1]) {
    return titleMatch[1].trim();
  }
  if (item.gallery?.location?.trim()) {
    return item.gallery.location.trim();
  }
  return item.gallery?.category || 'Institutional Archive';
}

function getDateSortKey(item: ContentItem): string {
  return (
    item.media?.recordedDate ||
    item.talkEvent?.eventDate ||
    (item.publishedAt || item.createdAt).slice(0, 10)
  );
}

export function MediaListPage({
  initialMedia = [],
  initialTalks = [],
  initialGallery = [],
  requestedTab,
  onTabChange,
}: {
  initialMedia?: ContentItem[];
  initialTalks?: ContentItem[];
  initialGallery?: ContentItem[];
  requestedTab?: MediaTab;
  onTabChange?: (tab: MediaTab) => void;
}) {
  // Split Press vs Videos from media items
  const pressItems = useMemo(
    () =>
      initialMedia
        .filter((item) => item.media?.mediaType === 'Press' || Boolean(item.pressOutlet))
        .sort((a, b) => getDateSortKey(b).localeCompare(getDateSortKey(a))),
    [initialMedia]
  );

  // Merge non-press media items + talks/events, deduplicating exact duplicates
  const videoItems = useMemo(() => {
    const rawVideos = initialMedia.filter(
      (item) => item.media?.mediaType !== 'Press' && !item.pressOutlet
    );
    const seenIds = new Set<string>();
    const seenTitles = new Set<string>();
    const merged: ContentItem[] = [];

    for (const item of [...rawVideos, ...initialTalks]) {
      const url = item.media?.externalUrl || item.talkEvent?.externalUrl;
      const ytId = extractYouTubeId(url);
      const normTitle = normalizeTitle(item.title);
      if (ytId && seenIds.has(ytId)) continue;
      if (normTitle && seenTitles.has(normTitle)) continue;
      if (ytId) seenIds.add(ytId);
      if (normTitle) seenTitles.add(normTitle);
      merged.push(item);
    }

    return merged.sort((a, b) => getDateSortKey(b).localeCompare(getDateSortKey(a)));
  }, [initialMedia, initialTalks]);

  const sortedGallery = useMemo(
    () =>
      [...initialGallery].sort((a, b) => {
        const dDiff = (b.gallery?.capturedDate || '').localeCompare(a.gallery?.capturedDate || '');
        if (dDiff !== 0) return dDiff;
        return a.title.localeCompare(b.title);
      }),
    [initialGallery]
  );

  const availableTabs = useMemo(() => {
    const tabs: Array<{ id: MediaTab; label: string; count: number }> = [];
    if (videoItems.length > 0) {
      tabs.push({ id: 'videos', label: 'Videos', count: videoItems.length });
    }
    if (sortedGallery.length > 0) {
      tabs.push({ id: 'photos', label: 'Photos', count: sortedGallery.length });
    }
    if (pressItems.length > 0) {
      tabs.push({ id: 'press', label: 'Press', count: pressItems.length });
    }
    return tabs;
  }, [videoItems.length, sortedGallery.length, pressItems.length]);

  const activeTab: MediaTab = useMemo(() => {
    if (requestedTab && availableTabs.some((t) => t.id === requestedTab)) {
      return requestedTab;
    }
    return availableTabs[0]?.id ?? 'videos';
  }, [requestedTab, availableTabs]);

  // Videos sub-type filter
  const [videoFilter, setVideoFilter] = useState<string>('All');
  const videoSubTypes = useMemo(() => {
    const types = new Set<string>();
    for (const item of videoItems) {
      const label = item.media?.mediaType || item.talkEvent?.eventType;
      if (label) types.add(label);
    }
    return ['All', ...Array.from(types)];
  }, [videoItems]);

  const filteredVideos = useMemo(
    () =>
      videoFilter === 'All'
        ? videoItems
        : videoItems.filter(
            (i) => (i.media?.mediaType || i.talkEvent?.eventType) === videoFilter
          ),
    [videoItems, videoFilter]
  );

  // Photos category filter + event groups + lightbox
  const [photoCategory, setPhotoCategory] = useState<string>('All');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const photoCategories = useMemo(() => {
    const cats = new Set<string>();
    for (const g of sortedGallery) {
      if (g.gallery?.category) cats.add(g.gallery.category);
    }
    return ['All', ...Array.from(cats)];
  }, [sortedGallery]);

  const filteredPhotos = useMemo(
    () =>
      photoCategory === 'All'
        ? sortedGallery
        : sortedGallery.filter((g) => g.gallery?.category === photoCategory),
    [sortedGallery, photoCategory]
  );

  const photoEventGroups = useMemo(() => {
    const groupMap = new Map<string, { eventName: string; items: ContentItem[]; indexOffsets: number[] }>();
    filteredPhotos.forEach((item, flatIdx) => {
      const eventName = derivePhotoEventGroup(item);
      const existing = groupMap.get(eventName);
      if (existing) {
        existing.items.push(item);
        existing.indexOffsets.push(flatIdx);
      } else {
        groupMap.set(eventName, { eventName, items: [item], indexOffsets: [flatIdx] });
      }
    });
    // Sort groups: multi-photo event groups and year-stamped highlights first
    return Array.from(groupMap.values()).sort((a, b) => {
      if (b.items.length !== a.items.length) return b.items.length - a.items.length;
      return a.eventName.localeCompare(b.eventName);
    });
  }, [filteredPhotos]);

  useEffect(() => {
    setLightboxIndex(null);
  }, [photoCategory, activeTab]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null || filteredPhotos.length === 0 ? null : (prev + 1) % filteredPhotos.length
        );
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null || filteredPhotos.length === 0
            ? null
            : (prev - 1 + filteredPhotos.length) % filteredPhotos.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, filteredPhotos.length]);

  const activePhoto = lightboxIndex !== null ? filteredPhotos[lightboxIndex] ?? null : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-8 sm:py-14 lg:py-20">
      <div className="max-w-3xl">
        <p className="text-xs font-medium text-[#0F5C5E]">Lectures, Events, Visual Archive &amp; Press</p>
        <h1 className="mt-2 font-serif text-3xl font-medium tracking-tight text-[#14212B] sm:text-5xl">
          Media
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#4A5B68]">
          Recorded lectures, keynotes, panels, interviews, event photography, and press coverage
          featuring Dr. Madhavan Nair Rajeevan.
        </p>
      </div>

      {/* Top Media Tabs: Videos · Photos · Press (hide any tab with 0 items) */}
      {availableTabs.length > 0 && (
        <div
          role="tablist"
          aria-label="Media sections"
          className="mt-10 flex flex-wrap items-center gap-2 border-y border-[#E5E0D5] py-4"
        >
          {availableTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              onClick={() => onTabChange?.(t.id)}
              className={`px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
                activeTab === t.id
                  ? 'bg-[#0F5C5E] text-white'
                  : 'border border-[#E5E0D5] bg-white text-[#4A5B68] hover:text-[#14212B]'
              }`}
            >
              {t.label} ({t.count})
            </button>
          ))}
        </div>
      )}

      {/* TAB 1: VIDEOS (Talks, Lectures, Keynotes, Panels, Interviews, Podcasts) */}
      {activeTab === 'videos' && (
        <section className="mt-8">
          {videoSubTypes.length > 2 && (
            <div className="-mx-4 mb-6 flex flex-nowrap items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:mb-8 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
              {videoSubTypes.map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setVideoFilter(sub)}
                  className={`shrink-0 px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    videoFilter === sub
                      ? 'bg-[#14212B] text-white'
                      : 'border border-[#E5E0D5] bg-white text-[#4A5B68] hover:text-[#14212B]'
                  }`}
                >
                  {sub}
                </button>
              ))}
            </div>
          )}

          {filteredVideos.length === 0 ? (
            <div className="border border-[#E5E0D5] bg-white p-10 text-center text-sm text-[#4A5B68]">
              No videos or talks available yet.
            </div>
          ) : (
            <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-3">
              {filteredVideos.map((item) => {
                if (item.contentType === 'talk_event' && item.talkEvent) {
                  return (
                    <article
                      key={item.id}
                      className="flex flex-col justify-between border border-[#E5E0D5] bg-white p-6"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#4A5B68]">
                          <span className="font-medium text-[#0F5C5E]">
                            {item.talkEvent.eventType}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{item.talkEvent.eventDate}</span>
                        </div>
                        <h2 className="mt-2 font-serif text-xl font-medium leading-snug text-[#14212B]">
                          <Link
                            to="/media/$slug"
                            params={{ slug: item.slug }}
                            className="hover:text-[#0F5C5E]"
                          >
                            {item.title}
                          </Link>
                        </h2>
                        <p className="mt-2 text-xs text-[#4A5B68]">
                          {item.talkEvent.eventName} · {item.talkEvent.venue}
                        </p>
                        <p className="mt-3 text-sm leading-relaxed text-[#4A5B68]">
                          {item.summary}
                        </p>
                      </div>
                      <div className="mt-5 flex items-center justify-between border-t border-[#E5E0D5] pt-4 text-xs font-medium">
                        <Link
                          to="/media/$slug"
                          params={{ slug: item.slug }}
                          className="text-[#0F5C5E] hover:underline"
                        >
                          Event details →
                        </Link>
                        {item.talkEvent.externalUrl && (
                          <a
                            href={item.talkEvent.externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#4A5B68] hover:text-[#14212B]"
                          >
                            <span>Reference</span>
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </article>
                  );
                }

                return (
                  <article key={item.id} className="group flex flex-col">
                    <Link to="/media/$slug" params={{ slug: item.slug }} className="relative block">
                      <EditorialImage
                        src={item.media?.thumbnailUrl || null}
                        alt={item.title}
                        aspectClass="aspect-[16/10]"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute bottom-3 right-3 inline-flex h-9 w-9 items-center justify-center bg-[#14212B]/85 text-white transition-transform duration-150 group-hover:scale-105"
                      >
                        <Play className="h-4 w-4 fill-current" />
                      </span>
                    </Link>
                    <div className="mt-4 flex flex-wrap items-center gap-x-2 text-xs text-[#4A5B68]">
                      <span className="font-medium text-[#0F5C5E]">{item.media?.mediaType}</span>
                      {item.media?.duration && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{item.media.duration}</span>
                        </>
                      )}
                      {item.media?.recordedDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{item.media.recordedDate}</span>
                        </>
                      )}
                    </div>
                    <h2 className="mt-2 font-serif text-xl font-medium leading-snug text-[#14212B] group-hover:text-[#0F5C5E]">
                      <Link to="/media/$slug" params={{ slug: item.slug }}>
                        {item.title}
                      </Link>
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-[#4A5B68]">{item.summary}</p>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: PHOTOS (Grouped by Event) */}
      {activeTab === 'photos' && (
        <section className="mt-8">
          {photoCategories.length > 2 && (
            <div className="mb-8 flex flex-wrap items-center gap-2">
              {photoCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setPhotoCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    photoCategory === cat
                      ? 'bg-[#14212B] text-white'
                      : 'border border-[#E5E0D5] bg-white text-[#4A5B68] hover:text-[#14212B]'
                  }`}
                >
                  {cat}
                </button>
              ))}
              <span className="ml-auto font-mono text-xs tabular-nums text-[#4A5B68]">
                {filteredPhotos.length} {filteredPhotos.length === 1 ? 'photograph' : 'photographs'} in{' '}
                {photoEventGroups.length} {photoEventGroups.length === 1 ? 'group' : 'events'}
              </span>
            </div>
          )}

          <div className="space-y-14">
            {photoEventGroups.map((group) => (
              <div key={group.eventName} className="border-t border-[#E5E0D5] pt-8">
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-6">
                  <h2 className="font-serif text-2xl font-medium text-[#14212B]">
                    {group.eventName}
                  </h2>
                  <span className="font-mono text-xs tabular-nums text-[#4A5B68]">
                    {group.items.length} {group.items.length === 1 ? 'photo' : 'photos'}
                  </span>
                </div>

                <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
                  {group.items.map((item, idxWithinGroup) => {
                    const flatIdx = group.indexOffsets[idxWithinGroup];
                    const imgSrc = resolveGallerySrc(item);
                    const isPortrait = item.gallery?.category === 'Institutional Leadership';
                    return (
                      <article key={item.id} className="group flex flex-col">
                        <button
                          type="button"
                          onClick={() => setLightboxIndex(flatIdx)}
                          aria-label={`Inspect photograph: ${item.title}`}
                          className="relative block text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5C5E] focus-visible:ring-offset-2"
                        >
                          <EditorialImage
                            src={imgSrc}
                            alt={item.gallery?.altText || item.title}
                            aspectClass="aspect-[4/3]"
                            imgClassName={`${isPortrait ? 'object-top' : 'object-center'} group-hover:scale-[1.02]`}
                          />
                          <span
                            aria-hidden="true"
                            className="absolute bottom-3 right-3 inline-flex h-8 w-8 items-center justify-center bg-[#14212B]/80 text-white opacity-90 transition-opacity group-hover:opacity-100"
                          >
                            <Expand className="h-3.5 w-3.5" />
                          </span>
                        </button>

                        <div className="mt-3 flex flex-wrap items-center gap-x-2 text-xs text-[#4A5B68]">
                          <span className="font-medium text-[#0F5C5E]">
                            {item.gallery?.category || 'Archive'}
                          </span>
                          {item.gallery?.capturedDate && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{item.gallery.capturedDate}</span>
                            </>
                          )}
                        </div>

                        <h3 className="mt-1.5 font-serif text-lg font-medium leading-snug text-[#14212B]">
                          <button
                            type="button"
                            onClick={() => setLightboxIndex(flatIdx)}
                            className="text-left hover:text-[#0F5C5E] transition-colors"
                          >
                            {item.title}
                          </button>
                        </h3>

                        {item.gallery?.location && (
                          <p className="mt-2 inline-flex items-center gap-1 text-xs text-[#4A5B68]">
                            <MapPin className="h-3.5 w-3.5 text-[#0F5C5E]" aria-hidden="true" />
                            <span>{item.gallery.location}</span>
                          </p>
                        )}
                      </article>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 3: PRESS (Newspaper Interviews & Media Coverage) */}
      {activeTab === 'press' && (
        <section className="mt-8 divide-y divide-[#E5E0D5] border-y border-[#E5E0D5] bg-white">
          {pressItems.map((item) => (
            <article key={item.id} className="grid gap-4 px-6 py-7 md:grid-cols-12">
              <div className="md:col-span-3">
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F5C5E]">
                  <Newspaper className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{item.pressOutlet || 'Press Interview'}</span>
                </p>
                <p className="mt-1.5 font-mono text-xs tabular-nums text-[#4A5B68]">
                  {getDateSortKey(item)}
                </p>
              </div>
              <div className="md:col-span-9">
                <h2 className="font-serif text-2xl font-medium leading-snug text-[#14212B]">
                  <Link
                    to="/media/$slug"
                    params={{ slug: item.slug }}
                    className="hover:text-[#0F5C5E]"
                  >
                    {item.title}
                  </Link>
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-[#4A5B68]">{item.summary}</p>
                <div className="mt-4 flex flex-wrap items-center gap-5 text-xs font-medium">
                  <Link
                    to="/media/$slug"
                    params={{ slug: item.slug }}
                    className="text-[#0F5C5E] hover:underline"
                  >
                    Read full coverage notes →
                  </Link>
                  {(item.media?.externalUrl || item.externalSourceUrl) && (
                    <a
                      href={item.media?.externalUrl || item.externalSourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#4A5B68] hover:text-[#14212B]"
                    >
                      <span>Original Press Article</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      {/* Accessible Lightbox Modal */}
      {activePhoto && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Photograph details: ${activePhoto.title}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14212B]/85 p-4 sm:p-6"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto border border-[#E5E0D5] bg-[#FBF9F4] text-[#14212B]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 border-b border-[#E5E0D5] px-5 py-3.5">
              <div className="flex items-center gap-2 text-xs text-[#4A5B68]">
                <span className="font-medium text-[#0F5C5E]">
                  {derivePhotoEventGroup(activePhoto)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {lightboxIndex + 1} / {filteredPhotos.length}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {filteredPhotos.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Previous photograph"
                      onClick={() =>
                        setLightboxIndex(
                          (lightboxIndex - 1 + filteredPhotos.length) % filteredPhotos.length
                        )
                      }
                      className="inline-flex h-9 w-9 items-center justify-center border border-[#E5E0D5] bg-white text-[#14212B] hover:border-[#0F5C5E] hover:text-[#0F5C5E]"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next photograph"
                      onClick={() => setLightboxIndex((lightboxIndex + 1) % filteredPhotos.length)}
                      className="inline-flex h-9 w-9 items-center justify-center border border-[#E5E0D5] bg-white text-[#14212B] hover:border-[#0F5C5E] hover:text-[#0F5C5E]"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  aria-label="Close lightbox"
                  onClick={() => setLightboxIndex(null)}
                  className="inline-flex h-9 w-9 items-center justify-center border border-[#E5E0D5] bg-white text-[#14212B] hover:border-[#0F5C5E] hover:text-[#0F5C5E]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-center bg-[#14212B]">
              <img
                src={resolveEditorialImageUrl(resolveGallerySrc(activePhoto)) || ''}
                alt={activePhoto.gallery?.altText || activePhoto.title}
                referrerPolicy="no-referrer"
                className="max-h-[58vh] w-auto max-w-full object-contain"
              />
            </div>

            <div className="p-6 sm:p-8">
              <h2 className="font-serif text-2xl font-medium text-[#14212B]">
                {activePhoto.title}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#4A5B68]">
                {activePhoto.gallery?.caption || activePhoto.summary}
              </p>
              {activePhoto.body && (
                <p className="mt-3 text-sm leading-relaxed text-[#4A5B68]">{activePhoto.body}</p>
              )}
              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#E5E0D5] pt-4 text-xs text-[#4A5B68]">
                {activePhoto.gallery?.location && (
                  <span>Location: {activePhoto.gallery.location}</span>
                )}
                {activePhoto.gallery?.capturedDate && (
                  <span className="font-mono tabular-nums">
                    Year: {activePhoto.gallery.capturedDate}
                  </span>
                )}
                {activePhoto.gallery?.photographerCredit && (
                  <span>Credit: {activePhoto.gallery.photographerCredit}</span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function isYouTubeSearchResultsUrl(url?: string | null): boolean {
  if (!url) return false;
  return url.includes('/results?search_query');
}

export function MediaDetailPage({ item }: { item: ContentItem | null }) {
  if (!item || (!item.media && !item.talkEvent)) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-20 text-center sm:px-8">
        <h1 className="font-serif text-3xl text-[#14212B]">Media entry not found</h1>
        <Link to="/media" className="mt-5 inline-block text-sm text-[#0F5C5E] hover:underline">
          ← Return to Media
        </Link>
      </div>
    );
  }

  // Talk / Event detail view inside Media > Videos
  if (item.talkEvent && !item.media) {
    return (
      <article className="mx-auto max-w-4xl px-5 py-14 sm:px-8 lg:py-20">
        <Link
          to="/media"
          search={{ tab: 'videos' }}
          className="inline-flex items-center gap-1.5 text-sm text-[#4A5B68] hover:text-[#0F5C5E]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Media &amp; Talks</span>
        </Link>

        <header className="mt-6 border-b border-[#E5E0D5] pb-7">
          <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#4A5B68]">
            <span className="font-medium text-[#0F5C5E]">{item.talkEvent.eventType}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              {item.talkEvent.eventDate}
            </span>
            <span aria-hidden="true">·</span>
            <span>{item.talkEvent.venue}</span>
          </div>
          <h1 className="mt-3 font-serif text-3xl font-medium leading-tight text-[#14212B] sm:text-4xl">
            {item.title}
          </h1>
          <p className="mt-2 text-sm text-[#4A5B68]">
            {item.talkEvent.eventName} · {item.talkEvent.role}
          </p>
          <p className="mt-4 text-base leading-relaxed text-[#4A5B68]">{item.summary}</p>
        </header>

        {item.body && (
          <div className="mt-8 max-w-prose space-y-5 text-base leading-[1.8] text-[#4A5B68]">
            {item.body.split('\n\n').map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
          </div>
        )}

        {item.talkEvent.externalUrl && (
          <div className="mt-8">
            <a
              href={item.talkEvent.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-[#0F5C5E] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0B4648]"
            >
              <span>Open Event Reference</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        )}
      </article>
    );
  }

  const media = item.media!;
  const isPress = media.mediaType === 'Press' || Boolean(item.pressOutlet);
  const showEmbed =
    !isPress &&
    Boolean(media.embedUrl) &&
    !isYouTubeSearchResultsUrl(media.externalUrl) &&
    !isYouTubeSearchResultsUrl(media.embedUrl);

  return (
    <article className="mx-auto max-w-4xl px-5 py-14 sm:px-8 lg:py-20">
      <Link
        to="/media"
        search={{ tab: isPress ? 'press' : 'videos' }}
        className="inline-flex items-center gap-1.5 text-sm text-[#4A5B68] hover:text-[#0F5C5E]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Media</span>
      </Link>

      <header className="mt-6 border-b border-[#E5E0D5] pb-7">
        <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#4A5B68]">
          <span className="font-medium text-[#0F5C5E]">
            {isPress ? item.pressOutlet || 'Press Interview' : media.mediaType}
          </span>
          {media.recordedDate && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{media.recordedDate}</span>
            </>
          )}
          {media.duration && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{media.duration}</span>
            </>
          )}
        </div>
        <h1 className="mt-3 font-serif text-3xl font-medium leading-tight text-[#14212B] sm:text-4xl">
          {item.title}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#4A5B68]">{item.summary}</p>
        {isPress && media.externalUrl && (
          <a
            href={media.externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-[#0F5C5E] hover:underline"
          >
            <span>Read at original press publication</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </a>
        )}
      </header>

      {!isPress && (
        <div className="mt-8">
          {showEmbed && media.embedUrl ? (
            <div className="overflow-hidden border border-[#E5E0D5] bg-[#14212B]">
              <iframe
                src={media.embedUrl}
                title={item.title}
                className="aspect-video w-full"
                loading="lazy"
                sandbox="allow-scripts allow-same-origin allow-presentation"
                referrerPolicy="strict-origin-when-cross-origin"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : (
            <div className="border border-[#E5E0D5] bg-white">
              <EditorialImage
                src={media.thumbnailUrl || null}
                alt={item.title}
                aspectClass="aspect-[16/9]"
              />
              <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-[#4A5B68]">
                  Direct inline playback activates automatically when an approved YouTube or podcast
                  embed link is attached in the Office CMS.
                </p>
                <a
                  href={media.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 bg-[#0F5C5E] px-5 py-2.5 text-sm font-medium text-white whitespace-nowrap hover:bg-[#0B4648]"
                >
                  <span>Open External Media</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>
            </div>
          )}

          <div className="mt-4 flex items-center justify-between text-xs text-[#4A5B68]">
            <span>Hosted externally — fallback link always available.</span>
            <a
              href={media.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[#0F5C5E] hover:underline"
            >
              <span>Watch or listen on provider site</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      )}

      {item.body && (
        <div className="mt-10 max-w-prose space-y-5 text-base leading-[1.8] text-[#4A5B68]">
          {item.body.split('\n\n').filter(Boolean).map((p, idx) => (
            <p key={idx} className={idx === 0 ? 'text-[#14212B]' : 'text-[#4A5B68]'}>
              {p}
            </p>
          ))}
        </div>
      )}
    </article>
  );
}
