import { useState } from 'react';
import { canPerformRoleAction } from '../../shared/validation';
import { AssetDropzone } from './AssetDropzone';
import type { AssetRecord, UserRole } from '../../shared/types';

export function AdminMediaLibraryTab({
  userRole,
  assets,
  uploadCategory,
  setUploadCategory,
  uploadStatusMsg,
  uploadProgress,
  onFileDrop,
  onReplaceAsset,
  onAssignPortraitOrCv,
}: {
  userRole: UserRole;
  assets: AssetRecord[];
  uploadCategory: AssetRecord['category'];
  setUploadCategory: (value: AssetRecord['category']) => void;
  uploadStatusMsg: string | null;
  uploadProgress: number | null;
  onFileDrop: (file: File) => void | Promise<void>;
  onReplaceAsset: (asset: AssetRecord, file: File) => void;
  onAssignPortraitOrCv: (asset: AssetRecord, slot: 'portrait' | 'cv') => void;
}) {
  const [dragReplaceId, setDragReplaceId] = useState<string | null>(null);
  const canUpload = canPerformRoleAction(userRole, 'media:upload');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-medium text-[#14212B]">Media Library</h1>
        <p className="mt-1 text-sm text-[#4A5B68]">
          Upload PDFs, PowerPoint presentations (PPT/PPTX), official portrait photography, and CV
          documents (max 15 MB; stored in public Supabase Storage). Uploaded documents appear
          automatically on the public Resources page.
        </p>
      </div>

      {canUpload && (
        <div className="space-y-4 border border-[#E5E0D5] bg-white p-6">
          <div className="max-w-sm">
            <label htmlFor="asset-cat" className="block text-xs font-medium text-[#14212B]">
              Asset Category
            </label>
            <select
              id="asset-cat"
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value as AssetRecord['category'])}
              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
            >
              <option value="document">Resource Document (PDF / PPT / PPTX)</option>
              <option value="portrait">Official Portrait (Image)</option>
              <option value="cv">Curriculum Vitae (PDF)</option>
              <option value="image">Editorial Image</option>
            </select>
          </div>
          <AssetDropzone
            label="Drag & drop a file here, or click to browse"
            hint="Supports PDF, PPT, PPTX, JPG, PNG, and WebP (max 15 MB)"
            accept=".pdf,.ppt,.pptx,.jpg,.jpeg,.png,.webp"
            externalProgress={uploadProgress}
            externalStatus={uploadStatusMsg}
            onFileSelected={onFileDrop}
          />
        </div>
      )}

      <div className="border border-[#E5E0D5] bg-white">
        {assets.length === 0 ? (
          <p className="p-8 text-center text-sm text-[#4A5B68]">
            No files uploaded yet. Drag &amp; drop an approved PDF, CV, presentation, or photo
            above.
          </p>
        ) : (
          <div className="divide-y divide-[#E5E0D5]">
            {assets.map((asset) => (
              <div
                key={asset.id}
                onDragOver={(e) => {
                  if (!canUpload) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'copy';
                  setDragReplaceId(asset.id);
                }}
                onDragLeave={() => setDragReplaceId((cur) => (cur === asset.id ? null : cur))}
                onDrop={(e) => {
                  if (!canUpload) return;
                  e.preventDefault();
                  setDragReplaceId(null);
                  const f = e.dataTransfer.files?.[0];
                  if (f) void onReplaceAsset(asset, f);
                }}
                className={`flex flex-wrap items-center justify-between gap-4 px-5 py-4 text-xs transition-colors ${
                  dragReplaceId === asset.id ? 'bg-[#0F5C5E]/5 ring-1 ring-inset ring-[#0F5C5E]' : ''
                }`}
              >
                <div className="flex items-center gap-3.5">
                  {asset.mimeType.startsWith('image/') ? (
                    <img
                      src={`/api/assets/${asset.id}?variant=thumb`}
                      alt={asset.originalName}
                      className="h-12 w-12 shrink-0 border border-[#E5E0D5] bg-[#FBF9F4] object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center border border-[#E5E0D5] bg-[#FBF9F4] font-mono text-[10px] font-medium text-[#0F5C5E]">
                      {asset.originalName.toLowerCase().endsWith('.ppt') ||
                      asset.originalName.toLowerCase().endsWith('.pptx')
                        ? 'PPT'
                        : 'PDF'}
                    </div>
                  )}
                  <div>
                    <p className="font-medium text-sm text-[#14212B]">
                      {asset.originalName}{' '}
                      <span className="ml-1 font-mono text-xs text-[#4A5B68]">
                        v{asset.version ?? 1}
                      </span>
                    </p>
                    <p className="mt-0.5 font-mono text-[#4A5B68]">
                      {asset.mimeType} · {Math.max(1, Math.round(asset.sizeBytes / 1024))} KB ·
                      SHA256:{asset.checksum}
                    </p>
                    {asset.previousVersions && asset.previousVersions.length > 0 && (
                      <p className="mt-1 text-[11px] text-[#4A5B68]">
                        Previous versions:{' '}
                        {asset.previousVersions
                          .slice(0, 3)
                          .map((pv) => `v${pv.version} (${pv.originalName})`)
                          .join(', ')}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {canPerformRoleAction(userRole, 'media:upload') && (
                    <label className="cursor-pointer font-medium text-[#4A5B68] hover:text-[#0F5C5E] hover:underline">
                      Replace File
                      <input
                        type="file"
                        accept=".pdf,.ppt,.pptx,.jpg,.jpeg,.png,.webp"
                        onChange={(ev) => {
                          const f = ev.target.files?.[0];
                          if (f) void onReplaceAsset(asset, f);
                          ev.target.value = '';
                        }}
                        className="sr-only"
                      />
                    </label>
                  )}
                  {canPerformRoleAction(userRole, 'settings:manage') &&
                    asset.mimeType.startsWith('image/') && (
                      <button
                        type="button"
                        onClick={() => onAssignPortraitOrCv(asset, 'portrait')}
                        className="text-[#14212B] hover:text-[#0F5C5E] hover:underline"
                      >
                        Set as Official Portrait
                      </button>
                    )}
                  {canPerformRoleAction(userRole, 'settings:manage') &&
                    asset.mimeType === 'application/pdf' && (
                      <button
                        type="button"
                        onClick={() => onAssignPortraitOrCv(asset, 'cv')}
                        className="text-[#14212B] hover:text-[#0F5C5E] hover:underline"
                      >
                        Set as Official CV
                      </button>
                    )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
