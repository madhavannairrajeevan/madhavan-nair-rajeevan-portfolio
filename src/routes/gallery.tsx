import { createFileRoute } from '@tanstack/react-router';
import { api } from '../lib/api';
import { buildRouteHead } from '../lib/seo';
import { filterPublicItems } from '../lib/visibility';
import { GalleryPage } from '../pages/GalleryPage';

export const Route = createFileRoute('/gallery')({
  loader: async () => {
    const res = await api.getPublicContent({ type: 'gallery' });
    return filterPublicItems(res.items);
  },
  head: () =>
    buildRouteHead({
      title: 'Photo Gallery — Dr. Madhavan Nair Rajeevan',
      description:
        'Curated archival photography featuring institutional portraits, academic forums, monsoon atmospheric research, Doppler radar observations, and ocean science.',
      path: '/gallery',
    }),
  component: GalleryRouteComponent,
});

function GalleryRouteComponent() {
  const items = Route.useLoaderData();
  return <GalleryPage initialItems={items} />;
}
