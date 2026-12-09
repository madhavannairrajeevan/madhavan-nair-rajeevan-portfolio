import { useState } from 'react';
import { RouterProvider, useRouter } from './lib/router';
import { PublicLayout } from './components/PublicLayout';
import { HomePage } from './pages/HomePage';
import { AboutPage } from './pages/AboutPage';
import { ResearchDetailPage, ResearchListPage } from './pages/ResearchPage';
import { PublicationDetailPage, PublicationsListPage } from './pages/PublicationsPage';
import { ArticleDetailPage, ArticlesListPage } from './pages/ArticlesPage';
import { MediaDetailPage, MediaListPage } from './pages/MediaPage';
import { AwardsPage, ResourcesPage, TalksEventsPage } from './pages/ArchiveModulesPage';
import { GalleryPage } from './pages/GalleryPage';
import { PrivacyNoticePage, SitemapPage } from './pages/LegalPages';
import { ConnectPage } from './pages/ConnectPage';
import { AdminPortalPage } from './pages/AdminPortalPage';
import type { UserProfile } from './shared/types';

function AppRoutes() {
  const { pathname } = useRouter();
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUser, setAdminUser] = useState<UserProfile | null>(null);

  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return (
      <AdminPortalPage
        token={adminToken}
        user={adminUser}
        onLogin={(t, u) => {
          setAdminToken(t);
          setAdminUser(u);
        }}
        onLogout={() => {
          setAdminToken(null);
          setAdminUser(null);
        }}
      />
    );
  }

  let page: React.ReactNode;

  if (pathname === '/' || pathname === '') {
    page = <HomePage />;
  } else if (pathname === '/about') {
    page = <AboutPage />;
  } else if (pathname === '/research') {
    page = <ResearchListPage />;
  } else if (pathname.startsWith('/research/')) {
    page = <ResearchDetailPage slug={decodeURIComponent(pathname.slice('/research/'.length))} />;
  } else if (pathname === '/publications') {
    page = <PublicationsListPage />;
  } else if (pathname.startsWith('/publications/')) {
    page = (
      <PublicationDetailPage slug={decodeURIComponent(pathname.slice('/publications/'.length))} />
    );
  } else if (pathname === '/articles') {
    page = <ArticlesListPage />;
  } else if (pathname.startsWith('/articles/')) {
    page = <ArticleDetailPage slug={decodeURIComponent(pathname.slice('/articles/'.length))} />;
  } else if (pathname === '/media') {
    page = <MediaListPage />;
  } else if (pathname.startsWith('/media/')) {
    page = <MediaDetailPage slug={decodeURIComponent(pathname.slice('/media/'.length))} />;
  } else if (pathname === '/talks') {
    page = <TalksEventsPage />;
  } else if (pathname === '/awards') {
    page = <AwardsPage />;
  } else if (pathname === '/resources') {
    page = <ResourcesPage />;
  } else if (pathname === '/gallery') {
    page = <GalleryPage />;
  } else if (pathname === '/privacy') {
    page = <PrivacyNoticePage />;
  } else if (pathname === '/sitemap') {
    page = <SitemapPage />;
  } else if (pathname === '/connect') {
    page = <ConnectPage />;
  } else {
    page = <HomePage />;
  }

  return <PublicLayout>{page}</PublicLayout>;
}

export default function App() {
  return (
    <RouterProvider>
      <AppRoutes />
    </RouterProvider>
  );
}
