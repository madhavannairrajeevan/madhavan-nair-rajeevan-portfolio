import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/gallery')({
  beforeLoad: () => {
    throw redirect({ to: '/media', search: { tab: 'photos' }, statusCode: 301 });
  },
});
