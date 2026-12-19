import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Search } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import type { ContentItem } from '../shared/types';

export function ArticlesListPage({ initialItems = [] }: { initialItems?: ContentItem[] }) {
  const [query, setQuery] = useState('');
  const loading = false;
  const items = useMemo(() => {
    const sorted = [...initialItems].sort((a, b) =>
      (b.publishedAt || b.createdAt).localeCompare(a.publishedAt || a.createdAt)
    );
    const q = query.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [initialItems, query]);

  return (
    <div className="mx-auto max-w-5xl px-5 py-14 sm:px-8 lg:py-20">
      <div className="max-w-3xl">
        <p className="text-xs font-medium text-[#0F5C5E]">Public Writing &amp; Commentary</p>
        <h1 className="mt-2 font-serif text-4xl font-medium tracking-tight text-[#14212B] sm:text-5xl">
          Articles &amp; Essays
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#4A5B68]">
          Long-form reflections on monsoon resilience, climate services, marine science, and
          interdisciplinary STEM universities.
        </p>
      </div>

      <div className="mt-8 max-w-md">
        <label htmlFor="article-search" className="sr-only">
          Search articles
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4A5B68]"
            aria-hidden="true"
          />
          <input
            id="article-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter essays by keyword..."
            className="w-full border border-[#E5E0D5] bg-white py-2.5 pl-9 pr-3 text-sm text-[#14212B] focus:border-[#0F5C5E] focus:outline-none"
          />
        </div>
      </div>

      <div className="mt-10 divide-y divide-[#E5E0D5] border-y border-[#E5E0D5] bg-white">
        {loading ? (
          <div className="h-44 animate-pulse bg-[#EFECE4]" />
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#4A5B68]">
            No articles match your search.
          </div>
        ) : (
          items.map((article) => (
            <article key={article.id} className="px-6 py-8">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4A5B68]">
                <span className="font-mono tabular-nums">
                  {article.publishedAt ? article.publishedAt.slice(0, 10) : article.createdAt.slice(0, 10)}
                </span>
                {article.tags.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{article.tags.join(' · ')}</span>
                  </>
                )}
              </div>
              <h2 className="mt-2 font-serif text-2xl font-medium leading-snug text-[#14212B]">
                <Link to="/articles/$slug" params={{ slug: article.slug }} className="hover:text-[#0F5C5E]">
                  {article.title}
                </Link>
              </h2>
              <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#4A5B68]">
                {article.summary}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-5 text-xs font-medium">
                <Link to="/articles/$slug" params={{ slug: article.slug }} className="text-[#0F5C5E] hover:underline">
                  Read full essay →
                </Link>
                {article.externalSourceUrl && (
                  <a
                    href={article.externalSourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#4A5B68] hover:text-[#14212B]"
                  >
                    <span>Original publication</span>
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

export function ArticleDetailPage({
  item,
  related = [],
}: {
  item: ContentItem | null;
  related?: ContentItem[];
}) {
  if (!item) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-20 text-center sm:px-8">
        <h1 className="font-serif text-3xl text-[#14212B]">Article not found</h1>
        <Link to="/articles" className="mt-5 inline-block text-sm text-[#0F5C5E] hover:underline">
          ← Return to Articles
        </Link>
      </div>
    );
  }

  return (
    <article className="mx-auto max-w-3xl px-5 py-14 sm:px-8 lg:py-20">
      <Link
        to="/articles"
        className="inline-flex items-center gap-1.5 text-sm text-[#4A5B68] hover:text-[#0F5C5E]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Articles</span>
      </Link>

      <header className="mt-6 border-b border-[#E5E0D5] pb-8">
        <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#4A5B68]">
          <span className="font-mono tabular-nums">
            {(item.publishedAt || item.createdAt).slice(0, 10)}
          </span>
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
            <span>Read at original external publication</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </a>
        )}
      </header>

      <div className="mt-10 space-y-6 text-base leading-[1.85] text-[#14212B]">
        {item.body.split('\n\n').map((para, idx) => (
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
                {rel.contentType === 'publication' ? (
                  <Link
                    to="/publications/$slug"
                    params={{ slug: rel.slug }}
                    className="font-serif text-lg text-[#14212B] hover:text-[#0F5C5E]"
                  >
                    {rel.title}
                  </Link>
                ) : rel.contentType === 'research' ? (
                  <Link
                    to="/publications"
                    search={{ topic: rel.research?.researchArea || rel.researchArea }}
                    className="font-serif text-lg text-[#14212B] hover:text-[#0F5C5E]"
                  >
                    {rel.title}
                  </Link>
                ) : rel.contentType === 'blog' ? (
                  <Link
                    to="/blog/$slug"
                    params={{ slug: rel.slug }}
                    className="font-serif text-lg text-[#14212B] hover:text-[#0F5C5E]"
                  >
                    {rel.title}
                  </Link>
                ) : rel.contentType === 'media' || rel.contentType === 'talk_event' ? (
                  <Link
                    to="/media/$slug"
                    params={{ slug: rel.slug }}
                    className="font-serif text-lg text-[#14212B] hover:text-[#0F5C5E]"
                  >
                    {rel.title}
                  </Link>
                ) : (
                  <Link
                    to="/articles/$slug"
                    params={{ slug: rel.slug }}
                    className="font-serif text-lg text-[#14212B] hover:text-[#0F5C5E]"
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
