import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Menu, X } from 'lucide-react';
import { Link, useRouterState } from '@tanstack/react-router';
import type { ProfileSettings } from '../shared/types';

const ARCHIVE_LINKS = [
  { to: '/articles', label: 'Articles & Press', desc: 'Commentary, opinion pieces & media interviews' },
  { to: '/awards', label: 'Awards & Recognition', desc: 'Science academy fellowships & honours' },
  { to: '/resources', label: 'Resources', desc: 'Presentations, reports, briefings & guides' },
];

export function PublicLayout({
  children,
  profile,
}: {
  children: React.ReactNode;
  profile?: ProfileSettings;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isArchiveActive = ARCHIVE_LINKS.some((l) => pathname.startsWith(l.to));
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileArchiveOpen, setMobileArchiveOpen] = useState(isArchiveActive);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setArchiveOpen(false);
    setMobileOpen(false);
    setMobileArchiveOpen(ARCHIVE_LINKS.some((l) => pathname.startsWith(l.to)));
  }, [pathname]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setArchiveOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setArchiveOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const navLinkClass = (active: boolean) =>
    `relative inline-flex items-center py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 ${
      active
        ? 'text-[#0F5C5E] after:absolute after:inset-x-0 after:-bottom-1 after:h-[1.5px] after:bg-[#0F5C5E]'
        : 'text-[#4A5B68] hover:text-[#14212B]'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-[#FBF9F4] text-[#14212B]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-[#0F5C5E] focus:px-4 focus:py-2 focus:text-sm focus:text-white"
      >
        Skip to main content
      </a>

      {/* Strict 3-Column Header: equal left/right columns keep nav truly centered */}
      <header className="sticky top-0 z-40 border-b border-[#E5E0D5] bg-[#FBF9F4]/95 backdrop-blur-sm print:hidden">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:gap-4 sm:px-8 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:items-center lg:gap-6">
          {/* Column 1 (1fr): Single-line Brand Wordmark */}
          <div className="flex min-w-0 items-center justify-start">
            <Link
              to="/"
              className="truncate font-serif text-base font-semibold tracking-tight text-[#14212B] transition-colors hover:text-[#0F5C5E] sm:text-lg lg:whitespace-nowrap lg:shrink-0"
            >
              Dr. M. N. Rajeevan
            </Link>
          </div>

          {/* Column 2 (auto): Truly centered navigation links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center justify-center gap-5 xl:gap-6"
          >
            <Link
              to="/"
              className={navLinkClass(pathname === '/')}
              aria-current={pathname === '/' ? 'page' : undefined}
            >
              Home
            </Link>
            <Link
              to="/about"
              className={navLinkClass(pathname === '/about')}
              aria-current={pathname === '/about' ? 'page' : undefined}
            >
              About
            </Link>
            <Link
              to="/publications"
              className={navLinkClass(pathname.startsWith('/publications'))}
              aria-current={pathname.startsWith('/publications') ? 'page' : undefined}
            >
              Research &amp; Publications
            </Link>
            <Link
              to="/media"
              className={navLinkClass(pathname.startsWith('/media'))}
              aria-current={pathname.startsWith('/media') ? 'page' : undefined}
            >
              Media
            </Link>
            <Link
              to="/blog"
              className={navLinkClass(pathname.startsWith('/blog'))}
              aria-current={pathname.startsWith('/blog') ? 'page' : undefined}
            >
              Blog
            </Link>

            <div className="relative flex items-center" ref={dropdownRef}>
              <button
                type="button"
                aria-expanded={archiveOpen}
                aria-haspopup="menu"
                onClick={() => setArchiveOpen((prev) => !prev)}
                className={`relative inline-flex items-center gap-1 py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 ${
                  isArchiveActive
                    ? 'text-[#0F5C5E] after:absolute after:inset-x-0 after:-bottom-1 after:h-[1.5px] after:bg-[#0F5C5E]'
                    : archiveOpen
                      ? 'text-[#0F5C5E]'
                      : 'text-[#4A5B68] hover:text-[#14212B]'
                }`}
              >
                <span>Archive</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-150 ${
                    archiveOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {archiveOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full mt-3 w-72 border border-[#E5E0D5] bg-white p-2 shadow-sm"
                >
                  {ARCHIVE_LINKS.map((item) => {
                    const active = pathname.startsWith(item.to);
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        role="menuitem"
                        className={`block px-3.5 py-2.5 transition-colors ${
                          active
                            ? 'bg-[#F2EFE8] text-[#0F5C5E]'
                            : 'text-[#14212B] hover:bg-[#FBF9F4]'
                        }`}
                      >
                        <div className="text-sm font-medium">{item.label}</div>
                        <div className="mt-0.5 text-xs text-[#4A5B68]">{item.desc}</div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </nav>

          {/* Column 3 (1fr): Single Primary Action + Mobile Menu Trigger */}
          <div className="flex items-center justify-end gap-3 shrink-0">
            <Link
              to="/contact"
              className="hidden sm:inline-flex items-center justify-center bg-[#0F5C5E] px-4 py-2 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-[#0B4648]"
            >
              Contact
            </Link>
            <button
              type="button"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex h-11 w-11 items-center justify-center border border-[#E5E0D5] bg-white text-[#14212B] lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileOpen && (
          <nav
            aria-label="Mobile Navigation"
            className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-[#E5E0D5] bg-[#FBF9F4] px-4 py-4 sm:px-8 sm:py-5 lg:hidden"
          >
            <div className="flex flex-col space-y-1">
              {[
                { to: '/', label: 'Home' },
                { to: '/about', label: 'About' },
                { to: '/publications', label: 'Research & Publications' },
                { to: '/media', label: 'Media' },
                { to: '/blog', label: 'Blog' },
              ].map((link) => {
                const active =
                  link.to === '/' ? pathname === '/' : pathname.startsWith(link.to);
                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    className={`py-3 text-sm font-medium border-b border-[#E5E0D5]/60 ${
                      active ? 'text-[#0F5C5E]' : 'text-[#14212B]'
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}

              {/* Mobile Archive Dropdown */}
              <div className="border-b border-[#E5E0D5]/60">
                <button
                  type="button"
                  aria-expanded={mobileArchiveOpen}
                  aria-controls="mobile-archive-submenu"
                  onClick={() => setMobileArchiveOpen((prev) => !prev)}
                  className={`flex w-full items-center justify-between py-2.5 text-sm font-medium ${
                    isArchiveActive || mobileArchiveOpen ? 'text-[#0F5C5E]' : 'text-[#14212B]'
                  }`}
                >
                  <span>Archive</span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform duration-150 ${
                      mobileArchiveOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {mobileArchiveOpen && (
                  <div
                    id="mobile-archive-submenu"
                    className="mb-2 space-y-1 border border-[#E5E0D5] bg-white p-1.5"
                  >
                    {ARCHIVE_LINKS.map((item) => {
                      const active = pathname.startsWith(item.to);
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          className={`block px-3 py-2 transition-colors ${
                            active
                              ? 'bg-[#F2EFE8] text-[#0F5C5E]'
                              : 'text-[#14212B] hover:bg-[#FBF9F4]'
                          }`}
                        >
                          <div className="text-sm font-medium">{item.label}</div>
                          <div className="mt-0.5 text-xs text-[#4A5B68]">{item.desc}</div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>

              <Link
                to="/contact"
                className={`py-2.5 text-sm font-medium ${
                  pathname.startsWith('/contact') ? 'text-[#0F5C5E]' : 'text-[#14212B]'
                }`}
              >
                Contact
              </Link>
            </div>
          </nav>
        )}
      </header>

      <main id="main-content" className="flex-1">
        {children}
      </main>

      {/* Editorial Footer */}
      <footer className="mt-14 border-t border-[#E5E0D5] bg-[#F2EFE8]/70 sm:mt-20 print:hidden">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-8 sm:py-14">
          <div className="grid gap-8 sm:grid-cols-2 md:grid-cols-12 md:gap-10">
            <div className="sm:col-span-2 md:col-span-5">
              <p className="font-serif text-xl font-semibold text-[#14212B]">
                Dr. Madhavan Nair Rajeevan
              </p>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#4A5B68]">
                {profile?.heroStatement ||
                  'Independent academic and professional portfolio consolidating research, peer-reviewed publications, lectures, and office enquiries.'}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#4A5B68]">
                {profile?.googleScholarUrl && (
                  <>
                    <a
                      href={profile.googleScholarUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline decoration-[#E5E0D5] underline-offset-4 hover:text-[#0F5C5E] hover:decoration-[#0F5C5E]"
                    >
                      Google Scholar
                    </a>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                {profile?.linkedInUrl && (
                  <>
                    <a
                      href={profile.linkedInUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline decoration-[#E5E0D5] underline-offset-4 hover:text-[#0F5C5E] hover:decoration-[#0F5C5E]"
                    >
                      LinkedIn
                    </a>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                {profile?.facebookUrl && (
                  <>
                    <a
                      href={profile.facebookUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline decoration-[#E5E0D5] underline-offset-4 hover:text-[#0F5C5E] hover:decoration-[#0F5C5E]"
                    >
                      Facebook
                    </a>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                {profile?.xUrl && (
                  <>
                    <a
                      href={profile.xUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline decoration-[#E5E0D5] underline-offset-4 hover:text-[#0F5C5E] hover:decoration-[#0F5C5E]"
                    >
                      X
                    </a>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <Link
                  to="/contact"
                  className="underline decoration-[#E5E0D5] underline-offset-4 hover:text-[#0F5C5E] hover:decoration-[#0F5C5E]"
                >
                  Contact
                </Link>
              </div>
            </div>

            <div className="md:col-span-3">
              <h2 className="font-sans text-xs font-semibold tracking-wider text-[#4A5B68]">
                Portfolio Sections
              </h2>
              <ul className="mt-4 space-y-2.5 text-sm text-[#14212B]">
                <li><Link to="/" className="hover:text-[#0F5C5E]">Home</Link></li>
                <li><Link to="/about" className="hover:text-[#0F5C5E]">About &amp; Biography</Link></li>
                <li><Link to="/publications" className="hover:text-[#0F5C5E]">Research &amp; Publications</Link></li>
                <li><Link to="/media" className="hover:text-[#0F5C5E]">Media</Link></li>
                <li><Link to="/blog" className="hover:text-[#0F5C5E]">Blog</Link></li>
              </ul>
            </div>

            <div className="md:col-span-4">
              <h2 className="font-sans text-xs font-semibold tracking-wider text-[#4A5B68]">
                More
              </h2>
              <ul className="mt-4 space-y-2.5 text-sm text-[#14212B]">
                <li><Link to="/cv" className="hover:text-[#0F5C5E]">Curriculum Vitae</Link></li>
                <li><Link to="/articles" className="hover:text-[#0F5C5E]">Articles &amp; Press</Link></li>
                <li><Link to="/awards" className="hover:text-[#0F5C5E]">Awards &amp; Recognition</Link></li>
                <li><Link to="/resources" className="hover:text-[#0F5C5E]">Resources</Link></li>
                <li><Link to="/contact" className="hover:text-[#0F5C5E]">Contact</Link></li>
                <li><Link to="/contact" search={{ tab: 'feedback' }} className="hover:text-[#0F5C5E]">Feedback &amp; Questions</Link></li>
              </ul>
            </div>
          </div>

          <div className="mt-12 flex flex-col gap-3 border-t border-[#E5E0D5] pt-6 text-xs text-[#4A5B68] sm:flex-row sm:items-center sm:justify-between">
            <p>
              © {new Date().getFullYear()} Office of Dr. Madhavan Nair Rajeevan. All rights reserved.
            </p>
            <div className="flex items-center gap-3">
              <Link to="/sitemap" className="hover:text-[#0F5C5E]">
                Sitemap
              </Link>
              <span aria-hidden="true">·</span>
              <Link to="/privacy" className="hover:text-[#0F5C5E]">
                Privacy Notice
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
