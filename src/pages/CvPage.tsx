import { useMemo, useState } from 'react';
import { ArrowUpRight, Printer, Search, X } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import {
  CV_ACADEMIC_ACTIVITY,
  CV_AWARDS,
  CV_BOOKS,
  CV_HONOURS,
  CV_MOES_CONTRIBUTIONS,
  CV_PERSONAL,
  CV_PHD_STUDENTS,
  CV_POSITIONS,
  CV_PRESENT_INTERESTS,
  CV_RESEARCH_CONTRIBUTIONS,
  CV_SCHOLAR_SUMMARY,
  CV_SELECTED_PAPERS,
  CV_SPECIALIZATION,
} from '../data/cvData';

const SECTION_LINKS = [
  { id: 'overview', label: 'Overview' },
  { id: 'positions', label: 'Positions' },
  { id: 'awards', label: 'Awards & Honours' },
  { id: 'contributions', label: 'Contributions' },
  { id: 'academic', label: 'Ph.D. Supervision' },
  { id: 'books', label: 'Books' },
  { id: 'papers', label: 'Selected Papers' },
] as const;

export function CvPage() {
  const [paperQuery, setPaperQuery] = useState('');
  const [paperYear, setPaperYear] = useState('');

  const availableYears = useMemo(
    () =>
      Array.from(new Set(CV_SELECTED_PAPERS.map((p) => p.year).filter((y) => y > 0))).sort(
        (a, b) => b - a
      ),
    []
  );

  const filteredPapers = useMemo(() => {
    const q = paperQuery.trim().toLowerCase();
    return CV_SELECTED_PAPERS.filter((paper) => {
      if (paperYear && String(paper.year) !== paperYear) return false;
      if (!q) return true;
      const haystack = [
        paper.cvNo,
        paper.title,
        paper.authorsRaw,
        paper.journalOrSource,
        paper.citationEntry,
        paper.doi || '',
        paper.researchArea || '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [paperQuery, paperYear]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8 sm:py-14 lg:py-20 print:max-w-none print:px-0 print:py-0">
      {/* Header */}
      <header
        id="overview"
        className="flex flex-col gap-6 border-b border-[#E5E0D5] pb-8 sm:flex-row sm:items-end sm:justify-between print:pb-5"
      >
        <div>
          <p className="text-xs font-medium text-[#0F5C5E]">Curriculum Vitae</p>
          <h1 className="mt-2 font-serif text-3xl font-medium tracking-tight text-[#14212B] sm:text-4xl">
            {CV_PERSONAL.displayTitle}
          </h1>
          <p className="mt-2 text-sm text-[#4A5B68]">{CV_PERSONAL.presentAffiliation}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 bg-[#0F5C5E] px-4 py-2.5 text-sm font-medium text-white whitespace-nowrap transition-colors hover:bg-[#0B4648]"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Print / Save as PDF</span>
          </button>
          <Link
            to="/about"
            className="inline-flex items-center gap-1.5 border border-[#E5E0D5] bg-white px-4 py-2.5 text-sm font-medium text-[#14212B] whitespace-nowrap transition-colors hover:border-[#0F5C5E] hover:text-[#0F5C5E]"
          >
            <span>Biography</span>
          </Link>
        </div>
      </header>

      {/* Jump Navigation */}
      <nav
        aria-label="CV sections"
        className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-[#E5E0D5] pb-5 text-xs font-medium text-[#4A5B68] print:hidden"
      >
        {SECTION_LINKS.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className="whitespace-nowrap transition-colors hover:text-[#0F5C5E] hover:underline underline-offset-4"
          >
            {s.label}
          </a>
        ))}
      </nav>

      {/* Personal Details */}
      <section aria-label="Personal details" className="mt-10">
        <dl className="divide-y divide-[#E5E0D5] border border-[#E5E0D5] bg-white text-sm print:border-x-0 print:bg-transparent">
          <div className="grid grid-cols-1 divide-y divide-[#E5E0D5] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            <div className="px-6 py-5">
              <dt className="text-xs font-medium uppercase tracking-wider text-[#4A5B68]">
                Name
              </dt>
              <dd className="mt-1.5 font-medium text-[#14212B]">{CV_PERSONAL.fullName}</dd>
            </div>
            <div className="px-6 py-5">
              <dt className="text-xs font-medium uppercase tracking-wider text-[#4A5B68]">
                Date of Birth
              </dt>
              <dd className="mt-1.5 font-mono tabular-nums text-[#14212B]">
                {CV_PERSONAL.dateOfBirth}
              </dd>
            </div>
          </div>

          <div className="grid grid-cols-1 divide-y divide-[#E5E0D5] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            <div className="px-6 py-5">
              <dt className="text-xs font-medium uppercase tracking-wider text-[#4A5B68]">
                Present Affiliation
              </dt>
              <dd className="mt-1.5 leading-relaxed text-[#14212B]">
                {CV_PERSONAL.presentAffiliation}
              </dd>
            </div>
            <div className="px-6 py-5">
              <dt className="text-xs font-medium uppercase tracking-wider text-[#4A5B68]">
                Email
              </dt>
              <dd className="mt-1.5 flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:gap-x-5">
                {CV_PERSONAL.emails.map((email) => (
                  <a
                    key={email}
                    href={`mailto:${email}`}
                    className="text-[#0F5C5E] hover:underline"
                  >
                    {email}
                  </a>
                ))}
              </dd>
            </div>
          </div>

          <div className="px-6 py-5">
            <dt className="text-xs font-medium uppercase tracking-wider text-[#4A5B68]">
              Education
            </dt>
            <dd className="mt-1.5 flex flex-col gap-1 font-medium text-[#14212B] sm:flex-row sm:flex-wrap sm:gap-x-8">
              {CV_PERSONAL.education.map((deg) => (
                <div key={deg}>{deg}</div>
              ))}
            </dd>
          </div>
        </dl>
      </section>

      {/* Positions Held */}
      <section id="positions" className="mt-14 scroll-mt-24">
        <h2 className="font-serif text-2xl font-medium text-[#14212B]">
          Important Positions Held
        </h2>
        <div className="mt-5 overflow-x-auto border border-[#E5E0D5] bg-white">
          <table className="w-full min-w-[600px] table-fixed border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E5E0D5] bg-[#F2EFE8]/70 text-xs font-semibold uppercase tracking-wider text-[#4A5B68]">
                <th className="w-[28%] px-6 py-3.5">Years</th>
                <th className="w-[40%] px-6 py-3.5">Institution</th>
                <th className="w-[32%] px-6 py-3.5">Position Held</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E0D5]">
              {CV_POSITIONS.map((pos) => (
                <tr key={`${pos.years}-${pos.institution}`} className="align-top">
                  <td className="px-6 py-4 font-mono text-xs tabular-nums text-[#4A5B68]">
                    {pos.years}
                  </td>
                  <td className="px-6 py-4 leading-relaxed text-[#14212B]">{pos.institution}</td>
                  <td className="px-6 py-4 font-medium leading-relaxed text-[#14212B]">
                    {pos.position}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Research Specialization & Present Interests */}
      <section className="mt-14">
        <div className="grid grid-cols-1 divide-y divide-[#E5E0D5] border border-[#E5E0D5] bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          <div className="p-6">
            <h2 className="font-serif text-lg font-medium text-[#14212B]">
              Research Specialization
            </h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[#4A5B68]">
              {CV_SPECIALIZATION.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div className="p-6">
            <h2 className="font-serif text-lg font-medium text-[#14212B]">
              Present Research Interests
            </h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[#4A5B68]">
              {CV_PRESENT_INTERESTS.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Awards & Honours */}
      <section id="awards" className="mt-14 scroll-mt-24 space-y-12">
        <div>
          <h2 className="font-serif text-2xl font-medium text-[#14212B]">Awards</h2>
          <div className="mt-5 divide-y divide-[#E5E0D5] border-y border-[#E5E0D5] bg-white">
            {CV_AWARDS.map((award) => (
              <div key={award.title} className="grid gap-2 px-6 py-4 sm:grid-cols-12 sm:gap-4">
                <div className="font-mono text-sm tabular-nums text-[#0F5C5E] sm:col-span-2">
                  {award.year}
                </div>
                <div className="sm:col-span-10">
                  <h3 className="font-serif text-lg font-medium text-[#14212B]">{award.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#4A5B68]">{award.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h2 className="font-serif text-2xl font-medium text-[#14212B]">
            Honours &amp; Recognitions
          </h2>
          <ul className="mt-5 grid gap-x-10 gap-y-2.5 border border-[#E5E0D5] bg-white p-6 text-sm leading-relaxed text-[#4A5B68] sm:grid-cols-2 list-disc pl-10">
            {CV_HONOURS.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* Research Papers Summary */}
      <section className="mt-14">
        <h2 className="font-serif text-2xl font-medium text-[#14212B]">
          Research Papers in Peer-Reviewed Journals
        </h2>
        <p className="mt-2 text-xs text-[#4A5B68]">Source: {CV_SCHOLAR_SUMMARY.sourceLabel}</p>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-5">
          {[
            { label: 'Peer-reviewed papers', value: CV_SCHOLAR_SUMMARY.peerReviewedPublications },
            { label: 'Conference proceedings', value: CV_SCHOLAR_SUMMARY.conferenceProceedings },
            {
              label: 'Total citations',
              value: CV_SCHOLAR_SUMMARY.totalCitations.toLocaleString('en-US'),
            },
            { label: 'h-Index', value: CV_SCHOLAR_SUMMARY.hIndex },
            { label: 'i10-Index', value: CV_SCHOLAR_SUMMARY.i10Index },
          ].map((stat) => (
            <div key={stat.label} className="border border-[#E5E0D5] bg-white p-4">
              <div className="font-mono text-2xl font-medium tabular-nums text-[#14212B]">
                {stat.value}
              </div>
              <div className="mt-1 text-xs text-[#4A5B68]">{stat.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Important Contributions */}
      <section id="contributions" className="mt-14 scroll-mt-24 space-y-10">
        <div>
          <h2 className="font-serif text-2xl font-medium text-[#14212B]">
            Important Contributions
          </h2>

          <div className="mt-5 border border-[#E5E0D5] bg-white p-6 sm:p-8">
            <h3 className="font-serif text-lg font-medium text-[#14212B]">
              Contributions as Secretary, Government of India (MoES)
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-[#4A5B68]">
              {CV_MOES_CONTRIBUTIONS.intro}
            </p>
            <ul className="mt-4 list-disc space-y-2.5 pl-5 text-sm leading-relaxed text-[#4A5B68]">
              {CV_MOES_CONTRIBUTIONS.items.map((text, idx) => (
                <li key={idx}>{text}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="space-y-6">
          <h3 className="font-serif text-2xl font-medium text-[#14212B]">
            Major Research Contributions
          </h3>
          {CV_RESEARCH_CONTRIBUTIONS.map((contrib) => (
            <article
              key={contrib.code}
              className="border border-[#E5E0D5] bg-white p-6 sm:p-8 print:break-inside-avoid"
            >
              <h4 className="font-serif text-lg font-medium text-[#14212B]">{contrib.title}</h4>
              <div className="mt-3 space-y-3 text-sm leading-[1.8] text-[#4A5B68]">
                {contrib.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Academic Activity */}
      <section id="academic" className="mt-14 scroll-mt-24">
        <h2 className="font-serif text-2xl font-medium text-[#14212B]">
          Academic Activity
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-[#4A5B68]">{CV_ACADEMIC_ACTIVITY}</p>

        <h3 className="mt-6 font-serif text-lg font-medium text-[#14212B]">
          Ph.D. Students Completed
        </h3>
        <div className="mt-4 overflow-x-auto border border-[#E5E0D5] bg-white">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E5E0D5] bg-[#F2EFE8]/70 text-xs font-semibold uppercase tracking-wider text-[#4A5B68]">
                <th className="px-4 py-3.5">No.</th>
                <th className="px-4 py-3.5">Name</th>
                <th className="px-4 py-3.5">Year</th>
                <th className="px-4 py-3.5">Title of the Thesis</th>
                <th className="px-4 py-3.5">University</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E0D5]">
              {CV_PHD_STUDENTS.map((s) => (
                <tr key={s.slNo} className="align-top">
                  <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-[#4A5B68]">
                    {s.slNo}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 font-medium text-[#14212B]">
                    {s.name}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-[#4A5B68]">
                    {s.year}
                  </td>
                  <td className="px-4 py-3.5 leading-relaxed text-[#4A5B68]">{s.thesis}</td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-[#14212B]">{s.university}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Published Books */}
      <section id="books" className="mt-14 scroll-mt-24">
        <h2 className="font-serif text-2xl font-medium text-[#14212B]">
          Published Books
        </h2>
        <div className="mt-5 divide-y divide-[#E5E0D5] border-y border-[#E5E0D5] bg-white">
          {CV_BOOKS.map((book) => (
            <div key={book.title} className="grid gap-2 px-6 py-5 sm:grid-cols-12 sm:gap-4">
              <div className="font-mono text-sm tabular-nums text-[#0F5C5E] sm:col-span-2">
                {book.year}
              </div>
              <div className="sm:col-span-10">
                <h3 className="font-serif text-lg font-medium text-[#14212B]">{book.title}</h3>
                <p className="mt-1 text-sm text-[#4A5B68]">{book.authors}</p>
                <p className="mt-1 font-mono text-xs text-[#4A5B68]">
                  {book.publisher} · {book.details}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Selected Research Papers */}
      <section id="papers" className="mt-14 scroll-mt-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-medium text-[#14212B]">
              Selected Research Papers
            </h2>
            <p className="mt-1.5 text-xs text-[#4A5B68]">
              {CV_SELECTED_PAPERS.length} unique papers (11 repeated entries from the original
              1–188 CV numbering consolidated; entry #14 split into #14a and #14b).
            </p>
          </div>
          <Link
            to="/publications"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#0F5C5E] hover:underline print:hidden"
          >
            <span>Open searchable Publications archive</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {/* Filter bar */}
        <div className="mt-5 grid gap-3 border border-[#E5E0D5] bg-white p-4 sm:grid-cols-12 print:hidden">
          <div className="sm:col-span-8">
            <label htmlFor="cv-paper-search" className="block text-xs font-medium text-[#4A5B68]">
              Filter papers
            </label>
            <div className="relative mt-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4A5B68]"
                aria-hidden="true"
              />
              <input
                id="cv-paper-search"
                type="search"
                value={paperQuery}
                onChange={(e) => setPaperQuery(e.target.value)}
                placeholder="Search title, author, journal, or DOI..."
                className="w-full border border-[#E5E0D5] bg-[#FBF9F4] py-2 pl-9 pr-3 text-sm text-[#14212B] placeholder:text-[#4A5B68]/65 focus:border-[#0F5C5E] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
          <div className="sm:col-span-4">
            <label htmlFor="cv-paper-year" className="block text-xs font-medium text-[#4A5B68]">
              Year
            </label>
            <select
              id="cv-paper-year"
              value={paperYear}
              onChange={(e) => setPaperYear(e.target.value)}
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm text-[#14212B] focus:border-[#0F5C5E] focus:bg-white focus:outline-none"
            >
              <option value="">All years ({availableYears.length})</option>
              {availableYears.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          {(paperQuery || paperYear) && (
            <div className="flex items-center justify-between border-t border-[#E5E0D5] pt-3 text-xs text-[#4A5B68] sm:col-span-12">
              <span className="font-mono tabular-nums">
                Showing {filteredPapers.length} of {CV_SELECTED_PAPERS.length} papers
              </span>
              <button
                type="button"
                onClick={() => {
                  setPaperQuery('');
                  setPaperYear('');
                }}
                className="inline-flex items-center gap-1 font-medium text-[#0F5C5E] hover:underline"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear filter</span>
              </button>
            </div>
          )}
        </div>

        <ol className="mt-5 divide-y divide-[#E5E0D5] border-y border-[#E5E0D5] bg-white">
          {filteredPapers.length === 0 ? (
            <li className="px-5 py-8 text-center text-sm text-[#4A5B68]">
              No matching papers found.
            </li>
          ) : (
            filteredPapers.map((paper) => (
              <li
                key={paper.cvNo}
                className="grid gap-1.5 px-5 py-4 text-sm leading-relaxed sm:grid-cols-12 sm:gap-3"
              >
                <div className="font-mono text-xs tabular-nums text-[#0F5C5E] sm:col-span-1">
                  {paper.cvNo}.
                </div>
                <div className="sm:col-span-11">
                  <span className="text-[#14212B]">{paper.citationEntry}</span>
                  {paper.sourceUrl && (
                    <a
                      href={paper.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ml-2 inline-flex items-center gap-0.5 font-mono text-xs text-[#0F5C5E] hover:underline"
                    >
                      <span>{paper.doi ? `DOI: ${paper.doi}` : 'Source'}</span>
                      <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </li>
            ))
          )}
        </ol>
      </section>
    </div>
  );
}
