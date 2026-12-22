export interface PageHeadInput {
  title: string;
  description: string;
  path: string;
  ogType?: 'website' | 'article';
  robots?: string;
  jsonLd?: Record<string, unknown> | null;
}

export const PERSON_JSON_LD: Record<string, unknown> = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: 'Dr. Madhavan Nair Rajeevan',
  alternateName: 'M. N. Rajeevan',
  url: 'https://madhavanrajeevan.com',
  description:
    'Atmospheric physicist, Vice-Chancellor of Atria University, Bengaluru, and Former Secretary to the Government of India in the Ministry of Earth Sciences (MoES).',
  jobTitle: 'Vice-Chancellor',
  affiliation: {
    '@type': 'Organization',
    name: 'Atria University',
  },
  alumniOf: [
    {
      '@type': 'CollegeOrUniversity',
      name: 'Madurai Kamaraj University',
    },
    {
      '@type': 'CollegeOrUniversity',
      name: 'University of Pune',
    },
  ],
  knowsAbout: [
    'Indian Summer Monsoon',
    'Climate Dynamics',
    'Atmospheric Sciences',
    'Climate Services',
    'Earth System Science',
  ],
  sameAs: [
    'https://scholar.google.com/citations?user=ibTFfv8AAAAJ&hl=en',
    'https://www.linkedin.com/in/madhavan-nair-rajeevan-38822526/',
  ],
};

export function getCanonicalOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  const env = typeof process !== 'undefined' ? process.env : undefined;
  const configured =
    env?.SITE_URL ||
    env?.APP_URL ||
    (env?.VERCEL_URL ? `https://${env.VERCEL_URL}` : '');
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  return `http://127.0.0.1:${env?.PORT || 3000}`;
}

export function buildCanonicalUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const origin = getCanonicalOrigin();
  return origin ? `${origin}${normalizedPath}` : normalizedPath;
}

export function buildRouteHead({
  title,
  description,
  path,
  ogType = 'website',
  robots,
  jsonLd,
}: PageHeadInput) {
  const canonicalUrl = buildCanonicalUrl(path);
  const meta: Array<Record<string, string>> = [
    { title },
    { name: 'description', content: description },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:type', content: ogType },
    { property: 'og:site_name', content: 'Dr. Madhavan Nair Rajeevan' },
    { property: 'og:url', content: canonicalUrl },
    { name: 'twitter:card', content: 'summary' },
    { name: 'twitter:title', content: title },
    { name: 'twitter:description', content: description },
  ];

  if (robots) {
    meta.push({ name: 'robots', content: robots });
  }

  const scripts = jsonLd
    ? [
        {
          type: 'application/ld+json',
          children: JSON.stringify(jsonLd),
        },
      ]
    : undefined;

  return {
    meta,
    links: [{ rel: 'canonical', href: canonicalUrl }],
    ...(scripts ? { scripts } : {}),
  };
}
