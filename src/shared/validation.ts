import type {
  ContentItem,
  ContentStatus,
  MeetingMode,
  PreferredSlot,
  UserRole,
} from './types';

export const ALLOWED_MEETING_MODES: readonly MeetingMode[] = ['online', 'in_person', 'phone'];

export const ALLOWED_UPLOAD_MIME_TYPES: Readonly<Record<string, readonly string[]>> = {
  'application/pdf': ['.pdf'],
  'application/vnd.ms-powerpoint': ['.ppt'],
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 96);
}

export function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeDoi(doi?: string): string {
  if (!doi) return '';
  return doi
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//, '')
    .replace(/^doi:\s*/, '');
}

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  reason?: 'doi' | 'title';
  matchedId?: string;
  matchedTitle?: string;
}

export function detectDuplicatePublication(
  existingItems: ContentItem[],
  candidate: { id?: string; title: string; doi?: string }
): DuplicateCheckResult {
  const candidateDoi = normalizeDoi(candidate.doi);
  const candidateTitle = normalizeTitle(candidate.title);

  for (const item of existingItems) {
    if (item.contentType !== 'publication') continue;
    if (candidate.id && item.id === candidate.id) continue;
    if (item.status === 'archived') continue;

    const existingDoi = normalizeDoi(item.publication?.doi);
    if (candidateDoi && existingDoi && candidateDoi === existingDoi) {
      return {
        isDuplicate: true,
        reason: 'doi',
        matchedId: item.id,
        matchedTitle: item.title,
      };
    }

    if (candidateTitle && normalizeTitle(item.title) === candidateTitle) {
      return {
        isDuplicate: true,
        reason: 'title',
        matchedId: item.id,
        matchedTitle: item.title,
      };
    }
  }

  return { isDuplicate: false };
}

export function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export interface ParsedMediaUrl {
  valid: boolean;
  provider: 'youtube' | 'podcast' | 'external';
  externalUrl: string;
  embedUrl: string | null;
  error?: string;
}

const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

const ALLOWED_PODCAST_HOSTS = new Set([
  'open.spotify.com',
  'podcasts.apple.com',
  'embed.podcasts.apple.com',
  'soundcloud.com',
  'w.soundcloud.com',
]);

export function validateAndParseMediaUrl(rawUrl: string): ParsedMediaUrl {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, provider: 'external', externalUrl: '', embedUrl: null, error: 'Media URL is required.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, provider: 'external', externalUrl: '', embedUrl: null, error: 'Enter a valid https:// URL.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      valid: false,
      provider: 'external',
      externalUrl: '',
      embedUrl: null,
      error: 'Only http:// and https:// URLs are permitted.',
    };
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');

  // YouTube parsing -> privacy-enhanced youtube-nocookie.com embed
  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com' || host === 'youtu.be') {
    let videoId: string | null = null;
    if (host === 'youtu.be') {
      videoId = parsed.pathname.split('/').filter(Boolean)[0] ?? null;
    } else if (parsed.pathname.startsWith('/watch')) {
      videoId = parsed.searchParams.get('v');
    } else if (parsed.pathname.startsWith('/embed/') || parsed.pathname.startsWith('/live/')) {
      videoId = parsed.pathname.split('/')[2] ?? null;
    }

    if (videoId && YOUTUBE_ID_REGEX.test(videoId)) {
      return {
        valid: true,
        provider: 'youtube',
        externalUrl: `https://www.youtube.com/watch?v=${videoId}`,
        embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
      };
    }

    return {
      valid: true,
      provider: 'youtube',
      externalUrl: parsed.toString(),
      embedUrl: null,
    };
  }

  // Vimeo parsing -> player.vimeo.com embed
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const segs = parsed.pathname.split('/').filter(Boolean);
    const id = host === 'player.vimeo.com' ? segs[1] : segs[0];
    if (id && /^\d+$/.test(id)) {
      return {
        valid: true,
        provider: 'external',
        externalUrl: `https://vimeo.com/${id}`,
        embedUrl: `https://player.vimeo.com/video/${id}`,
      };
    }
  }

  // Approved podcast embed providers
  if (ALLOWED_PODCAST_HOSTS.has(host)) {
    let embedUrl: string | null = null;
    if (host === 'open.spotify.com') {
      const parts = parsed.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'episode' || parts[0] === 'show') && parts[1]) {
        embedUrl = `https://open.spotify.com/embed/${parts[0]}/${parts[1]}`;
      }
    } else if (host === 'podcasts.apple.com') {
      embedUrl = `https://embed.podcasts.apple.com${parsed.pathname}${parsed.search}`;
    } else if (host === 'embed.podcasts.apple.com') {
      embedUrl = parsed.toString();
    }

    return {
      valid: true,
      provider: 'podcast',
      externalUrl: parsed.toString(),
      embedUrl,
    };
  }

  // Any other valid https URL is supported safely as an external link-out (no untrusted iframe)
  return {
    valid: true,
    provider: 'external',
    externalUrl: parsed.toString(),
    embedUrl: null,
  };
}

export function generateReferenceCode(prefix: 'MTG' | 'ENQ', year: number, sequence: number): string {
  const padded = String(sequence).padStart(6, '0');
  return `${prefix}-${year}-${padded}`;
}

export interface MeetingRequestInput {
  requesterName: string;
  requesterEmail: string;
  phone?: string;
  organization?: string;
  designation?: string;
  purpose: string;
  message: string;
  preferredSlots: PreferredSlot[];
  alternativeAvailability?: string;
  meetingMode: MeetingMode;
  timezone: string;
  consentAccepted: boolean;
  websiteHoneypot?: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_REGEX = /^[+\d\s().-]{7,24}$/;

export function validateMeetingRequest(input: MeetingRequestInput): ValidationResult {
  const errors: Record<string, string> = {};

  if (input.websiteHoneypot && input.websiteHoneypot.trim().length > 0) {
    errors.form = 'Submission rejected by automated spam check.';
    return { valid: false, errors };
  }

  if (!input.requesterName || input.requesterName.trim().length < 2) {
    errors.requesterName = 'Please enter your full name (at least 2 characters).';
  }
  if (!input.requesterEmail || !EMAIL_REGEX.test(input.requesterEmail.trim())) {
    errors.requesterEmail = 'Please enter a valid email address.';
  }
  if (input.phone && input.phone.trim().length > 0 && !PHONE_REGEX.test(input.phone.trim())) {
    errors.phone = 'Enter a valid phone number including area or country code.';
  }
  if (!input.purpose || input.purpose.trim().length < 3) {
    errors.purpose = 'Please specify the purpose or subject of the meeting.';
  }
  if (!input.message || input.message.trim().length < 15) {
    errors.message = 'Please provide brief context or agenda (at least 15 characters).';
  }
  if (input.message && input.message.length > 3000) {
    errors.message = 'Context message must be under 3,000 characters.';
  }
  if (!ALLOWED_MEETING_MODES.includes(input.meetingMode)) {
    errors.meetingMode = 'Select a valid meeting mode.';
  }
  if (!Array.isArray(input.preferredSlots) || input.preferredSlots.length === 0) {
    errors.preferredSlots = 'Provide at least one preferred date and time window.';
  } else if (input.preferredSlots.length > 3) {
    errors.preferredSlots = 'You may specify up to 3 preferred time windows.';
  } else {
    for (const slot of input.preferredSlots) {
      if (!slot.date || !slot.startTime || !slot.endTime) {
        errors.preferredSlots = 'Each preferred window must include a date, start time, and end time.';
        break;
      }
      if (slot.endTime <= slot.startTime) {
        errors.preferredSlots = 'Preferred slot end time must be later than the start time.';
        break;
      }
    }
  }
  if (!input.consentAccepted) {
    errors.consentAccepted = 'You must acknowledge the privacy notice before submitting.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export interface EnquiryInput {
  name: string;
  email: string;
  organization?: string;
  subject: string;
  message: string;
  consentAccepted: boolean;
  websiteHoneypot?: string;
}

export function validateEnquiry(input: EnquiryInput): ValidationResult {
  const errors: Record<string, string> = {};

  if (input.websiteHoneypot && input.websiteHoneypot.trim().length > 0) {
    errors.form = 'Submission rejected by automated spam check.';
    return { valid: false, errors };
  }
  if (!input.name || input.name.trim().length < 2) {
    errors.name = 'Please enter your full name.';
  }
  if (!input.email || !EMAIL_REGEX.test(input.email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!input.subject || input.subject.trim().length < 3) {
    errors.subject = 'Please enter a concise subject.';
  }
  if (!input.message || input.message.trim().length < 10) {
    errors.message = 'Please enter your message (at least 10 characters).';
  }
  if (!input.consentAccepted) {
    errors.consentAccepted = 'Please acknowledge the privacy notice to submit.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export type RoleAction =
  | 'content:read_all'
  | 'content:create_edit'
  | 'content:submit_review'
  | 'content:publish_unpublish'
  | 'content:archive_restore'
  | 'media:upload'
  | 'meetings:view'
  | 'meetings:manage'
  | 'users:manage'
  | 'settings:manage'
  | 'audit:view';

const ROLE_PERMISSIONS: Readonly<Record<UserRole, ReadonlySet<RoleAction>>> = {
  super_admin: new Set<RoleAction>([
    'content:read_all',
    'content:create_edit',
    'content:submit_review',
    'content:publish_unpublish',
    'content:archive_restore',
    'media:upload',
    'meetings:view',
    'meetings:manage',
    'users:manage',
    'settings:manage',
    'audit:view',
  ]),
  editor: new Set<RoleAction>([
    'content:read_all',
    'content:create_edit',
    'content:submit_review',
    'media:upload',
  ]),
  pa_coordinator: new Set<RoleAction>([
    'content:read_all',
    'content:publish_unpublish',
    'meetings:view',
    'meetings:manage',
  ]),
};

export function normalizeUserRole(rawRole: string | undefined | null): UserRole {
  switch (rawRole) {
    case 'super_admin':
      return 'super_admin';
    case 'pa_coordinator':
    case 'vc_viewer':
      return 'pa_coordinator';
    case 'editor':
    case 'publisher':
    default:
      return 'editor';
  }
}

export function canPerformRoleAction(role: UserRole, action: RoleAction): boolean {
  return ROLE_PERMISSIONS[role]?.has(action) ?? false;
}

export function canTransitionContentStatus(
  role: UserRole,
  _fromStatus: ContentStatus,
  toStatus: ContentStatus
): boolean {
  if (toStatus === 'draft' || toStatus === 'review') {
    return canPerformRoleAction(role, 'content:create_edit') || canPerformRoleAction(role, 'content:submit_review');
  }
  if (toStatus === 'published' || toStatus === 'unpublished') {
    return canPerformRoleAction(role, 'content:publish_unpublish');
  }
  if (toStatus === 'archived') {
    return canPerformRoleAction(role, 'content:archive_restore');
  }
  return false;
}

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

export function validateUploadMetadata(
  originalName: string,
  mimeType: string,
  sizeBytes: number
): FileValidationResult {
  const allowedExts = ALLOWED_UPLOAD_MIME_TYPES[mimeType];
  if (!allowedExts) {
    return { valid: false, error: 'Unsupported file type. Permitted formats: PDF, PPT, PPTX, JPEG, PNG, WebP.' };
  }

  const lowerName = originalName.toLowerCase();
  const hasAllowedExt = allowedExts.some((ext) => lowerName.endsWith(ext));
  if (!hasAllowedExt) {
    return { valid: false, error: 'File extension does not match its declared content type.' };
  }

  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { valid: false, error: 'Uploaded file is empty.' };
  }
  if (sizeBytes > MAX_UPLOAD_BYTES) {
    return { valid: false, error: 'File exceeds the 15 MB upload limit.' };
  }

  return { valid: true };
}

export function validateFileSignature(mimeType: string, buffer: Uint8Array): FileValidationResult {
  if (mimeType === 'application/pdf') {
    const isPdf = buffer.byteLength >= 4 && buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46;
    if (!isPdf) return { valid: false, error: 'Invalid PDF signature.' };
  } else if (mimeType === 'application/vnd.ms-powerpoint') {
    const isOle2 = buffer.byteLength >= 4 && buffer[0] === 0xd0 && buffer[1] === 0xcf && buffer[2] === 0x11 && buffer[3] === 0xe0;
    if (!isOle2) return { valid: false, error: 'Invalid PPT signature.' };
  } else if (mimeType === 'application/vnd.openxmlformats-officedocument.presentationml.presentation') {
    const isZip = buffer.byteLength >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;
    if (!isZip) return { valid: false, error: 'Invalid PPTX signature.' };
  } else if (mimeType === 'image/png') {
    const isPng = buffer.byteLength >= 4 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
    if (!isPng) return { valid: false, error: 'Invalid PNG image signature.' };
  } else if (mimeType === 'image/jpeg') {
    const isJpg = buffer.byteLength >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    if (!isJpg) return { valid: false, error: 'Invalid JPEG image signature.' };
  } else if (mimeType === 'image/webp') {
    const isWebp =
      buffer.byteLength >= 12 &&
      buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 &&
      buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50;
    if (!isWebp) return { valid: false, error: 'Invalid WebP image signature.' };
  }
  return { valid: true };
}

export function validateUploadedFile(
  originalName: string,
  mimeType: string,
  buffer: Uint8Array
): FileValidationResult {
  const metaCheck = validateUploadMetadata(originalName, mimeType, buffer.byteLength);
  if (!metaCheck.valid) return metaCheck;
  return validateFileSignature(mimeType, buffer);
}
