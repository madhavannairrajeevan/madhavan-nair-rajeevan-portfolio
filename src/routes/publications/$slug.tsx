import { createFileRoute, notFound } from '@tanstack/react-router';
import { ApiError, api } from '../../lib/api';
import { buildRouteHead } from '../../lib/seo';
import { filterPublicItems, isVerificationVisible } from '../../lib/visibility';
import { PublicationDetailPage } from '../../pages/PublicationsPage';

export const Route = createFileRoute('/publications/$slug')({
  loader: async ({ params }) => {
    try {
      const res = await api.getPublicContentDetail(params.slug);
      if (
        !res?.item ||
        !res.item.publication ||
        !isVerificationVisible(res.item.verificationStatus)
      ) {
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
        : null;

    return buildRouteHead({
      title: item
        ? `${item.title} — Publications`
        : 'Publication Record — Dr. Madhavan Nair Rajeevan',
      description: item?.summary || 'Detailed academic publication record.',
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
