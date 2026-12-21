import { createFileRoute } from '@tanstack/react-router';
import { buildRouteHead } from '../lib/seo';
import { CvPage } from '../pages/CvPage';

export const Route = createFileRoute('/cv')({
  head: () =>
    buildRouteHead({
      title: 'Curriculum Vitae — Dr. Madhavan Nair Rajeevan',
      description:
        'Full HTML Curriculum Vitae of Dr. Madhavan Nair Rajeevan: academic qualifications, positions held, awards, research contributions, Ph.D. supervision, books, and selected papers.',
      path: '/cv',
    }),
  component: CvPage,
});
