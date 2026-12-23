import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Search } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { formatDisplayDate } from '../lib/date';
import type { ContentItem } from '../shared/types';

function estimateReadingMinutes(item: ContentItem): number {
  const words = `${item.summary} ${item.body}`.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={i} className="font-semibold text-[#14212B]">
        {part.slice(2, -2)}
      </strong>
    ) : (
      part
    )
  );
}

function RelatedContentLink({ item }: { item: ContentItem }) {
  if (item.contentType === 'publication') {
    return (
      <Link
        to="/publications/$slug"
        params={{ slug: item.slug }}
        className="font-serif text-lg text-[#14212B] hover:text-[#0F5C5E]"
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
        className="font-serif text-lg text-[#14212B] hover:text-[#0F5C5E]"
      >
        {item.title}
      </Link>
    );
  }
  if (item.contentType === 'media' || item.contentType === 'talk_event') {
    return (
      <Link
        to="/media/$slug"
        params={{ slug: item.slug }}
        className="font-serif text-lg text-[#14212B] hover:text-[#0F5C5E]"
      >
        {item.title}
      </Link>
    );
  }
  if (item.contentType === 'blog') {
    return (
      <Link
        to="/blog/$slug"
        params={{ slug: item.slug }}
        className="font-serif text-lg text-[#14212B] hover:text-[#0F5C5E]"
      >
        {item.title}
      </Link>
    );
  }
  if (item.contentType === 'article') {
    return (
      <Link
        to="/articles/$slug"
        params={{ slug: item.slug }}
        className="font-serif text-lg text-[#14212B] hover:text-[#0F5C5E]"
      >
        {item.title}
      </Link>
    );
  }
  return (
    <Link
      to="/publications/$slug"
      params={{ slug: item.slug }}
      className="font-serif text-lg text-[#14212B] hover:text-[#0F5C5E]"
    >
      {item.title}
    </Link>
  );
}

export function BlogListPage({ initialItems = [] }: { initialItems?: ContentItem[] }) {
  const [query, setQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string>('All');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const param = new URLSearchParams(window.location.search).get('tag');
    if (param) {
      setSelectedTag(param);
    }
  }, []);

  const handleSelectTag = (tag: string) => {
    setSelectedTag(tag);
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (tag === 'All') {
      url.searchParams.delete('tag');
    } else {
      url.searchParams.set('tag', tag);
    }
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  };

  const availableTags = useMemo(() => {
    const tags = new Set<string>();
    for (const item of initialItems) {
      for (const tag of item.tags) {
        if (tag.trim()) tags.add(tag.trim());
      }
    }
    return ['All', ...Array.from(tags).sort((a, b) => a.localeCompare(b))];
  }, [initialItems]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initialItems.filter((item) => {
      if (selectedTag !== 'All' && !item.tags.includes(selectedTag)) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.body.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [initialItems, query, selectedTag]);

  return (
    <div className="mx-auto max-w-5xl px-5 py-14 sm:px-8 lg:py-20">
      <div className="max-w-3xl">
        <p className="text-xs font-medium text-[#0F5C5E]">Perspectives &amp; Notes</p>
        <h1 className="mt-2 font-serif text-4xl font-medium tracking-tight text-[#14212B] sm:text-5xl">
          Blog
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#4A5B68]">
          Dispatches, reflections, and notes on atmospheric science, monsoon climate services, and
          interdisciplinary higher education.
        </p>
      </div>

      <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full max-w-md">
          <label htmlFor="blog-search" className="sr-only">
            Search blog posts
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4A5B68]"
              aria-hidden="true"
            />
            <input
              id="blog-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search blog posts by keyword or topic..."
              className="w-full border border-[#E5E0D5] bg-white py-2.5 pl-9 pr-3 text-sm text-[#14212B] focus:border-[#0F5C5E] focus:outline-none"
            />
          </div>
        </div>
        <span className="font-mono text-xs tabular-nums text-[#4A5B68]">
          {items.length} {items.length === 1 ? 'post' : 'posts'}
        </span>
      </div>

      {availableTags.length > 1 && (
        <div className="mt-5 flex flex-wrap items-center gap-2 border-y border-[#E5E0D5] py-3.5">
          {availableTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => handleSelectTag(tag)}
              className={`px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                selectedTag === tag
                  ? 'bg-[#0F5C5E] text-white'
                  : 'border border-[#E5E0D5] bg-white text-[#4A5B68] hover:text-[#14212B]'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      )}

      <div className="mt-10 divide-y divide-[#E5E0D5] border-y border-[#E5E0D5] bg-white">
        {initialItems.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-serif text-xl text-[#14212B]">No blog posts published yet.</p>
            <p className="mt-2 text-sm text-[#4A5B68]">
              New posts published from the editorial portal will appear here.
            </p>
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#4A5B68]">
            No blog posts match your current search or topic filter.
          </div>
        ) : (
          items.map((post) => {
            const readMinutes = estimateReadingMinutes(post);
            return (
              <article key={post.id} className="px-6 py-8">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4A5B68]">
                  <span className="font-mono tabular-nums">
                    {formatDisplayDate(post.publishedAt || post.createdAt)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{readMinutes} min read</span>
                  {post.tags.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{post.tags.join(' · ')}</span>
                    </>
                  )}
                </div>
                <h2 className="mt-2 font-serif text-2xl font-medium leading-snug text-[#14212B]">
                  <Link
                    to="/blog/$slug"
                    params={{ slug: post.slug }}
                    className="hover:text-[#0F5C5E]"
                  >
                    {post.title}
                  </Link>
                </h2>
                <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#4A5B68]">
                  {post.summary}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-5 text-xs font-medium">
                  <Link
                    to="/blog/$slug"
                    params={{ slug: post.slug }}
                    className="text-[#0F5C5E] hover:underline"
                  >
                    Read post →
                  </Link>
                  {post.externalSourceUrl && (
                    <a
                      href={post.externalSourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#4A5B68] hover:text-[#14212B]"
                    >
                      <span>External link</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}

export function BlogDetailPage({
  item,
  related = [],
}: {
  item: ContentItem | null;
  related?: ContentItem[];
}) {
  if (!item) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-20 text-center sm:px-8">
        <h1 className="font-serif text-3xl text-[#14212B]">Blog post not found</h1>
        <Link to="/blog" className="mt-5 inline-block text-sm text-[#0F5C5E] hover:underline">
          ← Return to Blog
        </Link>
      </div>
    );
  }

  const readMinutes = estimateReadingMinutes(item);

  return (
    <article className="mx-auto max-w-3xl px-5 py-14 sm:px-8 lg:py-20">
      <Link
        to="/blog"
        className="inline-flex items-center gap-1.5 text-sm text-[#4A5B68] hover:text-[#0F5C5E]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Blog</span>
      </Link>

      <header className="mt-6 border-b border-[#E5E0D5] pb-8">
        <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#4A5B68]">
          <span className="font-mono tabular-nums">
            {formatDisplayDate(item.publishedAt || item.createdAt)}
          </span>
          <span aria-hidden="true">·</span>
          <span>{readMinutes} min read</span>
          {item.tags.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>{item.tags.join(' · ')}</span>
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
            <span>Read at external publication</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </a>
        )}
      </header>

      <div className="mt-10 space-y-6 text-base leading-[1.85] text-[#14212B]">
        {item.body
          .split('\n\n')
          .filter(Boolean)
          .map((para, idx) => {
            const trimmed = para.trim();
            if (trimmed.startsWith('## ')) {
              return (
                <h2
                  key={idx}
                  className="pt-4 font-serif text-2xl font-medium leading-snug text-[#14212B]"
                >
                  {trimmed.slice(3).trim()}
                </h2>
              );
            }
            return (
              <p key={idx} className={idx === 0 ? 'text-[#14212B]' : 'text-[#4A5B68]'}>
                {renderInlineBold(trimmed)}
              </p>
            );
          })}
      </div>

      {related.length > 0 && (
        <section className="mt-16 border-t border-[#E5E0D5] pt-10">
          <h2 className="font-serif text-2xl font-medium text-[#14212B]">Related Reading</h2>
          <div className="mt-5 divide-y divide-[#E5E0D5] border-y border-[#E5E0D5] bg-white">
            {related.map((rel) => (
              <div key={rel.id} className="px-5 py-4">
                <RelatedContentLink item={rel} />
              </div>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
