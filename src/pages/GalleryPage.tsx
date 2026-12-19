import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Expand, MapPin, X } from 'lucide-react';
import { EditorialImage, resolveEditorialImageUrl } from '../components/EditorialImage';
import type { ContentItem } from '../shared/types';

const GALLERY_CATEGORIES = [
  'All',
  'Institutional Leadership',
  'Scientific Conferences',
  'Field & Ocean Science',
  'Academic & Campus',
] as const;

function resolveGallerySrc(item: ContentItem): string | null {
  if (item.gallery?.imageUrl) {
    return item.gallery.imageUrl;
  }
  if (item.gallery?.assetId) {
    return `/api/assets/${encodeURIComponent(item.gallery.assetId)}`;
  }
  return null;
}

export function GalleryPage({ initialItems = [] }: { initialItems?: ContentItem[] }) {
  const items = initialItems;
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const loading = false;
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const param = new URLSearchParams(window.location.search).get('category');
    if (param && (GALLERY_CATEGORIES as readonly string[]).includes(param)) {
      setActiveCategory(param);
    }
  }, []);

  const handleSelectCategory = (category: string) => {
    setActiveCategory(category);
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (category === 'All') {
      url.searchParams.delete('category');
    } else {
      url.searchParams.set('category', category);
    }
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  };

  const filtered =
    activeCategory === 'All'
      ? items
      : items.filter((item) => item.gallery?.category === activeCategory);

  useEffect(() => {
    setLightboxIndex(null);
  }, [activeCategory]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null || filtered.length === 0 ? null : (prev + 1) % filtered.length
        );
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null || filtered.length === 0
            ? null
            : (prev - 1 + filtered.length) % filtered.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, filtered.length]);

  const activePhoto = lightboxIndex !== null ? filtered[lightboxIndex] ?? null : null;

  return (
    <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 lg:py-20">
      <div className="max-w-3xl">
        <p className="text-xs font-medium text-[#0F5C5E]">Visual Archive</p>
        <h1 className="mt-2 font-serif text-4xl font-medium tracking-tight text-[#14212B] sm:text-5xl">
          Photo Gallery
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#4A5B68]">
          Institutional portraits, academic colloquia, atmospheric observations, and ocean-science
          milestones curated by the Office of Dr. Madhavan Nair Rajeevan.
        </p>
      </div>

      {/* Category Filter Strip */}
      <div className="mt-10 flex flex-wrap items-center gap-2 border-y border-[#E5E0D5] py-4">
        {GALLERY_CATEGORIES.map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => handleSelectCategory(category)}
            className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
              activeCategory === category
                ? 'bg-[#0F5C5E] text-white'
                : 'border border-[#E5E0D5] bg-white text-[#4A5B68] hover:text-[#14212B]'
            }`}
          >
            {category}
          </button>
        ))}
        <span className="ml-auto font-mono text-xs tabular-nums text-[#4A5B68]">
          {filtered.length} {filtered.length === 1 ? 'photograph' : 'photographs'}
        </span>
      </div>

      {loading ? (
        <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-80 animate-pulse bg-[#EFECE4]" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-12 border border-[#E5E0D5] bg-white p-10 text-center">
          <p className="font-serif text-xl text-[#14212B]">
            No published photographs in this category yet.
          </p>
          <button
            type="button"
            onClick={() => handleSelectCategory('All')}
            className="mt-4 text-sm font-medium text-[#0F5C5E] hover:underline"
          >
            View all photographs
          </button>
        </div>
      ) : (
        <div className="mt-10 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item, idx) => {
            const imgSrc = resolveGallerySrc(item);
            const isPortrait = item.gallery?.category === 'Institutional Leadership';
            return (
              <article key={item.id} className="group flex flex-col">
                <button
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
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

                <div className="mt-4 flex flex-wrap items-center gap-x-2 text-xs text-[#4A5B68]">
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

                <h2 className="mt-1.5 font-serif text-xl font-medium leading-snug text-[#14212B]">
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    className="text-left hover:text-[#0F5C5E] transition-colors"
                  >
                    {item.title}
                  </button>
                </h2>

                <p className="mt-2 text-sm leading-relaxed text-[#4A5B68]">
                  {item.gallery?.caption || item.summary}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#E5E0D5]/80 pt-3 text-xs text-[#4A5B68]">
                  {item.gallery?.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#0F5C5E]" aria-hidden="true" />
                      <span>{item.gallery.location}</span>
                    </span>
                  )}
                  {item.gallery?.photographerCredit && (
                    <span className="text-[#4A5B68]/90">
                      Credit: {item.gallery.photographerCredit}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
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
                  {activePhoto.gallery?.category || 'Photo Gallery'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {lightboxIndex + 1} / {filtered.length}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {filtered.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Previous photograph"
                      onClick={() =>
                        setLightboxIndex((lightboxIndex - 1 + filtered.length) % filtered.length)
                      }
                      className="inline-flex h-9 w-9 items-center justify-center border border-[#E5E0D5] bg-white text-[#14212B] hover:border-[#0F5C5E] hover:text-[#0F5C5E]"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next photograph"
                      onClick={() => setLightboxIndex((lightboxIndex + 1) % filtered.length)}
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

            <div className="bg-[#14212B] flex items-center justify-center">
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
                <p className="mt-3 text-sm leading-relaxed text-[#4A5B68]">
                  {activePhoto.body}
                </p>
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
                {activePhoto.verificationStatus === 'pending_office_review' && (
                  <span className="text-[#9A6B2F]">Pending VC Office archival replacement</span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
