import { createFileRoute } from '@tanstack/react-router';
import { api } from '../lib/api';
import { buildRouteHead } from '../lib/seo';
import { filterPublicProfile } from '../lib/visibility';
import { ConnectPage } from '../pages/ConnectPage';

export const Route = createFileRoute('/connect')({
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
      title: 'Connect & Request a Time Slot — Dr. Madhavan Nair Rajeevan',
      description:
        'Submit a general academic enquiry or request a meeting time slot with the Office of Dr. Madhavan Nair Rajeevan.',
      path: '/connect',
    }),
  component: ConnectRouteComponent,
});

function ConnectRouteComponent() {
  const profile = Route.useLoaderData();
  return <ConnectPage profile={profile} />;
}
