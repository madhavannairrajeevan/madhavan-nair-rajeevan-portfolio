import { createFileRoute } from '@tanstack/react-router';
import { buildRouteHead } from '../lib/seo';
import { PrivacyNoticePage } from '../pages/LegalPages';

export const Route = createFileRoute('/privacy')({
  head: () =>
    buildRouteHead({
      title: 'Privacy Notice — Dr. Madhavan Nair Rajeevan',
      description:
        'Privacy and data handling notice for the academic portfolio and Office of Dr. Madhavan Nair Rajeevan.',
      path: '/privacy',
    }),
  component: PrivacyRouteComponent,
});

function PrivacyRouteComponent() {
  return <PrivacyNoticePage />;
}
