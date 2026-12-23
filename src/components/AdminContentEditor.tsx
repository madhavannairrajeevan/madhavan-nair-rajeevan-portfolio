import React, { useState } from 'react';
import { AlertTriangle, Eye, Save, X } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import {
  canPerformRoleAction,
  canTransitionContentStatus,
  validateAndParseMediaUrl,
} from '../shared/validation';
import { ContentPreviewModal } from './admin/ContentPreviewModal';
import { ExtraContentFieldsSection } from './admin/ExtraContentFieldsSection';
import { PublicationFieldsSection } from './admin/PublicationFieldsSection';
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
  onAssetCreated?: (asset: AssetRecord) => void;
}

export function AdminContentEditor({
  token,
  userRole,
  assets,
  initialItem,
  defaultType = 'publication',
  onSaved,
  onCancel,
  onAssetCreated,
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
    initialItem?.researchArea ||
      initialItem?.publication?.researchArea ||
      initialItem?.research?.researchArea ||
      ''
  );
  const [writingType, setWritingType] = useState<'Paper' | 'Book' | 'Article & Essay'>(
    initialItem?.writingType ||
      (initialItem?.contentType === 'publication'
        ? initialItem?.publication?.publicationType === 'Book'
          ? 'Book'
          : 'Paper'
        : 'Article & Essay')
  );
  const [authorsText, setAuthorsText] = useState(
    initialItem?.publication?.authors.map((a) => a.authorName).join(', ') || ''
  );
  const [pdfAssetId, setPdfAssetId] = useState<string>(initialItem?.publication?.pdfAssetId || '');
  const [pdfAuthorized, setPdfAuthorized] = useState(
    Boolean(initialItem?.publication?.pdfAuthorizedForPublic)
  );

  // Research fields
  const [collaboratorsText, setCollaboratorsText] = useState(
    (initialItem?.research?.collaborators || []).join(', ')
  );
  const [startDate, setStartDate] = useState(initialItem?.research?.startDate || '');
  const [endDate, setEndDate] = useState(initialItem?.research?.endDate || '');
  const [projectStatus, setProjectStatus] = useState<
    'Active' | 'Completed' | 'Institutional Program'
  >(initialItem?.research?.projectStatus || 'Active');
  const [researchImageUrl, setResearchImageUrl] = useState(
    initialItem?.research?.imageUrl || ''
  );

  // Media fields
  const [mediaType, setMediaType] = useState<
    'YouTube Video' | 'Podcast' | 'Interview' | 'Lecture' | 'Webinar' | 'Press'
  >(initialItem?.media?.mediaType || 'YouTube Video');
  const [pressOutlet, setPressOutlet] = useState(initialItem?.pressOutlet || '');
  const [mediaUrl, setMediaUrl] = useState(initialItem?.media?.externalUrl || '');
  const [mediaThumbnailUrl, setMediaThumbnailUrl] = useState(
    initialItem?.media?.thumbnailUrl || ''
  );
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
    initialItem?.gallery?.imageUrl || ''
  );
  const [galleryAssetId, setGalleryAssetId] = useState(initialItem?.gallery?.assetId || '');
  const [galleryAltText, setGalleryAltText] = useState(initialItem?.gallery?.altText || '');
  const [galleryCaption, setGalleryCaption] = useState(initialItem?.gallery?.caption || '');
  const [galleryCategory, setGalleryCategory] = useState<string>(
    initialItem?.gallery?.category || 'Institutional Leadership'
  );
  const [galleryCapturedDate, setGalleryCapturedDate] = useState(
    initialItem?.gallery?.capturedDate || String(new Date().getFullYear())
  );
  const [galleryLocation, setGalleryLocation] = useState(initialItem?.gallery?.location || '');
  const [galleryCredit, setGalleryCredit] = useState(
    initialItem?.gallery?.photographerCredit || 'Office of the Vice Chancellor'
  );
  const [displayOrder, setDisplayOrder] = useState(
    typeof initialItem?.displayOrder === 'number' && Number.isFinite(initialItem.displayOrder)
      ? String(initialItem.displayOrder)
      : ''
  );
  const [eventGroup, setEventGroup] = useState(initialItem?.eventGroup || '');

  const [dupWarning, setDupWarning] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const pdfAssets = assets.filter((a) => !a.mimeType.startsWith('image/'));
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
      researchArea: researchArea.trim() || undefined,
      writingType:
        contentType === 'publication' || contentType === 'article' || contentType === 'blog'
          ? writingType
          : undefined,
      pressOutlet: contentType === 'media' && mediaType === 'Press' ? pressOutlet.trim() || undefined : undefined,
      externalSourceUrl: externalSourceUrl.trim() || undefined,
      displayOrder:
        displayOrder.trim() !== '' && Number.isFinite(Number(displayOrder))
          ? Number(displayOrder)
          : (null as unknown as undefined),
      eventGroup:
        contentType === 'gallery'
          ? eventGroup.trim() || (null as unknown as undefined)
          : undefined,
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
        imageUrl: researchImageUrl.trim() || undefined,
      };
    } else if (contentType === 'media') {
      base.media = {
        provider: parsedMedia?.provider || 'external',
        mediaType,
        externalUrl: mediaUrl.trim(),
        embedUrl: parsedMedia?.embedUrl || null,
        duration: duration.trim() || undefined,
        recordedDate: recordedDate || undefined,
        thumbnailUrl: mediaThumbnailUrl.trim() || undefined,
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
              <option value="publication">Publication (Paper / Book)</option>
              <option value="research">Research Area Program</option>
              <option value="article">Article / Essay</option>
              <option value="blog">Blog / Opinion Essay</option>
              <option value="media">Media (Video / Podcast / Press)</option>
              <option value="talk_event">Talk / Event (Media &gt; Videos)</option>
              <option value="award">Award / Recognition</option>
              <option value="resource">Resource (Presentation / Report / Guide)</option>
              <option value="gallery">Photo Gallery (Media &gt; Photos)</option>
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

        {contentType === 'publication' ? (
          <PublicationFieldsSection
            token={token}
            onAssetCreated={onAssetCreated}
            pubType={pubType}
            setPubType={setPubType}
            writingType={writingType}
            setWritingType={setWritingType}
            pubYear={pubYear}
            setPubYear={setPubYear}
            doi={doi}
            setDoi={setDoi}
            onCheckDuplicate={checkDuplicate}
            journalOrSource={journalOrSource}
            setJournalOrSource={setJournalOrSource}
            researchArea={researchArea}
            setResearchArea={setResearchArea}
            authorsText={authorsText}
            setAuthorsText={setAuthorsText}
            volume={volume}
            setVolume={setVolume}
            issue={issue}
            setIssue={setIssue}
            pages={pages}
            setPages={setPages}
            abstractText={abstractText}
            setAbstractText={setAbstractText}
            pubSourceUrl={pubSourceUrl}
            setPubSourceUrl={setPubSourceUrl}
            pdfAssetId={pdfAssetId}
            setPdfAssetId={setPdfAssetId}
            pdfAuthorized={pdfAuthorized}
            setPdfAuthorized={setPdfAuthorized}
            pdfAssets={pdfAssets}
          />
        ) : (
          <ExtraContentFieldsSection
            token={token}
            onAssetCreated={onAssetCreated}
            contentType={contentType}
            researchArea={researchArea}
            setResearchArea={setResearchArea}
            writingType={writingType}
            setWritingType={setWritingType}
            pressOutlet={pressOutlet}
            setPressOutlet={setPressOutlet}
            projectStatus={projectStatus}
            setProjectStatus={setProjectStatus}
            researchImageUrl={researchImageUrl}
            setResearchImageUrl={setResearchImageUrl}
            collaboratorsText={collaboratorsText}
            setCollaboratorsText={setCollaboratorsText}
            startDate={startDate}
            setStartDate={setStartDate}
            endDate={endDate}
            setEndDate={setEndDate}
            mediaType={mediaType}
            setMediaType={setMediaType}
            recordedDate={recordedDate}
            setRecordedDate={setRecordedDate}
            duration={duration}
            setDuration={setDuration}
            mediaUrl={mediaUrl}
            setMediaUrl={setMediaUrl}
            mediaThumbnailUrl={mediaThumbnailUrl}
            setMediaThumbnailUrl={setMediaThumbnailUrl}
            parsedMedia={parsedMedia}
            eventName={eventName}
            setEventName={setEventName}
            venue={venue}
            setVenue={setVenue}
            eventDate={eventDate}
            setEventDate={setEventDate}
            eventType={eventType}
            setEventType={setEventType}
            eventRole={eventRole}
            setEventRole={setEventRole}
            awardingBody={awardingBody}
            setAwardingBody={setAwardingBody}
            awardYear={awardYear}
            setAwardYear={setAwardYear}
            awardCategory={awardCategory}
            setAwardCategory={setAwardCategory}
            resourceType={resourceType}
            setResourceType={setResourceType}
            resourceAssetId={resourceAssetId}
            setResourceAssetId={setResourceAssetId}
            resourceAuthorized={resourceAuthorized}
            setResourceAuthorized={setResourceAuthorized}
            pdfAssets={pdfAssets}
            galleryCategory={galleryCategory}
            setGalleryCategory={setGalleryCategory}
            galleryAssetId={galleryAssetId}
            setGalleryAssetId={setGalleryAssetId}
            galleryImageUrl={galleryImageUrl}
            setGalleryImageUrl={setGalleryImageUrl}
            galleryAltText={galleryAltText}
            setGalleryAltText={setGalleryAltText}
            galleryCaption={galleryCaption}
            setGalleryCaption={setGalleryCaption}
            galleryCapturedDate={galleryCapturedDate}
            setGalleryCapturedDate={setGalleryCapturedDate}
            galleryLocation={galleryLocation}
            setGalleryLocation={setGalleryLocation}
            galleryCredit={galleryCredit}
            setGalleryCredit={setGalleryCredit}
            displayOrder={displayOrder}
            setDisplayOrder={setDisplayOrder}
            eventGroup={eventGroup}
            setEventGroup={setEventGroup}
            imageAssets={imageAssets}
          />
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

      {previewOpen && (
        <ContentPreviewModal
          contentType={contentType}
          title={title}
          summary={summary}
          body={body}
          pubType={pubType}
          journalOrSource={journalOrSource}
          pubYear={pubYear}
          doi={doi}
          authorsText={authorsText}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </div>
  );
}
