import { createFileRoute } from '@tanstack/react-router';
import { api } from '../../lib/api';
import { buildRouteHead } from '../../lib/seo';
import { filterPublicItems } from '../../lib/visibility';
import { ArticlesListPage } from '../../pages/ArticlesPage';

export const Route = createFileRoute('/articles/')({
  loader: async () => {
    try {
      const res = await api.getPublicContent({ type: 'article', limit: 200 });
      return filterPublicItems(res.items);
    } catch {
      return [];
    }
  },
  head: () =>
    buildRouteHead({
      title: 'Articles & Press — Dr. Madhavan Nair Rajeevan',
      description:
        'Published articles, opinion pieces, editorials, and media interviews by Dr. Madhavan Nair Rajeevan.',
      path: '/articles',
    }),
  component: ArticlesRouteComponent,
});

function ArticlesRouteComponent() {
  const items = Route.useLoaderData();
  return <ArticlesListPage initialItems={items} />;
}
