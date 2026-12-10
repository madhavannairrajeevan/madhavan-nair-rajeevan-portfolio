import { createFileRoute } from '@tanstack/react-router';
import { buildRouteHead } from '../lib/seo';
import { ConnectPage } from '../pages/ConnectPage';

export const Route = createFileRoute('/connect')({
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
  return <ConnectPage />;
}
