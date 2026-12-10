import { createFileRoute } from '@tanstack/react-router';
import { api } from '../../lib/api';
import { buildRouteHead } from '../../lib/seo';
import { filterPublicItems } from '../../lib/visibility';
import { ArticlesListPage } from '../../pages/ArticlesPage';

export const Route = createFileRoute('/articles/')({
  loader: async () => {
    const res = await api.getPublicContent({ type: 'article' });
    return filterPublicItems(res.items);
  },
  head: () =>
    buildRouteHead({
      title: 'Articles & Essays — Dr. Madhavan Nair Rajeevan',
      description:
        'Opinion pieces, climate policy commentary, technical essays, and higher education reflections by Dr. Madhavan Nair Rajeevan.',
      path: '/articles',
    }),
  component: ArticlesListRouteComponent,
});

function ArticlesListRouteComponent() {
  const items = Route.useLoaderData();
  return <ArticlesListPage initialItems={items} />;
}
