import { createFileRoute } from '@tanstack/react-router';
import { api } from '../lib/api';
import { buildRouteHead } from '../lib/seo';
import { filterPublicOverview } from '../lib/visibility';
import { HomePage } from '../pages/HomePage';

export const Route = createFileRoute('/')({
  loader: async () => filterPublicOverview(await api.getPublicOverview()),
  head: () =>
    buildRouteHead({
      title: 'Dr. Madhavan Nair Rajeevan — Academic & Professional Portfolio',
      description:
        'Official academic and professional portfolio of Dr. Madhavan Nair Rajeevan — climate research, peer-reviewed publications, lectures, and office enquiries.',
      path: '/',
    }),
  component: HomeRouteComponent,
});

function HomeRouteComponent() {
  const data = Route.useLoaderData();
  return <HomePage initialData={data} />;
}
