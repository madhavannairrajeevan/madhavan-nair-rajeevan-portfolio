import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { api, type PublicOverviewResponse } from '../lib/api';
import { Link, usePageSeo } from '../lib/router';
import { EditorialImage } from '../components/EditorialImage';
import placeholderPortrait from '../assets/placeholder-portrait.svg';

export function HomePage() {
  const [data, setData] = useState<PublicOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  usePageSeo({
    title: 'Dr. Madhavan Nair Rajeevan — Academic & Professional Portfolio',
    description:
      'Official academic and professional portfolio of Dr. Madhavan Nair Rajeevan — climate research, peer-reviewed publications, lectures, and office enquiries.',
  });

  useEffect(() => {
    let active = true;
    api
      .getPublicOverview()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load portfolio overview.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="h-4 w-56 animate-pulse bg-[#E5E0D5]" />
            <div className="h-14 w-full animate-pulse bg-[#E5E0D5]" />
            <div className="h-24 w-11/12 animate-pulse bg-[#EFECE4]" />
          </div>
          <div className="h-96 animate-pulse bg-[#EFECE4] lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-4xl px-5 py-20 text-center sm:px-8">
        <h1 className="font-serif text-3xl text-[#14212B]">Unable to load portfolio</h1>
        <p className="mt-3 text-sm text-[#4A5B68]">{error}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-6 bg-[#0F5C5E] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0B4648]"
        >
          Retry
        </button>
      </div>
    );
  }

  const { profile, featuredResearch, featuredPublications, featuredArticles, featuredMedia, featuredTalks } = data;
  const portraitSrc = profile.portraitAssetId
    ? `/api/assets/${profile.portraitAssetId}`
    : placeholderPortrait;

  return (
    <div>
      {/* Editorial Split-Screen Hero */}
      <section className="border-b border-[#E5E0D5]">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 lg:py-20">
          <div className="grid items-stretch gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="flex flex-col justify-between lg:col-span-7">
              <div>
                <p className="text-sm font-medium text-[#0F5C5E]">
                  {profile.designation}
                </p>
                <h1 className="mt-4 font-serif text-4xl font-medium leading-[1.12] tracking-tight text-[#14212B] sm:text-5xl lg:text-[3.35rem]">
                  {profile.fullName}
                </h1>
                <p className="mt-6 max-w-2xl text-base leading-[1.75] text-[#4A5B68] sm:text-[1.0625rem]">
                  {profile.heroStatement}
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-5">
                  <Link
                    to="/publications"
                    className="inline-flex items-center gap-2 bg-[#0F5C5E] px-5 py-3 text-sm font-medium text-white whitespace-nowrap transition-colors hover:bg-[#0B4648]"
                  >
                    <span>Explore Publications</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/connect"
                    className="inline-flex items-center gap-1.5 border border-[#14212B]/25 bg-white px-5 py-3 text-sm font-medium text-[#14212B] whitespace-nowrap transition-colors hover:border-[#0F5C5E] hover:text-[#0F5C5E]"
                  >
                    <span>Request a Time Slot</span>
                  </Link>
                </div>
              </div>

              <div className="mt-12 border-t border-[#E5E0D5] pt-6">
                <div className="flex flex-col gap-2 text-sm text-[#4A5B68] sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-5">
                  <span>{profile.institution}</span>
                  <span aria-hidden="true" className="hidden sm:inline">·</span>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <a
                      href={profile.googleScholarUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#14212B] hover:text-[#0F5C5E]"
                    >
                      <span>Google Scholar</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                    <span aria-hidden="true">·</span>
                    <a
                      href={profile.linkedInUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#14212B] hover:text-[#0F5C5E]"
                    >
                      <span>LinkedIn</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Official Portrait Frame */}
            <div className="mx-auto flex w-full max-w-sm flex-col lg:col-span-5 lg:mx-0 lg:max-w-none">
              <EditorialImage
                src={portraitSrc}
                alt={`Portrait of ${profile.fullName}, Vice Chancellor of Atria University`}
                aspectClass="aspect-square w-full flex-1"
                className="flex flex-1 flex-col overflow-hidden border border-[#E5E0D5] bg-white"
                imgClassName="object-top"
                bordered={false}
                width={800}
                height={800}
                priority
                captionClassName="border-t border-[#E5E0D5] bg-[#FBF9F4] px-5 py-4"
                caption={
                  <>
                    <p className="font-serif text-base font-medium text-[#14212B]">
                      {profile.fullName}
                    </p>
                    <p className="mt-0.5 text-xs text-[#4A5B68]">
                      Atmospheric Science · Climate · Meteorology · Atria University
                    </p>
                  </>
                }
              />
            </div>
          </div>

          {/* Institutional Affiliation & Recognition Strip (Verified, Zero Unverified Counts) */}
          <div className="mt-12 grid gap-6 border-t border-[#E5E0D5] pt-8 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs font-medium text-[#4A5B68]">Current Appointment</p>
              <p className="mt-1 font-serif text-base font-medium text-[#14212B]">
                Vice Chancellor, Atria University
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-[#4A5B68]">Government Service</p>
              <p className="mt-1 font-serif text-base font-medium text-[#14212B]">
                Former Secretary, Ministry of Earth Sciences
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-[#4A5B68]">National Science Academies</p>
              <p className="mt-1 font-serif text-base font-medium text-[#14212B]">
                Fellow — INSA, IASc &amp; NASI
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-[#4A5B68]">Primary Domains</p>
              <p className="mt-1 font-serif text-base font-medium text-[#14212B]">
                Monsoon Dynamics, Climate Data &amp; Deep Ocean
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Curated Research Programs */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-20">
        <div className="flex flex-col justify-between gap-4 border-b border-[#E5E0D5] pb-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium text-[#0F5C5E]">01. Curated Research</p>
            <h2 className="mt-1 font-serif text-3xl font-medium text-[#14212B]">
              Research Themes &amp; National Programs
            </h2>
          </div>
          <Link
            to="/research"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0F5C5E] hover:text-[#0B4648] whitespace-nowrap"
          >
            <span>All research programs</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-10 grid gap-10 md:grid-cols-3">
          {featuredResearch.map((item) => (
            <article key={item.id} className="group flex flex-col">
              <Link to={`/research/${item.slug}`} className="block">
                <EditorialImage
                  src={item.research?.imageUrl}
                  alt={item.title}
                  aspectClass="aspect-[4/3]"
                />
              </Link>
              <div className="mt-4 flex items-center gap-2 text-xs text-[#4A5B68]">
                <span>{item.research?.researchArea}</span>
                <span aria-hidden="true">·</span>
                <span>{item.research?.projectStatus}</span>
              </div>
              <h3 className="mt-2 font-serif text-xl font-medium leading-snug text-[#14212B] group-hover:text-[#0F5C5E] transition-colors">
                <Link to={`/research/${item.slug}`}>{item.title}</Link>
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#4A5B68]">{item.summary}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Selected Publications (Curated by Administrator) */}
      <section className="border-y border-[#E5E0D5] bg-white">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-20">
          <div className="flex flex-col justify-between gap-4 border-b border-[#E5E0D5] pb-5 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-medium text-[#0F5C5E]">02. Selected Scholarship</p>
              <h2 className="mt-1 font-serif text-3xl font-medium text-[#14212B]">
                Featured Publications
              </h2>
            </div>
            <Link
              to="/publications"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0F5C5E] hover:text-[#0B4648] whitespace-nowrap"
            >
              <span>Search full archive</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="divide-y divide-[#E5E0D5]">
            {featuredPublications.map((pub) => (
              <article
                key={pub.id}
                className="grid gap-4 py-7 md:grid-cols-12 md:items-baseline"
              >
                <div className="font-mono text-sm tabular-nums text-[#4A5B68] md:col-span-2">
                  {pub.publication?.publicationYear}
                </div>
                <div className="md:col-span-10">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4A5B68]">
                    <span>{pub.publication?.publicationType}</span>
                    <span aria-hidden="true">·</span>
                    <span>{pub.publication?.journalOrSource}</span>
                    {pub.verificationStatus === 'pending_office_review' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#9A6B2F]">Pending office verification</span>
                      </>
                    )}
                  </div>
                  <h3 className="mt-2 font-serif text-xl font-medium leading-snug text-[#14212B]">
                    <Link
                      to={`/publications/${pub.slug}`}
                      className="hover:text-[#0F5C5E] transition-colors"
                    >
                      {pub.title}
                    </Link>
                  </h3>
                  <p className="mt-2 text-sm text-[#4A5B68]">
                    {pub.publication?.authors.map((a) => a.authorName).join(', ')}
                  </p>
                  <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#4A5B68]">
                    {pub.summary}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Media, Essays & Recent Engagements */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-20">
        <div className="grid gap-14 lg:grid-cols-12">
          {/* Media Highlights */}
          <div className="lg:col-span-7">
            <div className="flex items-end justify-between border-b border-[#E5E0D5] pb-4">
              <div>
                <p className="text-xs font-medium text-[#0F5C5E]">03. Lectures &amp; Broadcasts</p>
                <h2 className="mt-1 font-serif text-2xl font-medium text-[#14212B]">
                  Media Highlights
                </h2>
              </div>
              <Link
                to="/media"
                className="text-sm font-medium text-[#0F5C5E] hover:text-[#0B4648]"
              >
                All media
              </Link>
            </div>

            <div className="mt-7 grid gap-8 sm:grid-cols-2">
              {featuredMedia.map((media) => (
                <article key={media.id} className="group">
                  <Link to={`/media/${media.slug}`} className="block">
                    <EditorialImage
                      src={media.media?.thumbnailUrl}
                      alt={media.title}
                      aspectClass="aspect-[16/10]"
                    />
                  </Link>
                  <div className="mt-3 flex items-center gap-2 text-xs text-[#4A5B68]">
                    <span>{media.media?.mediaType}</span>
                    {media.media?.duration && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{media.media.duration}</span>
                      </>
                    )}
                  </div>
                  <h3 className="mt-1.5 font-serif text-lg font-medium leading-snug text-[#14212B] group-hover:text-[#0F5C5E]">
                    <Link to={`/media/${media.slug}`}>{media.title}</Link>
                  </h3>
                </article>
              ))}
            </div>
          </div>

          {/* Latest Articles & Talks */}
          <div className="lg:col-span-5">
            <div className="flex items-end justify-between border-b border-[#E5E0D5] pb-4">
              <div>
                <p className="text-xs font-medium text-[#0F5C5E]">04. Writing &amp; Speaking</p>
                <h2 className="mt-1 font-serif text-2xl font-medium text-[#14212B]">
                  Essays &amp; Recent Talks
                </h2>
              </div>
              <Link
                to="/articles"
                className="text-sm font-medium text-[#0F5C5E] hover:text-[#0B4648]"
              >
                All essays
              </Link>
            </div>

            <div className="mt-4 divide-y divide-[#E5E0D5]">
              {featuredArticles.map((art) => (
                <article key={art.id} className="py-5">
                  <p className="text-xs text-[#4A5B68]">
                    Article · {art.tags.slice(0, 2).join(' · ')}
                  </p>
                  <h3 className="mt-1.5 font-serif text-lg font-medium leading-snug text-[#14212B]">
                    <Link to={`/articles/${art.slug}`} className="hover:text-[#0F5C5E]">
                      {art.title}
                    </Link>
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#4A5B68]">{art.summary}</p>
                </article>
              ))}

              {featuredTalks.slice(0, 2).map((talk) => (
                <article key={talk.id} className="py-5">
                  <p className="text-xs text-[#4A5B68]">
                    {talk.talkEvent?.eventType} ·{' '}
                    <span className="font-mono tabular-nums">{talk.talkEvent?.eventDate}</span> ·{' '}
                    {talk.talkEvent?.venue}
                  </p>
                  <h3 className="mt-1.5 font-serif text-lg font-medium leading-snug text-[#14212B]">
                    <Link to="/talks" className="hover:text-[#0F5C5E]">
                      {talk.title}
                    </Link>
                  </h3>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Connect / Meeting Request Banner */}
      <section className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="border border-[#E5E0D5] bg-[#F2EFE8]/80 px-6 py-10 sm:px-10 lg:flex lg:items-center lg:justify-between lg:gap-10">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#0F5C5E]">Office of the Vice Chancellor</p>
            <h2 className="mt-2 font-serif text-2xl font-medium text-[#14212B] sm:text-3xl">
              Academic Enquiries &amp; Meeting Requests
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#4A5B68]">
              Submit a general enquiry or propose preferred time slots for an academic discussion,
              keynote invitation, or institutional collaboration. All requests are reviewed by the
              office before confirmation.
            </p>
          </div>
          <div className="mt-6 shrink-0 lg:mt-0">
            <Link
              to="/connect"
              className="inline-flex items-center gap-2 bg-[#0F5C5E] px-6 py-3 text-sm font-medium text-white whitespace-nowrap hover:bg-[#0B4648] transition-colors"
            >
              <span>Connect with the Office</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
