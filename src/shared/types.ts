export type UserRole =
  | 'super_admin'
  | 'editor'
  | 'pa_coordinator';

export type ContentType =
  | 'publication'
  | 'research'
  | 'article'
  | 'blog'
  | 'media'
  | 'talk_event'
  | 'award'
  | 'resource'
  | 'gallery';

export type ContentStatus =
  | 'draft'
  | 'review'
  | 'published'
  | 'unpublished'
  | 'archived';

export type VerificationStatus = 'verified' | 'pending_office_review';

export type PublicationType =
  | 'Journal Article'
  | 'Book'
  | 'Book Chapter'
  | 'Conference Paper'
  | 'Technical Report'
  | 'Monograph';

export type MediaProvider = 'youtube' | 'podcast' | 'webinar' | 'interview' | 'external';

export type MeetingMode = 'online' | 'in_person' | 'phone';

export type MeetingStatus =
  | 'New'
  | 'Under Review'
  | 'More Information Required'
  | 'Proposed'
  | 'Confirmed'
  | 'Declined'
  | 'Cancelled'
  | 'Closed';

export type RoutingMode = 'PA_EMAIL' | 'VC_EMAIL';

export type NotificationStatus = 'sent' | 'logged_pending_smtp' | 'failed';

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: 'active' | 'inactive';
  createdAt: string;
  updatedAt: string;
}

export interface PublicationAuthor {
  authorName: string;
  authorOrder: number;
  affiliation?: string;
}

export interface PublicationDetails {
  publicationType: PublicationType;
  journalOrSource: string;
  publicationYear: number;
  doi?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  abstract: string;
  citation?: string;
  sourceUrl?: string;
  researchArea: string;
  authors: PublicationAuthor[];
  pdfAssetId?: string | null;
  pdfAuthorizedForPublic?: boolean;
}

export interface ResearchDetails {
  researchArea: string;
  collaborators: string[];
  startDate?: string;
  endDate?: string;
  projectStatus: 'Active' | 'Completed' | 'Institutional Program';
  externalUrl?: string;
  imageUrl?: string;
  relatedSlugs?: string[];
}

export interface MediaDetails {
  provider: MediaProvider;
  mediaType: 'YouTube Video' | 'Podcast' | 'Interview' | 'Lecture' | 'Webinar' | 'Press';
  externalUrl: string;
  embedUrl?: string | null;
  thumbnailUrl?: string;
  duration?: string;
  recordedDate?: string;
}

export interface TalkEventDetails {
  eventName: string;
  eventDate: string;
  venue: string;
  eventType: 'Keynote' | 'Conference' | 'Panel' | 'Lecture' | 'Workshop' | 'Institutional Event';
  role: string;
  externalUrl?: string;
}

export interface AwardDetails {
  awardingBody: string;
  year: number;
  displayYear?: string;
  section?: 'primary' | 'honours';
  category: 'Academy Fellowship' | 'National Honor' | 'International Recognition' | 'Medal & Award';
  sourceUrl?: string;
}

export interface ResourceDetails {
  resourceType: 'Report' | 'Presentation' | 'Policy Brief' | 'Dataset Guide' | 'Curriculum Vitae';
  fileSizeLabel?: string;
  publishedYear: number;
  assetId?: string | null;
  externalUrl?: string;
  distributionAuthorized: boolean;
}

export interface GalleryPhotoDetails {
  imageUrl: string;
  assetId?: string | null;
  altText: string;
  caption: string;
  category: 'Institutional Leadership' | 'Scientific Conferences' | 'Ocean Science' | 'Academic & Campus';
  capturedDate?: string;
  location?: string;
  photographerCredit?: string;
}

export interface ContentItem {
  id: string;
  contentType: ContentType;
  title: string;
  slug: string;
  summary: string;
  body: string;
  status: ContentStatus;
  featured: boolean;
  verificationStatus: VerificationStatus;
  tags: string[];
  researchArea?: string;
  writingType?: 'Paper' | 'Book' | 'Article & Essay';
  articleType?: 'Article' | 'Editorial' | 'Opinion' | 'Interview';
  pressOutlet?: string;
  externalSourceUrl?: string;
  publication?: PublicationDetails;
  research?: ResearchDetails;
  media?: MediaDetails;
  talkEvent?: TalkEventDetails;
  award?: AwardDetails;
  resource?: ResourceDetails;
  gallery?: GalleryPhotoDetails;
  createdBy: string;
  updatedBy: string;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AssetVersionEntry {
  version: number;
  storagePath: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  checksum: string;
  replacedAt: string;
  replacedBy: string;
}

export interface AssetRecord {
  id: string;
  storagePath: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  checksum: string;
  category: 'portrait' | 'document' | 'image' | 'cv';
  uploadedBy: string;
  createdAt: string;
  version?: number;
  previousVersions?: AssetVersionEntry[];
}

export interface PreferredSlot {
  date: string;
  startTime: string;
  endTime: string;
  timezone: string;
}

export interface MeetingRequestRecord {
  id: string;
  referenceCode: string;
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
  routingMode: RoutingMode;
  routedRecipient: string;
  notificationStatus: NotificationStatus;
  notificationLog: string;
  retryCount?: number;
  lastNotificationAttemptAt?: string | null;
  anonymizedAt?: string | null;
  status: MeetingStatus;
  assignedTo?: string;
  internalNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface EnquiryRecord {
  id: string;
  referenceCode: string;
  name: string;
  email: string;
  organization?: string;
  subject: string;
  message: string;
  consentAccepted: boolean;
  status: 'New' | 'In Review' | 'Responded' | 'Closed';
  internalNotes: string;
  anonymizedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CareerMilestone {
  id: string;
  period: string;
  role: string;
  institution: string;
  location: string;
  summary: string;
  verificationStatus: VerificationStatus;
}

export interface EducationItem {
  degree: string;
  institution: string;
  year: string;
  notes?: string;
  verificationStatus: VerificationStatus;
}

export interface ProfileQuote {
  id: string;
  text: string;
  attribution?: string;
  imageAssetId?: string | null;
  verificationStatus: VerificationStatus;
}

export interface ProfileHighlight {
  label: string;
  value: string;
}

export interface ScholarMetrics {
  peerReviewedPublications: number;
  conferenceProceedings: number;
  totalCitations: number;
  hIndex: number;
  i10Index: number;
  asOfDate: string;
}

export interface PhdStudentRecord {
  sNo: number;
  name: string;
  year: string;
  thesisTitle: string;
  university: string;
}

export interface AcademicActivity {
  summary: string;
  phdGuided: number;
  mtechGuided: number;
  mscGuided: number;
  guideUniversities: string[];
  phdStudents: PhdStudentRecord[];
}

export interface ProfileSettings {
  fullName: string;
  shortName: string;
  designation: string;
  institution: string;
  location: string;
  heroStatement: string;
  biographyLead: string;
  biographyParagraphs: string[];
  researchPhilosophy: string;
  googleScholarUrl: string;
  linkedInUrl: string;
  facebookUrl?: string;
  xUrl?: string;
  portraitAssetId: string | null;
  portraitUrl?: string | null;
  cvAssetId: string | null;
  cvApprovedForPublic: boolean;
  officeEmailDisplay: string;
  officeAddressDisplay: string;
  careerMilestones: CareerMilestone[];
  education: EducationItem[];
  quotes?: ProfileQuote[];
  highlights?: ProfileHighlight[];
  scholarMetrics?: ScholarMetrics;
  academicActivity?: AcademicActivity;
}

export interface RoutingSettings {
  routingMode: RoutingMode;
  paEmail: string;
  vcEmail: string;
  officeTimezone: string;
  acknowledgementEnabled: boolean;
}

export interface SiteSettings {
  profile: ProfileSettings;
  routing: RoutingSettings;
  updatedBy: string;
  updatedAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  timestamp: string;
}

export interface AnalyticsSummary {
  pageViews: Record<string, number>;
  publicationViews: Record<string, number>;
  searchTerms: Record<string, number>;
  outboundClicks: Record<string, number>;
  meetingCompletions: number;
  enquiryCompletions: number;
  updatedAt: string;
}

export interface InfrastructureStatus {
  database: {
    provider: 'supabase_postgresql' | 'local_file_store';
    configured: boolean;
    supabaseUrlHost: string | null;
    publicBucket: string;
    privateBucket: string;
    rlsMigrationReady: boolean;
    automatedBackupsNote: string;
  };
  email: {
    provider: 'resend' | 'smtp_or_ses' | 'dashboard_queue_only';
    configured: boolean;
    fromAddress: string | null;
    hostOrEndpoint: string | null;
  };
  hosting: {
    target: 'vercel';
    vercelDeployment: boolean;
    appUrl: string | null;
    customDomainConfigured: boolean;
  };
}
