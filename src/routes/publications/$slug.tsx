import { createFileRoute, notFound, redirect } from '@tanstack/react-router';
import { ApiError, api } from '../../lib/api';
import { buildRouteHead } from '../../lib/seo';
import { filterPublicItems, isVerificationVisible } from '../../lib/visibility';
import { PublicationDetailPage } from '../../pages/PublicationsPage';

export const Route = createFileRoute('/publications/$slug')({
  loader: async ({ params }) => {
    try {
      const res = await api.getPublicContentDetail(params.slug);
      if (!res?.item || !isVerificationVisible(res.item.verificationStatus)) {
        throw notFound();
      }
      if (res.item.contentType === 'research') {
        throw redirect({
          to: '/publications',
          search: res.item.research?.researchArea
            ? { topic: res.item.research.researchArea }
            : {},
          statusCode: 301,
        });
      }
      if (res.item.contentType === 'media' || res.item.contentType === 'talk_event') {
        throw redirect({
          to: '/media/$slug',
          params: { slug: res.item.slug },
          statusCode: 301,
        });
      }
      if (res.item.contentType === 'article') {
        throw redirect({
          to: '/articles/$slug',
          params: { slug: res.item.slug },
          statusCode: 301,
        });
      }
      if (res.item.contentType === 'blog') {
        throw redirect({
          to: '/blog/$slug',
          params: { slug: res.item.slug },
          statusCode: 301,
        });
      }
      if (res.item.contentType !== 'publication') {
        throw notFound();
      }
      return {
        item: res.item,
        related: filterPublicItems(res.related),
      };
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        throw notFound();
      }
      throw err;
    }
  },
  head: ({ loaderData, params }) => {
    const item = loaderData?.item;
    const pub = item?.publication;
    const jsonLd =
      item && pub
        ? {
            '@context': 'https://schema.org',
            '@type': 'ScholarlyArticle',
            headline: item.title,
            author: pub.authors.map((a) => ({ '@type': 'Person', name: a.authorName })),
            datePublished: String(pub.publicationYear),
            isPartOf: { '@type': 'Periodical', name: pub.journalOrSource },
            description: pub.abstract || item.summary,
            ...(pub.doi ? { identifier: pub.doi } : {}),
          }
        : item
          ? {
              '@context': 'https://schema.org',
              '@type': 'Article',
              headline: item.title,
              author: { '@type': 'Person', name: 'Dr. Madhavan Nair Rajeevan' },
              datePublished: item.publishedAt || item.createdAt,
              description: item.summary,
            }
          : null;

    return buildRouteHead({
      title: item
        ? `${item.title} — Research & Publications`
        : 'Publication Record — Dr. Madhavan Nair Rajeevan',
      description: item?.summary || 'Detailed academic publication or essay record.',
      path: `/publications/${params.slug}`,
      ogType: 'article',
      jsonLd,
    });
  },
  component: PublicationDetailRouteComponent,
});

function PublicationDetailRouteComponent() {
  const res = Route.useLoaderData();
  return <PublicationDetailPage item={res.item} related={res.related} />;
}
