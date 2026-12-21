import { createFileRoute, notFound, redirect } from '@tanstack/react-router';
import { ApiError, api } from '../../lib/api';
import { buildRouteHead } from '../../lib/seo';
import { isVerificationVisible } from '../../lib/visibility';
import { MediaDetailPage } from '../../pages/MediaPage';

export const Route = createFileRoute('/media/$slug')({
  loader: async ({ params }) => {
    try {
      const res = await api.getPublicContentDetail(params.slug);
      if (!res?.item || !isVerificationVisible(res.item.verificationStatus)) {
        throw notFound();
      }
      if (res.item.contentType === 'article' || res.item.media?.mediaType === 'Press') {
        throw redirect({
          to: '/articles/$slug',
          params: { slug: res.item.slug },
          statusCode: 301,
        });
      }
      if (!res.item.media && !res.item.talkEvent) {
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
    const isPress = item?.media?.mediaType === 'Press' || Boolean(item?.pressOutlet);
    const jsonLd = item?.talkEvent
      ? {
          '@context': 'https://schema.org',
          '@type': 'Event',
          name: item.title,
          startDate: item.talkEvent.eventDate,
          location: { '@type': 'Place', name: item.talkEvent.venue },
          performer: { '@type': 'Person', name: 'Dr. Madhavan Nair Rajeevan' },
          description: item.summary,
        }
      : isPress && item
        ? {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: item.title,
            datePublished: item.media?.recordedDate || item.publishedAt || item.createdAt,
            description: item.summary,
          }
        : null;

    return buildRouteHead({
      title: item ? `${item.title} — Media` : 'Media — Dr. Madhavan Nair Rajeevan',
      description: item?.summary || 'Lecture, interview, event, or press appearance.',
      path: `/media/${params.slug}`,
      ogType: 'article',
      jsonLd,
    });
  },
  component: MediaDetailRouteComponent,
});

function MediaDetailRouteComponent() {
  const res = Route.useLoaderData();
  return <MediaDetailPage item={res.item} />;
}
