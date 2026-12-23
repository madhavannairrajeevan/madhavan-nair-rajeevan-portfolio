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
  featuredBlogPosts?: ContentItem[];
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
  canonicalOrigin?: string | null;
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
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : '') ||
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
    'X-Requested-With': 'fetch',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token && token !== 'cookie-session') {
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20_000);
  let res: Response;
  try {
    res = await fetch(resolveRequestUrl(url), {
      ...options,
      headers,
      credentials: 'include',
      signal: options.signal ?? controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError('Request timed out. The server took too long to respond — please try again.', 504);
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg =
      typeof data?.error === 'string'
        ? data.error
        : typeof data?.error?.message === 'string'
          ? data.error.message
          : typeof data?.message === 'string'
            ? data.message
            : `Request failed (${res.status}). Please try again.`;
    throw new ApiError(errMsg, res.status, data?.errors);
  }
  return data as T;
}

function postWithProgress<T>(
  url: string,
  payload: unknown,
  token: string,
  onProgress: (percent: number) => void
): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    xhr.withCredentials = true;
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.setRequestHeader('X-Requested-With', 'fetch');
    if (token && token !== 'cookie-session') {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }
    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable) {
        onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
      }
    };
    xhr.onload = () => {
      onProgress(100);
      let data: any = {};
      try {
        data = JSON.parse(xhr.responseText || '{}');
      } catch {
        data = {};
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data as T);
      } else {
        reject(
          new ApiError(
            typeof data?.error === 'string' ? data.error : 'Upload failed. Please try again.',
            xhr.status,
            data?.errors
          )
        );
      }
    };
    xhr.onerror = () => {
      reject(new ApiError('Network error during file upload.', 0));
    };
    xhr.send(JSON.stringify(payload));
  });
}

async function computeFileChecksum16(file: File): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return '';
  try {
    const buf = await file.arrayBuffer();
    const digest = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 16);
  } catch {
    return '';
  }
}

function putFileToSignedUrl(
  signedUrl: string,
  file: File,
  mimeType: string,
  onProgress: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', signedUrl, true);
    xhr.setRequestHeader('Content-Type', mimeType);
    xhr.setRequestHeader('cache-control', 'max-age=3600');
    xhr.setRequestHeader('x-upsert', 'true');
    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable) {
        onProgress(Math.min(95, Math.max(5, Math.round((evt.loaded / evt.total) * 95))));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(96);
        resolve();
      } else {
        let msg = `Storage upload failed (HTTP ${xhr.status}).`;
        try {
          const parsed = JSON.parse(xhr.responseText || '{}');
          if (typeof parsed?.message === 'string') msg = parsed.message;
          else if (typeof parsed?.error === 'string') msg = parsed.error;
        } catch {
          // ignore non-JSON error bodies
        }
        reject(new ApiError(msg, xhr.status));
      }
    };
    xhr.onerror = () => {
      reject(new ApiError('Network error during direct Storage upload.', 0));
    };
    xhr.send(file);
  });
}

function readFileAsDataUrl(file: File, onProgress?: (percent: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.min(25, Math.round((evt.loaded / evt.total) * 25)));
      }
    };
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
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
    limit?: number;
    offset?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params.type) qs.set('type', params.type);
    if (params.q) qs.set('q', params.q);
    if (params.year) qs.set('year', params.year);
    if (params.publicationType) qs.set('publicationType', params.publicationType);
    if (params.author) qs.set('author', params.author);
    if (params.topic) qs.set('topic', params.topic);
    if (typeof params.limit === 'number') qs.set('limit', String(params.limit));
    if (typeof params.offset === 'number') qs.set('offset', String(params.offset));
    return requestJson<PublicContentListResponse>(`/api/public/content?${qs.toString()}`);
  },
  getPublicContentDetail: (slug: string) =>
    requestJson<{ item: ContentItem; related: ContentItem[] }>(
      `/api/public/content/${encodeURIComponent(slug)}`
    ),
  trackAnalyticsEvent: (eventType: 'page_view' | 'publication_view' | 'search_query' | 'outbound_click', target: string) => {
    if (!target || typeof window === 'undefined') return;
    void fetch('/api/public/analytics/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventType, target }),
      keepalive: true,
    }).catch(() => {});
  },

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
    requestJson<{
      token?: string;
      expiresAt?: string;
      user?: UserProfile;
      mfaRequired?: boolean;
      factorId?: string;
      mfaChallengeToken?: string;
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  verifyMfa: (payload: { mfaChallengeToken: string; factorId: string; code: string }) =>
    requestJson<{ token: string; expiresAt: string; user: UserProfile }>('/api/auth/mfa/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  requestPasswordReset: (email: string) =>
    requestJson<{ ok: boolean; message: string }>('/api/auth/password-reset', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  updatePasswordWithRecovery: (payload: { accessToken: string; password: string }) =>
    requestJson<{ ok: boolean; message: string }>('/api/auth/update-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getMfaStatus: (token: string) =>
    requestJson<{
      supported: boolean;
      factors: Array<{ id: string; friendlyName: string; status: string }>;
    }>('/api/auth/mfa/status', {}, token),
  enrollMfa: (token: string) =>
    requestJson<{
      ok: boolean;
      factorId: string;
      qrCode: string;
      secret: string;
      uri: string;
    }>('/api/auth/mfa/enroll', { method: 'POST' }, token),
  verifyMfaEnrollment: (token: string, payload: { factorId: string; code: string }) =>
    requestJson<{ ok: boolean }>(
      '/api/auth/mfa/enroll/verify',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  unenrollMfa: (token: string, factorId: string) =>
    requestJson<{ ok: boolean }>(
      '/api/auth/mfa/unenroll',
      { method: 'POST', body: JSON.stringify({ factorId }) },
      token
    ),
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
    payload: {
      status?: MeetingStatus;
      internalNotes?: string;
      assignedTo?: string;
      notifyRequester?: boolean;
      requesterMessage?: string;
    }
  ) =>
    requestJson<{ item: MeetingRequestRecord; emailNotification?: { notificationStatus: NotificationStatus; notificationLog: string } }>(
      `/api/admin/meetings/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),
  updateEnquiry: (
    token: string,
    id: string,
    payload: { status?: EnquiryRecord['status']; internalNotes?: string }
  ) =>
    requestJson<{
      item: EnquiryRecord;
      emailNotification?: { notificationStatus: NotificationStatus; notificationLog: string };
    }>(
      `/api/admin/enquiries/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),
  deleteMeeting: (token: string, id: string) =>
    requestJson<{ ok: boolean; deletedId: string }>(
      `/api/admin/meetings/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),
  deleteEnquiry: (token: string, id: string) =>
    requestJson<{ ok: boolean; deletedId: string }>(
      `/api/admin/enquiries/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),
  getAssets: (token: string) =>
    requestJson<{ items: AssetRecord[] }>('/api/admin/assets', {}, token),
  uploadAssetWithProgress: (
    token: string,
    payload: {
      originalName: string;
      mimeType: string;
      base64Data: string;
      category: AssetRecord['category'];
    },
    onProgress: (percent: number) => void
  ) =>
    postWithProgress<{ item: AssetRecord }>('/api/admin/assets', payload, token, onProgress),
  replaceAssetWithProgress: (
    token: string,
    id: string,
    payload: { originalName: string; mimeType: string; base64Data: string },
    onProgress: (percent: number) => void
  ) =>
    postWithProgress<{ item: AssetRecord }>(
      `/api/admin/assets/${encodeURIComponent(id)}/replace`,
      payload,
      token,
      onProgress
    ),
  uploadFileSmartWithProgress: async (
    token: string,
    file: File,
    category: AssetRecord['category'],
    onProgress: (percent: number) => void,
    replaceAssetId?: string
  ): Promise<{ item: AssetRecord }> => {
    const mimeType = file.type || 'application/octet-stream';
    onProgress(3);
    const prep = await requestJson<
      | { mode: 'legacy' }
      | { mode: 'supabase-signed'; assetId: string; storagePath: string; signedUrl: string }
    >(
      '/api/admin/assets/upload-url',
      {
        method: 'POST',
        body: JSON.stringify({
          originalName: file.name,
          mimeType,
          sizeBytes: file.size,
          category,
          ...(replaceAssetId ? { replaceAssetId } : {}),
        }),
      },
      token
    );

    if (prep.mode === 'supabase-signed') {
      const checksum = await computeFileChecksum16(file);
      await putFileToSignedUrl(prep.signedUrl, file, mimeType, onProgress);
      const completed = await requestJson<{ item: AssetRecord }>(
        '/api/admin/assets/complete',
        {
          method: 'POST',
          body: JSON.stringify({
            assetId: prep.assetId,
            storagePath: prep.storagePath,
            originalName: file.name,
            mimeType,
            category,
            checksum,
            ...(replaceAssetId ? { replaceAssetId } : {}),
          }),
        },
        token
      );
      onProgress(100);
      return completed;
    }

    const base64Data = await readFileAsDataUrl(file, onProgress);
    if (replaceAssetId) {
      return postWithProgress<{ item: AssetRecord }>(
        `/api/admin/assets/${encodeURIComponent(replaceAssetId)}/replace`,
        { originalName: file.name, mimeType, base64Data },
        token,
        (pct) => onProgress(Math.max(25, pct))
      );
    }
    return postWithProgress<{ item: AssetRecord }>(
      '/api/admin/assets',
      { originalName: file.name, mimeType, base64Data, category },
      token,
      (pct) => onProgress(Math.max(25, pct))
    );
  },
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
  replaceAsset: (
    token: string,
    id: string,
    payload: { originalName: string; mimeType: string; base64Data: string }
  ) =>
    requestJson<{ item: AssetRecord }>(
      `/api/admin/assets/${encodeURIComponent(id)}/replace`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  retryMeetingNotification: (token: string, id: string) =>
    requestJson<{ item: MeetingRequestRecord }>(
      `/api/admin/meetings/${encodeURIComponent(id)}/retry-notification`,
      { method: 'POST' },
      token
    ),
  runRetentionCleanup: (token: string, retentionDays?: number) =>
    requestJson<{ anonymizedMeetings: number; anonymizedEnquiries: number; retentionDays: number }>(
      '/api/admin/retention/cleanup',
      { method: 'POST', body: JSON.stringify({ retentionDays }) },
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
  deleteUser: (token: string, id: string) =>
    requestJson<{ ok: boolean; deletedId: string }>(
      `/api/admin/users/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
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
  getAnalytics: (token: string) =>
    requestJson<{
      summary: {
        totalPageViews: number;
        meetingCompletions: number;
        enquiryCompletions: number;
        topPages: Array<{ label: string; count: number }>;
        topPublications: Array<{ label: string; count: number }>;
        topSearchTerms: Array<{ label: string; count: number }>;
        topOutboundClicks: Array<{ label: string; count: number }>;
        updatedAt: string;
      };
    }>('/api/admin/analytics', {}, token),
};
