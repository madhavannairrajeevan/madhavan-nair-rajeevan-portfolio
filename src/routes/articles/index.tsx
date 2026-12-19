import { createFileRoute } from '@tanstack/react-router';
import { api } from '../../lib/api';
import { buildRouteHead } from '../../lib/seo';
import { filterPublicItems } from '../../lib/visibility';
import { ArticlesListPage } from '../../pages/ArticlesPage';

export const Route = createFileRoute('/articles/')({
  loader: async () => {
    const res = await api.getPublicContent({ type: 'article', limit: 100 });
    return filterPublicItems(res.items);
  },
  head: () =>
    buildRouteHead({
      title: 'Articles & Essays — Dr. Madhavan Nair Rajeevan',
      description:
        'Long-form reflections, commentary, and essays on climate science, monsoon resilience, and higher education by Dr. Madhavan Nair Rajeevan.',
      path: '/articles',
    }),
  component: ArticlesRouteComponent,
});

function ArticlesRouteComponent() {
  const items = Route.useLoaderData();
  return <ArticlesListPage initialItems={items} />;
}
