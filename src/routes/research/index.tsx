import { createFileRoute } from '@tanstack/react-router';
import { api } from '../../lib/api';
import { buildRouteHead } from '../../lib/seo';
import { filterPublicItems } from '../../lib/visibility';
import { ResearchListPage } from '../../pages/ResearchPage';

export const Route = createFileRoute('/research/')({
  loader: async () => {
    const res = await api.getPublicContent({ type: 'research' });
    return {
      ...res,
      items: filterPublicItems(res.items),
    };
  },
  head: () =>
    buildRouteHead({
      title: 'Research Programs — Dr. Madhavan Nair Rajeevan',
      description:
        'Explore research themes in Indian summer monsoon dynamics, high-resolution climate datasets, extreme rainfall, deep ocean science, and climate services.',
      path: '/research',
    }),
  component: ResearchListRouteComponent,
});

function ResearchListRouteComponent() {
  const res = Route.useLoaderData();
  return (
    <ResearchListPage
      initialItems={res.items}
      initialAreas={res.facets.researchAreas}
    />
  );
}
