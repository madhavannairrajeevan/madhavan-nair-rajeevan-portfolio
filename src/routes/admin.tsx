import { createFileRoute } from '@tanstack/react-router';
import { lazy, Suspense, useState } from 'react';
import { buildRouteHead } from '../lib/seo';
import type { UserProfile } from '../shared/types';

const LazyAdminPortalPage = lazy(() =>
  import('../pages/AdminPortalPage').then((mod) => ({ default: mod.AdminPortalPage }))
);

export const Route = createFileRoute('/admin')({
  ssr: false,
  head: () =>
    buildRouteHead({
      title: 'Office CMS Portal — Dr. Madhavan Nair Rajeevan',
      description:
        'Protected administration dashboard for the Office of Dr. Madhavan Nair Rajeevan.',
      path: '/admin',
      robots: 'noindex, nofollow',
    }),
  component: AdminRouteComponent,
});

function AdminRouteComponent() {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUser, setAdminUser] = useState<UserProfile | null>(null);

  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#FBF9F4]">
          <div className="h-8 w-8 animate-spin border-2 border-[#0F5C5E] border-t-transparent rounded-full" />
        </div>
      }
    >
      <LazyAdminPortalPage
        token={adminToken}
        user={adminUser}
        onLogin={(nextToken, nextUser) => {
          setAdminToken(nextToken);
          setAdminUser(nextUser);
        }}
        onLogout={() => {
          setAdminToken(null);
          setAdminUser(null);
        }}
      />
    </Suspense>
  );
}
