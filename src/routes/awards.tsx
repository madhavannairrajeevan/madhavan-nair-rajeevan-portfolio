import { createFileRoute } from '@tanstack/react-router';
import { api } from '../lib/api';
import { buildRouteHead } from '../lib/seo';
import { filterPublicItems } from '../lib/visibility';
import { AwardsPage } from '../pages/ArchiveModulesPage';

export const Route = createFileRoute('/awards')({
  loader: async () => {
    try {
      const res = await api.getPublicContent({ type: 'award' });
      return filterPublicItems(res.items);
    } catch {
      return [];
    }
  },
  head: () =>
    buildRouteHead({
      title: 'Awards & Recognition — Dr. Madhavan Nair Rajeevan',
      description:
        'Science academy fellowships, national medals, and international recognitions awarded to Dr. Madhavan Nair Rajeevan.',
      path: '/awards',
    }),
  component: AwardsRouteComponent,
});

function AwardsRouteComponent() {
  const items = Route.useLoaderData();
  return <AwardsPage initialItems={items} />;
}
