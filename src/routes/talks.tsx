import { createFileRoute } from '@tanstack/react-router';
import { api } from '../lib/api';
import { buildRouteHead } from '../lib/seo';
import { filterPublicItems } from '../lib/visibility';
import { TalksEventsPage } from '../pages/ArchiveModulesPage';

export const Route = createFileRoute('/talks')({
  loader: async () => {
    const res = await api.getPublicContent({ type: 'talk_event' });
    return filterPublicItems(res.items);
  },
  head: ({ loaderData }) => {
    const items = loaderData ?? [];
    const events = items
      .filter((item) => item.talkEvent)
      .map((item) => ({
        '@type': 'Event',
        name: item.title,
        description: item.summary,
        startDate: item.talkEvent?.eventDate,
        location: item.talkEvent?.venue
          ? { '@type': 'Place', name: item.talkEvent.venue }
          : undefined,
        performer: { '@type': 'Person', name: 'Dr. Madhavan Nair Rajeevan' },
        organizer: item.talkEvent?.eventName
          ? { '@type': 'Organization', name: item.talkEvent.eventName }
          : undefined,
        ...(item.talkEvent?.externalUrl ? { url: item.talkEvent.externalUrl } : {}),
      }));

    const jsonLd =
      events.length > 0
        ? {
            '@context': 'https://schema.org',
            '@graph': events,
          }
        : null;

    return buildRouteHead({
      title: 'Talks & Events — Dr. Madhavan Nair Rajeevan',
      description:
        'Keynote addresses, international panels, institutional convocations, and scientific workshops featuring Dr. Madhavan Nair Rajeevan.',
      path: '/talks',
      jsonLd,
    });
  },
  component: TalksRouteComponent,
});

function TalksRouteComponent() {
  const items = Route.useLoaderData();
  return <TalksEventsPage initialItems={items} />;
}
