import { AssetDropzone } from './AssetDropzone';
import type { AssetRecord, ContentType } from '../../shared/types';
import type { validateAndParseMediaUrl } from '../../shared/validation';

export type MediaFormat = 'YouTube Video' | 'Podcast' | 'Interview' | 'Lecture' | 'Webinar' | 'Press';
export type EventTypeOption =
  | 'Keynote'
  | 'Conference'
  | 'Panel'
  | 'Lecture'
  | 'Workshop'
  | 'Institutional Event';
export type AwardCategoryOption =
  | 'Academy Fellowship'
  | 'National Honor'
  | 'International Recognition'
  | 'Medal & Award';
export type ResourceTypeOption =
  | 'Report'
  | 'Presentation'
  | 'Policy Brief'
  | 'Dataset Guide'
  | 'Curriculum Vitae';
export const GALLERY_CATEGORIES = [
  'Institutional Leadership',
  'Scientific Conferences',
  'Ocean Science',
  'Academic & Campus',
  'Academic Lectures',
  'Atria University',
  'Awards & Honours',
  'Books & Monographs',
] as const;
export type GalleryCategoryOption = string;
export type ProjectStatusOption = 'Active' | 'Completed' | 'Institutional Program';

interface ExtraContentFieldsSectionProps {
  token: string;
  onAssetCreated?: (asset: AssetRecord) => void;
  contentType: ContentType;
  researchArea: string;
  setResearchArea: (v: string) => void;
  writingType: 'Paper' | 'Book' | 'Article & Essay';
  setWritingType: (v: 'Paper' | 'Book' | 'Article & Essay') => void;
  pressOutlet: string;
  setPressOutlet: (v: string) => void;
  projectStatus: ProjectStatusOption;
  setProjectStatus: (v: ProjectStatusOption) => void;
  researchImageUrl: string;
  setResearchImageUrl: (v: string) => void;
  collaboratorsText: string;
  setCollaboratorsText: (v: string) => void;
  startDate: string;
  setStartDate: (v: string) => void;
  endDate: string;
  setEndDate: (v: string) => void;
  mediaType: MediaFormat;
  setMediaType: (v: MediaFormat) => void;
  recordedDate: string;
  setRecordedDate: (v: string) => void;
  duration: string;
  setDuration: (v: string) => void;
  mediaUrl: string;
  setMediaUrl: (v: string) => void;
  mediaThumbnailUrl: string;
  setMediaThumbnailUrl: (v: string) => void;
  parsedMedia: ReturnType<typeof validateAndParseMediaUrl> | null;
  eventName: string;
  setEventName: (v: string) => void;
  venue: string;
  setVenue: (v: string) => void;
  eventDate: string;
  setEventDate: (v: string) => void;
  eventType: EventTypeOption;
  setEventType: (v: EventTypeOption) => void;
  eventRole: string;
  setEventRole: (v: string) => void;
  awardingBody: string;
  setAwardingBody: (v: string) => void;
  awardYear: string;
  setAwardYear: (v: string) => void;
  awardCategory: AwardCategoryOption;
  setAwardCategory: (v: AwardCategoryOption) => void;
  resourceType: ResourceTypeOption;
  setResourceType: (v: ResourceTypeOption) => void;
  resourceAssetId: string;
  setResourceAssetId: (v: string) => void;
  resourceAuthorized: boolean;
  setResourceAuthorized: (v: boolean) => void;
  pdfAssets: AssetRecord[];
  galleryCategory: GalleryCategoryOption;
  setGalleryCategory: (v: GalleryCategoryOption) => void;
  galleryAssetId: string;
  setGalleryAssetId: (v: string) => void;
  galleryImageUrl: string;
  setGalleryImageUrl: (v: string) => void;
  galleryAltText: string;
  setGalleryAltText: (v: string) => void;
  galleryCaption: string;
  setGalleryCaption: (v: string) => void;
  galleryCapturedDate: string;
  setGalleryCapturedDate: (v: string) => void;
  galleryLocation: string;
  setGalleryLocation: (v: string) => void;
  galleryCredit: string;
  setGalleryCredit: (v: string) => void;
  displayOrder: string;
  setDisplayOrder: (v: string) => void;
  eventGroup: string;
  setEventGroup: (v: string) => void;
  imageAssets: AssetRecord[];
}

export function ExtraContentFieldsSection(props: ExtraContentFieldsSectionProps) {
  const { contentType } = props;

  if (contentType === 'article' || contentType === 'blog') {
    return (
      <div className="grid gap-4 border-t border-[#E5E0D5] pt-5 sm:grid-cols-2">
        <div>
          <label htmlFor="art-e-area" className="block text-xs font-medium text-[#14212B]">
            Research Area (for Research &amp; Publications Filter)
          </label>
          <input
            id="art-e-area"
            type="text"
            value={props.researchArea}
            onChange={(e) => props.setResearchArea(e.target.value)}
            placeholder="e.g. Monsoon Dynamics & Prediction"
            className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label htmlFor="art-e-tabtype" className="block text-xs font-medium text-[#14212B]">
            Public Tab Category
          </label>
          <select
            id="art-e-tabtype"
            value={props.writingType}
            onChange={(e) =>
              props.setWritingType(e.target.value as 'Paper' | 'Book' | 'Article & Essay')
            }
            className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
          >
            <option value="Article & Essay">Article &amp; Essay</option>
            <option value="Paper">Paper</option>
            <option value="Book">Book</option>
          </select>
        </div>
      </div>
    );
  }

  if (contentType === 'research') {
    return (
      <div className="grid gap-4 border-t border-[#E5E0D5] pt-5 sm:grid-cols-2">
        <div>
          <label htmlFor="res-e-area" className="block text-xs font-medium text-[#14212B]">
            Research Area
          </label>
          <input
            id="res-e-area"
            type="text"
            value={props.researchArea}
            onChange={(e) => props.setResearchArea(e.target.value)}
            className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label htmlFor="res-e-status" className="block text-xs font-medium text-[#14212B]">
            Program Status
          </label>
          <select
            id="res-e-status"
            value={props.projectStatus}
            onChange={(e) => props.setProjectStatus(e.target.value as ProjectStatusOption)}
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
            value={props.collaboratorsText}
            onChange={(e) => props.setCollaboratorsText(e.target.value)}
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
              value={props.startDate}
              onChange={(e) => props.setStartDate(e.target.value)}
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
              value={props.endDate}
              onChange={(e) => props.setEndDate(e.target.value)}
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 font-mono text-sm"
            />
          </div>
        </div>
        <div className="sm:col-span-2 space-y-2">
          <label htmlFor="res-e-img" className="block text-xs font-medium text-[#14212B]">
            Cover Image (Drag &amp; drop, browse, or paste URL)
          </label>
          <AssetDropzone
            compact
            token={props.token}
            category="image"
            accept=".jpg,.jpeg,.png,.webp"
            label="Drag & drop a cover image here, or click to upload"
            hint="JPG, PNG, or WebP (max 15 MB)"
            onUploaded={(asset) => {
              props.onAssetCreated?.(asset);
              props.setResearchImageUrl(`/api/assets/${encodeURIComponent(asset.id)}`);
            }}
          />
          <div className="flex items-center gap-3">
            {props.researchImageUrl && (
              <img
                src={props.researchImageUrl}
                alt="Research cover preview"
                className="h-12 w-16 shrink-0 border border-[#E5E0D5] bg-[#FBF9F4] object-cover"
              />
            )}
            <input
              id="res-e-img"
              type="text"
              value={props.researchImageUrl}
              onChange={(e) => props.setResearchImageUrl(e.target.value)}
              placeholder="https://... or /api/assets/..."
              className="w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
            />
          </div>
        </div>
      </div>
    );
  }

  if (contentType === 'media') {
    return (
      <div className="space-y-4 border-t border-[#E5E0D5] pt-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="med-e-type" className="block text-xs font-medium text-[#14212B]">
              Media Format
            </label>
            <select
              id="med-e-type"
              value={props.mediaType}
              onChange={(e) => props.setMediaType(e.target.value as MediaFormat)}
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
            >
              <option value="YouTube Video">YouTube Video</option>
              <option value="Lecture">Lecture</option>
              <option value="Interview">Interview</option>
              <option value="Podcast">Podcast</option>
              <option value="Webinar">Webinar</option>
              <option value="Press">Press (Newspaper / Magazine Coverage)</option>
            </select>
          </div>
          <div>
            <label htmlFor="med-e-date" className="block text-xs font-medium text-[#14212B]">
              Recorded Date
            </label>
            <input
              id="med-e-date"
              type="date"
              value={props.recordedDate}
              onChange={(e) => props.setRecordedDate(e.target.value)}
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
              value={props.duration}
              onChange={(e) => props.setDuration(e.target.value)}
              placeholder="45 min"
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
            />
          </div>
        </div>
        {props.mediaType === 'Press' && (
          <div>
            <label htmlFor="med-e-outlet" className="block text-xs font-medium text-[#14212B]">
              Press Publication / Outlet (e.g. Hindustan Times, The Hindu)
            </label>
            <input
              id="med-e-outlet"
              type="text"
              value={props.pressOutlet}
              onChange={(e) => props.setPressOutlet(e.target.value)}
              placeholder="e.g. Hindustan Times"
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
            />
          </div>
        )}
        <div>
          <label htmlFor="med-e-url" className="block text-xs font-medium text-[#14212B]">
            External YouTube / Podcast URL *
          </label>
          <input
            id="med-e-url"
            type="url"
            value={props.mediaUrl}
            onChange={(e) => props.setMediaUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=..."
            className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
          />
          {props.parsedMedia && (
            <p
              className={`mt-1.5 text-xs ${
                props.parsedMedia.valid ? 'text-[#0F5C5E]' : 'text-[#B91C1C]'
              }`}
            >
              {props.parsedMedia.valid
                ? props.parsedMedia.embedUrl
                  ? `Validated ${props.parsedMedia.provider} URL — privacy-enhanced embed ready.`
                  : `Validated external ${props.parsedMedia.provider} URL — will render with graceful fallback link.`
                : props.parsedMedia.error}
            </p>
          )}
        </div>
        <div className="space-y-2">
          <label htmlFor="med-e-thumb" className="block text-xs font-medium text-[#14212B]">
            Thumbnail Image (Optional — drag &amp; drop or paste URL)
          </label>
          <AssetDropzone
            compact
            token={props.token}
            category="image"
            accept=".jpg,.jpeg,.png,.webp"
            label="Drag & drop a thumbnail image here, or click to upload"
            hint="JPG, PNG, or WebP (max 15 MB)"
            onUploaded={(asset) => {
              props.onAssetCreated?.(asset);
              props.setMediaThumbnailUrl(`/api/assets/${encodeURIComponent(asset.id)}`);
            }}
          />
          <div className="flex items-center gap-3">
            {props.mediaThumbnailUrl && (
              <img
                src={props.mediaThumbnailUrl}
                alt="Media thumbnail preview"
                className="h-12 w-16 shrink-0 border border-[#E5E0D5] bg-[#FBF9F4] object-cover"
              />
            )}
            <input
              id="med-e-thumb"
              type="text"
              value={props.mediaThumbnailUrl}
              onChange={(e) => props.setMediaThumbnailUrl(e.target.value)}
              placeholder="https://... or /api/assets/..."
              className="w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div className="max-w-xs">
          <label htmlFor="med-e-order" className="block text-xs font-medium text-[#14212B]">
            Display Order (Optional)
          </label>
          <input
            id="med-e-order"
            type="number"
            step="1"
            value={props.displayOrder}
            onChange={(e) => props.setDisplayOrder(e.target.value)}
            placeholder="Auto (newest first)"
            className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 font-mono text-sm"
          />
          <p className="mt-1 text-[11px] text-[#4A5B68]">
            Lower numbers appear first on Media &rarr; Videos. Leave blank for automatic date order.
          </p>
        </div>
      </div>
    );
  }

  if (contentType === 'talk_event') {
    return (
      <div className="grid gap-4 border-t border-[#E5E0D5] pt-5 sm:grid-cols-2">
        <div>
          <label htmlFor="evt-e-name" className="block text-xs font-medium text-[#14212B]">
            Event / Symposium Name
          </label>
          <input
            id="evt-e-name"
            type="text"
            value={props.eventName}
            onChange={(e) => props.setEventName(e.target.value)}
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
            value={props.venue}
            onChange={(e) => props.setVenue(e.target.value)}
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
            value={props.eventDate}
            onChange={(e) => props.setEventDate(e.target.value)}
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
              value={props.eventType}
              onChange={(e) => props.setEventType(e.target.value as EventTypeOption)}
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
              value={props.eventRole}
              onChange={(e) => props.setEventRole(e.target.value)}
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-2 py-2 text-sm"
            />
          </div>
        </div>
        <div className="sm:col-span-2 max-w-xs">
          <label htmlFor="evt-e-order" className="block text-xs font-medium text-[#14212B]">
            Display Order (Optional)
          </label>
          <input
            id="evt-e-order"
            type="number"
            step="1"
            value={props.displayOrder}
            onChange={(e) => props.setDisplayOrder(e.target.value)}
            placeholder="Auto (newest first)"
            className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 font-mono text-sm"
          />
          <p className="mt-1 text-[11px] text-[#4A5B68]">
            Lower numbers appear first on Media &rarr; Videos. Leave blank for automatic date order.
          </p>
        </div>
      </div>
    );
  }

  if (contentType === 'award') {
    return (
      <div className="grid gap-4 border-t border-[#E5E0D5] pt-5 sm:grid-cols-3">
        <div>
          <label htmlFor="awd-e-body" className="block text-xs font-medium text-[#14212B]">
            Awarding Body
          </label>
          <input
            id="awd-e-body"
            type="text"
            value={props.awardingBody}
            onChange={(e) => props.setAwardingBody(e.target.value)}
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
            value={props.awardYear}
            onChange={(e) => props.setAwardYear(e.target.value)}
            className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 font-mono text-sm"
          />
        </div>
        <div>
          <label htmlFor="awd-e-cat" className="block text-xs font-medium text-[#14212B]">
            Category
          </label>
          <select
            id="awd-e-cat"
            value={props.awardCategory}
            onChange={(e) => props.setAwardCategory(e.target.value as AwardCategoryOption)}
            className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
          >
            <option value="Academy Fellowship">Academy Fellowship</option>
            <option value="Medal & Award">Medal &amp; Award</option>
            <option value="National Honor">National Honor</option>
            <option value="International Recognition">International Recognition</option>
          </select>
        </div>
      </div>
    );
  }

  if (contentType === 'resource') {
    return (
      <div className="grid gap-4 border-t border-[#E5E0D5] pt-5 sm:grid-cols-2">
        <div>
          <label htmlFor="rsc-e-type" className="block text-xs font-medium text-[#14212B]">
            Resource Type
          </label>
          <select
            id="rsc-e-type"
            value={props.resourceType}
            onChange={(e) => props.setResourceType(e.target.value as ResourceTypeOption)}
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
            Downloadable File (PDF / PPT / PPTX)
          </label>
          <select
            id="rsc-e-asset"
            value={props.resourceAssetId}
            onChange={(e) => props.setResourceAssetId(e.target.value)}
            className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
          >
            <option value="">External link only</option>
            {props.pdfAssets.map((a) => (
              <option key={a.id} value={a.id}>
                {a.originalName}
              </option>
            ))}
          </select>
          <div className="mt-2">
            <AssetDropzone
              compact
              token={props.token}
              category="document"
              accept=".pdf,.ppt,.pptx"
              label="Drag & drop PDF / PPT / PPTX here, or click to upload"
              hint="Max 15 MB — uploads straight to Supabase Storage & selects automatically"
              onUploaded={(asset) => {
                props.onAssetCreated?.(asset);
                props.setResourceAssetId(asset.id);
              }}
            />
          </div>
          <label className="mt-2 flex items-center gap-2 text-xs text-[#4A5B68]">
            <input
              type="checkbox"
              checked={props.resourceAuthorized}
              onChange={(e) => props.setResourceAuthorized(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#0F5C5E]"
            />
            <span>Public distribution authorized</span>
          </label>
        </div>
      </div>
    );
  }

  if (contentType === 'gallery') {
    return (
      <div className="space-y-4 border-t border-[#E5E0D5] pt-5">
        <h3 className="font-serif text-base font-medium text-[#14212B]">Photo Gallery Metadata</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="gal-e-cat" className="block text-xs font-medium text-[#14212B]">
              Gallery Category
            </label>
            <input
              id="gal-e-cat"
              type="text"
              list="gallery-categories-list"
              value={props.galleryCategory}
              onChange={(e) => props.setGalleryCategory(e.target.value)}
              placeholder="Choose or type a category"
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
            />
            <datalist id="gallery-categories-list">
              {GALLERY_CATEGORIES.map((cat) => (
                <option key={cat} value={cat} />
              ))}
            </datalist>
          </div>
          <div>
            <label htmlFor="gal-e-asset" className="block text-xs font-medium text-[#14212B]">
              Uploaded Image (Media Library)
            </label>
            <select
              id="gal-e-asset"
              value={props.galleryAssetId}
              onChange={(e) => props.setGalleryAssetId(e.target.value)}
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
            >
              <option value="">Use image URL / path below</option>
              {props.imageAssets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.originalName}
                </option>
              ))}
            </select>
          </div>
        </div>

        <AssetDropzone
          token={props.token}
          category="image"
          accept=".jpg,.jpeg,.png,.webp"
          label="Drag & drop a photograph here, or click to browse"
          hint="JPG, PNG, or WebP (max 15 MB) — uploads straight to Supabase Storage & selects it"
          onUploaded={(asset) => {
            props.onAssetCreated?.(asset);
            props.setGalleryAssetId(asset.id);
            props.setGalleryImageUrl(`/api/assets/${encodeURIComponent(asset.id)}`);
          }}
        />

        {(props.galleryAssetId || props.galleryImageUrl) && (
          <div className="flex items-center gap-3 border border-[#E5E0D5] bg-[#FBF9F4] p-2.5 text-xs text-[#4A5B68]">
            <img
              src={
                props.galleryAssetId
                  ? `/api/assets/${encodeURIComponent(props.galleryAssetId)}?variant=thumb`
                  : props.galleryImageUrl
              }
              alt={props.galleryAltText || 'Selected photo preview'}
              className="h-14 w-20 shrink-0 border border-[#E5E0D5] bg-white object-cover"
            />
            <span className="truncate">
              {props.galleryAssetId
                ? `Selected asset: ${props.imageAssets.find((a) => a.id === props.galleryAssetId)?.originalName || props.galleryAssetId}`
                : props.galleryImageUrl}
            </span>
          </div>
        )}

        {!props.galleryAssetId && (
          <div>
            <label htmlFor="gal-e-url" className="block text-xs font-medium text-[#14212B]">
              Photograph URL or Workspace Asset Path
            </label>
            <input
              id="gal-e-url"
              type="text"
              value={props.galleryImageUrl}
              onChange={(e) => props.setGalleryImageUrl(e.target.value)}
              placeholder="https://..."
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
            value={props.galleryAltText}
            onChange={(e) => props.setGalleryAltText(e.target.value)}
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
            value={props.galleryCaption}
            onChange={(e) => props.setGalleryCaption(e.target.value)}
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
              value={props.galleryCapturedDate}
              onChange={(e) => props.setGalleryCapturedDate(e.target.value)}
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
              value={props.galleryLocation}
              onChange={(e) => props.setGalleryLocation(e.target.value)}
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
              value={props.galleryCredit}
              onChange={(e) => props.setGalleryCredit(e.target.value)}
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="gal-e-group" className="block text-xs font-medium text-[#14212B]">
              Event Group / Album Name (Optional)
            </label>
            <input
              id="gal-e-group"
              type="text"
              value={props.eventGroup}
              onChange={(e) => props.setEventGroup(e.target.value)}
              placeholder="e.g. Atria University Convocation 2025"
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
            />
            <p className="mt-1 text-[11px] text-[#4A5B68]">
              Overrides automatic grouping on Media &rarr; Photos so photos with the same name appear together.
            </p>
          </div>
          <div>
            <label htmlFor="gal-e-order" className="block text-xs font-medium text-[#14212B]">
              Display Order (Optional)
            </label>
            <input
              id="gal-e-order"
              type="number"
              step="1"
              value={props.displayOrder}
              onChange={(e) => props.setDisplayOrder(e.target.value)}
              placeholder="Auto (photo number / date)"
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 font-mono text-sm"
            />
            <p className="mt-1 text-[11px] text-[#4A5B68]">
              Lower numbers appear first within an album and promote the album higher on Media &rarr; Photos.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
