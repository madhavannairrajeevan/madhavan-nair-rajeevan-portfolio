import React, { useState } from 'react';
import { AlertTriangle, Eye, Save, X } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import {
  canPerformRoleAction,
  canTransitionContentStatus,
  validateAndParseMediaUrl,
} from '../shared/validation';
import type {
  AssetRecord,
  ContentItem,
  ContentStatus,
  ContentType,
  PublicationType,
  UserRole,
  VerificationStatus,
} from '../shared/types';

interface AdminContentEditorProps {
  token: string;
  userRole: UserRole;
  assets: AssetRecord[];
  initialItem?: ContentItem | null;
  defaultType?: ContentType;
  onSaved: (item: ContentItem) => void;
  onCancel: () => void;
}

export function AdminContentEditor({
  token,
  userRole,
  assets,
  initialItem,
  defaultType = 'publication',
  onSaved,
  onCancel,
}: AdminContentEditorProps) {
  const isEditing = Boolean(initialItem);
  const [contentType, setContentType] = useState<ContentType>(
    initialItem?.contentType || defaultType
  );
  const [title, setTitle] = useState(initialItem?.title || '');
  const [summary, setSummary] = useState(initialItem?.summary || '');
  const [body, setBody] = useState(initialItem?.body || '');
  const [featured, setFeatured] = useState(Boolean(initialItem?.featured));
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus>(
    initialItem?.verificationStatus || 'pending_office_review'
  );
  const [tagsText, setTagsText] = useState((initialItem?.tags || []).join(', '));
  const [externalSourceUrl, setExternalSourceUrl] = useState(initialItem?.externalSourceUrl || '');

  // Publication fields
  const [pubType, setPubType] = useState<PublicationType>(
    initialItem?.publication?.publicationType || 'Journal Article'
  );
  const [journalOrSource, setJournalOrSource] = useState(
    initialItem?.publication?.journalOrSource || ''
  );
  const [pubYear, setPubYear] = useState(
    String(initialItem?.publication?.publicationYear || new Date().getFullYear())
  );
  const [doi, setDoi] = useState(initialItem?.publication?.doi || '');
  const [volume, setVolume] = useState(initialItem?.publication?.volume || '');
  const [issue, setIssue] = useState(initialItem?.publication?.issue || '');
  const [pages, setPages] = useState(initialItem?.publication?.pages || '');
  const [abstractText, setAbstractText] = useState(initialItem?.publication?.abstract || '');
  const [pubSourceUrl, setPubSourceUrl] = useState(initialItem?.publication?.sourceUrl || '');
  const [researchArea, setResearchArea] = useState(
    initialItem?.publication?.researchArea ||
      initialItem?.research?.researchArea ||
      'Monsoon Dynamics & Prediction'
  );
  const [authorsText, setAuthorsText] = useState(
    initialItem?.publication?.authors.map((a) => a.authorName).join(', ') || 'M. N. Rajeevan'
  );
  const [pdfAssetId, setPdfAssetId] = useState<string>(initialItem?.publication?.pdfAssetId || '');
  const [pdfAuthorized, setPdfAuthorized] = useState(
    Boolean(initialItem?.publication?.pdfAuthorizedForPublic)
  );

  // Research fields
  const [collaboratorsText, setCollaboratorsText] = useState(
    (initialItem?.research?.collaborators || []).join(', ')
  );
  const [startDate, setStartDate] = useState(initialItem?.research?.startDate || '2024');
  const [endDate, setEndDate] = useState(initialItem?.research?.endDate || 'Ongoing');
  const [projectStatus, setProjectStatus] = useState<
    'Active' | 'Completed' | 'Institutional Program'
  >(initialItem?.research?.projectStatus || 'Active');

  // Media fields
  const [mediaType, setMediaType] = useState<
    'YouTube Video' | 'Podcast' | 'Interview' | 'Lecture' | 'Webinar'
  >(initialItem?.media?.mediaType || 'YouTube Video');
  const [mediaUrl, setMediaUrl] = useState(initialItem?.media?.externalUrl || '');
  const [duration, setDuration] = useState(initialItem?.media?.duration || '');
  const [recordedDate, setRecordedDate] = useState(
    initialItem?.media?.recordedDate || new Date().toISOString().slice(0, 10)
  );

  // Talk & Event fields
  const [eventName, setEventName] = useState(initialItem?.talkEvent?.eventName || '');
  const [eventDate, setEventDate] = useState(
    initialItem?.talkEvent?.eventDate || new Date().toISOString().slice(0, 10)
  );
  const [venue, setVenue] = useState(initialItem?.talkEvent?.venue || '');
  const [eventType, setEventType] = useState<
    'Keynote' | 'Conference' | 'Panel' | 'Lecture' | 'Workshop' | 'Institutional Event'
  >(initialItem?.talkEvent?.eventType || 'Keynote');
  const [eventRole, setEventRole] = useState(initialItem?.talkEvent?.role || 'Keynote Speaker');

  // Award fields
  const [awardingBody, setAwardingBody] = useState(initialItem?.award?.awardingBody || '');
  const [awardYear, setAwardYear] = useState(
    String(initialItem?.award?.year || new Date().getFullYear())
  );
  const [awardCategory, setAwardCategory] = useState<
    'Academy Fellowship' | 'National Honor' | 'International Recognition' | 'Medal & Award'
  >(initialItem?.award?.category || 'Medal & Award');

  // Resource fields
  const [resourceType, setResourceType] = useState<
    'Report' | 'Presentation' | 'Policy Brief' | 'Dataset Guide' | 'Curriculum Vitae'
  >(initialItem?.resource?.resourceType || 'Report');
  const [resourceAssetId, setResourceAssetId] = useState(initialItem?.resource?.assetId || '');
  const [resourceAuthorized, setResourceAuthorized] = useState(
    Boolean(initialItem?.resource?.distributionAuthorized)
  );

  // Gallery photo fields
  const [galleryImageUrl, setGalleryImageUrl] = useState(
    initialItem?.gallery?.imageUrl || '/assets/aistudio/citations_dea0e816.jpg'
  );
  const [galleryAssetId, setGalleryAssetId] = useState(initialItem?.gallery?.assetId || '');
  const [galleryAltText, setGalleryAltText] = useState(initialItem?.gallery?.altText || '');
  const [galleryCaption, setGalleryCaption] = useState(initialItem?.gallery?.caption || '');
  const [galleryCategory, setGalleryCategory] = useState<
    'Institutional Leadership' | 'Scientific Conferences' | 'Field & Ocean Science' | 'Academic & Campus'
  >(initialItem?.gallery?.category || 'Institutional Leadership');
  const [galleryCapturedDate, setGalleryCapturedDate] = useState(
    initialItem?.gallery?.capturedDate || String(new Date().getFullYear())
  );
  const [galleryLocation, setGalleryLocation] = useState(initialItem?.gallery?.location || '');
  const [galleryCredit, setGalleryCredit] = useState(
    initialItem?.gallery?.photographerCredit || 'Office of the Vice Chancellor'
  );

  const [dupWarning, setDupWarning] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const pdfAssets = assets.filter((a) => a.mimeType === 'application/pdf');
  const imageAssets = assets.filter((a) => a.mimeType.startsWith('image/'));
  const parsedMedia = contentType === 'media' && mediaUrl ? validateAndParseMediaUrl(mediaUrl) : null;

  const checkDuplicate = async () => {
    if (contentType !== 'publication' || (!title.trim() && !doi.trim())) {
      setDupWarning(null);
      return;
    }
    try {
      const res = await api.checkPublicationDuplicate(token, {
        id: initialItem?.id,
        title,
        doi,
      });
      if (res.isDuplicate) {
        setDupWarning(
          `Duplicate detected (${res.reason === 'doi' ? 'DOI match' : 'Title match'}): "${res.matchedTitle}"`
        );
      } else {
        setDupWarning(null);
      }
    } catch {
      // Ignore transient check errors
    }
  };

  const buildPayload = (targetStatus: ContentStatus): Partial<ContentItem> => {
    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const base: Partial<ContentItem> = {
      contentType,
      title: title.trim(),
      summary: summary.trim(),
      body: body.trim(),
      status: targetStatus,
      featured,
      verificationStatus,
      tags,
      externalSourceUrl: externalSourceUrl.trim() || undefined,
    };

    if (contentType === 'publication') {
      base.publication = {
        publicationType: pubType,
        journalOrSource: journalOrSource.trim() || 'Pending Source Verification',
        publicationYear: Number(pubYear) || new Date().getFullYear(),
        doi: doi.trim() || undefined,
        volume: volume.trim() || undefined,
        issue: issue.trim() || undefined,
        pages: pages.trim() || undefined,
        abstract: abstractText.trim() || summary.trim(),
        sourceUrl: pubSourceUrl.trim() || undefined,
        researchArea: researchArea.trim() || 'Climate Science',
        authors: authorsText
          .split(',')
          .map((name) => name.trim())
          .filter(Boolean)
          .map((authorName, i) => ({ authorName, authorOrder: i + 1 })),
        pdfAssetId: pdfAssetId || null,
        pdfAuthorizedForPublic: pdfAuthorized,
      };
    } else if (contentType === 'research') {
      base.research = {
        researchArea: researchArea.trim() || 'Monsoon Dynamics',
        collaborators: collaboratorsText
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean),
        startDate,
        endDate,
        projectStatus,
        imageUrl:
          initialItem?.research?.imageUrl ||
          '/src/assets/images/hero_monsoon_atmosphere_1796714514344.webp',
      };
    } else if (contentType === 'media') {
      base.media = {
        provider: parsedMedia?.provider || 'external',
        mediaType,
        externalUrl: mediaUrl.trim(),
        embedUrl: parsedMedia?.embedUrl || null,
        duration: duration.trim() || undefined,
        recordedDate: recordedDate || undefined,
        thumbnailUrl:
          initialItem?.media?.thumbnailUrl ||
          '/src/assets/images/media_university_lecture_1796714513852.webp',
      };
    } else if (contentType === 'talk_event') {
      base.talkEvent = {
        eventName: eventName.trim() || title.trim(),
        eventDate,
        venue: venue.trim() || 'Bengaluru, India',
        eventType,
        role: eventRole.trim() || 'Speaker',
        externalUrl: externalSourceUrl.trim() || undefined,
      };
    } else if (contentType === 'award') {
      base.award = {
        awardingBody: awardingBody.trim() || 'Pending Awarding Body',
        year: Number(awardYear) || new Date().getFullYear(),
        category: awardCategory,
        sourceUrl: externalSourceUrl.trim() || undefined,
      };
    } else if (contentType === 'resource') {
      base.resource = {
        resourceType,
        publishedYear: Number(pubYear) || new Date().getFullYear(),
        assetId: resourceAssetId || null,
        externalUrl: externalSourceUrl.trim() || undefined,
        distributionAuthorized: resourceAuthorized,
      };
    } else if (contentType === 'gallery') {
      base.gallery = {
        imageUrl: galleryAssetId
          ? `/api/assets/${encodeURIComponent(galleryAssetId)}`
          : galleryImageUrl.trim(),
        assetId: galleryAssetId || null,
        altText: galleryAltText.trim() || title.trim(),
        caption: galleryCaption.trim() || summary.trim(),
        category: galleryCategory,
        capturedDate: galleryCapturedDate.trim() || undefined,
        location: galleryLocation.trim() || undefined,
        photographerCredit: galleryCredit.trim() || undefined,
      };
    }

    return base;
  };

  const handleSave = async (desiredStatus: ContentStatus) => {
    setError(null);
    if (!title.trim() || title.trim().length < 3) {
      setError('Title must be at least 3 characters.');
      return;
    }
    if (!summary.trim() || summary.trim().length < 10) {
      setError('Summary must be at least 10 characters.');
      return;
    }
    if (contentType === 'media' && (!mediaUrl.trim() || !parsedMedia?.valid)) {
      setError(parsedMedia?.error || 'Provide a valid https:// YouTube, podcast, or external media URL.');
      return;
    }
    if (contentType === 'gallery') {
      if (!galleryAssetId && !galleryImageUrl.trim()) {
        setError('Select an uploaded Media Library image or enter a valid image path/URL.');
        return;
      }
      if (!galleryAltText.trim() || galleryAltText.trim().length < 5) {
        setError('Provide accessible alt text (at least 5 characters) describing the photograph.');
        return;
      }
    }

    setSaving(true);
    try {
      const payload = buildPayload(desiredStatus);
      let saved: ContentItem;
      if (isEditing && initialItem) {
        const res = await api.updateContent(token, initialItem.id, payload);
        saved = res.item;
        if (desiredStatus !== initialItem.status) {
          const statusRes = await api.transitionContentStatus(token, initialItem.id, desiredStatus);
          saved = statusRes.item;
        }
      } else {
        const res = await api.createContent(token, payload);
        saved = res.item;
      }
      onSaved(saved);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save content.');
    } finally {
      setSaving(false);
    }
  };

  const canPublish = canPerformRoleAction(userRole, 'content:publish_unpublish');
  const currentStatus: ContentStatus = initialItem?.status || 'draft';

  return (
    <div className="border border-[#E5E0D5] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E0D5] px-6 py-4">
        <div>
          <p className="text-xs text-[#4A5B68]">
            {isEditing ? `Editing ${initialItem?.contentType.replace('_', ' ')}` : 'Create New Record'}
          </p>
          <h2 className="font-serif text-xl font-medium text-[#14212B]">
            {isEditing ? initialItem?.title : 'Content Entry Form'}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 border border-[#E5E0D5] bg-[#FBF9F4] px-3.5 py-2 text-xs font-medium text-[#14212B] hover:border-[#0F5C5E]"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Visitor Preview</span>
          </button>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close editor"
            className="inline-flex h-9 w-9 items-center justify-center border border-[#E5E0D5] text-[#4A5B68] hover:text-[#14212B]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="space-y-6 p-6">
        {error && (
          <div role="alert" className="border border-[#B91C1C]/35 bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]">
            {error}
          </div>
        )}

        {dupWarning && (
          <div className="flex items-start gap-2.5 border border-[#9A6B2F]/40 bg-[#FEFCE8] px-4 py-3 text-xs text-[#9A6B2F]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{dupWarning}</span>
          </div>
        )}

        <div className="grid gap-5 sm:grid-cols-3">
          <div>
            <label htmlFor="cms-type" className="block text-xs font-medium text-[#14212B]">
              Content Type
            </label>
            <select
              id="cms-type"
              disabled={isEditing}
              value={contentType}
              onChange={(e) => setContentType(e.target.value as ContentType)}
              className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm text-[#14212B] disabled:opacity-60"
            >
              <option value="publication">Publication</option>
              <option value="research">Research Program</option>
              <option value="article">Article / Essay</option>
              <option value="media">Media (Video / Podcast)</option>
              <option value="talk_event">Talk / Event</option>
              <option value="award">Award / Recognition</option>
              <option value="resource">Downloadable Resource</option>
              <option value="gallery">Photo Gallery</option>
            </select>
          </div>

          <div>
            <label htmlFor="cms-verification" className="block text-xs font-medium text-[#14212B]">
              Office Verification Status
            </label>
            <select
              id="cms-verification"
              value={verificationStatus}
              onChange={(e) => setVerificationStatus(e.target.value as VerificationStatus)}
              className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm text-[#14212B]"
            >
              <option value="verified">Verified by VC Office</option>
              <option value="pending_office_review">Pending Office Review</option>
            </select>
          </div>

          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2.5 text-sm text-[#14212B]">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="h-4 w-4 accent-[#0F5C5E]"
              />
              <span>Feature on Home page</span>
            </label>
          </div>
        </div>

        <div>
          <label htmlFor="cms-title" className="block text-xs font-medium text-[#14212B]">
            Title *
          </label>
          <input
            id="cms-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={checkDuplicate}
            className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 text-sm text-[#14212B]"
          />
        </div>

        <div>
          <label htmlFor="cms-summary" className="block text-xs font-medium text-[#14212B]">
            Concise Summary *
          </label>
          <textarea
            id="cms-summary"
            rows={2}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm text-[#14212B]"
          />
        </div>

        {/* Publication-Specific Fields */}
        {contentType === 'publication' && (
          <div className="space-y-4 border-t border-[#E5E0D5] pt-5">
            <h3 className="font-serif text-base font-medium text-[#14212B]">
              Publication Metadata
            </h3>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="pub-e-type" className="block text-xs font-medium text-[#14212B]">
                  Publication Type
                </label>
                <select
                  id="pub-e-type"
                  value={pubType}
                  onChange={(e) => setPubType(e.target.value as PublicationType)}
                  className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
                >
                  <option value="Journal Article">Journal Article</option>
                  <option value="Book">Book</option>
                  <option value="Book Chapter">Book Chapter</option>
                  <option value="Conference Paper">Conference Paper</option>
                  <option value="Technical Report">Technical Report</option>
                  <option value="Monograph">Monograph</option>
                </select>
              </div>
              <div>
                <label htmlFor="pub-e-year" className="block text-xs font-medium text-[#14212B]">
                  Publication Year
                </label>
                <input
                  id="pub-e-year"
                  type="number"
                  value={pubYear}
                  onChange={(e) => setPubYear(e.target.value)}
                  className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label htmlFor="pub-e-doi" className="block text-xs font-medium text-[#14212B]">
                  DOI (Duplicate-Checked)
                </label>
                <input
                  id="pub-e-doi"
                  type="text"
                  value={doi}
                  onChange={(e) => setDoi(e.target.value)}
                  onBlur={checkDuplicate}
                  placeholder="10.1007/..."
                  className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 font-mono text-sm"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="pub-e-journal" className="block text-xs font-medium text-[#14212B]">
                  Journal / Conference / Publisher
                </label>
                <input
                  id="pub-e-journal"
                  type="text"
                  value={journalOrSource}
                  onChange={(e) => setJournalOrSource(e.target.value)}
                  className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="pub-e-area" className="block text-xs font-medium text-[#14212B]">
                  Research Area
                </label>
                <input
                  id="pub-e-area"
                  type="text"
                  value={researchArea}
                  onChange={(e) => setResearchArea(e.target.value)}
                  className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <label htmlFor="pub-e-authors" className="block text-xs font-medium text-[#14212B]">
                  Authors (comma-separated)
                </label>
                <input
                  id="pub-e-authors"
                  type="text"
                  value={authorsText}
                  onChange={(e) => setAuthorsText(e.target.value)}
                  className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="pub-e-vol" className="block text-xs font-medium text-[#14212B]">
                  Volume / Issue
                </label>
                <div className="mt-1 flex gap-2">
                  <input
                    id="pub-e-vol"
                    type="text"
                    value={volume}
                    onChange={(e) => setVolume(e.target.value)}
                    placeholder="Vol"
                    className="w-1/2 border border-[#E5E0D5] bg-[#FBF9F4] px-2 py-2 text-xs"
                  />
                  <input
                    aria-label="Issue"
                    type="text"
                    value={issue}
                    onChange={(e) => setIssue(e.target.value)}
                    placeholder="No."
                    className="w-1/2 border border-[#E5E0D5] bg-[#FBF9F4] px-2 py-2 text-xs"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="pub-e-pages" className="block text-xs font-medium text-[#14212B]">
                  Page Range
                </label>
                <input
                  id="pub-e-pages"
                  type="text"
                  value={pages}
                  onChange={(e) => setPages(e.target.value)}
                  placeholder="296-306"
                  className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="pub-e-abstract" className="block text-xs font-medium text-[#14212B]">
                Abstract
              </label>
              <textarea
                id="pub-e-abstract"
                rows={3}
                value={abstractText}
                onChange={(e) => setAbstractText(e.target.value)}
                className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="pub-e-src" className="block text-xs font-medium text-[#14212B]">
                  External Publisher / Source URL
                </label>
                <input
                  id="pub-e-src"
                  type="url"
                  value={pubSourceUrl}
                  onChange={(e) => setPubSourceUrl(e.target.value)}
                  placeholder="https://..."
                  className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="pub-e-pdf" className="block text-xs font-medium text-[#14212B]">
                  Attached PDF (Media Library)
                </label>
                <select
                  id="pub-e-pdf"
                  value={pdfAssetId}
                  onChange={(e) => setPdfAssetId(e.target.value)}
                  className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
                >
                  <option value="">No PDF attached</option>
                  {pdfAssets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.originalName} ({a.accessLevel})
                    </option>
                  ))}
                </select>
                <label className="mt-2 flex items-center gap-2 text-xs text-[#4A5B68]">
                  <input
                    type="checkbox"
                    checked={pdfAuthorized}
                    onChange={(e) => setPdfAuthorized(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#0F5C5E]"
                  />
                  <span>Copyright &amp; public distribution authorized for this PDF</span>
                </label>
              </div>
            </div>
          </div>
        )}

        {/* Research-Specific Fields */}
        {contentType === 'research' && (
          <div className="grid gap-4 border-t border-[#E5E0D5] pt-5 sm:grid-cols-2">
            <div>
              <label htmlFor="res-e-area" className="block text-xs font-medium text-[#14212B]">
                Research Area
              </label>
              <input
                id="res-e-area"
                type="text"
                value={researchArea}
                onChange={(e) => setResearchArea(e.target.value)}
                className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="res-e-status" className="block text-xs font-medium text-[#14212B]">
                Program Status
              </label>
              <select
                id="res-e-status"
                value={projectStatus}
                onChange={(e) =>
                  setProjectStatus(e.target.value as 'Active' | 'Completed' | 'Institutional Program')
                }
                className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
              >
                <option value="Active">Active</option>
                <option value="Institutional Program">Institutional Program</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
            <div>
              <label htmlFor="res-e-collab" className="block text-xs font-medium text-[#14212B]">
                Collaborators (comma-separated)
              </label>
              <input
                id="res-e-collab"
                type="text"
                value={collaboratorsText}
                onChange={(e) => setCollaboratorsText(e.target.value)}
                className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="res-e-start" className="block text-xs font-medium text-[#14212B]">
                  Start Year
                </label>
                <input
                  id="res-e-start"
                  type="text"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label htmlFor="res-e-end" className="block text-xs font-medium text-[#14212B]">
                  End Year
                </label>
                <input
                  id="res-e-end"
                  type="text"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 font-mono text-sm"
                />
              </div>
            </div>
          </div>
        )}

        {/* Media-Specific Fields */}
        {contentType === 'media' && (
          <div className="space-y-4 border-t border-[#E5E0D5] pt-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="med-e-type" className="block text-xs font-medium text-[#14212B]">
                  Media Format
                </label>
                <select
                  id="med-e-type"
                  value={mediaType}
                  onChange={(e) =>
                    setMediaType(
                      e.target.value as
                        | 'YouTube Video'
                        | 'Podcast'
                        | 'Interview'
                        | 'Lecture'
                        | 'Webinar'
                    )
                  }
                  className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
                >
                  <option value="YouTube Video">YouTube Video</option>
                  <option value="Lecture">Lecture</option>
                  <option value="Interview">Interview</option>
                  <option value="Podcast">Podcast</option>
                  <option value="Webinar">Webinar</option>
                </select>
              </div>
              <div>
                <label htmlFor="med-e-date" className="block text-xs font-medium text-[#14212B]">
                  Recorded Date
                </label>
                <input
                  id="med-e-date"
                  type="date"
                  value={recordedDate}
                  onChange={(e) => setRecordedDate(e.target.value)}
                  className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label htmlFor="med-e-dur" className="block text-xs font-medium text-[#14212B]">
                  Duration (Optional)
                </label>
                <input
                  id="med-e-dur"
                  type="text"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  placeholder="45 min"
                  className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label htmlFor="med-e-url" className="block text-xs font-medium text-[#14212B]">
                External YouTube / Podcast URL *
              </label>
              <input
                id="med-e-url"
                type="url"
                value={mediaUrl}
                onChange={(e) => setMediaUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
              />
              {parsedMedia && (
                <p
                  className={`mt-1.5 text-xs ${
                    parsedMedia.valid ? 'text-[#0F5C5E]' : 'text-[#B91C1C]'
                  }`}
                >
                  {parsedMedia.valid
                    ? parsedMedia.embedUrl
                      ? `Validated ${parsedMedia.provider} URL — privacy-enhanced embed ready.`
                      : `Validated external ${parsedMedia.provider} URL — will render with graceful fallback link.`
                    : parsedMedia.error}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Talk & Event Fields */}
        {contentType === 'talk_event' && (
          <div className="grid gap-4 border-t border-[#E5E0D5] pt-5 sm:grid-cols-2">
            <div>
              <label htmlFor="evt-e-name" className="block text-xs font-medium text-[#14212B]">
                Event / Symposium Name
              </label>
              <input
                id="evt-e-name"
                type="text"
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
                className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="evt-e-venue" className="block text-xs font-medium text-[#14212B]">
                Venue / City
              </label>
              <input
                id="evt-e-venue"
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="evt-e-date" className="block text-xs font-medium text-[#14212B]">
                Event Date
              </label>
              <input
                id="evt-e-date"
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="evt-e-type" className="block text-xs font-medium text-[#14212B]">
                  Type
                </label>
                <select
                  id="evt-e-type"
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value as typeof eventType)}
                  className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-2 py-2 text-sm"
                >
                  <option value="Keynote">Keynote</option>
                  <option value="Conference">Conference</option>
                  <option value="Panel">Panel</option>
                  <option value="Lecture">Lecture</option>
                  <option value="Workshop">Workshop</option>
                  <option value="Institutional Event">Institutional Event</option>
                </select>
              </div>
              <div>
                <label htmlFor="evt-e-role" className="block text-xs font-medium text-[#14212B]">
                  Role
                </label>
                <input
                  id="evt-e-role"
                  type="text"
                  value={eventRole}
                  onChange={(e) => setEventRole(e.target.value)}
                  className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-2 py-2 text-sm"
                />
              </div>
            </div>
          </div>
        )}

        {/* Award Fields */}
        {contentType === 'award' && (
          <div className="grid gap-4 border-t border-[#E5E0D5] pt-5 sm:grid-cols-3">
            <div>
              <label htmlFor="awd-e-body" className="block text-xs font-medium text-[#14212B]">
                Awarding Body
              </label>
              <input
                id="awd-e-body"
                type="text"
                value={awardingBody}
                onChange={(e) => setAwardingBody(e.target.value)}
                className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="awd-e-year" className="block text-xs font-medium text-[#14212B]">
                Year
              </label>
              <input
                id="awd-e-year"
                type="number"
                value={awardYear}
                onChange={(e) => setAwardYear(e.target.value)}
                className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label htmlFor="awd-e-cat" className="block text-xs font-medium text-[#14212B]">
                Category
              </label>
              <select
                id="awd-e-cat"
                value={awardCategory}
                onChange={(e) => setAwardCategory(e.target.value as typeof awardCategory)}
                className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
              >
                <option value="Academy Fellowship">Academy Fellowship</option>
                <option value="Medal & Award">Medal &amp; Award</option>
                <option value="National Honor">National Honor</option>
                <option value="International Recognition">International Recognition</option>
              </select>
            </div>
          </div>
        )}

        {/* Resource Fields */}
        {contentType === 'resource' && (
          <div className="grid gap-4 border-t border-[#E5E0D5] pt-5 sm:grid-cols-2">
            <div>
              <label htmlFor="rsc-e-type" className="block text-xs font-medium text-[#14212B]">
                Resource Type
              </label>
              <select
                id="rsc-e-type"
                value={resourceType}
                onChange={(e) => setResourceType(e.target.value as typeof resourceType)}
                className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
              >
                <option value="Report">Report</option>
                <option value="Presentation">Presentation</option>
                <option value="Policy Brief">Policy Brief</option>
                <option value="Dataset Guide">Dataset Guide</option>
                <option value="Curriculum Vitae">Curriculum Vitae</option>
              </select>
            </div>
            <div>
              <label htmlFor="rsc-e-asset" className="block text-xs font-medium text-[#14212B]">
                Downloadable PDF (Media Library)
              </label>
              <select
                id="rsc-e-asset"
                value={resourceAssetId}
                onChange={(e) => setResourceAssetId(e.target.value)}
                className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
              >
                <option value="">External link only</option>
                {pdfAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.originalName} ({a.accessLevel})
                  </option>
                ))}
              </select>
              <label className="mt-2 flex items-center gap-2 text-xs text-[#4A5B68]">
                <input
                  type="checkbox"
                  checked={resourceAuthorized}
                  onChange={(e) => setResourceAuthorized(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#0F5C5E]"
                />
                <span>Public distribution authorized</span>
              </label>
            </div>
          </div>
        )}

        {/* Photo Gallery Fields */}
        {contentType === 'gallery' && (
          <div className="space-y-4 border-t border-[#E5E0D5] pt-5">
            <h3 className="font-serif text-base font-medium text-[#14212B]">
              Photo Gallery Metadata
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="gal-e-cat" className="block text-xs font-medium text-[#14212B]">
                  Gallery Category
                </label>
                <select
                  id="gal-e-cat"
                  value={galleryCategory}
                  onChange={(e) => setGalleryCategory(e.target.value as typeof galleryCategory)}
                  className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
                >
                  <option value="Institutional Leadership">Institutional Leadership</option>
                  <option value="Scientific Conferences">Scientific Conferences</option>
                  <option value="Field & Ocean Science">Field &amp; Ocean Science</option>
                  <option value="Academic & Campus">Academic &amp; Campus</option>
                </select>
              </div>
              <div>
                <label htmlFor="gal-e-asset" className="block text-xs font-medium text-[#14212B]">
                  Uploaded Image (Media Library)
                </label>
                <select
                  id="gal-e-asset"
                  value={galleryAssetId}
                  onChange={(e) => setGalleryAssetId(e.target.value)}
                  className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
                >
                  <option value="">Use image URL / path below</option>
                  {imageAssets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.originalName} ({a.accessLevel})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {!galleryAssetId && (
              <div>
                <label htmlFor="gal-e-url" className="block text-xs font-medium text-[#14212B]">
                  Photograph URL or Workspace Asset Path
                </label>
                <input
                  id="gal-e-url"
                  type="text"
                  value={galleryImageUrl}
                  onChange={(e) => setGalleryImageUrl(e.target.value)}
                  placeholder="/assets/... or https://..."
                  className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
                />
              </div>
            )}

            <div>
              <label htmlFor="gal-e-alt" className="block text-xs font-medium text-[#14212B]">
                Accessible Alt Text *
              </label>
              <input
                id="gal-e-alt"
                type="text"
                value={galleryAltText}
                onChange={(e) => setGalleryAltText(e.target.value)}
                placeholder="Describe who or what appears in the photograph for screen readers"
                className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="gal-e-caption" className="block text-xs font-medium text-[#14212B]">
                Display Caption
              </label>
              <input
                id="gal-e-caption"
                type="text"
                value={galleryCaption}
                onChange={(e) => setGalleryCaption(e.target.value)}
                placeholder="Editorial caption shown beneath the photograph and in lightbox"
                className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="gal-e-date" className="block text-xs font-medium text-[#14212B]">
                  Year / Date Captured
                </label>
                <input
                  id="gal-e-date"
                  type="text"
                  value={galleryCapturedDate}
                  onChange={(e) => setGalleryCapturedDate(e.target.value)}
                  placeholder="2025"
                  className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label htmlFor="gal-e-loc" className="block text-xs font-medium text-[#14212B]">
                  Location
                </label>
                <input
                  id="gal-e-loc"
                  type="text"
                  value={galleryLocation}
                  onChange={(e) => setGalleryLocation(e.target.value)}
                  placeholder="Atria University, Bengaluru"
                  className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="gal-e-credit" className="block text-xs font-medium text-[#14212B]">
                  Photographer / Archive Credit
                </label>
                <input
                  id="gal-e-credit"
                  type="text"
                  value={galleryCredit}
                  onChange={(e) => setGalleryCredit(e.target.value)}
                  className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>
        )}

        <div>
          <label htmlFor="cms-body" className="block text-xs font-medium text-[#14212B]">
            Detailed Body Text (Separate paragraphs with a blank line)
          </label>
          <textarea
            id="cms-body"
            rows={5}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm text-[#14212B]"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="cms-tags" className="block text-xs font-medium text-[#14212B]">
              Tags / Keywords (comma-separated)
            </label>
            <input
              id="cms-tags"
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="Monsoon, Climate Services, MoES"
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
            />
          </div>
          {contentType !== 'media' && contentType !== 'publication' && (
            <div>
              <label htmlFor="cms-ext" className="block text-xs font-medium text-[#14212B]">
                External Source URL (Optional)
              </label>
              <input
                id="cms-ext"
                type="url"
                value={externalSourceUrl}
                onChange={(e) => setExternalSourceUrl(e.target.value)}
                placeholder="https://..."
                className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
              />
            </div>
          )}
        </div>

        {/* Lifecycle Action Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E0D5] pt-5">
          <div className="text-xs text-[#4A5B68]">
            Current state: <strong className="font-mono text-[#14212B]">{currentStatus}</strong>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave('draft')}
              className="inline-flex items-center gap-1.5 border border-[#E5E0D5] bg-[#FBF9F4] px-4 py-2 text-xs font-medium text-[#14212B] hover:border-[#0F5C5E]"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Save Draft</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave('review')}
              className="border border-[#0F5C5E] bg-white px-4 py-2 text-xs font-medium text-[#0F5C5E] hover:bg-[#0F5C5E]/5"
            >
              Submit for Review
            </button>
            {canPublish && canTransitionContentStatus(userRole, currentStatus, 'published') && (
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave('published')}
                className="bg-[#0F5C5E] px-4 py-2 text-xs font-medium text-white hover:bg-[#0B4648]"
              >
                {saving ? 'Saving...' : 'Publish Live'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Live Visitor Preview Modal */}
      {previewOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Visitor Preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14212B]/55 p-4"
        >
          <div className="max-h-[88vh] w-full max-w-3xl overflow-y-auto border border-[#E5E0D5] bg-[#FBF9F4] p-7">
            <div className="flex items-center justify-between border-b border-[#E5E0D5] pb-4">
              <p className="text-xs font-medium text-[#0F5C5E]">
                Unpublished Visitor Preview · {contentType.replace('_', ' ')}
              </p>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#4A5B68] hover:text-[#14212B]"
              >
                <X className="h-4 w-4" />
                <span>Close Preview</span>
              </button>
            </div>
            <h3 className="mt-6 font-serif text-3xl font-medium text-[#14212B]">
              {title || 'Untitled Entry'}
            </h3>
            <p className="mt-3 text-base leading-relaxed text-[#4A5B68]">
              {summary || 'No summary entered yet.'}
            </p>
            {contentType === 'publication' && (
              <div className="mt-5 border-y border-[#E5E0D5] py-4 text-xs text-[#4A5B68]">
                {pubType} · {journalOrSource || 'Journal'} · {pubYear}
                {doi ? ` · DOI: ${doi}` : ''}
                <div className="mt-1 text-[#14212B]">Authors: {authorsText}</div>
              </div>
            )}
            {body && (
              <div className="mt-6 space-y-4 text-sm leading-[1.8] text-[#4A5B68]">
                {body.split('\n\n').map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
