import { useMemo, useState } from 'react';
import { Archive, ArrowDown, ArrowUp, Plus, Search } from 'lucide-react';
import { canPerformRoleAction } from '../../shared/validation';
import { AdminContentEditor } from '../AdminContentEditor';
import type {
  AssetRecord,
  ContentItem,
  ContentStatus,
  ContentType,
  UserRole,
} from '../../shared/types';

type AdminSortMode = 'default' | 'display_order' | 'newest' | 'title';

function extractYouTubeThumb(url?: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    let id: string | null = null;
    if (host === 'youtu.be') {
      id = parsed.pathname.split('/').filter(Boolean)[0] ?? null;
    } else if (host.includes('youtube')) {
      if (parsed.pathname.startsWith('/watch')) id = parsed.searchParams.get('v');
      else if (parsed.pathname.startsWith('/embed/') || parsed.pathname.startsWith('/live/')) {
        id = parsed.pathname.split('/')[2] ?? null;
      }
    }
    return id ? `https://i.ytimg.com/vi/${encodeURIComponent(id)}/mqdefault.jpg` : null;
  } catch {
    return null;
  }
}

function getThumbUrl(item: ContentItem): string | null {
  if (item.contentType === 'gallery') {
    if (item.gallery?.assetId) {
      return `/api/assets/${encodeURIComponent(item.gallery.assetId)}?variant=thumb`;
    }
    return item.gallery?.imageUrl || null;
  }
  if (item.contentType === 'media') {
    if (item.media?.thumbnailUrl) return item.media.thumbnailUrl;
    return extractYouTubeThumb(item.media?.externalUrl);
  }
  if (item.contentType === 'talk_event') {
    return extractYouTubeThumb(item.talkEvent?.externalUrl);
  }
  return null;
}

function getOrderValue(item: ContentItem): number {
  return typeof item.displayOrder === 'number' && Number.isFinite(item.displayOrder)
    ? item.displayOrder
    : Number.POSITIVE_INFINITY;
}

function getItemDateKey(item: ContentItem): string {
  return (
    item.media?.recordedDate ||
    item.talkEvent?.eventDate ||
    item.gallery?.capturedDate ||
    item.publishedAt?.slice(0, 10) ||
    item.updatedAt.slice(0, 10)
  );
}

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
  onUpdateDisplayOrder,
  onSwapDisplayOrder,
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
  onUpdateDisplayOrder: (item: ContentItem, nextOrder: number | null) => Promise<void>;
  onSwapDisplayOrder: (
    itemA: ContentItem,
    orderA: number,
    itemB: ContentItem,
    orderB: number
  ) => Promise<void>;
  onSaved: (saved: ContentItem) => Promise<void>;
  onAssetCreated?: (asset: AssetRecord) => void;
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<AdminSortMode>('default');
  const [orderDrafts, setOrderDrafts] = useState<Record<string, string>>({});
  const [savingOrderId, setSavingOrderId] = useState<string | null>(null);

  const isMediaView =
    contentTypeFilter === 'media' ||
    contentTypeFilter === 'gallery' ||
    contentTypeFilter === 'talk_event';

  const canEdit = canPerformRoleAction(userRole, 'content:create_edit');

  const filteredContent = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = contentItems.filter((item) => {
      if (contentTypeFilter && item.contentType !== contentTypeFilter) return false;
      if (contentStatusFilter && item.status !== contentStatusFilter) return false;
      if (q) {
        const hay = [
          item.title,
          item.summary,
          item.eventGroup,
          item.gallery?.category,
          item.gallery?.location,
          item.media?.mediaType,
          item.talkEvent?.eventName,
          item.pressOutlet,
          item.tags.join(' '),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortMode === 'display_order') {
      return [...list].sort((a, b) => {
        const diff = getOrderValue(a) - getOrderValue(b);
        if (diff !== 0) return diff;
        const dDiff = getItemDateKey(b).localeCompare(getItemDateKey(a));
        if (dDiff !== 0) return dDiff;
        return a.title.localeCompare(b.title, undefined, { numeric: true });
      });
    }
    if (sortMode === 'newest') {
      return [...list].sort((a, b) => getItemDateKey(b).localeCompare(getItemDateKey(a)));
    }
    if (sortMode === 'title') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true }));
    }
    return list;
  }, [contentItems, contentTypeFilter, contentStatusFilter, searchQuery, sortMode]);

  const handleOrderCommit = async (item: ContentItem) => {
    const raw = orderDrafts[item.id];
    if (raw === undefined) return;
    const trimmed = raw.trim();
    const parsed = trimmed === '' ? null : Number(trimmed);
    const current =
      typeof item.displayOrder === 'number' && Number.isFinite(item.displayOrder)
        ? item.displayOrder
        : null;
    if (parsed !== null && !Number.isFinite(parsed)) {
      setOrderDrafts((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      return;
    }
    if (parsed === current) {
      setOrderDrafts((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      return;
    }
    setSavingOrderId(item.id);
    try {
      await onUpdateDisplayOrder(item, parsed);
    } finally {
      setSavingOrderId(null);
      setOrderDrafts((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= filteredContent.length) return;
    const current = filteredContent[index];
    const neighbor = filteredContent[targetIndex];
    const curVal = getOrderValue(current);
    const nbrVal = getOrderValue(neighbor);

    let nextCur: number;
    let nextNbr: number;
    if (Number.isFinite(curVal) && Number.isFinite(nbrVal) && curVal !== nbrVal) {
      nextCur = nbrVal;
      nextNbr = curVal;
    } else if (Number.isFinite(nbrVal)) {
      nextCur = direction === -1 ? nbrVal - 1 : nbrVal + 1;
      nextNbr = nbrVal;
    } else {
      nextCur = targetIndex + 1;
      nextNbr = index + 1;
    }

    setSavingOrderId(current.id);
    try {
      await onSwapDisplayOrder(current, nextCur, neighbor, nextNbr);
    } finally {
      setSavingOrderId(null);
    }
  };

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
            <div className="relative min-w-[200px] flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#4A5B68]"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search content items"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, category, event group..."
                className="w-full border border-[#E5E0D5] bg-[#FBF9F4] py-2 pr-3 pl-8 text-xs text-[#14212B]"
              />
            </div>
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
              <option value="media">Media (Videos / Press)</option>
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
            <select
              aria-label="Sort content items"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as AdminSortMode)}
              className="border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-xs text-[#14212B]"
            >
              <option value="default">Sort: Default</option>
              <option value="display_order">Sort: Display Order</option>
              <option value="newest">Sort: Newest First</option>
              <option value="title">Sort: Title A–Z</option>
            </select>
            <span className="ml-auto font-mono text-xs tabular-nums text-[#4A5B68]">
              {filteredContent.length} records
            </span>
          </div>

          {isMediaView && (
            <p className="text-xs text-[#4A5B68]">
              Tip: Lower <strong>Order</strong> numbers appear first on <code className="font-mono">/media</code>. Use <strong>Edit</strong> to change title, category, event group, caption, date, location, thumbnail, or link.
            </p>
          )}

          {/* Table */}
          <div className="overflow-x-auto border border-[#E5E0D5] bg-white">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E0D5] bg-[#FBF9F4] text-xs font-medium text-[#4A5B68]">
                  <th className="px-4 py-3">Title &amp; Type</th>
                  {(isMediaView || sortMode === 'display_order') && (
                    <th className="px-3 py-3 whitespace-nowrap">Order</th>
                  )}
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Verification</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E0D5]">
                {filteredContent.map((item, idx) => {
                  const thumb = getThumbUrl(item);
                  const subtitleParts = [item.contentType.replace('_', ' ')];
                  if (item.contentType === 'gallery') {
                    if (item.gallery?.category) subtitleParts.push(item.gallery.category);
                    if (item.eventGroup) subtitleParts.push(`Album: ${item.eventGroup}`);
                    else if (item.gallery?.location) subtitleParts.push(item.gallery.location);
                  } else if (item.contentType === 'media') {
                    if (item.media?.mediaType) subtitleParts.push(item.media.mediaType);
                    if (item.media?.recordedDate) subtitleParts.push(item.media.recordedDate);
                  } else if (item.contentType === 'talk_event') {
                    if (item.talkEvent?.eventType) subtitleParts.push(item.talkEvent.eventType);
                    if (item.talkEvent?.eventDate) subtitleParts.push(item.talkEvent.eventDate);
                  }
                  if (item.featured) subtitleParts.push('Featured on Home');
                  const orderValue =
                    orderDrafts[item.id] !== undefined
                      ? orderDrafts[item.id]
                      : typeof item.displayOrder === 'number' && Number.isFinite(item.displayOrder)
                        ? String(item.displayOrder)
                        : '';
                  return (
                    <tr key={item.id} className="hover:bg-[#FBF9F4]/60">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {thumb && (
                            <img
                              src={thumb}
                              alt=""
                              loading="lazy"
                              className="h-10 w-14 shrink-0 border border-[#E5E0D5] bg-[#FBF9F4] object-cover"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="font-medium text-[#14212B]">{item.title}</div>
                            <div className="mt-0.5 text-xs text-[#4A5B68]">
                              {subtitleParts.join(' · ')}
                              {!isMediaView &&
                                sortMode !== 'display_order' &&
                                typeof item.displayOrder === 'number' &&
                                Number.isFinite(item.displayOrder) && (
                                  <span className="ml-1.5 font-mono text-[#0F5C5E]">
                                    #{item.displayOrder}
                                  </span>
                                )}
                            </div>
                          </div>
                        </div>
                      </td>
                      {(isMediaView || sortMode === 'display_order') && (
                        <td className="px-3 py-3 whitespace-nowrap">
                          {canEdit &&
                          (item.contentType === 'media' ||
                            item.contentType === 'talk_event' ||
                            item.contentType === 'gallery') ? (
                            <div className="inline-flex items-center gap-1">
                              <input
                                type="number"
                                step="1"
                                aria-label={`Display order for ${item.title}`}
                                value={orderValue}
                                disabled={savingOrderId === item.id}
                                placeholder="Auto"
                                onChange={(e) =>
                                  setOrderDrafts((prev) => ({
                                    ...prev,
                                    [item.id]: e.target.value,
                                  }))
                                }
                                onBlur={() => void handleOrderCommit(item)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.currentTarget.blur();
                                  }
                                }}
                                className="w-16 border border-[#E5E0D5] bg-[#FBF9F4] px-2 py-1 font-mono text-xs text-[#14212B]"
                              />
                              <button
                                type="button"
                                aria-label={`Move ${item.title} up`}
                                disabled={idx === 0 || savingOrderId === item.id}
                                onClick={() => void handleMove(idx, -1)}
                                className="border border-[#E5E0D5] p-1 text-[#4A5B68] hover:border-[#0F5C5E] hover:text-[#0F5C5E] disabled:opacity-35"
                              >
                                <ArrowUp className="h-3 w-3" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Move ${item.title} down`}
                                disabled={
                                  idx === filteredContent.length - 1 || savingOrderId === item.id
                                }
                                onClick={() => void handleMove(idx, 1)}
                                className="border border-[#E5E0D5] p-1 text-[#4A5B68] hover:border-[#0F5C5E] hover:text-[#0F5C5E] disabled:opacity-35"
                              >
                                <ArrowDown className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </div>
                          ) : (
                            <span className="font-mono text-xs text-[#4A5B68]">
                              {typeof item.displayOrder === 'number' &&
                              Number.isFinite(item.displayOrder)
                                ? item.displayOrder
                                : '—'}
                            </span>
                          )}
                        </td>
                      )}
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
                          {canEdit && (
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
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
