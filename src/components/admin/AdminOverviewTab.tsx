import { AlertTriangle } from 'lucide-react';
import type { AdminOverviewResponse } from '../../lib/api';
import { canPerformRoleAction } from '../../shared/validation';
import type { ContentType, UserRole } from '../../shared/types';

export interface AdminAnalyticsSummary {
  totalPageViews: number;
  meetingCompletions: number;
  enquiryCompletions: number;
  topPages: Array<{ label: string; count: number }>;
  topPublications: Array<{ label: string; count: number }>;
  topSearchTerms: Array<{ label: string; count: number }>;
}

export function AdminOverviewTab({
  overview,
  userRole,
  analytics,
  onQuickCreate,
}: {
  overview: AdminOverviewResponse;
  userRole: UserRole;
  analytics?: AdminAnalyticsSummary | null;
  onQuickCreate: (type: ContentType) => void;
}) {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-3xl font-medium text-[#14212B]">Office Dashboard Overview</h1>
        <p className="mt-1 text-sm text-[#4A5B68]">
          Manage academic records, review publication drafts, and coordinate incoming meeting
          requests.
        </p>
      </div>

      {/* Operational Alerts */}
      {overview.alerts.length > 0 && (
        <div className="space-y-2.5">
          {overview.alerts.map((alert, i) => (
            <div
              key={i}
              className={`flex items-start gap-3 border px-4 py-3 text-xs leading-relaxed ${
                alert.level === 'warning'
                  ? 'border-[#9A6B2F]/40 bg-[#FEFCE8] text-[#9A6B2F]'
                  : 'border-[#E5E0D5] bg-white text-[#4A5B68]'
              }`}
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{alert.message}</span>
            </div>
          ))}
        </div>
      )}

      {/* Summary Metric Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="border border-[#E5E0D5] bg-white p-5">
          <p className="text-xs text-[#4A5B68]">Published Content</p>
          <p className="mt-2 font-mono text-3xl font-medium tabular-nums text-[#14212B]">
            {overview.counts.published}
          </p>
        </div>
        <div className="border border-[#E5E0D5] bg-white p-5">
          <p className="text-xs text-[#4A5B68]">Drafts &amp; Pending Review</p>
          <p className="mt-2 font-mono text-3xl font-medium tabular-nums text-[#14212B]">
            {overview.counts.drafts + overview.counts.pendingReview}
          </p>
          <p className="mt-1 text-xs text-[#4A5B68]">
            {overview.counts.drafts} drafts · {overview.counts.pendingReview} in review
          </p>
        </div>
        <div className="border border-[#E5E0D5] bg-white p-5">
          <p className="text-xs text-[#4A5B68]">New Meeting Requests</p>
          <p className="mt-2 font-mono text-3xl font-medium tabular-nums text-[#0F5C5E]">
            {overview.counts.newMeetings}
          </p>
          <p className="mt-1 text-xs text-[#4A5B68]">
            {overview.counts.newEnquiries} new general enquiries
          </p>
        </div>
        <div className="border border-[#E5E0D5] bg-white p-5">
          <p className="text-xs text-[#4A5B68]">Uploaded Media Files</p>
          <p className="mt-2 font-mono text-3xl font-medium tabular-nums text-[#14212B]">
            {overview.counts.assets}
          </p>
        </div>
      </div>

      {/* Quick Actions */}
      {canPerformRoleAction(userRole, 'content:create_edit') && (
        <div className="border border-[#E5E0D5] bg-white p-6">
          <h2 className="font-serif text-lg font-medium text-[#14212B]">Quick Actions</h2>
          <div className="mt-4 flex flex-wrap gap-2.5">
            {(
              [
                ['publication', 'Add Publication'],
                ['research', 'Add Research Program'],
                ['article', 'Add Article / Essay'],
                ['blog', 'Add Blog Post'],
                ['media', 'Add Video / Podcast'],
                ['talk_event', 'Add Talk / Event'],
                ['gallery', 'Add Gallery Photo'],
              ] as const
            ).map(([type, label]) => (
              <button
                key={type}
                type="button"
                onClick={() => onQuickCreate(type)}
                className="border border-[#E5E0D5] bg-[#FBF9F4] px-4 py-2 text-xs font-medium text-[#14212B] hover:border-[#0F5C5E] hover:text-[#0F5C5E]"
              >
                + {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Privacy-Conscious Site Analytics (Zero-PII Aggregates, PRD §12.3) */}
      {analytics && (
        <div className="border border-[#E5E0D5] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E0D5] pb-3">
            <div>
              <h2 className="font-serif text-lg font-medium text-[#14212B]">
                Privacy-Conscious Analytics (Zero-PII)
              </h2>
              <p className="text-xs text-[#4A5B68]">
                Aggregate page views, popular publications, search terms, and Connect completions
                without cookies or visitor PII.
              </p>
            </div>
            <div className="flex gap-4 font-mono text-xs text-[#0F5C5E]">
              <span>Views: {analytics.totalPageViews}</span>
              <span>Meetings: {analytics.meetingCompletions}</span>
              <span>Enquiries: {analytics.enquiryCompletions}</span>
            </div>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-3 text-xs">
            <div>
              <p className="font-medium text-[#14212B]">Top Public Pages</p>
              <ul className="mt-2 space-y-1 text-[#4A5B68]">
                {analytics.topPages.length === 0 ? (
                  <li>No page view aggregates recorded yet.</li>
                ) : (
                  analytics.topPages.slice(0, 5).map((p) => (
                    <li key={p.label} className="flex justify-between font-mono">
                      <span className="truncate">{p.label}</span>
                      <span>{p.count}</span>
                    </li>
                  ))
                )}
              </ul>
            </div>
            <div>
              <p className="font-medium text-[#14212B]">Popular Publications</p>
              <ul className="mt-2 space-y-1 text-[#4A5B68]">
                {analytics.topPublications.length === 0 ? (
                  <li>No publication views recorded yet.</li>
                ) : (
                  analytics.topPublications.slice(0, 5).map((p) => (
                    <li key={p.label} className="flex justify-between font-mono">
                      <span className="truncate">{p.label}</span>
                      <span>{p.count}</span>
                    </li>
                  ))
                )}
              </ul>
            </div>
            <div>
              <p className="font-medium text-[#14212B]">Top Search Terms</p>
              <ul className="mt-2 space-y-1 text-[#4A5B68]">
                {analytics.topSearchTerms.length === 0 ? (
                  <li>No search queries recorded yet.</li>
                ) : (
                  analytics.topSearchTerms.slice(0, 5).map((p) => (
                    <li key={p.label} className="flex justify-between font-mono">
                      <span className="truncate">{p.label}</span>
                      <span>{p.count}</span>
                    </li>
                  ))
                )}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Recent Activity */}
      <div className="border border-[#E5E0D5] bg-white">
        <div className="border-b border-[#E5E0D5] px-6 py-4">
          <h2 className="font-serif text-lg font-medium text-[#14212B]">Recent Office Activity</h2>
        </div>
        <div className="divide-y divide-[#E5E0D5]">
          {overview.recentActivity.map((log) => (
            <div
              key={log.id}
              className="flex flex-col justify-between gap-1 px-6 py-3.5 text-xs sm:flex-row sm:items-center"
            >
              <div>
                <span className="font-medium text-[#14212B]">{log.actorName}</span>{' '}
                <span className="text-[#4A5B68]">— {log.summary}</span>
              </div>
              <span className="font-mono tabular-nums text-[#4A5B68]">
                {log.timestamp.slice(0, 16).replace('T', ' ')} UTC
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
