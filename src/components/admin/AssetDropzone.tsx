import React, { useRef, useState } from 'react';
import { CheckCircle2, Upload } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import type { AssetRecord } from '../../shared/types';

const MAX_BYTES = 5 * 1024 * 1024;

function matchesAccept(file: File, accept: string): boolean {
  const allowed = accept
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (allowed.length === 0) return true;
  const lowerName = file.name.toLowerCase();
  const lowerMime = (file.type || '').toLowerCase();
  return allowed.some((rule) => {
    if (rule.startsWith('.')) return lowerName.endsWith(rule);
    if (rule.endsWith('/*')) return lowerMime.startsWith(rule.slice(0, -1));
    return lowerMime === rule;
  });
}

export function AssetDropzone({
  label,
  hint,
  accept = '.pdf,.ppt,.pptx,.jpg,.jpeg,.png,.webp',
  token,
  category = 'document',
  compact = false,
  disabled = false,
  externalProgress = null,
  externalStatus = null,
  onFileSelected,
  onUploaded,
}: {
  label: string;
  hint?: string;
  accept?: string;
  token?: string;
  category?: AssetRecord['category'];
  compact?: boolean;
  disabled?: boolean;
  externalProgress?: number | null;
  externalStatus?: string | null;
  onFileSelected?: (file: File) => void | Promise<void>;
  onUploaded?: (asset: AssetRecord) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastUploadedName, setLastUploadedName] = useState<string | null>(null);
  const dragDepthRef = useRef(0);

  const activeProgress = externalProgress ?? progress;
  const activeStatus = externalStatus ?? statusMsg;
  const busy = activeProgress !== null;

  const processFile = async (file: File) => {
    setErrorMsg(null);
    setLastUploadedName(null);

    if (!matchesAccept(file, accept)) {
      setErrorMsg(`Unsupported file type. Allowed: ${accept}`);
      return;
    }
    if (file.size > MAX_BYTES) {
      setErrorMsg('File exceeds the 5 MB upload limit.');
      return;
    }

    if (onFileSelected) {
      await onFileSelected(file);
      return;
    }

    if (!token || !onUploaded) {
      setErrorMsg('Upload session is unavailable.');
      return;
    }

    setProgress(5);
    setStatusMsg(`Preparing "${file.name}"...`);

    const base64Data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onprogress = (evt) => {
        if (evt.lengthComputable) {
          setProgress(Math.min(25, Math.round((evt.loaded / evt.total) * 25)));
        }
      };
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => reject(new Error('Could not read file.'));
      reader.readAsDataURL(file);
    }).catch((err: unknown) => {
      setProgress(null);
      setStatusMsg(null);
      setErrorMsg(err instanceof Error ? err.message : 'Could not read file.');
      return '';
    });

    if (!base64Data) return;

    try {
      const res = await api.uploadAssetWithProgress(
        token,
        {
          originalName: file.name,
          mimeType: file.type || 'application/octet-stream',
          base64Data,
          category,
        },
        (pct) => {
          const scaled = Math.max(25, pct);
          setProgress(scaled);
          setStatusMsg(`Uploading "${file.name}" (${scaled}%)...`);
        }
      );
      setProgress(null);
      setStatusMsg(null);
      setLastUploadedName(res.item.originalName);
      onUploaded(res.item);
    } catch (err) {
      setProgress(null);
      setStatusMsg(null);
      setErrorMsg(err instanceof ApiError ? err.message : 'File upload rejected.');
    }
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled || busy) return;
    dragDepthRef.current += 1;
    setDragging(true);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled || busy) return;
    e.dataTransfer.dropEffect = 'copy';
    if (!dragging) setDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setDragging(false);
    if (disabled || busy) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  return (
    <div className="space-y-1.5">
      <div
        role="button"
        tabIndex={disabled || busy ? -1 : 0}
        aria-disabled={disabled || busy}
        onClick={() => {
          if (!disabled && !busy) inputRef.current?.click();
        }}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !disabled && !busy) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-sm border-2 border-dashed text-center transition-colors ${
          compact ? 'px-3 py-3' : 'px-5 py-7'
        } ${
          dragging
            ? 'border-[#0F5C5E] bg-[#0F5C5E]/5 text-[#0F5C5E]'
            : 'border-[#CFC8B9] bg-[#FBF9F4] text-[#4A5B68] hover:border-[#0F5C5E] hover:bg-white'
        } ${disabled || busy ? 'cursor-not-allowed opacity-65' : ''}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          disabled={disabled || busy}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void processFile(f);
            e.target.value = '';
          }}
          className="sr-only"
        />
        <Upload
          className={`${compact ? 'h-4 w-4' : 'h-6 w-6'} text-[#0F5C5E]`}
          aria-hidden="true"
        />
        <p className={`mt-1.5 font-medium text-[#14212B] ${compact ? 'text-xs' : 'text-sm'}`}>
          {dragging ? 'Drop file here to upload' : label}
        </p>
        {hint && (
          <p className={`mt-0.5 text-[#4A5B68] ${compact ? 'text-[11px]' : 'text-xs'}`}>{hint}</p>
        )}
      </div>

      {activeStatus && (
        <div className="space-y-1">
          <p className="text-xs text-[#0F5C5E]">{activeStatus}</p>
          {activeProgress !== null && (
            <div className="h-1.5 w-full overflow-hidden bg-[#E5E0D5]">
              <div
                className="h-full bg-[#0F5C5E] transition-all duration-150"
                style={{ width: `${activeProgress}%` }}
              />
            </div>
          )}
        </div>
      )}

      {lastUploadedName && !activeStatus && !errorMsg && (
        <p className="inline-flex items-center gap-1.5 text-xs text-[#166534]">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Uploaded &amp; selected: {lastUploadedName}</span>
        </p>
      )}

      {errorMsg && <p className="text-xs text-[#B91C1C]">{errorMsg}</p>}
    </div>
  );
}
