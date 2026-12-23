import { ArrowUpRight } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { formatDisplayDate } from '../lib/date';
import type { ProfileSettings } from '../shared/types';
import { EditorialImage } from '../components/EditorialImage';

export function AboutPage({ initialProfile }: { initialProfile?: ProfileSettings }) {
  if (!initialProfile || !initialProfile.fullName) {
    return (
      <div className="mx-auto max-w-4xl px-5 py-20 text-center sm:px-8">
        <h1 className="font-serif text-3xl text-[#14212B]">Temporarily loading profile</h1>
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
  const profile = initialProfile;
  const vcMilestone = profile.careerMilestones.find((m) =>
    /vice chancellor|atria/i.test(`${m.role} ${m.institution}`)
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-8 sm:py-14 lg:py-20">
      <div className="max-w-3xl">
        <p className="text-xs font-medium text-[#0F5C5E]">Biography &amp; Institutional Profile</p>
        <h1 className="mt-2 font-serif text-3xl font-medium tracking-tight text-[#14212B] sm:mt-3 sm:text-5xl">
          Dr. Madhavan Nair Rajeevan
        </h1>
        <p className="mt-3 text-base text-[#4A5B68] sm:mt-4">{profile.designation}</p>
      </div>

      {/* Asymmetric Biography + Margin Summary */}
      <div className="mt-8 grid gap-10 border-t border-[#E5E0D5] pt-8 sm:mt-12 sm:gap-12 sm:pt-12 lg:grid-cols-12">
        <div className="max-w-prose space-y-6 text-base leading-[1.8] text-[#14212B] lg:col-span-8">
          <p className="font-serif text-xl leading-relaxed text-[#14212B]">
            {profile.biographyLead}
          </p>
          {profile.biographyParagraphs.map((para, idx) => (
            <p key={idx} className="text-[#4A5B68]">
              {para}
            </p>
          ))}

          {/* Research Philosophy Pull Quote (No thick left bar; top/bottom hairlines per editorial rules) */}
          <blockquote className="my-10 border-y border-[#E5E0D5] py-7 font-serif text-2xl italic leading-relaxed text-[#14212B]">
            “{profile.researchPhilosophy}”
          </blockquote>

          {profile.quotes && profile.quotes.length > 0 && (
            <section className="space-y-6 pt-2">
              <h2 className="font-serif text-2xl font-medium text-[#14212B]">
                Reflections &amp; Guiding Quotes
              </h2>
              <div className="grid gap-6 sm:grid-cols-2">
                {profile.quotes.map((q) => (
                  <figure
                    key={q.id}
                    className="flex flex-col justify-between border border-[#E5E0D5] bg-white p-5"
                  >
                    {q.imageAssetId && (
                      <div className="mb-4">
                        <EditorialImage
                          src={`/api/assets/${q.imageAssetId}`}
                          fallbackSrc={`https://ajfpdpjfaqaypchcycim.supabase.co/storage/v1/object/public/portfolio-public/${encodeURIComponent(q.imageAssetId)}.jpg`}
                          alt={q.text || 'Reflection quote'}
                          aspectClass="aspect-[4/3]"
                        />
                      </div>
                    )}
                    {q.text && (
                      <blockquote className="font-serif text-base italic leading-relaxed text-[#14212B]">
                        “{q.text}”
                      </blockquote>
                    )}
                    {q.attribution && (
                      <figcaption className="mt-3 text-xs text-[#4A5B68]">
                        — {q.attribution}
                      </figcaption>
                    )}
                  </figure>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Margin Rail (shown first on mobile/tablet so portrait & CV are immediately visible) */}
        <aside className="order-first space-y-6 sm:space-y-8 lg:order-none lg:col-span-4">
          <EditorialImage
            src="https://ajfpdpjfaqaypchcycim.supabase.co/storage/v1/object/public/portfolio-public/ast-official-portrait-s20.jpg"
            fallbackSrc="https://ajfpdpjfaqaypchcycim.supabase.co/storage/v1/object/public/portfolio-public/ast-official-portrait.jpg"
            alt={`Portrait of ${profile.fullName}`}
            aspectClass="aspect-square w-full"
            className="mx-auto w-full max-w-sm overflow-hidden border border-[#E5E0D5] bg-white lg:mx-0 lg:max-w-none"
            imgClassName="object-top"
            bordered={false}
            priority
            captionClassName="border-t border-[#E5E0D5] bg-[#FBF9F4] px-5 py-3.5 text-xs text-[#4A5B68]"
            caption={`${profile.fullName} · ${profile.institution}`}
          />

          <div className="border border-[#E5E0D5] bg-white p-6">
            <h2 className="font-serif text-lg font-medium text-[#14212B]">Official Profiles</h2>
            <dl className="mt-4 divide-y divide-[#E5E0D5] text-sm">
              <div className="py-3">
                <dt className="text-xs text-[#4A5B68]">Institution</dt>
                <dd className="mt-0.5 text-[#14212B]">{profile.institution}</dd>
              </div>
              <div className="py-3">
                <dt className="text-xs text-[#4A5B68]">Location</dt>
                <dd className="mt-0.5 text-[#14212B]">{profile.location}</dd>
              </div>
              <div className="py-3">
                <dt className="text-xs text-[#4A5B68]">Academic Index</dt>
                <dd className="mt-1">
                  <a
                    href={profile.googleScholarUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#0F5C5E] hover:underline"
                  >
                    <span>Google Scholar Profile</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </dd>
              </div>
              <div className="py-3">
                <dt className="text-xs text-[#4A5B68]">Professional Network</dt>
                <dd className="mt-1">
                  <a
                    href={profile.linkedInUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#0F5C5E] hover:underline"
                  >
                    <span>LinkedIn Profile</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </dd>
              </div>
              {(profile.facebookUrl || profile.xUrl) && (
                <div className="py-3">
                  <dt className="text-xs text-[#4A5B68]">Social Profiles</dt>
                  <dd className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
                    {profile.facebookUrl && (
                      <a
                        href={profile.facebookUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#0F5C5E] hover:underline"
                      >
                        <span>Facebook</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                    {profile.xUrl && (
                      <a
                        href={profile.xUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#0F5C5E] hover:underline"
                      >
                        <span>X (Twitter)</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </dd>
                </div>
              )}
              {profile.scholarMetrics && profile.scholarMetrics.totalCitations > 0 && (
                <div className="py-3">
                  <dt className="text-xs text-[#4A5B68]">
                    Scholarly Metrics
                    {profile.scholarMetrics.asOfDate
                      ? ` (${formatDisplayDate(profile.scholarMetrics.asOfDate)})`
                      : ''}
                  </dt>
                  <dd className="mt-1.5 grid grid-cols-2 gap-2 font-mono text-xs text-[#14212B]">
                    <span>Papers: {profile.scholarMetrics.peerReviewedPublications}</span>
                    <span>Citations: {profile.scholarMetrics.totalCitations.toLocaleString('en-US')}</span>
                    <span>h-index: {profile.scholarMetrics.hIndex}</span>
                    <span>i10-index: {profile.scholarMetrics.i10Index}</span>
                  </dd>
                </div>
              )}
            </dl>
            <div className="mt-5 border-t border-[#E5E0D5] pt-5">
              <Link
                to="/cv"
                className="inline-flex w-full items-center justify-center gap-1.5 bg-[#0F5C5E] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0B4648]"
              >
                <span>CV</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="border border-[#E5E0D5] bg-[#F2EFE8]/60 p-6">
            <h2 className="font-serif text-lg font-medium text-[#14212B]">Related Sections</h2>
            <ul className="mt-3 space-y-2 text-sm text-[#0F5C5E]">
              <li><Link to="/awards" className="hover:underline">Awards &amp; Recognition →</Link></li>
              <li><Link to="/publications" className="hover:underline">Research &amp; Publications →</Link></li>
              <li><Link to="/contact" className="hover:underline">Contact →</Link></li>
            </ul>
          </div>
        </aside>
      </div>

      {/* Vice-Chancellor Role at Atria University */}
      <section className="mt-16 border-t border-[#E5E0D5] pt-14">
        <div>
          <p className="text-xs font-medium text-[#0F5C5E]">Current Appointment</p>
          <h2 className="mt-1 font-serif text-3xl font-medium text-[#14212B]">
            Vice-Chancellor, Atria University
          </h2>
        </div>

        <div className="mt-6 border border-[#E5E0D5] bg-white p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#4A5B68]">
              <span className="font-mono font-medium tabular-nums text-[#0F5C5E]">
                {vcMilestone?.period || 'December 2023 – Present'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{vcMilestone?.institution || profile.institution || 'Atria University'}</span>
              {(vcMilestone?.location || profile.location) && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{vcMilestone?.location || profile.location}</span>
                </>
              )}
            </div>
            <a
              href="https://www.atriauniversity.edu.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 border border-[#0F5C5E] bg-[#0F5C5E] px-3.5 py-2 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-[#0B4648]"
            >
              <span>Visit Atria University</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>

          <p className="mt-4 max-w-3xl text-base leading-[1.8] text-[#14212B]">
            {vcMilestone?.summary ||
              'Serving as Vice-Chancellor of Atria University, Bengaluru, providing academic and strategic leadership across interdisciplinary science, engineering, sustainable energy, and liberal studies.'}
          </p>
          <p className="mt-3 max-w-3xl text-sm leading-[1.8] text-[#4A5B68]">
            Positioned as India&apos;s first Liberal STEM University, Atria University combines a
            common foundational year in science, programming, and mathematics with intensive,
            project-based sprint learning, embedded industry internships, and AI integrated across
            disciplines. Students work on real-world problem statements alongside faculty and
            industry practitioners through mission-driven Centres of Excellence and Living Labs.
          </p>

          <dl className="mt-6 grid gap-5 border-t border-[#E5E0D5] pt-5 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-[#4A5B68]">
                Academic Model
              </dt>
              <dd className="mt-1 text-[#14212B]">
                Liberal STEM, project-based sprints, and up to 12 months of embedded industry
                internships
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-[#4A5B68]">
                Key Majors
              </dt>
              <dd className="mt-1 text-[#14212B]">
                Energy Sciences, eMobility, Life Sciences, Digital Transformation &amp; Interactive
                Technologies
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-[#4A5B68]">
                Research &amp; Impact
              </dt>
              <dd className="mt-1 text-[#14212B]">
                Centres of Excellence &amp; Living Labs focused on clean energy, climate
                resilience, AI, and life sciences
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Career Chronology */}
      <section className="mt-16 border-t border-[#E5E0D5] pt-14">
        <p className="text-xs font-medium text-[#0F5C5E]">Institutional Leadership &amp; Service</p>
        <h2 className="mt-1 font-serif text-3xl font-medium text-[#14212B]">Career History</h2>

        <div className="mt-8 divide-y divide-[#E5E0D5] border-y border-[#E5E0D5] bg-white">
          {profile.careerMilestones.map((item) => {
            const inst = item.institution.toLowerCase();
            const institutionUrl = inst.includes('atria university')
              ? 'https://atriauniversity.edu.in/'
              : inst.includes('tropical meteorology') || inst.includes('iitm')
                ? 'https://www.tropmet.res.in/'
                : inst.includes('atmospheric research laboratory') || inst.includes('narl')
                  ? 'https://www.narl.gov.in/'
                  : inst.includes('meteorological department') || inst.includes('(imd)')
                    ? 'https://mausam.imd.gov.in/'
                    : inst.includes('fundamental research') || inst.includes('tifr')
                      ? 'https://www.tifr.res.in/'
                      : inst.includes('earth sciences') || inst.includes('moes')
                        ? 'https://www.moes.gov.in/'
                        : null;
            return (
              <div key={item.id} className="grid gap-3 px-6 py-6 md:grid-cols-12">
                <div className="font-mono text-sm tabular-nums text-[#4A5B68] md:col-span-3">
                  {item.period}
                </div>
                <div className="md:col-span-9">
                  <div className="flex flex-wrap items-baseline gap-x-2 text-xs text-[#4A5B68]">
                    {institutionUrl ? (
                      <a
                        href={institutionUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 font-medium text-[#0F5C5E] hover:underline"
                      >
                        <span>{item.institution}</span>
                        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      </a>
                    ) : (
                      <span>{item.institution}</span>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{item.location}</span>
                    {item.verificationStatus === 'pending_office_review' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#9A6B2F]">Dates pending office confirmation</span>
                      </>
                    )}
                  </div>
                  <h3 className="mt-1 font-serif text-xl font-medium text-[#14212B]">
                    {item.role}
                  </h3>
                  <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#4A5B68]">
                    {item.summary}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Education */}
      <section className="mt-16 border-t border-[#E5E0D5] pt-14">
        <p className="text-xs font-medium text-[#0F5C5E]">Academic Training</p>
        <h2 className="mt-1 font-serif text-3xl font-medium text-[#14212B]">Education</h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {profile.education.map((edu, idx) => (
            <div key={idx} className="border border-[#E5E0D5] bg-white p-6">
              <p className="font-mono text-xs tabular-nums text-[#0F5C5E]">{edu.year}</p>
              <h3 className="mt-2 font-serif text-lg font-medium text-[#14212B]">{edu.degree}</h3>
              <p className="mt-1.5 text-sm text-[#4A5B68]">{edu.institution}</p>
              {edu.notes && <p className="mt-3 text-xs leading-relaxed text-[#4A5B68]">{edu.notes}</p>}
            </div>
          ))}
        </div>
      </section>

      {/* Academic Activity & Ph.D. Supervision */}
      {profile.academicActivity && (
        <section className="mt-16 border-t border-[#E5E0D5] pt-14">
          <p className="text-xs font-medium text-[#0F5C5E]">Research Guidance &amp; Mentorship</p>
          <h2 className="mt-1 font-serif text-3xl font-medium text-[#14212B]">
            Academic Activity
          </h2>
          <p className="mt-4 max-w-3xl text-base leading-[1.8] text-[#4A5B68]">
            {profile.academicActivity.summary}
          </p>

          <div className="mt-6 grid grid-cols-3 gap-4 max-w-lg">
            <div className="border border-[#E5E0D5] bg-white p-4">
              <p className="font-serif text-2xl font-medium tabular-nums text-[#14212B]">
                {profile.academicActivity.phdGuided}
              </p>
              <p className="mt-1 text-xs text-[#4A5B68]">Ph.D. Students</p>
            </div>
            <div className="border border-[#E5E0D5] bg-white p-4">
              <p className="font-serif text-2xl font-medium tabular-nums text-[#14212B]">
                {profile.academicActivity.mtechGuided}
              </p>
              <p className="mt-1 text-xs text-[#4A5B68]">M.Tech. Students</p>
            </div>
            <div className="border border-[#E5E0D5] bg-white p-4">
              <p className="font-serif text-2xl font-medium tabular-nums text-[#14212B]">
                {profile.academicActivity.mscGuided}
              </p>
              <p className="mt-1 text-xs text-[#4A5B68]">M.Sc. Students</p>
            </div>
          </div>

          {profile.academicActivity.phdStudents.length > 0 && (
            <div className="mt-8">
              <h3 className="font-serif text-xl font-medium text-[#14212B]">
                Ph.D. Students Completed
              </h3>
              <div className="mt-4 overflow-x-auto border border-[#E5E0D5] bg-white">
                <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E5E0D5] bg-[#F2EFE8]/60 text-xs font-medium text-[#4A5B68]">
                      <th className="px-4 py-3 w-16">S. No.</th>
                      <th className="px-4 py-3 w-40">Name</th>
                      <th className="px-4 py-3 w-20">Year</th>
                      <th className="px-4 py-3">Title of the Thesis</th>
                      <th className="px-4 py-3 w-44">University</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E0D5]">
                    {profile.academicActivity.phdStudents.map((student) => (
                      <tr key={student.sNo} className="align-top">
                        <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-[#4A5B68]">
                          {student.sNo}
                        </td>
                        <td className="px-4 py-3.5 font-medium text-[#14212B]">
                          {student.name}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-[#0F5C5E]">
                          {student.year}
                        </td>
                        <td className="px-4 py-3.5 text-[#4A5B68] leading-relaxed">
                          {student.thesisTitle}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-[#4A5B68]">
                          {student.university}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
