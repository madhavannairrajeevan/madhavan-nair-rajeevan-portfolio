import { createFileRoute, notFound } from '@tanstack/react-router';
import { ApiError, api } from '../../lib/api';
import { buildRouteHead } from '../../lib/seo';
import { filterPublicItems, isVerificationVisible } from '../../lib/visibility';
import { ResearchDetailPage } from '../../pages/ResearchPage';

export const Route = createFileRoute('/research/$slug')({
  loader: async ({ params }) => {
    try {
      const res = await api.getPublicContentDetail(params.slug);
      if (!res?.item || !isVerificationVisible(res.item.verificationStatus)) {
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
    return buildRouteHead({
      title: item
        ? `${item.title} — Research`
        : 'Research Program — Dr. Madhavan Nair Rajeevan',
      description: item?.summary || 'Research program overview and related publications.',
      path: `/research/${params.slug}`,
      ogType: 'article',
    });
  },
  component: ResearchDetailRouteComponent,
});

function ResearchDetailRouteComponent() {
  const res = Route.useLoaderData();
  return <ResearchDetailPage item={res.item} related={res.related} />;
}
