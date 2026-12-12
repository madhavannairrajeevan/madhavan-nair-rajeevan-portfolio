import { expect, test } from '@playwright/test';

const PUBLIC_ROUTES = [
  '/',
  '/about',
  '/research',
  '/publications',
  '/blog',
  '/articles',
  '/media',
  '/talks',
  '/awards',
  '/resources',
  '/gallery',
  '/connect',
  '/privacy',
  '/sitemap',
];

const VERIFIED_PUB_SLUG = 'assessment-climate-change-indian-region-moes';
const VERIFIED_PUB_TITLE =
  'Assessment of Climate Change over the Indian Region: A Report of the Ministry of Earth Sciences';
const PENDING_PUB_SLUG = 'climate-services-framework-societal-resilience-india';
const PENDING_PUB_TITLE =
  'Climate Services Framework for Societal Resilience and Disaster Risk Reduction in South Asia';
const PENDING_RESEARCH_TITLE =
  'Operational Climate Services & Interdisciplinary STEM Governance';

test.describe('Public routes, SEO, and verification hygiene', () => {
  for (const route of PUBLIC_ROUTES) {
    test(`public route ${route} returns HTTP 200 and renders main content`, async ({ page }) => {
      const response = await page.goto(route, { waitUntil: 'networkidle' });
      expect(response?.status()).toBe(200);
      await expect(page.locator('main#main-content')).toBeVisible();
      await expect(page.locator('h1').first()).toBeVisible();
    });
  }

  test('unknown route returns real 404 and does not render HomePage', async ({ page }) => {
    const response = await page.goto('/nonexistent-route-smoke-test', {
      waitUntil: 'networkidle',
    });
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Featured Publications' })).toHaveCount(0);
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

    expect(html).toContain(`<title>${VERIFIED_PUB_TITLE} — Publications</title>`);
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
