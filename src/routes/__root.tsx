import { useEffect, useRef, type ReactNode } from 'react';
import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRoute,
  useRouter,
  useRouterState,
} from '@tanstack/react-router';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { PublicLayout } from '../components/PublicLayout';
import appCss from '../index.css?url';
import { api } from '../lib/api';
import { PERSON_JSON_LD } from '../lib/seo';
import { filterPublicProfile } from '../lib/visibility';

export const Route = createRootRoute({
  loader: async ({ location }) => {
    if (location.pathname === '/admin' || location.pathname.startsWith('/admin/')) {
      return { profile: undefined };
    }
    try {
      const res = await api.getPublicProfile();
      return { profile: filterPublicProfile(res.profile) };
    } catch {
      return { profile: undefined };
    }
  },
  head: ({ loaderData }) => {
    const profile = loaderData?.profile;
    const ogImage = profile?.portraitUrl || undefined;
    const meta: Array<Record<string, string>> = [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1.0' },
      { title: 'Dr. Madhavan Nair Rajeevan — Academic & Professional Portfolio' },
      {
        name: 'description',
        content:
          'Official academic and professional portfolio of Dr. Madhavan Nair Rajeevan — climate research, peer-reviewed publications, lectures, leadership, and office enquiries.',
      },
      {
        property: 'og:title',
        content: 'Dr. Madhavan Nair Rajeevan — Academic & Professional Portfolio',
      },
      {
        property: 'og:description',
        content:
          'Explore climate and monsoon research, publications, essays, lectures, and connect with the Office of Dr. Madhavan Nair Rajeevan.',
      },
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: 'Dr. Madhavan Nair Rajeevan' },
      { name: 'twitter:card', content: 'summary' },
      {
        name: 'twitter:title',
        content: 'Dr. Madhavan Nair Rajeevan — Academic & Professional Portfolio',
      },
      {
        name: 'twitter:description',
        content:
          'Official academic and professional portfolio of Dr. Madhavan Nair Rajeevan — climate research, publications, media, and institutional leadership.',
      },
    ];
    if (ogImage) {
      meta.push(
        { property: 'og:image', content: ogImage },
        { property: 'og:image:alt', content: 'Portrait of Dr. Madhavan Nair Rajeevan' },
        { name: 'twitter:image', content: ogImage },
        { name: 'twitter:image:alt', content: 'Portrait of Dr. Madhavan Nair Rajeevan' }
      );
    }
    const sameAs = [
      profile?.googleScholarUrl,
      profile?.linkedInUrl,
      profile?.facebookUrl,
      profile?.xUrl,
    ].filter((u): u is string => Boolean(u));
    const personJsonLd = {
      ...PERSON_JSON_LD,
      ...(ogImage ? { image: ogImage } : {}),
      ...(sameAs.length > 0 ? { sameAs } : {}),
    };
    const supabaseOrigin = (() => {
      if (!ogImage) return null;
      try {
        return new URL(ogImage).origin;
      } catch {
        return null;
      }
    })();
    return {
      meta,
      links: [
        { rel: 'icon', href: '/favicon.ico', sizes: '48x48' },
        { rel: 'icon', type: 'image/png', href: '/favicon-48x48.png', sizes: '48x48' },
        { rel: 'icon', type: 'image/png', href: '/favicon-96x96.png', sizes: '96x96' },
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png', sizes: '180x180' },
        { rel: 'stylesheet', href: appCss },
        ...(supabaseOrigin
          ? [{ rel: 'preconnect', href: supabaseOrigin, crossOrigin: 'anonymous' as const }]
          : []),
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Playfair+Display:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap',
        },
      ],
      scripts: [
        {
          src: 'https://www.googletagmanager.com/gtm.js?id=GTM-KRZTQNL9',
          async: true,
        },
        {
          children: `window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date());`,
        },
        {
          id: 'structured-data-person',
          type: 'application/ld+json',
          children: JSON.stringify(personJsonLd),
        },
      ],
    };
  },
  shellComponent: RootDocument,
  component: RootComponent,
  notFoundComponent: RootNotFoundComponent,
  errorComponent: RootErrorComponent,
});

function RootDocument({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body className="bg-[#FBF9F4] text-[#14212B] antialiased selection:bg-[#0F5C5E]/15 selection:text-[#14212B]">
        {children}
        <Analytics />
        <SpeedInsights />
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const router = useRouter();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const loaderData = Route.useLoaderData();
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/');
  const liveVersionRef = useRef<string | null>(null);

  useEffect(() => {
    if (isAdmin || typeof window === 'undefined') return;
    let cancelled = false;

    const checkVersion = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const res = await fetch('/api/public/version', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { version?: string };
        if (cancelled || !data.version) return;
        if (liveVersionRef.current === null) {
          liveVersionRef.current = data.version;
          return;
        }
        if (liveVersionRef.current !== data.version) {
          liveVersionRef.current = data.version;
          await router.invalidate();
        }
      } catch {
        // Ignore transient network errors during background sync
      }
    };

    void checkVersion();
    const interval = window.setInterval(() => void checkVersion(), 15000);
    const onVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void checkVersion();
      }
    };
    window.addEventListener('focus', onVisibilityOrFocus);
    document.addEventListener('visibilitychange', onVisibilityOrFocus);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener('focus', onVisibilityOrFocus);
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
    };
  }, [isAdmin, router]);

  useEffect(() => {
    if (typeof window !== 'undefined' && !pathname.startsWith('/admin') && window.location.hash) {
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const type = hashParams.get('type');
      const accessToken = hashParams.get('access_token');
      const errCode = hashParams.get('error_code') || hashParams.get('error');
      if ((type === 'recovery' && accessToken) || (errCode && hashParams.get('error_description'))) {
        window.location.replace(`/admin${window.location.hash}`);
        return;
      }
    }
    if (!pathname.startsWith('/admin')) {
      api.trackAnalyticsEvent('page_view', pathname);
    }
  }, [pathname]);

  if (isAdmin) {
    return <Outlet />;
  }
  return (
    <PublicLayout profile={loaderData?.profile}>
      <Outlet />
    </PublicLayout>
  );
}

function RootNotFoundComponent() {
  return (
    <section className="mx-auto max-w-4xl px-5 py-20 sm:px-8">
      <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#0F5C5E]">404 · Not Found</p>
      <h1 className="mt-3 font-serif text-3xl font-semibold text-[#14212B] sm:text-4xl">
        Page not found
      </h1>
      <p className="mt-4 max-w-xl text-base leading-relaxed text-[#4A5B68]">
        The requested page or archive entry does not exist or may have moved. Please return to the
        main portfolio or browse the research and publications archive.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          to="/"
          className="inline-flex items-center bg-[#0F5C5E] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0B4648]"
        >
          Return Home
        </Link>
        <Link
          to="/publications"
          className="inline-flex items-center border border-[#E5E0D5] bg-white px-5 py-2.5 text-sm font-medium text-[#14212B] hover:border-[#0F5C5E]"
        >
          Browse Publications
        </Link>
      </div>
    </section>
  );
}

function RootErrorComponent({ error, reset }: { error: unknown; reset?: () => void }) {
  const message =
    error instanceof Error && error.message
      ? error.message
      : 'A temporary connection issue interrupted loading this page.';
  return (
    <section className="mx-auto max-w-4xl px-5 py-20 text-center sm:px-8">
      <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#0F5C5E]">
        Temporary Issue
      </p>
      <h1 className="mt-3 font-serif text-3xl font-medium text-[#14212B]">
        Unable to load this page right now
      </h1>
      <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[#4A5B68]">{message}</p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => {
            if (reset) reset();
            else if (typeof window !== 'undefined') window.location.reload();
          }}
          className="bg-[#0F5C5E] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0B4648]"
        >
          Retry
        </button>
        <button
          type="button"
          onClick={() => {
            if (typeof window !== 'undefined') window.location.reload();
          }}
          className="border border-[#E5E0D5] bg-white px-5 py-2.5 text-sm font-medium text-[#14212B] hover:border-[#0F5C5E]"
        >
          Reload Page
        </button>
      </div>
    </section>
  );
}
