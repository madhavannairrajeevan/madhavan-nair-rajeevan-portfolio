import React from 'react';
import { Upload } from 'lucide-react';
import { canPerformRoleAction } from '../../shared/validation';
import type { AssetRecord, UserRole } from '../../shared/types';

export function AdminMediaLibraryTab({
  userRole,
  assets,
  uploadCategory,
  setUploadCategory,
  uploadAccess,
  setUploadAccess,
  uploadStatusMsg,
  uploadProgress,
  onFileUpload,
  onReplaceAsset,
  onToggleAssetAccess,
  onAssignPortraitOrCv,
}: {
  userRole: UserRole;
  assets: AssetRecord[];
  uploadCategory: AssetRecord['category'];
  setUploadCategory: (value: AssetRecord['category']) => void;
  uploadAccess: 'public' | 'private';
  setUploadAccess: (value: 'public' | 'private') => void;
  uploadStatusMsg: string | null;
  uploadProgress: number | null;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onReplaceAsset: (asset: AssetRecord, file: File) => void;
  onToggleAssetAccess: (asset: AssetRecord) => void;
  onAssignPortraitOrCv: (asset: AssetRecord, slot: 'portrait' | 'cv') => void;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-medium text-[#14212B]">Media Library</h1>
        <p className="mt-1 text-sm text-[#4A5B68]">
          Upload approved PDFs, official portrait photography, and CV documents (max 5 MB; validated
          by MIME and file signature; private by default).
        </p>
      </div>

      {canPerformRoleAction(userRole, 'media:upload') && (
        <div className="border border-[#E5E0D5] bg-white p-6">
          <div className="grid gap-4 sm:grid-cols-3 sm:items-end">
            <div>
              <label htmlFor="asset-cat" className="block text-xs font-medium text-[#14212B]">
                Asset Category
              </label>
              <select
                id="asset-cat"
                value={uploadCategory}
                onChange={(e) => setUploadCategory(e.target.value as AssetRecord['category'])}
                className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
              >
                <option value="document">Academic Document (PDF)</option>
                <option value="portrait">Official Portrait (Image)</option>
                <option value="cv">Curriculum Vitae (PDF)</option>
                <option value="image">Editorial Image</option>
              </select>
            </div>
            <div>
              <label htmlFor="asset-acc" className="block text-xs font-medium text-[#14212B]">
                Initial Access Classification
              </label>
              <select
                id="asset-acc"
                value={uploadAccess}
                onChange={(e) => setUploadAccess(e.target.value as 'public' | 'private')}
                className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
              >
                <option value="private">Private (Office Staff Only)</option>
                <option value="public">Public (Approved for Distribution)</option>
              </select>
            </div>
            <div>
              <label className="inline-flex w-full cursor-pointer items-center justify-center gap-2 bg-[#0F5C5E] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#0B4648]">
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>Choose File to Upload</span>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  onChange={onFileUpload}
                  className="sr-only"
                />
              </label>
            </div>
          </div>
          {uploadStatusMsg && (
            <div className="mt-3 space-y-1.5">
              <p className="text-xs text-[#0F5C5E]">{uploadStatusMsg}</p>
              {uploadProgress !== null && (
                <div className="h-1.5 w-full overflow-hidden bg-[#E5E0D5]">
                  <div
                    className="h-full bg-[#0F5C5E] transition-all duration-150"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="border border-[#E5E0D5] bg-white">
        {assets.length === 0 ? (
          <p className="p-8 text-center text-sm text-[#4A5B68]">
            No files uploaded yet. Upload an approved PDF, CV, or official portrait above.
          </p>
        ) : (
          <div className="divide-y divide-[#E5E0D5]">
            {assets.map((asset) => (
              <div
                key={asset.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 text-xs"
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
                      PDF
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
                      {asset.mimeType} · {Math.max(1, Math.round(asset.sizeBytes / 1024))} KB ·{' '}
                      {asset.accessLevel} · SHA256:{asset.checksum}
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
                  <button
                    type="button"
                    onClick={() => onToggleAssetAccess(asset)}
                    className="font-medium text-[#0F5C5E] hover:underline"
                  >
                    Make {asset.accessLevel === 'public' ? 'Private' : 'Public'}
                  </button>
                  {canPerformRoleAction(userRole, 'media:upload') && (
                    <label className="cursor-pointer font-medium text-[#4A5B68] hover:text-[#0F5C5E] hover:underline">
                      Replace File
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.webp"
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
