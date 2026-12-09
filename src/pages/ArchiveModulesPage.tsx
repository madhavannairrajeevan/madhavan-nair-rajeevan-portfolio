import { useEffect, useState } from 'react';
import { ArrowUpRight, Download } from 'lucide-react';
import { api } from '../lib/api';
import { usePageSeo } from '../lib/router';
import { EditorialImage } from '../components/EditorialImage';
import type { ContentItem } from '../shared/types';

export function TalksEventsPage() {
  const [items, setItems] = useState<ContentItem[]>([]);
  const [loading, setLoading] = useState(true);

  usePageSeo({
    title: 'Talks & Events — Dr. Madhavan Nair Rajeevan',
    description:
      'Keynote addresses, international panels, institutional convocations, and scientific workshops featuring Dr. Madhavan Nair Rajeevan.',
  });

  useEffect(() => {
    api
      .getPublicContent({ type: 'talk_event' })
      .then((res) => setItems(res.items))
      .finally(() => setLoading(false));
  }, []);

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
            src="/src/assets/images/media_university_lecture_1796714513852.webp"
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

export function AwardsPage() {
  const [items, setItems] = useState<ContentItem[]>([]);
  const [loading, setLoading] = useState(true);

  usePageSeo({
    title: 'Awards & Recognition — Dr. Madhavan Nair Rajeevan',
    description:
      'Science academy fellowships, national medals, and international recognitions awarded to Dr. Madhavan Nair Rajeevan.',
  });

  useEffect(() => {
    api
      .getPublicContent({ type: 'award' })
      .then((res) => setItems(res.items))
      .finally(() => setLoading(false));
  }, []);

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

export function ResourcesPage() {
  const [items, setItems] = useState<ContentItem[]>([]);
  const [loading, setLoading] = useState(true);

  usePageSeo({
    title: 'Approved Resources — Dr. Madhavan Nair Rajeevan',
    description:
      'Publicly approved climate reports, reading guides, and institutional reference documents from the portfolio of Dr. Madhavan Nair Rajeevan.',
  });

  useEffect(() => {
    api
      .getPublicContent({ type: 'resource' })
      .then((res) => setItems(res.items))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-5 py-14 sm:px-8 lg:py-20">
      <div className="max-w-3xl">
        <p className="text-xs font-medium text-[#0F5C5E]">Public Reference Documents</p>
        <h1 className="mt-2 font-serif text-4xl font-medium tracking-tight text-[#14212B] sm:text-5xl">
          Resources
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#4A5B68]">
          Approved reports, public presentations, and curated climate science reading guides.
          Downloadable files are exposed strictly where publication and copyright permissions allow.
        </p>
      </div>

      <div className="mt-12 divide-y divide-[#E5E0D5] border-y border-[#E5E0D5] bg-white">
        {loading ? (
          <div className="h-44 animate-pulse bg-[#EFECE4]" />
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#4A5B68]">No public resources available yet.</div>
        ) : (
          items.map((item) => (
            <article key={item.id} className="flex flex-col justify-between gap-5 px-6 py-7 sm:flex-row sm:items-center">
              <div className="max-w-2xl">
                <p className="text-xs text-[#4A5B68]">
                  <span className="font-medium text-[#0F5C5E]">{item.resource?.resourceType}</span> ·{' '}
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
                    <span>Download PDF</span>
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
