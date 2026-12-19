import { createFileRoute, redirect } from '@tanstack/react-router';
import { api } from '../../lib/api';

export const Route = createFileRoute('/research/$slug')({
  loader: async ({ params }) => {
    let area: string | undefined;
    try {
      const res = await api.getPublicContentDetail(params.slug);
      area = res?.item?.research?.researchArea || res?.item?.researchArea;
    } catch {
      area = undefined;
    }
    throw redirect({
      to: '/publications',
      search: area ? { topic: area } : {},
      statusCode: 301,
    });
  },
});
