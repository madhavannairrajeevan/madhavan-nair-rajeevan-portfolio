import type {
  AssetRecord,
  AuditLogRecord,
  ContentItem,
  ContentStatus,
  ContentType,
  EnquiryRecord,
  InfrastructureStatus,
  MeetingRequestRecord,
  MeetingStatus,
  NotificationStatus,
  ProfileSettings,
  RoutingSettings,
  SiteSettings,
  UserProfile,
  UserRole,
} from '../shared/types';
import type { EnquiryInput, MeetingRequestInput } from '../shared/validation';

export interface PublicOverviewResponse {
  profile: ProfileSettings;
  officeTimezone: string;
  featuredResearch: ContentItem[];
  featuredPublications: ContentItem[];
  featuredArticles: ContentItem[];
  featuredMedia: ContentItem[];
  featuredTalks: ContentItem[];
  featuredAwards: ContentItem[];
}

export interface PublicContentListResponse {
  items: ContentItem[];
  total: number;
  facets: {
    years: number[];
    publicationTypes: string[];
    researchAreas: string[];
  };
}

export interface AuthStatusResponse {
  authenticated: boolean;
  user: UserProfile | null;
  needsBootstrap: boolean;
  envPasscodeActive: boolean;
}

export interface AdminOverviewResponse {
  counts: {
    published: number;
    drafts: number;
    pendingReview: number;
    newMeetings: number;
    newEnquiries: number;
    assets: number;
  };
  alerts: Array<{ level: 'warning' | 'info'; message: string }>;
  recentActivity: AuditLogRecord[];
  currentUser: UserProfile;
}

export class ApiError extends Error {
  status: number;
  fieldErrors?: Record<string, string>;

  constructor(message: string, status: number, fieldErrors?: Record<string, string>) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

function resolveRequestUrl(url: string): string {
  if (typeof window !== 'undefined' || /^https?:\/\//i.test(url)) {
    return url;
  }

  const configuredOrigin =
    process.env.API_BASE_URL ||
    process.env.APP_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '');
  const origin = (configuredOrigin || `http://127.0.0.1:${process.env.API_PORT || 3001}`).replace(/\/+$/, '');
  const normalizedPath = url.startsWith('/') ? url : `/${url}`;
  return `${origin}${normalizedPath}`;
}

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(resolveRequestUrl(url), { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      typeof data?.error === 'string' ? data.error : 'Request failed. Please try again.',
      res.status,
      data?.errors
    );
  }
  return data as T;
}

export const api = {
  // Public
  getPublicOverview: () => requestJson<PublicOverviewResponse>('/api/public/overview'),
  getPublicProfile: () =>
    requestJson<{ profile: ProfileSettings; officeTimezone: string }>('/api/public/profile'),
  getPublicContent: (params: {
    type?: ContentType;
    q?: string;
    year?: string;
    publicationType?: string;
    author?: string;
    topic?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params.type) qs.set('type', params.type);
    if (params.q) qs.set('q', params.q);
    if (params.year) qs.set('year', params.year);
    if (params.publicationType) qs.set('publicationType', params.publicationType);
    if (params.author) qs.set('author', params.author);
    if (params.topic) qs.set('topic', params.topic);
    return requestJson<PublicContentListResponse>(`/api/public/content?${qs.toString()}`);
  },
  getPublicContentDetail: (slug: string) =>
    requestJson<{ item: ContentItem; related: ContentItem[] }>(
      `/api/public/content/${encodeURIComponent(slug)}`
    ),

  // Connect
  submitMeetingRequest: (payload: MeetingRequestInput) =>
    requestJson<{
      referenceCode: string;
      status: string;
      submittedAt: string;
      acknowledgement: string;
    }>('/api/connect/meeting-request', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  submitEnquiry: (payload: EnquiryInput) =>
    requestJson<{
      referenceCode: string;
      status: string;
      submittedAt: string;
      acknowledgement: string;
    }>('/api/connect/enquiry', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Auth
  getAuthStatus: (token?: string | null) =>
    requestJson<AuthStatusResponse>('/api/auth/status', {}, token),
  bootstrapAdmin: (payload: { email: string; displayName: string; password: string }) =>
    requestJson<{ token: string; expiresAt: string; user: UserProfile }>('/api/auth/bootstrap', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string }) =>
    requestJson<{ token: string; expiresAt: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: (token: string) =>
    requestJson<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }, token),

  // Admin
  getAdminOverview: (token: string) =>
    requestJson<AdminOverviewResponse>('/api/admin/overview', {}, token),
  getAdminContent: (token: string, params?: { type?: string; status?: string }) => {
    const qs = new URLSearchParams();
    if (params?.type) qs.set('type', params.type);
    if (params?.status) qs.set('status', params.status);
    return requestJson<{ items: ContentItem[] }>(`/api/admin/content?${qs.toString()}`, {}, token);
  },
  checkPublicationDuplicate: (
    token: string,
    payload: { id?: string; title: string; doi?: string }
  ) =>
    requestJson<{ isDuplicate: boolean; reason?: 'doi' | 'title'; matchedTitle?: string }>(
      '/api/admin/publications/check-duplicate',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  createContent: (token: string, payload: Partial<ContentItem>) =>
    requestJson<{ item: ContentItem }>(
      '/api/admin/content',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  updateContent: (token: string, id: string, payload: Partial<ContentItem>) =>
    requestJson<{ item: ContentItem }>(
      `/api/admin/content/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),
  transitionContentStatus: (token: string, id: string, status: ContentStatus) =>
    requestJson<{ item: ContentItem }>(
      `/api/admin/content/${encodeURIComponent(id)}/status`,
      { method: 'POST', body: JSON.stringify({ status }) },
      token
    ),
  getAdminMeetings: (token: string, status?: string) => {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    return requestJson<{ items: MeetingRequestRecord[]; enquiries: EnquiryRecord[] }>(
      `/api/admin/meetings${qs}`,
      {},
      token
    );
  },
  updateMeeting: (
    token: string,
    id: string,
    payload: { status?: MeetingStatus; internalNotes?: string; assignedTo?: string }
  ) =>
    requestJson<{ item: MeetingRequestRecord }>(
      `/api/admin/meetings/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),
  updateEnquiry: (
    token: string,
    id: string,
    payload: { status?: EnquiryRecord['status']; internalNotes?: string }
  ) =>
    requestJson<{ item: EnquiryRecord }>(
      `/api/admin/enquiries/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),
  getAssets: (token: string) =>
    requestJson<{ items: AssetRecord[] }>('/api/admin/assets', {}, token),
  uploadAsset: (
    token: string,
    payload: {
      originalName: string;
      mimeType: string;
      base64Data: string;
      accessLevel: 'public' | 'private';
      category: AssetRecord['category'];
    }
  ) =>
    requestJson<{ item: AssetRecord }>(
      '/api/admin/assets',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  updateAssetAccess: (token: string, id: string, accessLevel: 'public' | 'private') =>
    requestJson<{ item: AssetRecord }>(
      `/api/admin/assets/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify({ accessLevel }) },
      token
    ),
  getUsers: (token: string) =>
    requestJson<{ items: UserProfile[] }>('/api/admin/users', {}, token),
  createUser: (
    token: string,
    payload: { email: string; displayName: string; role: UserRole; password: string }
  ) =>
    requestJson<{ item: UserProfile }>(
      '/api/admin/users',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  updateUser: (
    token: string,
    id: string,
    payload: { role?: UserRole; status?: 'active' | 'inactive'; password?: string }
  ) =>
    requestJson<{ item: UserProfile }>(
      `/api/admin/users/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),
  getSettings: (token: string) =>
    requestJson<{ settings: SiteSettings }>('/api/admin/settings', {}, token),
  getInfrastructure: (token: string) =>
    requestJson<{ infrastructure: InfrastructureStatus }>('/api/admin/infrastructure', {}, token),
  testEmailRouting: (token: string) =>
    requestJson<{
      result: {
        routedRecipient: string;
        notificationStatus: NotificationStatus;
        notificationLog: string;
      };
    }>('/api/admin/settings/test-email', { method: 'POST' }, token),
  updateRoutingSettings: (token: string, payload: RoutingSettings) =>
    requestJson<{ settings: SiteSettings }>(
      '/api/admin/settings/routing',
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),
  updateProfileSettings: (token: string, payload: Partial<ProfileSettings>) =>
    requestJson<{ settings: SiteSettings }>(
      '/api/admin/settings/profile',
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),
  getAuditLogs: (token: string) =>
    requestJson<{ items: AuditLogRecord[] }>('/api/admin/audit-logs', {}, token),
};
