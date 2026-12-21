import { createFileRoute } from '@tanstack/react-router';
import { api } from '../lib/api';
import { buildRouteHead } from '../lib/seo';
import { filterPublicProfile } from '../lib/visibility';
import { ConnectPage, type ConnectTab } from '../pages/ConnectPage';

function asConnectTab(val: unknown): ConnectTab | undefined {
  if (val === 'meeting' || val === 'enquiry' || val === 'feedback') return val;
  return undefined;
}

export const Route = createFileRoute('/contact')({
  validateSearch: (search: Record<string, unknown>): { tab?: ConnectTab } => ({
    tab: asConnectTab(search.tab),
  }),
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
      title: 'Contact — Dr. Madhavan Nair Rajeevan',
      description:
        'Submit a general academic enquiry, feedback or question, or request a meeting time slot with the Office of Dr. Madhavan Nair Rajeevan.',
      path: '/contact',
    }),
  component: ContactRouteComponent,
});

function ContactRouteComponent() {
  const profile = Route.useLoaderData();
  const search = Route.useSearch();
  return <ConnectPage profile={profile} requestedTab={search.tab} />;
}
