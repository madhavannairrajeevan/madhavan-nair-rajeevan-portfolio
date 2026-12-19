import { createFileRoute } from '@tanstack/react-router';
import { api } from '../../lib/api';
import { buildRouteHead } from '../../lib/seo';
import { filterPublicItems } from '../../lib/visibility';
import { BlogListPage } from '../../pages/BlogPage';

export const Route = createFileRoute('/blog/')({
  loader: async () => {
    const res = await api.getPublicContent({ type: 'blog', limit: 100 });
    return filterPublicItems(res.items);
  },
  head: () =>
    buildRouteHead({
      title: 'Blog — Dr. Madhavan Nair Rajeevan',
      description:
        'Perspectives, dispatches, and reflections on monsoon dynamics, climate science, and higher education by Dr. Madhavan Nair Rajeevan.',
      path: '/blog',
    }),
  component: BlogRouteComponent,
});

function BlogRouteComponent() {
  const items = Route.useLoaderData();
  return <BlogListPage initialItems={items} />;
}
