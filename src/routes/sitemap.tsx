import { createFileRoute } from '@tanstack/react-router';
import { api } from '../lib/api';
import { buildRouteHead } from '../lib/seo';
import { filterPublicItems } from '../lib/visibility';
import { SitemapPage } from '../pages/LegalPages';

export const Route = createFileRoute('/sitemap')({
  loader: async () => {
    try {
      const [resR, resP] = await Promise.all([
        api.getPublicContent({ type: 'research' }),
        api.getPublicContent({ type: 'publication', limit: 500 }),
      ]);
      return {
        research: filterPublicItems(resR.items),
        publications: filterPublicItems(resP.items),
      };
    } catch {
      return { research: [], publications: [] };
    }
  },
  head: () =>
    buildRouteHead({
      title: 'Sitemap — Dr. Madhavan Nair Rajeevan',
      description:
        'Complete directory of public sections, research programmes, and published academic works on the portfolio of Dr. Madhavan Nair Rajeevan.',
      path: '/sitemap',
    }),
  component: SitemapRouteComponent,
});

function SitemapRouteComponent() {
  const { research, publications } = Route.useLoaderData();
  return <SitemapPage initialResearch={research} initialPublications={publications} />;
}
