import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { api } from '../lib/api';
import { Link, usePageSeo } from '../lib/router';
import { EditorialImage } from '../components/EditorialImage';
import type { ContentItem } from '../shared/types';

export function ResearchListPage() {
  const [items, setItems] = useState<ContentItem[]>([]);
  const [selectedArea, setSelectedArea] = useState('');
  const [areas, setAreas] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  usePageSeo({
    title: 'Research Programs — Dr. Madhavan Nair Rajeevan',
    description:
      'Explore research themes in Indian summer monsoon dynamics, high-resolution climate datasets, extreme rainfall, deep ocean science, and climate services.',
  });

  useEffect(() => {
    setLoading(true);
    api
      .getPublicContent({ type: 'research', topic: selectedArea || undefined })
      .then((res) => {
        setItems(res.items);
        if (areas.length === 0) setAreas(res.facets.researchAreas);
      })
      .finally(() => setLoading(false));
  }, [selectedArea]);

  return (
    <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 lg:py-20">
      <div className="max-w-3xl">
        <p className="text-xs font-medium text-[#0F5C5E]">Research Programme</p>
        <h1 className="mt-2 font-serif text-4xl font-medium tracking-tight text-[#14212B] sm:text-5xl">
          Climate Science &amp; Earth-System Programs
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#4A5B68]">
          Core research streams uniting atmospheric physics, observational climate datasets,
          ocean–atmosphere interactions, and institutional climate services across South Asia.
        </p>
      </div>

      {/* Interactive Filter Tabs */}
      {areas.length > 0 && (
        <div className="mt-10 flex flex-wrap items-center gap-2 border-y border-[#E5E0D5] py-4">
          <button
            type="button"
            onClick={() => setSelectedArea('')}
            className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
              selectedArea === ''
                ? 'bg-[#0F5C5E] text-white'
                : 'bg-white text-[#4A5B68] border border-[#E5E0D5] hover:text-[#14212B]'
            }`}
          >
            All Themes
          </button>
          {areas.map((area) => (
            <button
              key={area}
              type="button"
              onClick={() => setSelectedArea(area)}
              className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                selectedArea === area
                  ? 'bg-[#0F5C5E] text-white'
                  : 'bg-white text-[#4A5B68] border border-[#E5E0D5] hover:text-[#14212B]'
              }`}
            >
              {area}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="mt-10 grid gap-10 md:grid-cols-2">
          {[1, 2].map((n) => (
            <div key={n} className="h-80 animate-pulse bg-[#EFECE4]" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="mt-12 border border-[#E5E0D5] bg-white p-10 text-center">
          <p className="font-serif text-xl text-[#14212B]">No research entries match this theme.</p>
          <button
            type="button"
            onClick={() => setSelectedArea('')}
            className="mt-4 text-sm font-medium text-[#0F5C5E] hover:underline"
          >
            Reset filter
          </button>
        </div>
      ) : (
        <div className="mt-12 space-y-14">
          {items.map((item) => (
            <article
              key={item.id}
              className="grid gap-8 border-b border-[#E5E0D5] pb-14 lg:grid-cols-12 lg:items-start"
            >
              <div className="lg:col-span-5">
                <Link to={`/research/${item.slug}`} className="block">
                  <EditorialImage
                    src={item.research?.imageUrl}
                    alt={item.title}
                    aspectClass="aspect-[4/3]"
                  />
                </Link>
              </div>
              <div className="lg:col-span-7">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4A5B68]">
                  <span className="text-[#0F5C5E] font-medium">{item.research?.researchArea}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.research?.projectStatus}</span>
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
                  <Link to={`/research/${item.slug}`} className="hover:text-[#0F5C5E]">
                    {item.title}
                  </Link>
                </h2>
                <p className="mt-3 text-base leading-relaxed text-[#4A5B68]">{item.summary}</p>
                {item.research?.collaborators && item.research.collaborators.length > 0 && (
                  <p className="mt-4 text-xs text-[#4A5B68]">
                    <span className="font-medium text-[#14212B]">Key Collaborators: </span>
                    {item.research.collaborators.join(' · ')}
                  </p>
                )}
                <div className="mt-5">
                  <Link
                    to={`/research/${item.slug}`}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0F5C5E] hover:text-[#0B4648]"
                  >
                    <span>Read program overview</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function ResearchDetailPage({ slug }: { slug: string }) {
  const [item, setItem] = useState<ContentItem | null>(null);
  const [related, setRelated] = useState<ContentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  usePageSeo({
    title: item ? `${item.title} — Research` : 'Research Program — Dr. Madhavan Nair Rajeevan',
    description: item?.summary || 'Research program overview and related publications.',
  });

  useEffect(() => {
    setLoading(true);
    setNotFound(false);
    api
      .getPublicContentDetail(slug)
      .then((res) => {
        setItem(res.item);
        setRelated(res.related);
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-5 py-16 sm:px-8">
        <div className="h-10 w-3/4 animate-pulse bg-[#E5E0D5]" />
        <div className="mt-8 h-72 animate-pulse bg-[#EFECE4]" />
      </div>
    );
  }

  if (notFound || !item) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-20 text-center sm:px-8">
        <h1 className="font-serif text-3xl text-[#14212B]">Research entry not found</h1>
        <Link to="/research" className="mt-6 inline-block text-sm font-medium text-[#0F5C5E] hover:underline">
          ← Return to Research Programs
        </Link>
      </div>
    );
  }

  return (
    <article className="mx-auto max-w-5xl px-5 py-14 sm:px-8 lg:py-20">
      <Link
        to="/research"
        className="inline-flex items-center gap-1.5 text-sm text-[#4A5B68] hover:text-[#0F5C5E]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Research</span>
      </Link>

      <header className="mt-6 border-b border-[#E5E0D5] pb-8">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4A5B68]">
          <span className="font-medium text-[#0F5C5E]">{item.research?.researchArea}</span>
          <span aria-hidden="true">·</span>
          <span>{item.research?.projectStatus}</span>
          {item.research?.startDate && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {item.research.startDate} – {item.research.endDate || 'Present'}
              </span>
            </>
          )}
        </div>
        <h1 className="mt-3 font-serif text-3xl font-medium leading-tight text-[#14212B] sm:text-5xl">
          {item.title}
        </h1>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-[#4A5B68]">{item.summary}</p>
      </header>

      <div className="mt-10 grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {item.research?.imageUrl && (
            <EditorialImage
              src={item.research.imageUrl}
              alt={item.title}
              aspectClass="aspect-[16/10]"
              className="mb-8"
            />
          )}
          <div className="max-w-prose space-y-5 text-base leading-[1.8] text-[#14212B]">
            {item.body.split('\n\n').map((para, idx) => (
              <p key={idx} className="text-[#4A5B68]">
                {para}
              </p>
            ))}
          </div>
        </div>

        <aside className="space-y-6 lg:col-span-4">
          <div className="border border-[#E5E0D5] bg-white p-6">
            <h2 className="font-serif text-lg font-medium text-[#14212B]">Program Metadata</h2>
            <dl className="mt-4 divide-y divide-[#E5E0D5] text-sm">
              <div className="py-3">
                <dt className="text-xs text-[#4A5B68]">Research Area</dt>
                <dd className="mt-0.5 text-[#14212B]">{item.research?.researchArea}</dd>
              </div>
              <div className="py-3">
                <dt className="text-xs text-[#4A5B68]">Status</dt>
                <dd className="mt-0.5 text-[#14212B]">{item.research?.projectStatus}</dd>
              </div>
              {item.research?.collaborators && item.research.collaborators.length > 0 && (
                <div className="py-3">
                  <dt className="text-xs text-[#4A5B68]">Collaborators</dt>
                  <dd className="mt-1 space-y-1 text-[#14212B]">
                    {item.research.collaborators.map((c) => (
                      <div key={c}>{c}</div>
                    ))}
                  </dd>
                </div>
              )}
              {item.tags.length > 0 && (
                <div className="py-3">
                  <dt className="text-xs text-[#4A5B68]">Keywords</dt>
                  <dd className="mt-1 text-xs leading-relaxed text-[#4A5B68]">
                    {item.tags.join(' · ')}
                  </dd>
                </div>
              )}
            </dl>
            {item.research?.externalUrl && (
              <a
                href={item.research.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-[#0F5C5E] hover:underline"
              >
                <span>External Project Reference</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
            )}
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="mt-16 border-t border-[#E5E0D5] pt-10">
          <h2 className="font-serif text-2xl font-medium text-[#14212B]">
            Related Publications &amp; Content
          </h2>
          <div className="mt-6 divide-y divide-[#E5E0D5] border-y border-[#E5E0D5] bg-white">
            {related.map((rel) => {
              const prefix =
                rel.contentType === 'publication'
                  ? '/publications'
                  : rel.contentType === 'article'
                  ? '/articles'
                  : rel.contentType === 'media'
                  ? '/media'
                  : '/research';
              return (
                <div key={rel.id} className="px-5 py-4">
                  <p className="text-xs text-[#4A5B68]">
                    {rel.contentType.replace('_', ' ')}
                    {rel.publication?.publicationYear ? ` · ${rel.publication.publicationYear}` : ''}
                  </p>
                  <Link
                    to={`${prefix}/${rel.slug}`}
                    className="mt-1 block font-serif text-lg text-[#14212B] hover:text-[#0F5C5E]"
                  >
                    {rel.title}
                  </Link>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </article>
  );
}
