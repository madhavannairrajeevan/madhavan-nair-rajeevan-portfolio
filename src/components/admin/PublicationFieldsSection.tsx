import { AssetDropzone } from './AssetDropzone';
import type { AssetRecord, PublicationType } from '../../shared/types';

interface PublicationFieldsSectionProps {
  token: string;
  onAssetCreated?: (asset: AssetRecord) => void;
  pubType: PublicationType;
  setPubType: (value: PublicationType) => void;
  writingType: 'Paper' | 'Book' | 'Article & Essay';
  setWritingType: (value: 'Paper' | 'Book' | 'Article & Essay') => void;
  pubYear: string;
  setPubYear: (value: string) => void;
  doi: string;
  setDoi: (value: string) => void;
  onCheckDuplicate: () => void;
  journalOrSource: string;
  setJournalOrSource: (value: string) => void;
  researchArea: string;
  setResearchArea: (value: string) => void;
  authorsText: string;
  setAuthorsText: (value: string) => void;
  volume: string;
  setVolume: (value: string) => void;
  issue: string;
  setIssue: (value: string) => void;
  pages: string;
  setPages: (value: string) => void;
  abstractText: string;
  setAbstractText: (value: string) => void;
  pubSourceUrl: string;
  setPubSourceUrl: (value: string) => void;
  pdfAssetId: string;
  setPdfAssetId: (value: string) => void;
  pdfAuthorized: boolean;
  setPdfAuthorized: (value: boolean) => void;
  pdfAssets: AssetRecord[];
}

export function PublicationFieldsSection({
  token,
  onAssetCreated,
  pubType,
  setPubType,
  writingType,
  setWritingType,
  pubYear,
  setPubYear,
  doi,
  setDoi,
  onCheckDuplicate,
  journalOrSource,
  setJournalOrSource,
  researchArea,
  setResearchArea,
  authorsText,
  setAuthorsText,
  volume,
  setVolume,
  issue,
  setIssue,
  pages,
  setPages,
  abstractText,
  setAbstractText,
  pubSourceUrl,
  setPubSourceUrl,
  pdfAssetId,
  setPdfAssetId,
  pdfAuthorized,
  setPdfAuthorized,
  pdfAssets,
}: PublicationFieldsSectionProps) {
  return (
    <div className="space-y-4 border-t border-[#E5E0D5] pt-5">
      <h3 className="font-serif text-base font-medium text-[#14212B]">Publication Metadata</h3>
      <div className="grid gap-4 sm:grid-cols-4">
        <div>
          <label htmlFor="pub-e-type" className="block text-xs font-medium text-[#14212B]">
            Publication Type
          </label>
          <select
            id="pub-e-type"
            value={pubType}
            onChange={(e) => {
              const next = e.target.value as PublicationType;
              setPubType(next);
              setWritingType(next === 'Book' ? 'Book' : 'Paper');
            }}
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
          <label htmlFor="pub-e-tabtype" className="block text-xs font-medium text-[#14212B]">
            Public Tab Category
          </label>
          <select
            id="pub-e-tabtype"
            value={writingType === 'Book' ? 'Book' : 'Paper'}
            onChange={(e) =>
              setWritingType(e.target.value as 'Paper' | 'Book' | 'Article & Essay')
            }
            className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
          >
            <option value="Paper">Paper</option>
            <option value="Book">Book</option>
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
            onBlur={onCheckDuplicate}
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
            Attached PDF / Document (Media Library)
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
                {a.originalName}
              </option>
            ))}
          </select>
          <div className="mt-2">
            <AssetDropzone
              compact
              token={token}
              category="document"
              accept=".pdf,.ppt,.pptx"
              label="Drag & drop PDF / PPT here, or click to upload"
              hint="Max 15 MB — uploads straight to Supabase Storage & attaches automatically"
              onUploaded={(asset) => {
                onAssetCreated?.(asset);
                setPdfAssetId(asset.id);
              }}
            />
          </div>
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
  );
}
