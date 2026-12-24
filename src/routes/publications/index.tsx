import { createFileRoute } from '@tanstack/react-router';
import { api } from '../../lib/api';
import { buildRouteHead } from '../../lib/seo';
import { filterPublicItems } from '../../lib/visibility';
import {
  PublicationsListPage,
  classifyWritingTab,
  resolveItemResearchArea,
  type PublicationsSearchParams,
  type ResearchPublicationsData,
  type ResearchSection,
  type WritingTab,
} from '../../pages/PublicationsPage';
import type { ContentItem } from '../../shared/types';

const PAGE_SIZE = 20;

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

function asWritingTab(value: unknown): WritingTab | undefined {
  if (value === 'papers' || value === 'books' || value === 'all') {
    return value;
  }
  return undefined;
}

function asResearchSection(value: unknown): ResearchSection | undefined {
  if (value === 'programs' || value === 'publications') {
    return value;
  }
  return undefined;
}

function getItemYear(item: ContentItem): number {
  return (
    item.publication?.publicationYear ||
    Number((item.publishedAt || item.createdAt).slice(0, 4)) ||
    0
  );
}

export const Route = createFileRoute('/publications/')({
  validateSearch: (search: Record<string, unknown>): PublicationsSearchParams => ({
    section: asResearchSection(search.section),
    tab: asWritingTab(search.tab),
    q: asOptionalString(search.q),
    year: asOptionalString(search.year),
    topic: asOptionalString(search.topic),
    author: asOptionalString(search.author),
    page: asPositiveInt(search.page),
  }),
  loaderDeps: ({ search }) => ({
    tab: search.tab,
    q: search.q,
    year: search.year,
    topic: search.topic,
    author: search.author,
    page: search.page ?? 1,
  }),
  loader: async ({ deps }): Promise<ResearchPublicationsData> => {
    let researchRes: Awaited<ReturnType<typeof api.getPublicContent>>;
    let pubRes: Awaited<ReturnType<typeof api.getPublicContent>>;
    try {
      [researchRes, pubRes] = await Promise.all([
        api.getPublicContent({ type: 'research', limit: 50 }),
        api.getPublicContent({ type: 'publication', limit: 500 }),
      ]);
    } catch {
      return {
        items: [],
        total: 0,
        researchItems: [],
        researchAreas: [],
        tabCounts: { all: 0, papers: 0, books: 0 },
        years: [],
      };
    }

    const visibleResearch = filterPublicItems(researchRes.items);
    const allWritings = filterPublicItems(pubRes.items).sort((a, b) => {
      const yDiff = getItemYear(b) - getItemYear(a);
      if (yDiff !== 0) return yDiff;
      return (b.publishedAt || b.createdAt).localeCompare(a.publishedAt || a.createdAt);
    });

    const applyFacetFilters = (item: ContentItem): boolean => {
      if (deps.topic) {
        const area = resolveItemResearchArea(item).toLowerCase();
        const tLower = deps.topic.toLowerCase();
        if (area !== tLower && !item.tags.some((t) => t.toLowerCase() === tLower)) {
          return false;
        }
      }
      if (deps.year) {
        const yNum = Number(deps.year);
        if (!Number.isNaN(yNum) && getItemYear(item) !== yNum) {
          return false;
        }
      }
      if (deps.author) {
        const aLower = deps.author.toLowerCase();
        const authors = item.publication?.authors.map((a) => a.authorName.toLowerCase()) ?? [];
        if (!authors.some((a) => a.includes(aLower))) {
          return false;
        }
      }
      if (deps.q) {
        const qLower = deps.q.toLowerCase();
        const haystack = [
          item.title,
          item.summary,
          item.body,
          item.tags.join(' '),
          resolveItemResearchArea(item),
          item.publication?.journalOrSource,
          item.publication?.doi,
          item.publication?.abstract,
          item.publication?.authors.map((a) => a.authorName).join(' '),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(qLower)) return false;
      }
      return true;
    };

    const facetedItems = allWritings.filter(applyFacetFilters);

    const tabCounts = {
      all: facetedItems.length,
      papers: facetedItems.filter((i) => classifyWritingTab(i) === 'papers').length,
      books: facetedItems.filter((i) => classifyWritingTab(i) === 'books').length,
    };

    const tabFiltered =
      deps.tab && deps.tab !== 'all'
        ? facetedItems.filter((i) => classifyWritingTab(i) === deps.tab)
        : facetedItems;

    const summaryByArea = new Map<string, string>();
    for (const r of visibleResearch) {
      const a = r.research?.researchArea?.trim();
      if (a) summaryByArea.set(a, r.summary);
    }
    const areaCounts = new Map<string, number>();
    for (const item of allWritings) {
      const area = resolveItemResearchArea(item);
      if (area) areaCounts.set(area, (areaCounts.get(area) || 0) + 1);
    }
    const researchAreas = Array.from(areaCounts.entries())
      .filter(([, count]) => count > 0)
      .map(([area, count]) => ({
        area,
        summary: summaryByArea.get(area) || `${count} published works`,
        count,
      }));

    const tabYearSource =
      deps.tab && deps.tab !== 'all'
        ? allWritings.filter((i) => classifyWritingTab(i) === deps.tab)
        : allWritings;

    const years = Array.from(new Set(tabYearSource.map(getItemYear).filter((y) => y > 0))).sort(
      (a, b) => b - a
    );

    const total = tabFiltered.length;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const currentPage = Math.min(Math.max(1, deps.page), totalPages);
    const start = (currentPage - 1) * PAGE_SIZE;

    return {
      items: tabFiltered.slice(start, start + PAGE_SIZE),
      total,
      researchItems: visibleResearch,
      researchAreas,
      tabCounts,
      years,
    };
  },
  head: () =>
    buildRouteHead({
      title: 'Research & Publications — Dr. Madhavan Nair Rajeevan',
      description:
        'Research areas, peer-reviewed journal papers, and edited books by Dr. Madhavan Nair Rajeevan.',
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
