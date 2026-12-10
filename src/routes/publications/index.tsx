import { createFileRoute } from '@tanstack/react-router';
import { api } from '../../lib/api';
import { buildRouteHead } from '../../lib/seo';
import { filterPublicItems } from '../../lib/visibility';
import {
  PublicationsListPage,
  type PublicationsSearchParams,
} from '../../pages/PublicationsPage';

const PAGE_SIZE = 10;

function asOptionalString(value: unknown): string | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed ? trimmed : undefined;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return undefined;
}

function asPositiveInt(value: unknown): number | undefined {
  const num = typeof value === 'number' ? value : Number(value);
  if (Number.isInteger(num) && num >= 1) return num;
  return undefined;
}

export const Route = createFileRoute('/publications/')({
  validateSearch: (search: Record<string, unknown>): PublicationsSearchParams => ({
    q: asOptionalString(search.q),
    year: asOptionalString(search.year),
    type: asOptionalString(search.type),
    topic: asOptionalString(search.topic),
    author: asOptionalString(search.author),
    page: asPositiveInt(search.page),
  }),
  loaderDeps: ({ search }) => ({
    q: search.q,
    year: search.year,
    type: search.type,
    topic: search.topic,
    author: search.author,
    page: search.page ?? 1,
  }),
  loader: async ({ deps }) => {
    const res = await api.getPublicContent({
      type: 'publication',
      q: deps.q,
      year: deps.year,
      publicationType: deps.type,
      topic: deps.topic,
      author: deps.author,
    });
    const visibleItems = filterPublicItems(res.items);
    const total = visibleItems.length;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const currentPage = Math.min(Math.max(1, deps.page), totalPages);
    const start = (currentPage - 1) * PAGE_SIZE;

    return {
      ...res,
      items: visibleItems.slice(start, start + PAGE_SIZE),
      total,
    };
  },
  head: () =>
    buildRouteHead({
      title: 'Publications Archive — Dr. Madhavan Nair Rajeevan',
      description:
        'Searchable academic archive of peer-reviewed journal papers, books, reports, and climate monographs by Dr. Madhavan Nair Rajeevan.',
      path: '/publications',
    }),
  component: PublicationsListRouteComponent,
});

function PublicationsListRouteComponent() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <PublicationsListPage
      initialData={data}
      search={search}
      onSearchChange={(next) => {
        void navigate({
          search: next,
          replace: true,
        });
      }}
    />
  );
}
