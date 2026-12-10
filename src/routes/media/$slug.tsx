import { createFileRoute, notFound } from '@tanstack/react-router';
import { ApiError, api } from '../../lib/api';
import { buildRouteHead } from '../../lib/seo';
import { isVerificationVisible } from '../../lib/visibility';
import { MediaDetailPage } from '../../pages/MediaPage';

export const Route = createFileRoute('/media/$slug')({
  loader: async ({ params }) => {
    try {
      const res = await api.getPublicContentDetail(params.slug);
      if (
        !res?.item ||
        !res.item.media ||
        !isVerificationVisible(res.item.verificationStatus)
      ) {
        throw notFound();
      }
      return res;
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
      title: item ? `${item.title} — Media` : 'Media — Dr. Madhavan Nair Rajeevan',
      description: item?.summary || 'Lecture, interview, or podcast appearance.',
      path: `/media/${params.slug}`,
      ogType: 'article',
    });
  },
  component: MediaDetailRouteComponent,
});

function MediaDetailRouteComponent() {
  const res = Route.useLoaderData();
  return <MediaDetailPage item={res.item} />;
}
