import React, { useEffect, useState } from 'react';
import {
  CalendarClock,
  FileText,
  FolderOpen,
  History,
  LayoutDashboard,
  LogOut,
  Plus,
  Settings,
  Users,
} from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { api, ApiError, type AdminOverviewResponse, type AuthStatusResponse } from '../lib/api';
import { canPerformRoleAction } from '../shared/validation';
import { AdminAuditTab } from '../components/admin/AdminAuditTab';
import { AdminAuthScreen } from '../components/admin/AdminAuthScreen';
import { AdminContentTab } from '../components/admin/AdminContentTab';
import { AdminMediaLibraryTab } from '../components/admin/AdminMediaLibraryTab';
import { AdminMeetingsTab } from '../components/admin/AdminMeetingsTab';
import { AdminOverviewTab } from '../components/admin/AdminOverviewTab';
import { AdminSettingsTab } from '../components/admin/AdminSettingsTab';
import { AdminUsersTab } from '../components/admin/AdminUsersTab';
import type {
  AssetRecord,
  AuditLogRecord,
  ContentItem,
  ContentStatus,
  ContentType,
  EnquiryRecord,
  InfrastructureStatus,
  MeetingRequestRecord,
  MeetingStatus,
  RoutingMode,
  SiteSettings,
  UserProfile,
  UserRole,
} from '../shared/types';

type AdminTab = 'overview' | 'content' | 'meetings' | 'assets' | 'users' | 'settings' | 'audit';

function roleLabel(role: UserRole): string {
  switch (role) {
    case 'super_admin':
      return 'Super Admin';
    case 'publisher':
      return 'Publisher';
    case 'editor':
      return 'Editor';
    case 'pa_coordinator':
      return 'PA / Coordinator';
    case 'vc_viewer':
      return 'VC Viewer';
  }
}

export function AdminPortalPage({
  token,
  user,
  onLogin,
  onLogout,
}: {
  token: string | null;
  user: UserProfile | null;
  onLogin: (nextToken: string, nextUser: UserProfile) => void;
  onLogout: () => void;
}) {
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [contentItems, setContentItems] = useState<ContentItem[]>([]);
  const [contentTypeFilter, setContentTypeFilter] = useState('');
  const [contentStatusFilter, setContentStatusFilter] = useState('');
  const [editingItem, setEditingItem] = useState<ContentItem | null | undefined>(undefined);
  const [newContentType, setNewContentType] = useState<ContentType>('publication');

  const [meetings, setMeetings] = useState<MeetingRequestRecord[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([]);
  const [meetingStatusFilter, setMeetingStatusFilter] = useState('');
  const [selectedMeeting, setSelectedMeeting] = useState<MeetingRequestRecord | null>(null);
  const [meetingNoteDraft, setMeetingNoteDraft] = useState('');
  const [meetingStatusDraft, setMeetingStatusDraft] = useState<MeetingStatus>('New');

  const [assets, setAssets] = useState<AssetRecord[]>([]);
  const [uploadAccess, setUploadAccess] = useState<'public' | 'private'>('private');
  const [uploadCategory, setUploadCategory] = useState<AssetRecord['category']>('document');
  const [uploadStatusMsg, setUploadStatusMsg] = useState<string | null>(null);

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserName, setNewUserName] = useState('');
  const [newUserRole, setNewUserRole] = useState<UserRole>('editor');
  const [newUserPass, setNewUserPass] = useState('');

  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [infrastructure, setInfrastructure] = useState<InfrastructureStatus | null>(null);
  const [testingEmail, setTestingEmail] = useState(false);
  const [routingMode, setRoutingMode] = useState<RoutingMode>('PA_EMAIL');
  const [paEmail, setPaEmail] = useState('');
  const [vcEmail, setVcEmail] = useState('');
  const [officeTz, setOfficeTz] = useState('Asia/Kolkata');

  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [banner, setBanner] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    api
      .getAuthStatus(token)
      .then((res) => {
        setAuthStatus(res);
      })
      .finally(() => setLoadingAuth(false));
  }, [token]);

  const loadDashboardData = async (activeToken: string, activeUser: UserProfile) => {
    try {
      const ov = await api.getAdminOverview(activeToken);
      setOverview(ov);

      const contentRes = await api.getAdminContent(activeToken);
      setContentItems(contentRes.items);

      const assetsRes = await api.getAssets(activeToken);
      setAssets(assetsRes.items);

      if (canPerformRoleAction(activeUser.role, 'meetings:view')) {
        const mtgRes = await api.getAdminMeetings(activeToken);
        setMeetings(mtgRes.items);
        setEnquiries(mtgRes.enquiries);
      }
      if (canPerformRoleAction(activeUser.role, 'users:manage')) {
        const usersRes = await api.getUsers(activeToken);
        setUsers(usersRes.items);
      }
      if (canPerformRoleAction(activeUser.role, 'settings:manage')) {
        const [setRes, infraRes] = await Promise.all([
          api.getSettings(activeToken),
          api.getInfrastructure(activeToken),
        ]);
        setSettings(setRes.settings);
        setInfrastructure(infraRes.infrastructure);
        setRoutingMode(setRes.settings.routing.routingMode);
        setPaEmail(setRes.settings.routing.paEmail);
        setVcEmail(setRes.settings.routing.vcEmail);
        setOfficeTz(setRes.settings.routing.officeTimezone);
      }
      if (canPerformRoleAction(activeUser.role, 'audit:view')) {
        const audRes = await api.getAuditLogs(activeToken);
        setAuditLogs(audRes.items);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onLogout();
      }
    }
  };

  useEffect(() => {
    if (token && user) {
      loadDashboardData(token, user);
    }
  }, [token, user]);

  const showNotice = (kind: 'success' | 'error', text: string) => {
    setBanner({ kind, text });
    setTimeout(() => setBanner((prev) => (prev?.text === text ? null : prev)), 5000);
  };

  const handleSignOut = async () => {
    if (token) {
      await api.logout(token).catch(() => {});
    }
    onLogout();
  };

  const handleQuickStatus = async (item: ContentItem, nextStatus: ContentStatus) => {
    if (!token || !user) return;
    try {
      await api.transitionContentStatus(token, item.id, nextStatus);
      showNotice('success', `"${item.title}" moved to ${nextStatus}.`);
      await loadDashboardData(token, user);
    } catch (err) {
      showNotice('error', err instanceof ApiError ? err.message : 'Status update failed.');
    }
  };

  const handleSaveMeetingUpdate = async () => {
    if (!token || !user || !selectedMeeting) return;
    try {
      const res = await api.updateMeeting(token, selectedMeeting.id, {
        status: meetingStatusDraft,
        internalNotes: meetingNoteDraft,
      });
      setSelectedMeeting(res.item);
      showNotice('success', `Meeting ${res.item.referenceCode} updated to ${res.item.status}.`);
      await loadDashboardData(token, user);
    } catch (err) {
      showNotice('error', err instanceof ApiError ? err.message : 'Could not update meeting.');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!token || !user) return;
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadStatusMsg('Validating & uploading file...');
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const base64Data = typeof reader.result === 'string' ? reader.result : '';
        await api.uploadAsset(token, {
          originalName: file.name,
          mimeType: file.type || 'application/octet-stream',
          base64Data,
          accessLevel: uploadAccess,
          category: uploadCategory,
        });
        setUploadStatusMsg(null);
        showNotice('success', `Uploaded "${file.name}" (${uploadAccess}).`);
        await loadDashboardData(token, user);
      } catch (err) {
        setUploadStatusMsg(null);
        showNotice('error', err instanceof ApiError ? err.message : 'File upload rejected.');
      }
      e.target.value = '';
    };
    reader.readAsDataURL(file);
  };

  const handleToggleAssetAccess = async (asset: AssetRecord) => {
    if (!token || !user) return;
    const next = asset.accessLevel === 'public' ? 'private' : 'public';
    try {
      await api.updateAssetAccess(token, asset.id, next);
      showNotice('success', `"${asset.originalName}" is now ${next}.`);
      await loadDashboardData(token, user);
    } catch (err) {
      showNotice('error', err instanceof ApiError ? err.message : 'Unable to update access.');
    }
  };

  const handleAssignPortraitOrCv = async (asset: AssetRecord, slot: 'portrait' | 'cv') => {
    if (!token || !user) return;
    try {
      if (asset.accessLevel !== 'public') {
        await api.updateAssetAccess(token, asset.id, 'public');
      }
      if (slot === 'portrait') {
        await api.updateProfileSettings(token, { portraitAssetId: asset.id });
        showNotice('success', 'Official portrait updated across the public portfolio.');
      } else {
        await api.updateProfileSettings(token, { cvAssetId: asset.id, cvApprovedForPublic: true });
        showNotice('success', 'Official CV attached and approved for public download.');
      }
      await loadDashboardData(token, user);
    } catch (err) {
      showNotice('error', err instanceof ApiError ? err.message : 'Unable to apply asset.');
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !user) return;
    try {
      await api.createUser(token, {
        email: newUserEmail,
        displayName: newUserName,
        role: newUserRole,
        password: newUserPass,
      });
      setNewUserEmail('');
      setNewUserName('');
      setNewUserPass('');
      showNotice('success', 'Office staff account created.');
      await loadDashboardData(token, user);
    } catch (err) {
      showNotice('error', err instanceof ApiError ? err.message : 'Unable to add user.');
    }
  };

  const handleUpdateUserRole = async (target: UserProfile, role: UserRole) => {
    if (!token || !user) return;
    try {
      await api.updateUser(token, target.id, { role });
      showNotice('success', `Updated ${target.displayName} role to ${roleLabel(role)}.`);
      await loadDashboardData(token, user);
    } catch (err) {
      showNotice('error', err instanceof ApiError ? err.message : 'Unable to update role.');
    }
  };

  const handleSaveRouting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !user) return;
    try {
      const res = await api.updateRoutingSettings(token, {
        routingMode,
        paEmail,
        vcEmail,
        officeTimezone: officeTz,
        acknowledgementEnabled: settings?.routing.acknowledgementEnabled ?? true,
      });
      setSettings(res.settings);
      showNotice('success', `Meeting request routing saved (${routingMode}).`);
      await loadDashboardData(token, user);
    } catch (err) {
      showNotice('error', err instanceof ApiError ? err.message : 'Failed to save routing settings.');
    }
  };

  const handleSendTestEmail = async () => {
    if (!token || !user) return;
    setTestingEmail(true);
    try {
      const { result } = await api.testEmailRouting(token);
      showNotice(
        result.notificationStatus === 'sent' ? 'success' : 'error',
        result.notificationLog
      );
      await loadDashboardData(token, user);
    } catch (err) {
      showNotice('error', err instanceof ApiError ? err.message : 'Failed to run email test.');
    } finally {
      setTestingEmail(false);
    }
  };

  if (loadingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FBF9F4]">
        <p className="text-sm text-[#4A5B68]">Checking office session...</p>
      </div>
    );
  }

  if (!token || !user) {
    return (
      <AdminAuthScreen
        needsBootstrap={Boolean(authStatus?.needsBootstrap)}
        onLogin={onLogin}
      />
    );
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode; visible: boolean }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" />, visible: true },
    { id: 'content', label: 'Content Manager', icon: <FileText className="h-4 w-4" />, visible: true },
    {
      id: 'meetings',
      label: 'Meeting Requests',
      icon: <CalendarClock className="h-4 w-4" />,
      visible: canPerformRoleAction(user.role, 'meetings:view'),
    },
    { id: 'assets', label: 'Media Library', icon: <FolderOpen className="h-4 w-4" />, visible: true },
    {
      id: 'users',
      label: 'Users & Roles',
      icon: <Users className="h-4 w-4" />,
      visible: canPerformRoleAction(user.role, 'users:manage'),
    },
    {
      id: 'settings',
      label: 'Routing & Settings',
      icon: <Settings className="h-4 w-4" />,
      visible: canPerformRoleAction(user.role, 'settings:manage'),
    },
    {
      id: 'audit',
      label: 'Audit Log',
      icon: <History className="h-4 w-4" />,
      visible: canPerformRoleAction(user.role, 'audit:view'),
    },
  ];

  return (
    <div className="flex min-h-screen bg-[#FBF9F4] text-[#14212B]">
      {/* Left Sidebar (260px) */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[#E5E0D5] bg-white lg:flex">
        <div className="border-b border-[#E5E0D5] px-6 py-5">
          <Link to="/" className="font-serif text-lg font-semibold text-[#14212B] hover:text-[#0F5C5E]">
            Dr. M. N. Rajeevan
          </Link>
          <p className="mt-1 text-xs text-[#4A5B68]">Office CMS Workspace</p>
        </div>

        <nav aria-label="Admin Navigation" className="flex-1 space-y-1 p-3">
          {navItems
            .filter((n) => n.visible)
            .map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setEditingItem(undefined);
                }}
                className={`flex w-full items-center gap-3 px-3.5 py-2.5 text-left text-sm font-medium transition-colors ${
                  tab === item.id
                    ? 'bg-[#F2EFE8] text-[#0F5C5E]'
                    : 'text-[#4A5B68] hover:bg-[#FBF9F4] hover:text-[#14212B]'
                }`}
              >
                <span aria-hidden="true">{item.icon}</span>
                <span>{item.label}</span>
              </button>
            ))}
        </nav>

        <div className="border-t border-[#E5E0D5] p-4">
          <p className="text-xs font-medium text-[#14212B] truncate">{user.displayName}</p>
          <p className="mt-0.5 text-xs text-[#0F5C5E]">{roleLabel(user.role)}</p>
          <div className="mt-3 flex items-center justify-between text-xs">
            <Link to="/" className="text-[#4A5B68] hover:text-[#14212B]">
              View Public Site
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1 text-[#4A5B68] hover:text-[#B91C1C]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Viewport */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Bar with Breadcrumbs */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E0D5] bg-white px-5 py-3.5 sm:px-8">
          <div className="flex items-center gap-2 text-xs text-[#4A5B68]">
            <span>Office CMS</span>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-[#14212B]">
              {navItems.find((n) => n.id === tab)?.label}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {canPerformRoleAction(user.role, 'content:create_edit') && (
              <button
                type="button"
                onClick={() => {
                  setTab('content');
                  setNewContentType('publication');
                  setEditingItem(null);
                }}
                className="inline-flex items-center gap-1.5 bg-[#0F5C5E] px-3.5 py-2 text-xs font-medium text-white whitespace-nowrap hover:bg-[#0B4648]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Content</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleSignOut}
              className="border border-[#E5E0D5] px-3 py-2 text-xs font-medium text-[#4A5B68] lg:hidden"
            >
              Sign Out
            </button>
          </div>
        </header>

        {/* Mobile Admin Tab Strip */}
        <div className="flex gap-1 overflow-x-auto border-b border-[#E5E0D5] bg-[#F2EFE8] px-4 py-2 lg:hidden">
          {navItems
            .filter((n) => n.visible)
            .map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setEditingItem(undefined);
                }}
                className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                  tab === item.id ? 'bg-white text-[#0F5C5E]' : 'text-[#4A5B68]'
                }`}
              >
                {item.label}
              </button>
            ))}
        </div>

        <main className="flex-1 p-5 sm:p-8">
          {banner && (
            <div
              role="status"
              className={`mb-6 border px-4 py-3 text-sm ${
                banner.kind === 'success'
                  ? 'border-[#166534]/30 bg-[#F0FDF4] text-[#166534]'
                  : 'border-[#B91C1C]/30 bg-[#FEF2F2] text-[#B91C1C]'
              }`}
            >
              {banner.text}
            </div>
          )}

          {tab === 'overview' && overview && (
            <AdminOverviewTab
              overview={overview}
              userRole={user.role}
              onQuickCreate={(type) => {
                setNewContentType(type);
                setEditingItem(null);
                setTab('content');
              }}
            />
          )}

          {tab === 'content' && (
            <AdminContentTab
              token={token}
              userRole={user.role}
              assets={assets}
              contentItems={contentItems}
              contentTypeFilter={contentTypeFilter}
              setContentTypeFilter={setContentTypeFilter}
              contentStatusFilter={contentStatusFilter}
              setContentStatusFilter={setContentStatusFilter}
              editingItem={editingItem}
              setEditingItem={setEditingItem}
              newContentType={newContentType}
              setNewContentType={setNewContentType}
              onQuickStatus={handleQuickStatus}
              onSaved={async (saved) => {
                setEditingItem(undefined);
                showNotice('success', `Saved "${saved.title}" (${saved.status}).`);
                await loadDashboardData(token, user);
              }}
            />
          )}

          {tab === 'meetings' && (
            <AdminMeetingsTab
              userRole={user.role}
              meetings={meetings}
              enquiries={enquiries}
              meetingStatusFilter={meetingStatusFilter}
              setMeetingStatusFilter={setMeetingStatusFilter}
              selectedMeeting={selectedMeeting}
              onSelectMeeting={(mtg) => {
                setSelectedMeeting(mtg);
                setMeetingStatusDraft(mtg.status);
                setMeetingNoteDraft(mtg.internalNotes || '');
              }}
              meetingStatusDraft={meetingStatusDraft}
              setMeetingStatusDraft={setMeetingStatusDraft}
              meetingNoteDraft={meetingNoteDraft}
              setMeetingNoteDraft={setMeetingNoteDraft}
              onSaveMeetingUpdate={handleSaveMeetingUpdate}
            />
          )}

          {tab === 'assets' && (
            <AdminMediaLibraryTab
              userRole={user.role}
              assets={assets}
              uploadCategory={uploadCategory}
              setUploadCategory={setUploadCategory}
              uploadAccess={uploadAccess}
              setUploadAccess={setUploadAccess}
              uploadStatusMsg={uploadStatusMsg}
              onFileUpload={handleFileUpload}
              onToggleAssetAccess={handleToggleAssetAccess}
              onAssignPortraitOrCv={handleAssignPortraitOrCv}
            />
          )}

          {tab === 'users' && (
            <AdminUsersTab
              users={users}
              newUserName={newUserName}
              setNewUserName={setNewUserName}
              newUserEmail={newUserEmail}
              setNewUserEmail={setNewUserEmail}
              newUserRole={newUserRole}
              setNewUserRole={setNewUserRole}
              newUserPass={newUserPass}
              setNewUserPass={setNewUserPass}
              onCreateUser={handleCreateUser}
              onUpdateUserRole={handleUpdateUserRole}
            />
          )}

          {tab === 'settings' && (
            <AdminSettingsTab
              routingMode={routingMode}
              setRoutingMode={setRoutingMode}
              paEmail={paEmail}
              setPaEmail={setPaEmail}
              vcEmail={vcEmail}
              setVcEmail={setVcEmail}
              officeTz={officeTz}
              setOfficeTz={setOfficeTz}
              testingEmail={testingEmail}
              infrastructure={infrastructure}
              onSaveRouting={handleSaveRouting}
              onSendTestEmail={handleSendTestEmail}
            />
          )}

          {tab === 'audit' && <AdminAuditTab auditLogs={auditLogs} />}
        </main>
      </div>
    </div>
  );
}
