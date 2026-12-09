import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Play } from 'lucide-react';
import { api } from '../lib/api';
import { Link, usePageSeo } from '../lib/router';
import { EditorialImage } from '../components/EditorialImage';
import type { ContentItem } from '../shared/types';

const MEDIA_FILTERS = ['All', 'Lecture', 'Interview', 'Podcast', 'YouTube Video', 'Webinar'] as const;

export function MediaListPage() {
  const [items, setItems] = useState<ContentItem[]>([]);
  const [activeType, setActiveType] = useState<string>('All');
  const [loading, setLoading] = useState(true);

  usePageSeo({
    title: 'Media, Lectures & Podcasts — Dr. Madhavan Nair Rajeevan',
    description:
      'Recorded lectures, science policy interviews, webinars, and podcasts featuring Dr. Madhavan Nair Rajeevan.',
  });

  useEffect(() => {
    setLoading(true);
    api
      .getPublicContent({ type: 'media' })
      .then((res) => setItems(res.items))
      .finally(() => setLoading(false));
  }, []);

  const filtered =
    activeType === 'All'
      ? items
      : items.filter((item) => item.media?.mediaType === activeType);

  return (
    <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 lg:py-20">
      <div className="max-w-3xl">
        <p className="text-xs font-medium text-[#0F5C5E]">Broadcasts, Keynotes &amp; Dialogues</p>
        <h1 className="mt-2 font-serif text-4xl font-medium tracking-tight text-[#14212B] sm:text-5xl">
          Media &amp; Lectures
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#4A5B68]">
          Public lectures, interviews, podcasts, and institutional webinars hosted via verified
          external providers with privacy-enhanced playback and direct fallback links.
        </p>
      </div>

      <div className="mt-10 flex flex-wrap items-center gap-2 border-y border-[#E5E0D5] py-4">
        {MEDIA_FILTERS.map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => setActiveType(type)}
            className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
              activeType === type
                ? 'bg-[#0F5C5E] text-white'
                : 'border border-[#E5E0D5] bg-white text-[#4A5B68] hover:text-[#14212B]'
            }`}
          >
            {type}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="mt-10 grid gap-8 md:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-72 animate-pulse bg-[#EFECE4]" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-10 border border-[#E5E0D5] bg-white p-10 text-center">
          <p className="font-serif text-xl text-[#14212B]">No media items in this category yet.</p>
          <button
            type="button"
            onClick={() => setActiveType('All')}
            className="mt-3 text-sm text-[#0F5C5E] hover:underline"
          >
            View all media
          </button>
        </div>
      ) : (
        <div className="mt-10 grid gap-10 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <article key={item.id} className="group flex flex-col">
              <Link to={`/media/${item.slug}`} className="relative block">
                <EditorialImage
                  src={item.media?.thumbnailUrl || '/src/assets/images/media_university_lecture_1796714513852.webp'}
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
                <Link to={`/media/${item.slug}`}>{item.title}</Link>
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#4A5B68]">{item.summary}</p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function MediaDetailPage({ slug }: { slug: string }) {
  const [item, setItem] = useState<ContentItem | null>(null);
  const [loading, setLoading] = useState(true);

  usePageSeo({
    title: item ? `${item.title} — Media` : 'Media — Dr. Madhavan Nair Rajeevan',
    description: item?.summary || 'Lecture, interview, or podcast appearance.',
  });

  useEffect(() => {
    setLoading(true);
    api
      .getPublicContentDetail(slug)
      .then((res) => setItem(res.item))
      .catch(() => setItem(null))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-5 py-16 sm:px-8">
        <div className="h-96 animate-pulse bg-[#EFECE4]" />
      </div>
    );
  }

  if (!item || !item.media) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-20 text-center sm:px-8">
        <h1 className="font-serif text-3xl text-[#14212B]">Media entry not found</h1>
        <Link to="/media" className="mt-5 inline-block text-sm text-[#0F5C5E] hover:underline">
          ← Return to Media
        </Link>
      </div>
    );
  }

  return (
    <article className="mx-auto max-w-4xl px-5 py-14 sm:px-8 lg:py-20">
      <Link
        to="/media"
        className="inline-flex items-center gap-1.5 text-sm text-[#4A5B68] hover:text-[#0F5C5E]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Media</span>
      </Link>

      <header className="mt-6 border-b border-[#E5E0D5] pb-7">
        <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#4A5B68]">
          <span className="font-medium text-[#0F5C5E]">{item.media.mediaType}</span>
          {item.media.recordedDate && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{item.media.recordedDate}</span>
            </>
          )}
          {item.media.duration && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{item.media.duration}</span>
            </>
          )}
        </div>
        <h1 className="mt-3 font-serif text-3xl font-medium leading-tight text-[#14212B] sm:text-4xl">
          {item.title}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#4A5B68]">{item.summary}</p>
      </header>

      {/* Safe Privacy-Enhanced Embed OR Graceful Fallback */}
      <div className="mt-8">
        {item.media.embedUrl ? (
          <div className="overflow-hidden border border-[#E5E0D5] bg-[#14212B]">
            <iframe
              src={item.media.embedUrl}
              title={item.title}
              className="aspect-video w-full"
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : (
          <div className="border border-[#E5E0D5] bg-white">
            <EditorialImage
              src={item.media.thumbnailUrl || '/src/assets/images/media_university_lecture_1796714513852.webp'}
              alt={item.title}
              aspectClass="aspect-[16/9]"
            />
            <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-[#4A5B68]">
                Direct inline playback activates automatically when an approved YouTube or podcast
                embed link is attached in the Office CMS.
              </p>
              <a
                href={item.media.externalUrl}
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
            href={item.media.externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-[#0F5C5E] hover:underline"
          >
            <span>Watch or listen on provider site</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>

      {item.body && (
        <div className="mt-10 max-w-prose space-y-5 text-base leading-[1.8] text-[#4A5B68]">
          {item.body.split('\n\n').map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
        </div>
      )}
    </article>
  );
}
