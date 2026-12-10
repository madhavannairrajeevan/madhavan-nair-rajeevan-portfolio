import { X } from 'lucide-react';
import type { ContentType, PublicationType } from '../../shared/types';

export function ContentPreviewModal({
  contentType,
  title,
  summary,
  body,
  pubType,
  journalOrSource,
  pubYear,
  doi,
  authorsText,
  onClose,
}: {
  contentType: ContentType;
  title: string;
  summary: string;
  body: string;
  pubType: PublicationType;
  journalOrSource: string;
  pubYear: string;
  doi: string;
  authorsText: string;
  onClose: () => void;
}) {
  return (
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
            onClick={onClose}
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
  );
}
