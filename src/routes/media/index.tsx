import { createFileRoute } from '@tanstack/react-router';
import { api } from '../../lib/api';
import { buildRouteHead } from '../../lib/seo';
import { filterPublicItems } from '../../lib/visibility';
import { MediaListPage } from '../../pages/MediaPage';

export const Route = createFileRoute('/media/')({
  loader: async () => {
    const res = await api.getPublicContent({ type: 'media' });
    return filterPublicItems(res.items);
  },
  head: () =>
    buildRouteHead({
      title: 'Media, Lectures & Podcasts — Dr. Madhavan Nair Rajeevan',
      description:
        'Recorded lectures, science policy interviews, webinars, and podcasts featuring Dr. Madhavan Nair Rajeevan.',
      path: '/media',
    }),
  component: MediaListRouteComponent,
});

function MediaListRouteComponent() {
  const items = Route.useLoaderData();
  return <MediaListPage initialItems={items} />;
}
