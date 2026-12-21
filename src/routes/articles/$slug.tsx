import { createFileRoute, notFound } from '@tanstack/react-router';
import { ApiError, api } from '../../lib/api';
import { buildRouteHead } from '../../lib/seo';
import { filterPublicItems, isVerificationVisible } from '../../lib/visibility';
import { ArticleDetailPage } from '../../pages/ArticlesPage';

export const Route = createFileRoute('/articles/$slug')({
  loader: async ({ params }) => {
    let res: Awaited<ReturnType<typeof api.getPublicContentDetail>> | null = null;
    try {
      res = await api.getPublicContentDetail(params.slug);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        throw notFound();
      }
      throw err;
    }

    if (
      !res?.item ||
      res.item.contentType !== 'article' ||
      !isVerificationVisible(res.item.verificationStatus)
    ) {
      throw notFound();
    }
    return {
      item: res.item,
      related: filterPublicItems(res.related),
    };
  },
  head: ({ loaderData, params }) => {
    const item = loaderData?.item;
    const jsonLd = item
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
      title: item ? `${item.title} — Articles & Press` : 'Article — Dr. Madhavan Nair Rajeevan',
      description: item?.summary || 'Article, commentary, or interview featuring Dr. Madhavan Nair Rajeevan.',
      path: `/articles/${params.slug}`,
      ogType: 'article',
      jsonLd,
    });
  },
  component: ArticleDetailRouteComponent,
});

function ArticleDetailRouteComponent() {
  const res = Route.useLoaderData();
  return <ArticleDetailPage item={res.item} related={res.related} />;
}
