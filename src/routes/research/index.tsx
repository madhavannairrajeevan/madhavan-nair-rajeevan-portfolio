import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/research/')({
  beforeLoad: () => {
    throw redirect({ to: '/publications', search: { section: 'programs' }, statusCode: 301 });
  },
});
