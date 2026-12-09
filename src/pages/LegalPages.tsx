import { useEffect, useState } from 'react';
import { ArrowUpRight, FileCode2, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import { Link, usePageSeo } from '../lib/router';
import type { ContentItem } from '../shared/types';

export function PrivacyNoticePage() {
  usePageSeo({
    title: 'Privacy Notice — Dr. Madhavan Nair Rajeevan',
    description:
      'Privacy and data handling notice for the academic portfolio and Office of Dr. Madhavan Nair Rajeevan.',
  });

  return (
    <div className="mx-auto max-w-4xl px-5 py-14 sm:px-8 lg:py-20">
      <div className="max-w-3xl">
        <div className="flex items-center gap-2 text-xs font-medium text-[#0F5C5E]">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          <span>Governance &amp; Data Protection</span>
        </div>
        <h1 className="mt-2 font-serif text-4xl font-medium tracking-tight text-[#14212B] sm:text-5xl">
          Privacy Notice
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#4A5B68]">
          This notice explains how information submitted through the official academic portfolio of
          Dr. Madhavan Nair Rajeevan is collected, safeguarded, and handled by the Vice
          Chancellor’s office.
        </p>
      </div>

      <div className="mt-12 space-y-10 border-t border-[#E5E0D5] pt-10 text-sm leading-[1.8] text-[#4A5B68]">
        <section>
          <h2 className="font-serif text-2xl font-medium text-[#14212B]">
            1. Information We Collect
          </h2>
          <p className="mt-3">
            Browsing public portfolio pages—including biography, research programs, publications,
            articles, media, talks, awards, resources, and the photo gallery—does not require an
            account or submission of personal information.
          </p>
          <p className="mt-3">
            When you submit a <strong>Meeting Request</strong> or <strong>General Enquiry</strong>{' '}
            through the Connect page, we collect only the details you voluntarily provide: your
            name, email address, optional phone number, institutional affiliation, designation,
            purpose of correspondence, preferred time slots, time zone, and message content.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-2xl font-medium text-[#14212B]">
            2. Purpose &amp; Restricted Access
          </h2>
          <p className="mt-3">
            Submitted details are used solely to review, schedule, or respond to your academic,
            institutional, speaking, or media enquiry. Incoming requests are confidential and
            accessible only to authorized Office of the Vice Chancellor personnel (such as the
            Personal Assistant / Coordinator, designated Vice Chancellor viewer, and authorized
            Super Administrator) via role-restricted access controls.
          </p>
          <p className="mt-3">
            We never sell, rent, or disclose requester contact details to commercial third parties.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-2xl font-medium text-[#14212B]">
            3. Embedded Media &amp; External Links
          </h2>
          <p className="mt-3">
            Embedded YouTube lectures use YouTube’s privacy-enhanced domain (
            <span className="font-mono text-xs text-[#14212B]">youtube-nocookie.com</span>).
            External academic links—such as Google Scholar, LinkedIn, DOI publisher pages, and
            podcast platforms—are governed by the privacy policies of those respective services.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-2xl font-medium text-[#14212B]">
            4. Data Retention &amp; Removal Requests
          </h2>
          <p className="mt-3">
            Meeting requests and enquiry logs are retained only as long as reasonably required for
            official correspondence and scheduling records. To request correction or deletion of a
            previous submission, please write through the{' '}
            <Link to="/connect" className="font-medium text-[#0F5C5E] underline underline-offset-4">
              Connect &amp; Office Enquiries
            </Link>{' '}
            page referencing your confirmation code.
          </p>
        </section>
      </div>
    </div>
  );
}

const CORE_ROUTES = [
  { to: '/', label: 'Home', desc: 'Portfolio overview, selected scholarship, and latest highlights' },
  { to: '/about', label: 'About & Biography', desc: 'Academic background, institutional leadership timeline, and education' },
  { to: '/research', label: 'Research Programs', desc: 'Monsoon dynamics, climate datasets, ocean science, and climate services' },
  { to: '/publications', label: 'Publications Archive', desc: 'Peer-reviewed journal articles, books, reports, and DOI citations' },
  { to: '/articles', label: 'Articles & Essays', desc: 'Commentary, scientific essays, and policy reflections' },
  { to: '/media', label: 'Media & Lectures', desc: 'Recorded talks, keynote broadcasts, interviews, and podcasts' },
  { to: '/talks', label: 'Talks & Events', desc: 'Symposiums, convocation addresses, and institutional panels' },
  { to: '/awards', label: 'Awards & Recognition', desc: 'Science academy fellowships, national honors, and medals' },
  { to: '/resources', label: 'Approved Resources', desc: 'Authorized reports, curriculum vitae, and public guides' },
  { to: '/gallery', label: 'Photo Gallery', desc: 'Curated institutional portraits, academic forums, and field science imagery' },
  { to: '/connect', label: 'Connect / Request a Time Slot', desc: 'Meeting requests and general office enquiries' },
  { to: '/privacy', label: 'Privacy Notice', desc: 'Data handling, confidentiality, and governance standards' },
];

export function SitemapPage() {
  const [publications, setPublications] = useState<ContentItem[]>([]);
  const [research, setResearch] = useState<ContentItem[]>([]);

  usePageSeo({
    title: 'Sitemap — Dr. Madhavan Nair Rajeevan',
    description:
      'Complete directory of public sections, research programs, and published academic works on the portfolio of Dr. Madhavan Nair Rajeevan.',
  });

  useEffect(() => {
    Promise.all([
      api.getPublicContent({ type: 'research' }),
      api.getPublicContent({ type: 'publication' }),
    ])
      .then(([resR, resP]) => {
        setResearch(resR.items);
        setPublications(resP.items);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 lg:py-20">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E0D5] pb-8">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#0F5C5E]">Directory</p>
          <h1 className="mt-2 font-serif text-4xl font-medium tracking-tight text-[#14212B] sm:text-5xl">
            Sitemap
          </h1>
          <p className="mt-3 text-base leading-relaxed text-[#4A5B68]">
            Browse all public pages and published archive records across Dr. Madhavan Nair
            Rajeevan’s academic portfolio.
          </p>
        </div>

        <a
          href="/sitemap.xml"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 border border-[#E5E0D5] bg-white px-4 py-2.5 text-xs font-medium text-[#14212B] hover:border-[#0F5C5E] hover:text-[#0F5C5E]"
        >
          <FileCode2 className="h-4 w-4 text-[#0F5C5E]" aria-hidden="true" />
          <span>Machine-Readable XML Sitemap</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>

      <section className="mt-10">
        <h2 className="font-serif text-2xl font-medium text-[#14212B]">Portfolio Sections</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CORE_ROUTES.map((route) => (
            <Link
              key={route.to}
              to={route.to}
              className="block border border-[#E5E0D5] bg-white p-5 transition-colors hover:border-[#0F5C5E]"
            >
              <p className="font-serif text-lg font-medium text-[#14212B]">{route.label}</p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#4A5B68]">{route.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      {research.length > 0 && (
        <section className="mt-14 border-t border-[#E5E0D5] pt-10">
          <h2 className="font-serif text-2xl font-medium text-[#14212B]">
            Published Research Programs
          </h2>
          <ul className="mt-4 divide-y divide-[#E5E0D5] border-y border-[#E5E0D5]">
            {research.map((item) => (
              <li key={item.id} className="py-3">
                <Link
                  to={`/research/${item.slug}`}
                  className="text-sm font-medium text-[#14212B] hover:text-[#0F5C5E]"
                >
                  {item.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {publications.length > 0 && (
        <section className="mt-14 border-t border-[#E5E0D5] pt-10">
          <h2 className="font-serif text-2xl font-medium text-[#14212B]">
            Published Academic Works
          </h2>
          <ul className="mt-4 divide-y divide-[#E5E0D5] border-y border-[#E5E0D5]">
            {publications.map((item) => (
              <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-2 py-3">
                <Link
                  to={`/publications/${item.slug}`}
                  className="text-sm font-medium text-[#14212B] hover:text-[#0F5C5E]"
                >
                  {item.title}
                </Link>
                {item.publication?.publicationYear && (
                  <span className="font-mono text-xs tabular-nums text-[#4A5B68]">
                    {item.publication.publicationYear}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
