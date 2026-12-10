import { createFileRoute } from '@tanstack/react-router';
import { api } from '../lib/api';
import { buildRouteHead } from '../lib/seo';
import { filterPublicItems } from '../lib/visibility';
import { ResourcesPage } from '../pages/ArchiveModulesPage';

export const Route = createFileRoute('/resources')({
  loader: async () => {
    const res = await api.getPublicContent({ type: 'resource' });
    return filterPublicItems(res.items);
  },
  head: () =>
    buildRouteHead({
      title: 'Approved Resources — Dr. Madhavan Nair Rajeevan',
      description:
        'Publicly approved climate reports, reading guides, and institutional reference documents from the portfolio of Dr. Madhavan Nair Rajeevan.',
      path: '/resources',
    }),
  component: ResourcesRouteComponent,
});

function ResourcesRouteComponent() {
  const items = Route.useLoaderData();
  return <ResourcesPage initialItems={items} />;
}
