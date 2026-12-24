import { createFileRoute } from '@tanstack/react-router';
import { api } from '../lib/api';
import { buildRouteHead } from '../lib/seo';
import { filterPublicProfile } from '../lib/visibility';
import { AboutPage } from '../pages/AboutPage';

export const Route = createFileRoute('/about')({
  loader: async () => {
    try {
      const res = await api.getPublicProfile();
      return filterPublicProfile(res.profile);
    } catch {
      return undefined;
    }
  },
  head: () =>
    buildRouteHead({
      title: 'About & Biography — Dr. Madhavan Nair Rajeevan',
      description:
        'Academic biography, educational background, career chronology, and institutional leadership of Dr. Madhavan Nair Rajeevan.',
      path: '/about',
    }),
  component: AboutRouteComponent,
});

function AboutRouteComponent() {
  const profile = Route.useLoaderData();
  return <AboutPage initialProfile={profile} />;
}
