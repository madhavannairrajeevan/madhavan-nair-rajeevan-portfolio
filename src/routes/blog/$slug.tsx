import { createFileRoute, notFound, redirect } from '@tanstack/react-router';
import { ApiError, api } from '../../lib/api';
import { buildRouteHead } from '../../lib/seo';
import { filterPublicItems, isVerificationVisible } from '../../lib/visibility';
import { BlogDetailPage } from '../../pages/BlogPage';

export const Route = createFileRoute('/blog/$slug')({
  loader: async ({ params }) => {
    let res: Awaited<ReturnType<typeof api.getPublicContentDetail>> | null = null;
    try {
      res = await api.getPublicContentDetail(params.slug);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        throw notFound();
      }
      throw err;
    }

    if (!res?.item || !isVerificationVisible(res.item.verificationStatus)) {
      throw notFound();
    }
    if (res.item.contentType === 'article' || res.item.media?.mediaType === 'Press') {
      throw redirect({
        to: '/articles/$slug',
        params: { slug: res.item.slug },
        statusCode: 301,
      });
    }
    if (res.item.contentType === 'media' || res.item.contentType === 'talk_event') {
      throw redirect({
        to: '/media/$slug',
        params: { slug: res.item.slug },
        statusCode: 301,
      });
    }
    if (res.item.contentType !== 'blog') {
      throw notFound();
    }
    return {
      item: res.item,
      related: filterPublicItems(res.related),
    };
  },
  head: ({ loaderData, params }) => {
    const item = loaderData?.item;
    const jsonLd = item
      ? {
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: item.title,
          author: { '@type': 'Person', name: 'Dr. Madhavan Nair Rajeevan' },
          datePublished: item.publishedAt || item.createdAt,
          description: item.summary,
        }
      : null;

    return buildRouteHead({
      title: item ? `${item.title} — Blog` : 'Blog — Dr. Madhavan Nair Rajeevan',
      description: item?.summary || 'Blog post by Dr. Madhavan Nair Rajeevan.',
      path: `/blog/${params.slug}`,
      ogType: 'article',
      jsonLd,
    });
  },
  component: BlogDetailRouteComponent,
});

function BlogDetailRouteComponent() {
  const res = Route.useLoaderData();
  return <BlogDetailPage item={res.item} related={res.related} />;
}
