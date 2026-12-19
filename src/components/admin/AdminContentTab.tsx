import { Archive, Plus } from 'lucide-react';
import { canPerformRoleAction } from '../../shared/validation';
import { AdminContentEditor } from '../AdminContentEditor';
import type {
  AssetRecord,
  ContentItem,
  ContentStatus,
  ContentType,
  UserRole,
} from '../../shared/types';

export function AdminContentTab({
  token,
  userRole,
  assets,
  contentItems,
  contentTypeFilter,
  setContentTypeFilter,
  contentStatusFilter,
  setContentStatusFilter,
  editingItem,
  setEditingItem,
  newContentType,
  setNewContentType,
  onQuickStatus,
  onSaved,
  onAssetCreated,
}: {
  token: string;
  userRole: UserRole;
  assets: AssetRecord[];
  contentItems: ContentItem[];
  contentTypeFilter: string;
  setContentTypeFilter: (value: string) => void;
  contentStatusFilter: string;
  setContentStatusFilter: (value: string) => void;
  editingItem: ContentItem | null | undefined;
  setEditingItem: (item: ContentItem | null | undefined) => void;
  newContentType: ContentType;
  setNewContentType: (type: ContentType) => void;
  onQuickStatus: (item: ContentItem, nextStatus: ContentStatus) => void;
  onSaved: (saved: ContentItem) => Promise<void>;
  onAssetCreated?: (asset: AssetRecord) => void;
}) {
  const filteredContent = contentItems.filter((item) => {
    if (contentTypeFilter && item.contentType !== contentTypeFilter) return false;
    if (contentStatusFilter && item.status !== contentStatusFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      {editingItem !== undefined ? (
        <AdminContentEditor
          token={token}
          userRole={userRole}
          assets={assets}
          initialItem={editingItem}
          defaultType={newContentType}
          onCancel={() => setEditingItem(undefined)}
          onSaved={onSaved}
          onAssetCreated={onAssetCreated}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-serif text-3xl font-medium text-[#14212B]">Content Manager</h1>
              <p className="mt-1 text-sm text-[#4A5B68]">
                Drafts and unpublished records remain hidden from public pages and sitemaps.
              </p>
            </div>
            {canPerformRoleAction(userRole, 'content:create_edit') && (
              <button
                type="button"
                onClick={() => {
                  setNewContentType('publication');
                  setEditingItem(null);
                }}
                className="inline-flex items-center gap-1.5 bg-[#0F5C5E] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#0B4648]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create Content Item</span>
              </button>
            )}
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3 border border-[#E5E0D5] bg-white p-4">
            <select
              aria-label="Filter by content type"
              value={contentTypeFilter}
              onChange={(e) => setContentTypeFilter(e.target.value)}
              className="border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-xs text-[#14212B]"
            >
              <option value="">All content types</option>
              <option value="publication">Publications</option>
              <option value="research">Research Programs</option>
              <option value="article">Articles</option>
              <option value="blog">Blog Posts</option>
              <option value="media">Media</option>
              <option value="talk_event">Talks &amp; Events</option>
              <option value="award">Awards</option>
              <option value="resource">Resources</option>
              <option value="gallery">Photo Gallery</option>
            </select>
            <select
              aria-label="Filter by lifecycle status"
              value={contentStatusFilter}
              onChange={(e) => setContentStatusFilter(e.target.value)}
              className="border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-xs text-[#14212B]"
            >
              <option value="">All statuses</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="review">In Review</option>
              <option value="unpublished">Unpublished</option>
              <option value="archived">Archived</option>
            </select>
            <span className="ml-auto font-mono text-xs tabular-nums text-[#4A5B68]">
              {filteredContent.length} records
            </span>
          </div>

          {/* Table */}
          <div className="overflow-x-auto border border-[#E5E0D5] bg-white">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E0D5] bg-[#FBF9F4] text-xs font-medium text-[#4A5B68]">
                  <th className="px-4 py-3">Title &amp; Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Verification</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E0D5]">
                {filteredContent.map((item) => (
                  <tr key={item.id} className="hover:bg-[#FBF9F4]/60">
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-[#14212B]">{item.title}</div>
                      <div className="mt-0.5 text-xs text-[#4A5B68]">
                        {item.contentType.replace('_', ' ')}
                        {item.featured ? ' · Featured on Home' : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs whitespace-nowrap">
                      <span
                        className={
                          item.status === 'published'
                            ? 'text-[#166534]'
                            : item.status === 'review'
                            ? 'text-[#0F5C5E]'
                            : item.status === 'archived'
                            ? 'text-[#4A5B68]'
                            : 'text-[#9A6B2F]'
                        }
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs whitespace-nowrap text-[#4A5B68]">
                      {item.verificationStatus === 'verified' ? 'Verified' : 'Pending review'}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs whitespace-nowrap tabular-nums text-[#4A5B68]">
                      {item.updatedAt.slice(0, 10)}
                    </td>
                    <td className="px-4 py-3.5 text-right text-xs whitespace-nowrap">
                      <div className="inline-flex items-center gap-3">
                        {canPerformRoleAction(userRole, 'content:create_edit') && (
                          <button
                            type="button"
                            onClick={() => setEditingItem(item)}
                            className="font-medium text-[#0F5C5E] hover:underline"
                          >
                            Edit
                          </button>
                        )}
                        {canPerformRoleAction(userRole, 'content:publish_unpublish') &&
                          item.status !== 'published' && (
                            <button
                              type="button"
                              onClick={() => onQuickStatus(item, 'published')}
                              className="font-medium text-[#166534] hover:underline"
                            >
                              Publish
                            </button>
                          )}
                        {canPerformRoleAction(userRole, 'content:publish_unpublish') &&
                          item.status === 'published' && (
                            <button
                              type="button"
                              onClick={() => onQuickStatus(item, 'unpublished')}
                              className="text-[#9A6B2F] hover:underline"
                            >
                              Unpublish
                            </button>
                          )}
                        {canPerformRoleAction(userRole, 'content:archive_restore') &&
                          item.status !== 'archived' && (
                            <button
                              type="button"
                              onClick={() => onQuickStatus(item, 'archived')}
                              className="inline-flex items-center gap-1 text-[#4A5B68] hover:text-[#14212B]"
                            >
                              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Archive</span>
                            </button>
                          )}
                        {canPerformRoleAction(userRole, 'content:archive_restore') &&
                          item.status === 'archived' && (
                            <button
                              type="button"
                              onClick={() => onQuickStatus(item, 'draft')}
                              className="text-[#0F5C5E] hover:underline"
                            >
                              Restore
                            </button>
                          )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
