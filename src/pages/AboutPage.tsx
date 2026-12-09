import { useEffect, useState } from 'react';
import { ArrowUpRight, Download } from 'lucide-react';
import { api } from '../lib/api';
import { Link, usePageSeo } from '../lib/router';
import type { ProfileSettings } from '../shared/types';
import placeholderPortrait from '../assets/placeholder-portrait.svg';

export function AboutPage() {
  const [profile, setProfile] = useState<ProfileSettings | null>(null);
  const [loading, setLoading] = useState(true);

  usePageSeo({
    title: 'About & Biography — Dr. Madhavan Nair Rajeevan',
    description:
      'Academic biography, educational background, career chronology, and institutional leadership of Dr. Madhavan Nair Rajeevan.',
  });

  useEffect(() => {
    api
      .getPublicProfile()
      .then((res) => setProfile(res.profile))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !profile) {
    return (
      <div className="mx-auto max-w-5xl px-5 py-16 sm:px-8">
        <div className="h-10 w-64 animate-pulse bg-[#E5E0D5]" />
        <div className="mt-6 h-40 animate-pulse bg-[#EFECE4]" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 lg:py-20">
      <div className="max-w-3xl">
        <p className="text-xs font-medium text-[#0F5C5E]">Biography &amp; Institutional Profile</p>
        <h1 className="mt-3 font-serif text-4xl font-medium tracking-tight text-[#14212B] sm:text-5xl">
          {profile.fullName}
        </h1>
        <p className="mt-4 text-base text-[#4A5B68]">{profile.designation}</p>
      </div>

      {/* Asymmetric Biography + Margin Summary */}
      <div className="mt-12 grid gap-12 border-t border-[#E5E0D5] pt-12 lg:grid-cols-12">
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
        </div>

        {/* Margin Rail */}
        <aside className="space-y-8 lg:col-span-4">
          <figure className="mx-auto w-full max-w-sm overflow-hidden border border-[#E5E0D5] bg-white lg:mx-0 lg:max-w-none">
            <div className="aspect-square w-full overflow-hidden bg-[#ECE8DF]">
              <img
                src={
                  profile.portraitAssetId
                    ? `/api/assets/${profile.portraitAssetId}`
                    : placeholderPortrait
                }
                alt={`Portrait of ${profile.fullName}`}
                className="h-full w-full object-cover object-top"
              />
            </div>
            <figcaption className="border-t border-[#E5E0D5] bg-[#FBF9F4] px-5 py-3.5 text-xs text-[#4A5B68]">
              {profile.fullName} · {profile.institution}
            </figcaption>
          </figure>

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
                <dt className="text-xs text-[#4A5B68]">Scholarly Domains</dt>
                <dd className="mt-0.5 text-[#14212B]">
                  Atmospheric Science, Climate &amp; Meteorology
                </dd>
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
            </dl>

            <div className="mt-5 border-t border-[#E5E0D5] pt-5">
              {profile.cvApprovedForPublic && profile.cvAssetId ? (
                <a
                  href={`/api/assets/${profile.cvAssetId}`}
                  className="inline-flex w-full items-center justify-center gap-2 bg-[#0F5C5E] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0B4648]"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Download Official CV (PDF)</span>
                </a>
              ) : (
                <p className="text-xs leading-relaxed text-[#4A5B68]">
                  Curriculum Vitae download becomes available here once uploaded and approved for
                  public release by the Vice Chancellor’s Office.
                </p>
              )}
            </div>
          </div>

          <div className="border border-[#E5E0D5] bg-[#F2EFE8]/60 p-6">
            <h2 className="font-serif text-lg font-medium text-[#14212B]">Related Sections</h2>
            <ul className="mt-3 space-y-2 text-sm text-[#0F5C5E]">
              <li><Link to="/awards" className="hover:underline">Academy Fellowships &amp; Awards →</Link></li>
              <li><Link to="/publications" className="hover:underline">Peer-Reviewed Publications →</Link></li>
              <li><Link to="/connect" className="hover:underline">Request an Appointment →</Link></li>
            </ul>
          </div>
        </aside>
      </div>

      {/* Career Chronology */}
      <section className="mt-16 border-t border-[#E5E0D5] pt-14">
        <p className="text-xs font-medium text-[#0F5C5E]">Institutional Leadership &amp; Service</p>
        <h2 className="mt-1 font-serif text-3xl font-medium text-[#14212B]">Career History</h2>

        <div className="mt-8 divide-y divide-[#E5E0D5] border-y border-[#E5E0D5] bg-white">
          {profile.careerMilestones.map((item) => (
            <div key={item.id} className="grid gap-3 px-6 py-6 md:grid-cols-12">
              <div className="font-mono text-sm tabular-nums text-[#4A5B68] md:col-span-3">
                {item.period}
              </div>
              <div className="md:col-span-9">
                <div className="flex flex-wrap items-baseline gap-x-2 text-xs text-[#4A5B68]">
                  <span>{item.institution}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.location}</span>
                  {item.verificationStatus === 'pending_office_review' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#9A6B2F]">Dates pending office confirmation</span>
                    </>
                  )}
                </div>
                <h3 className="mt-1 font-serif text-xl font-medium text-[#14212B]">{item.role}</h3>
                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#4A5B68]">
                  {item.summary}
                </p>
              </div>
            </div>
          ))}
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
    </div>
  );
}
