import { createFileRoute, redirect } from '@tanstack/react-router';
import { api } from '../../lib/api';
import { buildRouteHead } from '../../lib/seo';
import { filterPublicItems } from '../../lib/visibility';
import { MediaListPage, type MediaTab } from '../../pages/MediaPage';

function asMediaTab(val: unknown): MediaTab | undefined {
  if (val === 'videos' || val === 'photos') return val;
  return undefined;
}

export const Route = createFileRoute('/media/')({
  validateSearch: (search: Record<string, unknown>): { tab?: MediaTab | 'press' } => ({
    tab: search.tab === 'press' ? 'press' : asMediaTab(search.tab),
  }),
  loader: async ({ location }) => {
    const sp = new URLSearchParams(location.searchStr);
    if (sp.get('tab') === 'press') {
      throw redirect({ to: '/articles', statusCode: 301 });
    }
    try {
      const [mediaRes, talksRes, galleryRes] = await Promise.all([
        api.getPublicContent({ type: 'media', limit: 200 }),
        api.getPublicContent({ type: 'talk_event', limit: 100 }),
        api.getPublicContent({ type: 'gallery', limit: 200 }),
      ]);
      return {
        media: filterPublicItems(mediaRes.items),
        talks: filterPublicItems(talksRes.items),
        gallery: filterPublicItems(galleryRes.items),
      };
    } catch {
      return { media: [], talks: [], gallery: [] };
    }
  },
  head: () =>
    buildRouteHead({
      title: 'Media — Dr. Madhavan Nair Rajeevan',
      description:
        'Lectures, talks & events, video interviews, and institutional photo archive grouped by event featuring Dr. Madhavan Nair Rajeevan.',
      path: '/media',
    }),
  component: MediaListRouteComponent,
});

function MediaListRouteComponent() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <MediaListPage
      initialMedia={data.media}
      initialTalks={data.talks}
      initialGallery={data.gallery}
      requestedTab={search.tab === 'press' ? 'videos' : search.tab}
      onTabChange={(nextTab) => {
        void navigate({
          search: { tab: nextTab },
          replace: true,
        });
      }}
    />
  );
}
