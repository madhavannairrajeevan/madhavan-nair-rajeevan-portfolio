import type { PublicOverviewResponse } from './api';
import type { ContentItem, ProfileSettings, VerificationStatus } from '../shared/types';

export function isStagingUnverifiedEnabled(): boolean {
  const viteFlag =
    typeof import.meta !== 'undefined'
      ? (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env
          ?.VITE_SHOW_UNVERIFIED
      : undefined;
  const nodeFlag =
    typeof process !== 'undefined' ? process.env?.VITE_SHOW_UNVERIFIED : undefined;
  return viteFlag === 'true' || nodeFlag === 'true';
}

export function isVerificationVisible(status?: VerificationStatus): boolean {
  if (isStagingUnverifiedEnabled()) return true;
  return status !== 'pending_office_review';
}

export function filterPublicItems(items: ContentItem[]): ContentItem[] {
  if (isStagingUnverifiedEnabled()) return items;
  return items.filter((item) => isVerificationVisible(item.verificationStatus));
}

export function filterPublicProfile(profile: ProfileSettings): ProfileSettings {
  if (isStagingUnverifiedEnabled()) return profile;
  return {
    ...profile,
    careerMilestones: profile.careerMilestones.filter((m) =>
      isVerificationVisible(m.verificationStatus)
    ),
    education: profile.education.filter((e) => isVerificationVisible(e.verificationStatus)),
    quotes: profile.quotes
      ? profile.quotes.filter((q) => isVerificationVisible(q.verificationStatus))
      : undefined,
  };
}

export function filterPublicOverview(overview: PublicOverviewResponse): PublicOverviewResponse {
  if (isStagingUnverifiedEnabled()) return overview;
  return {
    ...overview,
    profile: filterPublicProfile(overview.profile),
    featuredResearch: filterPublicItems(overview.featuredResearch),
    featuredPublications: filterPublicItems(overview.featuredPublications),
    featuredArticles: filterPublicItems(overview.featuredArticles),
    featuredBlogPosts: overview.featuredBlogPosts
      ? filterPublicItems(overview.featuredBlogPosts)
      : [],
    featuredMedia: filterPublicItems(overview.featuredMedia),
    featuredTalks: filterPublicItems(overview.featuredTalks),
    featuredAwards: filterPublicItems(overview.featuredAwards),
  };
}
