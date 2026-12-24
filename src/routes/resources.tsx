import { createFileRoute } from '@tanstack/react-router';
import { api } from '../lib/api';
import { buildRouteHead } from '../lib/seo';
import { filterPublicItems } from '../lib/visibility';
import { ResourcesPage } from '../pages/ArchiveModulesPage';

export const Route = createFileRoute('/resources')({
  loader: async () => {
    try {
      const res = await api.getPublicContent({ type: 'resource', limit: 200 });
      return filterPublicItems(res.items);
    } catch {
      return [];
    }
  },
  head: () =>
    buildRouteHead({
      title: 'Resources — Dr. Madhavan Nair Rajeevan',
      description:
        'Downloadable presentations, climate reports, briefings, and reference guides from the portfolio of Dr. Madhavan Nair Rajeevan.',
      path: '/resources',
    }),
  component: ResourcesRouteComponent,
});

function ResourcesRouteComponent() {
  const items = Route.useLoaderData();
  return <ResourcesPage initialItems={items} />;
}
