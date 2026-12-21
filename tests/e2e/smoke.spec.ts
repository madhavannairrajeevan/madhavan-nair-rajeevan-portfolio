import { expect, test } from '@playwright/test';

const PUBLIC_ROUTES = [
  '/',
  '/about',
  '/publications',
  '/media',
  '/blog',
  '/articles',
  '/awards',
  '/resources',
  '/contact',
  '/privacy',
  '/sitemap',
];

const REDIRECT_CASES = [
  { from: '/research', expectedUrl: /\/publications/ },
  { from: '/talks', expectedUrl: /\/media\?tab=videos/ },
  { from: '/gallery', expectedUrl: /\/media\?tab=photos/ },
  { from: '/connect', expectedUrl: /\/contact/ },
  {
    from: '/blog/cloud-atlas-how-indian-monsoon-is-changing',
    expectedUrl: /\/articles\/cloud-atlas-how-indian-monsoon-is-changing/,
  },
];

const VERIFIED_PUB_SLUG = 'assessment-climate-change-indian-region-moes';
const VERIFIED_PUB_TITLE =
  'Assessment of Climate Change over the Indian Region: A Report of the Ministry of Earth Sciences';
const PENDING_PUB_SLUG = 'climate-services-framework-societal-resilience-india';
const PENDING_PUB_TITLE =
  'Climate Services Framework for Societal Resilience and Disaster Risk Reduction in South Asia';
const PENDING_RESEARCH_TITLE =
  'Operational Climate Services & Interdisciplinary STEM Governance';

test.describe('Public routes, redirects, SEO, and verification hygiene', () => {
  for (const route of PUBLIC_ROUTES) {
    test(`public route ${route} returns HTTP 200 and renders main content`, async ({ page }) => {
      const response = await page.goto(route, { waitUntil: 'networkidle' });
      expect(response?.status()).toBe(200);
      await expect(page.locator('main#main-content')).toBeVisible();
      await expect(page.locator('h1').first()).toBeVisible();
      await expect(page.getByRole('banner')).toContainText('Dr. M. N. Rajeevan');
    });
  }

  for (const item of REDIRECT_CASES) {
    test(`legacy route ${item.from} redirects cleanly`, async ({ page }) => {
      const response = await page.goto(item.from, { waitUntil: 'networkidle' });
      expect(response?.status()).toBe(200);
      expect(page.url()).toMatch(item.expectedUrl);
    });
  }

  test('Archive dropdown lists Articles & Essays first, followed by Awards and Resources, and highlights on all 3', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    const nav = page.getByRole('navigation', { name: 'Primary Navigation' });
    await expect(nav.getByRole('link', { name: 'Home' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'About' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Research & Publications' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Media' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Blog' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Resources' })).toHaveCount(0);

    const archiveBtn = nav.getByRole('button', { name: 'Archive' });
    await expect(archiveBtn).toBeVisible();
    await archiveBtn.click();

    const menu = nav.getByRole('menu');
    await expect(menu).toBeVisible();
    const items = menu.getByRole('menuitem');
    await expect(items).toHaveCount(3);
    await expect(items.nth(0)).toContainText('Articles & Press');
    await expect(items.nth(1)).toContainText('Awards & Recognition');
    await expect(items.nth(1)).toContainText('Science academy fellowships & honours');
    await expect(items.nth(2)).toContainText('Resources');
    await expect(items.nth(2)).toContainText('Presentations, reports, briefings & guides');

    await items.nth(0).click();
    await expect(page).toHaveURL(/\/articles$/);
    await expect(archiveBtn).toHaveClass(/text-\[#0F5C5E\]/);

    await archiveBtn.click();
    await nav.getByRole('menuitem', { name: /Awards & Recognition/ }).click();
    await expect(page).toHaveURL(/\/awards$/);
    await expect(archiveBtn).toHaveClass(/text-\[#0F5C5E\]/);

    await archiveBtn.click();
    await nav.getByRole('menuitem', { name: /Resources/ }).click();
    await expect(page).toHaveURL(/\/resources$/);
    await expect(archiveBtn).toHaveClass(/text-\[#0F5C5E\]/);
  });

  test('mobile menu supports Archive dropdown with Articles & Essays, Awards, and Resources', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Open navigation menu' }).click();

    const mobileNav = page.getByRole('navigation', { name: 'Mobile Navigation' });
    await expect(mobileNav).toBeVisible();
    await expect(mobileNav.getByRole('link', { name: 'Blog' })).toBeVisible();

    const mobileArchiveBtn = mobileNav.getByRole('button', { name: 'Archive' });
    await expect(mobileArchiveBtn).toBeVisible();
    await mobileArchiveBtn.click();
    await expect(mobileNav.getByRole('link', { name: /Articles & Press/ })).toBeVisible();
    await expect(mobileNav.getByRole('link', { name: /Awards & Recognition/ })).toBeVisible();
    await expect(mobileNav.getByRole('link', { name: /Resources/ })).toBeVisible();
  });

  test('research areas render as compact pill tags and type selector is in filter row on /publications', async ({
    page,
  }) => {
    await page.goto('/publications', { waitUntil: 'networkidle' });
    const areaGroup = page.getByRole('group', { name: 'Research areas' });
    await expect(areaGroup).toBeVisible();
    await expect(areaGroup.getByRole('button', { name: 'All' })).toBeVisible();
    await expect(areaGroup.getByRole('button', { name: 'Monsoon Variability & Prediction' })).toBeVisible();
    await expect(page.locator('#pub-type')).toBeVisible();
    await expect(page.locator('#pub-type')).toContainText('Papers');
    await expect(page.locator('#pub-type')).toContainText('Books');
    await expect(page.locator('body')).not.toContainText('published works');
  });

  test('articles appear on /articles and no longer appear on /publications', async ({ page }) => {
    await page.goto('/articles', { waitUntil: 'networkidle' });
    await expect(page.locator('body')).toContainText(
      'From Forecasts to Resilience: Confronting the Himalayan Flood Crisis'
    );

    await page.goto('/publications', { waitUntil: 'networkidle' });
    await expect(page.locator('body')).not.toContainText(
      'From Forecasts to Resilience: Confronting the Himalayan Flood Crisis'
    );
    await expect(page.getByRole('tab', { name: /Articles & Essays/ })).toHaveCount(0);
  });

  test('contact page supports Feedback & Questions tab via query param', async ({ page }) => {
    await page.goto('/contact?tab=feedback', { waitUntil: 'networkidle' });
    await expect(page.getByRole('tab', { name: 'Feedback & Questions' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    await expect(page.locator('#fb-type')).toBeVisible();
  });

  test('blog posts appear on /blog and no longer appear on /publications', async ({ page }) => {
    await page.goto('/blog', { waitUntil: 'networkidle' });
    await expect(page.locator('body')).toContainText('Resilience Through Predictions');

    await page.goto('/publications', { waitUntil: 'networkidle' });
    await expect(page.locator('body')).not.toContainText('Resilience Through Predictions');
  });

  test('unknown route returns real 404 and does not render HomePage', async ({ page }) => {
    const response = await page.goto('/nonexistent-route-smoke-test', {
      waitUntil: 'networkidle',
    });
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Awards & Recognition' })).toHaveCount(0);
  });

  test('/admin has noindex meta and starts with empty login email', async ({ page }) => {
    const response = await page.goto('/admin', { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);

    const robotsContent = await page.locator('meta[name="robots"]').getAttribute('content');
    expect(robotsContent).toContain('noindex');

    const emailInput = page.locator('#adm-email');
    await expect(emailInput).toBeVisible();
    await expect(emailInput).toHaveValue('');
  });

  test('view-source /publications/<slug> includes title, canonical, and ScholarlyArticle JSON-LD', async ({
    request,
    baseURL,
  }) => {
    const res = await request.get(`/publications/${VERIFIED_PUB_SLUG}`);
    expect(res.status()).toBe(200);
    const html = await res.text();

    expect(html).toContain(`<title>${VERIFIED_PUB_TITLE} — Research &amp; Publications</title>`);
    expect(html).toMatch(
      new RegExp(`<link[^>]*rel="canonical"[^>]*href="${baseURL}/publications/${VERIFIED_PUB_SLUG}"`)
    );
    expect(html).toContain('"@type":"Person"');
    expect(html).toContain('"@type":"ScholarlyArticle"');
    expect(html).toContain(VERIFIED_PUB_TITLE);
  });

  test('/sitemap.xml and /robots.txt resolve via Express and keep /admin disallowed', async ({
    request,
  }) => {
    const robotsRes = await request.get('/robots.txt');
    expect(robotsRes.status()).toBe(200);
    const robotsText = await robotsRes.text();
    expect(robotsText).toContain('Disallow: /admin');
    expect(robotsText).toContain('Disallow: /api/');

    const sitemapRes = await request.get('/sitemap.xml');
    expect(sitemapRes.status()).toBe(200);
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).toContain('<urlset');
    expect(sitemapXml).not.toContain('/admin');
    expect(sitemapXml).not.toContain('draft');
  });

  test('pending_office_review items are hidden on public pages and direct detail routes', async ({
    page,
    request,
  }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    const homeBody = await page.locator('body').innerText();
    expect(homeBody).not.toContain(PENDING_PUB_TITLE);
    expect(homeBody).not.toContain(PENDING_RESEARCH_TITLE);

    await page.goto('/publications', { waitUntil: 'networkidle' });
    const pubsBody = await page.locator('body').innerText();
    expect(pubsBody).toContain(VERIFIED_PUB_TITLE);
    expect(pubsBody).not.toContain(PENDING_PUB_TITLE);

    await page.goto('/research', { waitUntil: 'networkidle' });
    const researchBody = await page.locator('body').innerText();
    expect(researchBody).not.toContain(PENDING_RESEARCH_TITLE);

    const hiddenDetailRes = await request.get(`/publications/${PENDING_PUB_SLUG}`);
    expect(hiddenDetailRes.status()).toBe(404);
  });
});
