import { ArrowRight, ArrowUpRight, Award } from 'lucide-react';
import { type PublicOverviewResponse } from '../lib/api';
import { formatDisplayDate } from '../lib/date';
import { Link } from '@tanstack/react-router';
import { EditorialImage } from '../components/EditorialImage';

function formatInstitutionLocation(institution?: string, location?: string): string {
  const inst = (institution || '').trim();
  const loc = (location || '').trim();
  if (!inst) return loc;
  if (!loc) return inst;
  const instParts = inst.split(',').map((s) => s.trim()).filter(Boolean);
  const locParts = loc.split(',').map((s) => s.trim()).filter(Boolean);
  const lastCity = instParts[instParts.length - 1]?.toLowerCase();
  const firstLoc = locParts[0]?.toLowerCase();
  if (lastCity && firstLoc && lastCity === firstLoc) {
    return [...instParts, ...locParts.slice(1)].join(', ');
  }
  if (inst.toLowerCase().includes(loc.toLowerCase())) {
    return inst;
  }
  return `${inst}, ${loc}`;
}

export function HomePage({ initialData }: { initialData?: PublicOverviewResponse }) {
  if (!initialData || !initialData.profile?.fullName) {
    return (
      <div className="mx-auto max-w-4xl px-5 py-20 text-center sm:px-8">
        <h1 className="font-serif text-3xl text-[#14212B]">Temporarily loading portfolio</h1>
        <p className="mt-3 text-sm text-[#4A5B68]">
          The server is refreshing data from the database. Please retry in a moment.
        </p>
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

  const {
    profile,
    featuredResearch = [],
    featuredPublications = [],
    featuredArticles = [],
    featuredMedia = [],
    featuredAwards = [],
  } = initialData;
  const portraitFallback =
    'https://ajfpdpjfaqaypchcycim.supabase.co/storage/v1/object/public/portfolio-public/ast-official-portrait.jpg';
  const portraitSrc =
    profile.portraitUrl && !profile.portraitUrl.startsWith('/api/assets/')
      ? profile.portraitUrl
      : profile.portraitUrl ||
        (profile.portraitAssetId ? `/api/assets/${profile.portraitAssetId}` : portraitFallback);
  const highlights = profile.highlights ?? [];

  const topAwards = [...featuredAwards]
    .filter((a) => a.award?.section !== 'honours')
    .sort((a, b) => (b.award?.year ?? 0) - (a.award?.year ?? 0))
    .slice(0, 8);

  const latestWritings = [
    ...featuredPublications.map((item) => ({
      item,
      label: item.publication?.publicationType || 'Publication',
      dateLabel: item.publication?.publicationYear ? String(item.publication.publicationYear) : '',
      sourceLabel: item.publication?.journalOrSource || item.researchArea || '',
    })),
    ...featuredArticles.map((item) => ({
      item,
      label: 'Article & Essay',
      dateLabel: (item.publishedAt || item.createdAt).slice(0, 4),
      sourceLabel: item.researchArea || item.tags[0] || '',
    })),
  ]
    .sort((a, b) => {
      const yB = b.item.publication?.publicationYear ?? Number((b.item.publishedAt || b.item.createdAt).slice(0, 4));
      const yA = a.item.publication?.publicationYear ?? Number((a.item.publishedAt || a.item.createdAt).slice(0, 4));
      if (yB !== yA) return yB - yA;
      return (b.item.publishedAt || b.item.createdAt).localeCompare(a.item.publishedAt || a.item.createdAt);
    })
    .slice(0, 4);

  const latestMedia = featuredMedia.slice(0, 4);

  return (
    <div>
      {/* Editorial Split-Screen Hero */}
      <section className="border-b border-[#E5E0D5]">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-8 sm:py-14 lg:py-20">
          <div className="grid items-stretch gap-8 sm:gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="flex flex-col justify-between lg:col-span-7">
              <div>
                <p className="text-sm font-medium leading-relaxed text-[#0F5C5E]">
                  <span>{profile.designation}</span>
                  {profile.institution &&
                    !profile.designation
                      .toLowerCase()
                      .includes(profile.institution.split(',')[0].trim().toLowerCase()) && (
                      <span className="block">{profile.institution}</span>
                    )}
                </p>
                <h1 className="mt-3 font-serif text-3xl font-medium leading-[1.14] tracking-tight text-[#14212B] sm:mt-4 sm:text-5xl lg:text-[3.35rem]">
                  Dr. Madhavan Nair Rajeevan
                </h1>
                <p className="mt-5 max-w-2xl text-base leading-[1.75] text-[#4A5B68] sm:mt-6 sm:text-[1.0625rem]">
                  {profile.heroStatement}
                </p>

                <div className="mt-7 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
                  <Link
                    to="/publications"
                    className="inline-flex w-full items-center justify-center gap-2 bg-[#0F5C5E] px-5 py-3 text-sm font-medium text-white whitespace-nowrap transition-colors hover:bg-[#0B4648] sm:w-auto"
                  >
                    <span>Research &amp; Publications</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <div className="grid grid-cols-2 gap-3 sm:flex sm:gap-4">
                    <Link
                      to="/about"
                      className="inline-flex items-center justify-center gap-1.5 border border-[#14212B]/25 bg-white px-4 py-3 text-sm font-medium text-[#14212B] whitespace-nowrap transition-colors hover:border-[#0F5C5E] hover:text-[#0F5C5E] sm:px-5"
                    >
                      <span>Biography</span>
                    </Link>
                    <Link
                      to="/contact"
                      className="inline-flex items-center justify-center gap-1.5 border border-[#14212B]/25 bg-white px-4 py-3 text-sm font-medium text-[#14212B] whitespace-nowrap transition-colors hover:border-[#0F5C5E] hover:text-[#0F5C5E] sm:px-5"
                    >
                      <span>Contact</span>
                    </Link>
                  </div>
                </div>
              </div>

              <div className="mt-12 border-t border-[#E5E0D5] pt-6">
                <div className="flex flex-col gap-2 text-sm text-[#4A5B68] sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    {[
                      { label: 'Google Scholar', href: profile.googleScholarUrl },
                      { label: 'LinkedIn', href: profile.linkedInUrl },
                      { label: 'Facebook', href: profile.facebookUrl },
                      { label: 'X', href: profile.xUrl },
                    ]
                      .filter((link): link is { label: string; href: string } => Boolean(link.href))
                      .map((link, idx) => (
                        <span key={link.label} className="inline-flex items-center gap-3">
                          {idx > 0 && <span aria-hidden="true">·</span>}
                          <a
                            href={link.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#14212B] hover:text-[#0F5C5E]"
                          >
                            <span>{link.label}</span>
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        </span>
                      ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Official Portrait Frame */}
            <div className="mx-auto flex w-full max-w-[18rem] flex-col justify-center sm:max-w-[20rem] lg:col-span-5 lg:ml-auto lg:mr-0 lg:max-w-[22rem]">
              <EditorialImage
                src={portraitSrc}
                fallbackSrc={portraitFallback}
                alt={`Portrait of Dr. Madhavan Nair Rajeevan${profile.institution ? `, ${profile.institution}` : ''}`}
                aspectClass="aspect-square w-full"
                className="flex flex-col overflow-hidden border border-[#E5E0D5] bg-white"
                imgClassName="object-top"
                bordered={false}
                width={800}
                height={800}
                priority
                captionClassName="border-t border-[#E5E0D5] bg-[#FBF9F4] px-5 py-4"
                caption={
                  <>
                    <p className="font-serif text-base font-medium text-[#14212B]">
                      Dr. Madhavan Nair Rajeevan
                    </p>
                    {profile.institution && (
                      <p className="mt-0.5 text-xs text-[#4A5B68]">
                        Vice-Chancellor, {formatInstitutionLocation(profile.institution, profile.location)}
                      </p>
                    )}
                  </>
                }
              />
            </div>
          </div>

          {/* Institutional Affiliation & Recognition Strip (CMS-driven) */}
          {highlights.length > 0 && (
            <div className="mt-12 grid gap-6 border-t border-[#E5E0D5] pt-8 sm:grid-cols-2 lg:grid-cols-4">
              {highlights.map((item, idx) => {
                const isMetrics =
                  item.label.toLowerCase().includes('scholarly impact') &&
                  profile.scholarMetrics &&
                  profile.scholarMetrics.totalCitations > 0;
                const displayValue = isMetrics && profile.scholarMetrics
                  ? `${profile.scholarMetrics.peerReviewedPublications} Papers · ${profile.scholarMetrics.totalCitations.toLocaleString('en-US')} Citations · h-Index ${profile.scholarMetrics.hIndex} · i10-Index ${profile.scholarMetrics.i10Index}`
                  : item.value;
                return (
                  <div key={idx}>
                    <p className="text-xs font-medium text-[#4A5B68]">{item.label}</p>
                    <p className="mt-1 font-serif text-base font-medium text-[#14212B]">
                      {displayValue}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Biography Summary */}
      <section className="border-b border-[#E5E0D5] bg-white">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 lg:py-16">
          <div className="grid gap-6 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-4">
              <p className="text-xs font-medium text-[#0F5C5E]">Biography</p>
              <h2 className="mt-1 font-serif text-3xl font-medium text-[#14212B]">
                Leadership &amp; Research Career
              </h2>
              <Link
                to="/about"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-[#0F5C5E] hover:text-[#0B4648]"
              >
                <span>Read full biography →</span>
              </Link>
            </div>
            <div className="space-y-4 text-base leading-[1.75] text-[#4A5B68] lg:col-span-8">
              <p>
                Prior to joining Atria University, he served as Secretary to the Government of
                India, Ministry of Earth Sciences (MoES) from December 2015 to July 2021, steering
                India&apos;s national programmes in weather and seasonal monsoon forecasting, earth
                system modelling, Ocean Sciences and Technology, Polar and Seismological research,
                and the Deep Ocean Mission.
              </p>
              <p>
                Across his research career at the India Meteorological Department (IMD), the
                National Atmospheric Research Laboratory (NARL), Department of Space, and the Indian
                Institute of Tropical Meteorology (IITM), his scholarship produced foundational
                high-resolution gridded rainfall and temperature datasets (1° × 1° and 0.25° ×
                0.25°), developed advanced statistical monsoon seasonal prediction models, objective
                onset and active–break monsoon diagnostics, and landmark studies on Indian heatwaves
                and extreme precipitation trends.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 01. Awards & Recognition Highlight (clickable to full Awards archive) */}
      {topAwards.length > 0 && (
        <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-20">
          <div className="flex flex-col justify-between gap-4 border-b border-[#E5E0D5] pb-5 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-medium text-[#0F5C5E]">01. Honours &amp; Fellowships</p>
              <h2 className="mt-1 font-serif text-3xl font-medium text-[#14212B]">
                Awards &amp; Recognition
              </h2>
            </div>
            <Link
              to="/awards"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0F5C5E] hover:text-[#0B4648] whitespace-nowrap"
            >
              <span>View all awards &amp; fellowships</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {topAwards.map((item) => (
              <Link
                key={item.id}
                to="/awards"
                hash={item.slug || item.id}
                className="group flex flex-col justify-between border border-[#E5E0D5] bg-white p-6 transition-colors hover:border-[#0F5C5E]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#4A5B68]">
                    <span className="font-mono font-medium tabular-nums text-[#0F5C5E]">
                      {item.award?.displayYear || (item.award?.year ? String(item.award.year) : 'Recognition')}
                    </span>
                    <Award className="h-4 w-4 text-[#9A6B2F]" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3 font-serif text-lg font-medium leading-snug text-[#14212B] group-hover:text-[#0F5C5E]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-xs text-[#4A5B68]">{item.award?.awardingBody}</p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1 text-xs font-medium text-[#0F5C5E]">
                  <span>Full awards archive</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>

          <div className="mt-6 flex justify-end">
            <Link
              to="/awards"
              hash="honours"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0F5C5E] hover:text-[#0B4648]"
            >
              <span>Other honours and recognition →</span>
            </Link>
          </div>
        </section>
      )}

      {/* 02. Latest from Research & Publications and Media */}
      {(latestWritings.length > 0 || latestMedia.length > 0) && (
        <section className="border-y border-[#E5E0D5] bg-white">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-20">
            <div className="grid gap-14 lg:grid-cols-12">
              {/* Latest Research & Publications */}
              {latestWritings.length > 0 && (
                <div className={latestMedia.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'}>
                  <div className="flex flex-col gap-2 border-b border-[#E5E0D5] pb-4 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
                    <div>
                      <p className="text-xs font-medium text-[#0F5C5E]">02. Latest Scholarship</p>
                      <h2 className="mt-1 font-serif text-2xl font-medium text-[#14212B]">
                        Latest from Research &amp; Publications
                      </h2>
                    </div>
                    <Link
                      to="/publications"
                      className="inline-flex items-center gap-1 text-sm font-medium text-[#0F5C5E] hover:text-[#0B4648] whitespace-nowrap"
                    >
                      <span>Browse all</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>

                  {featuredResearch.length > 0 && (
                    <div className="mt-5 flex flex-wrap items-center gap-2">
                      {featuredResearch.map((res) => (
                        <Link
                          key={res.id}
                          to="/publications"
                          search={{ topic: res.research?.researchArea }}
                          className="border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-1 text-xs font-medium text-[#4A5B68] hover:border-[#0F5C5E] hover:text-[#0F5C5E]"
                        >
                          {res.research?.researchArea}
                        </Link>
                      ))}
                    </div>
                  )}

                  <div className="mt-4 divide-y divide-[#E5E0D5]">
                    {latestWritings.map(({ item, label, dateLabel, sourceLabel }) => (
                      <article key={item.id} className="py-5">
                        <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#4A5B68]">
                          <span className="font-medium text-[#0F5C5E]">{label}</span>
                          {dateLabel && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{dateLabel}</span>
                            </>
                          )}
                          {sourceLabel && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{sourceLabel}</span>
                            </>
                          )}
                        </div>
                        <h3 className="mt-1.5 font-serif text-xl font-medium leading-snug text-[#14212B]">
                          <Link
                            to="/publications/$slug"
                            params={{ slug: item.slug }}
                            className="hover:text-[#0F5C5E] transition-colors"
                          >
                            {item.title}
                          </Link>
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#4A5B68] line-clamp-2">
                          {item.summary}
                        </p>
                      </article>
                    ))}
                  </div>
                </div>
              )}

              {/* Latest Media */}
              {latestMedia.length > 0 && (
                <div className={latestWritings.length > 0 ? 'lg:col-span-5' : 'lg:col-span-12'}>
                  <div className="flex flex-col gap-2 border-b border-[#E5E0D5] pb-4 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
                    <div>
                      <p className="text-xs font-medium text-[#0F5C5E]">03. Talks &amp; Broadcasts</p>
                      <h2 className="mt-1 font-serif text-2xl font-medium text-[#14212B]">
                        Latest from Media
                      </h2>
                    </div>
                    <Link
                      to="/media"
                      className="inline-flex items-center gap-1 text-sm font-medium text-[#0F5C5E] hover:text-[#0B4648] whitespace-nowrap"
                    >
                      <span>All media</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>

                  <div className="mt-6 space-y-6">
                    {latestMedia.map((media) => (
                      <article key={media.id} className="group grid gap-4 sm:grid-cols-12 sm:items-center">
                        <Link
                          to="/media/$slug"
                          params={{ slug: media.slug }}
                          className="block sm:col-span-5"
                        >
                          <EditorialImage
                            src={media.media?.thumbnailUrl}
                            alt={media.title}
                            aspectClass="aspect-[16/10]"
                          />
                        </Link>
                        <div className="sm:col-span-7">
                          <div className="flex items-center gap-2 text-xs text-[#4A5B68]">
                            <span className="font-medium text-[#0F5C5E]">
                              {media.media?.mediaType}
                            </span>
                            {media.media?.recordedDate && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  {formatDisplayDate(media.media.recordedDate)}
                                </span>
                              </>
                            )}
                          </div>
                          <h3 className="mt-1 font-serif text-lg font-medium leading-snug text-[#14212B] group-hover:text-[#0F5C5E]">
                            <Link to="/media/$slug" params={{ slug: media.slug }}>
                              {media.title}
                            </Link>
                          </h3>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Quiet Contact / Meeting Request Banner */}
      <section className="mx-auto mt-16 max-w-6xl px-5 sm:px-8">
        <div className="border border-[#E5E0D5] bg-[#F2EFE8]/80 px-6 py-10 sm:px-10 lg:flex lg:items-center lg:justify-between lg:gap-10">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#0F5C5E]">Office of the Vice-Chancellor</p>
            <h2 className="mt-2 font-serif text-2xl font-medium text-[#14212B] sm:text-3xl">
              Academic Enquiries &amp; Meeting Requests
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#4A5B68]">
              Submit a general enquiry or propose preferred time slots for an academic discussion,
              keynote invitation, or institutional collaboration. All requests are reviewed by the
              office before confirmation.
            </p>
          </div>
          <div className="mt-6 flex flex-col gap-3 shrink-0 sm:flex-row lg:mt-0">
            <Link
              to="/contact"
              className="inline-flex w-full items-center justify-center gap-2 bg-[#0F5C5E] px-6 py-3 text-sm font-medium text-white whitespace-nowrap transition-colors hover:bg-[#0B4648] sm:w-auto"
            >
              <span>Contact the Office</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/contact"
              search={{ tab: 'feedback' }}
              className="inline-flex w-full items-center justify-center gap-2 border border-[#14212B]/25 bg-white px-5 py-3 text-sm font-medium text-[#14212B] whitespace-nowrap transition-colors hover:border-[#0F5C5E] hover:text-[#0F5C5E] sm:w-auto"
            >
              <span>Feedback &amp; Questions</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
