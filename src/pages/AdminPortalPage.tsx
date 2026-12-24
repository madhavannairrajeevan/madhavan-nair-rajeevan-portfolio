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
  UserCheck,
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
import { AdminOverviewTab, type AdminAnalyticsSummary } from '../components/admin/AdminOverviewTab';
import { AdminProfileTab } from '../components/admin/AdminProfileTab';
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
  ProfileSettings,
  RoutingMode,
  SiteSettings,
  UserProfile,
  UserRole,
} from '../shared/types';

type AdminTab = 'overview' | 'content' | 'profile' | 'meetings' | 'assets' | 'users' | 'settings' | 'audit';

const VALID_ADMIN_TABS: ReadonlySet<AdminTab> = new Set<AdminTab>([
  'overview',
  'content',
  'profile',
  'meetings',
  'assets',
  'users',
  'settings',
  'audit',
]);

function readInitialAdminTab(): AdminTab {
  if (typeof window === 'undefined') return 'overview';
  const param = new URLSearchParams(window.location.search).get('tab');
  return param && VALID_ADMIN_TABS.has(param as AdminTab) ? (param as AdminTab) : 'overview';
}

function roleLabel(role: UserRole): string {
  switch (role) {
    case 'super_admin':
      return 'Super Admin';
    case 'editor':
      return 'Editor';
    case 'pa_coordinator':
      return 'PA / Coordinator & Approver';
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
  const [authCheckError, setAuthCheckError] = useState<string | null>(null);
  const [authRetrySeq, setAuthRetrySeq] = useState(0);

  const [tab, setTab] = useState<AdminTab>(readInitialAdminTab);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (tab === 'overview') {
      url.searchParams.delete('tab');
    } else {
      url.searchParams.set('tab', tab);
    }
    const nextSearch = url.searchParams.toString();
    const nextUrl = `${url.pathname}${nextSearch ? `?${nextSearch}` : ''}${url.hash}`;
    if (nextUrl !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
      window.history.replaceState(window.history.state, '', nextUrl);
    }
  }, [tab]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      setTab(readInitialAdminTab());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [analytics, setAnalytics] = useState<AdminAnalyticsSummary | null>(null);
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
  const [retryingEmail, setRetryingEmail] = useState(false);

  const [assets, setAssets] = useState<AssetRecord[]>([]);
  const [uploadCategory, setUploadCategory] = useState<AssetRecord['category']>('document');
  const [uploadStatusMsg, setUploadStatusMsg] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserName, setNewUserName] = useState('');
  const [newUserRole, setNewUserRole] = useState<UserRole>('editor');
  const [newUserPass, setNewUserPass] = useState('');

  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [infrastructure, setInfrastructure] = useState<InfrastructureStatus | null>(null);
  const [testingEmail, setTestingEmail] = useState(false);
  const [runningRetention, setRunningRetention] = useState(false);
  const [routingMode, setRoutingMode] = useState<RoutingMode>('PA_EMAIL');
  const [paEmail, setPaEmail] = useState('');
  const [vcEmail, setVcEmail] = useState('');
  const [officeTz, setOfficeTz] = useState('Asia/Kolkata');

  const [mfaSupported, setMfaSupported] = useState(false);
  const [mfaFactors, setMfaFactors] = useState<
    Array<{ id: string; friendlyName: string; status: string }>
  >([]);
  const [mfaSetup, setMfaSetup] = useState<{
    factorId: string;
    qrCode: string;
    secret: string;
  } | null>(null);
  const [mfaSetupCode, setMfaSetupCode] = useState('');

  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [recoveryActive, setRecoveryActive] = useState(() => {
    if (typeof window === 'undefined' || !window.location.hash) return false;
    const p = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    return p.get('type') === 'recovery' && Boolean(p.get('access_token'));
  });

  useEffect(() => {
    if (token === 'cookie-session' && user && !recoveryActive) {
      setLoadingAuth(false);
      return;
    }
    let cancelled = false;
    setLoadingAuth(true);
    setAuthCheckError(null);
    api
      .getAuthStatus(token)
      .then((res) => {
        if (cancelled) return;
        if (
          typeof window !== 'undefined' &&
          res.canonicalOrigin &&
          window.location.hostname.endsWith('.vercel.app') &&
          window.location.hash
        ) {
          const p = new URLSearchParams(window.location.hash.replace(/^#/, ''));
          if ((p.get('type') === 'recovery' && p.get('access_token')) || p.get('error_description')) {
            window.location.replace(`${res.canonicalOrigin}/admin${window.location.hash}`);
            return;
          }
        }
        setAuthStatus(res);
        if (res.authenticated && res.user && !token && !recoveryActive) {
          onLogin('cookie-session', res.user);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setAuthCheckError(
          err instanceof ApiError
            ? err.message
            : 'Unable to reach the Office authentication service. Please retry.'
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingAuth(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, recoveryActive, authRetrySeq]);

  const refreshAuditLogs = async (activeToken: string, activeUser: UserProfile) => {
    if (!canPerformRoleAction(activeUser.role, 'audit:view')) return;
    setLoadingAudit(true);
    setAuditError(null);
    try {
      const audRes = await api.getAuditLogs(activeToken);
      setAuditLogs(audRes.items);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onLogout();
        return;
      }
      setAuditError(err instanceof ApiError ? err.message : 'Unable to load audit log entries.');
    } finally {
      setLoadingAudit(false);
    }
  };

  const loadDashboardData = async (activeToken: string, activeUser: UserProfile) => {
    const tasks: Array<Promise<unknown>> = [
      api.getAdminOverview(activeToken).then((ov) => setOverview(ov)),
      api.getAdminContent(activeToken).then((res) => setContentItems(res.items)),
      api.getAssets(activeToken).then((res) => setAssets(res.items)),
      api.getMfaStatus(activeToken).then((mfaRes) => {
        if (mfaRes) {
          setMfaSupported(mfaRes.supported);
          setMfaFactors(mfaRes.factors);
        }
      }).catch(() => null),
    ];

    if (canPerformRoleAction(activeUser.role, 'content:read_all')) {
      tasks.push(api.getAnalytics(activeToken).then((res) => setAnalytics(res.summary)));
    }
    if (canPerformRoleAction(activeUser.role, 'meetings:view')) {
      tasks.push(
        api.getAdminMeetings(activeToken).then((res) => {
          setMeetings(res.items);
          setEnquiries(res.enquiries);
        })
      );
    }
    if (canPerformRoleAction(activeUser.role, 'users:manage')) {
      tasks.push(api.getUsers(activeToken).then((res) => setUsers(res.items)));
    }
    if (canPerformRoleAction(activeUser.role, 'settings:manage')) {
      tasks.push(
        api.getSettings(activeToken).then((setRes) => {
          setSettings(setRes.settings);
          setRoutingMode(setRes.settings.routing.routingMode);
          setPaEmail(setRes.settings.routing.paEmail);
          setVcEmail(setRes.settings.routing.vcEmail);
          setOfficeTz(setRes.settings.routing.officeTimezone);
        }),
        api.getInfrastructure(activeToken).then((infraRes) => {
          setInfrastructure(infraRes.infrastructure);
        })
      );
    }
    if (canPerformRoleAction(activeUser.role, 'audit:view')) {
      tasks.push(refreshAuditLogs(activeToken, activeUser));
    }

    const results = await Promise.allSettled(tasks);
    const hasUnauthorized = results.some(
      (r) => r.status === 'rejected' && r.reason instanceof ApiError && r.reason.status === 401
    );
    if (hasUnauthorized) {
      onLogout();
    }
  };

  useEffect(() => {
    if (token && user) {
      loadDashboardData(token, user);
    }
  }, [token, user]);

  // Silent background auto-sync so new meetings, enquiries, and content edits appear without refreshing
  useEffect(() => {
    if (!token || !user || typeof window === 'undefined') return;
    let cancelled = false;
    let running = false;

    const silentSync = async () => {
      if (running || document.visibilityState !== 'visible') return;
      running = true;
      try {
        const tasks: Array<Promise<unknown>> = [
          api.getAdminOverview(token).then((ov) => {
            if (!cancelled) setOverview(ov);
          }),
          api.getAdminContent(token).then((res) => {
            if (!cancelled) setContentItems(res.items);
          }),
          api.getAssets(token).then((res) => {
            if (!cancelled) setAssets(res.items);
          }),
        ];
        if (canPerformRoleAction(user.role, 'meetings:view')) {
          tasks.push(
            api.getAdminMeetings(token).then((res) => {
              if (!cancelled) {
                setMeetings(res.items);
                setEnquiries(res.enquiries);
              }
            })
          );
        }
        const results = await Promise.allSettled(tasks);
        const hasUnauthorized = results.some(
          (r) => r.status === 'rejected' && r.reason instanceof ApiError && r.reason.status === 401
        );
        if (hasUnauthorized && !cancelled) {
          onLogout();
        }
      } finally {
        running = false;
      }
    };

    const interval = window.setInterval(() => void silentSync(), 45000);
    const onVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void silentSync();
      }
    };
    window.addEventListener('focus', onVisibilityOrFocus);
    document.addEventListener('visibilitychange', onVisibilityOrFocus);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener('focus', onVisibilityOrFocus);
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
    };
  }, [token, user]);

  useEffect(() => {
    if (tab === 'audit' && token && user && canPerformRoleAction(user.role, 'audit:view')) {
      refreshAuditLogs(token, user);
    }
  }, [tab, token, user]);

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

  const handleUpdateDisplayOrder = async (item: ContentItem, nextOrder: number | null) => {
    if (!token || !user) return;
    try {
      const res = await api.updateContent(token, item.id, {
        displayOrder: nextOrder === null ? (null as unknown as undefined) : nextOrder,
      });
      setContentItems((prev) => prev.map((c) => (c.id === res.item.id ? res.item : c)));
      showNotice(
        'success',
        nextOrder === null
          ? `Reset "${item.title}" to automatic order.`
          : `Set display order #${nextOrder} for "${item.title}".`
      );
    } catch (err) {
      showNotice('error', err instanceof ApiError ? err.message : 'Order update failed.');
    }
  };

  const handleSwapDisplayOrder = async (
    itemA: ContentItem,
    orderA: number,
    itemB: ContentItem,
    orderB: number
  ) => {
    if (!token || !user) return;
    try {
      const resA = await api.updateContent(token, itemA.id, { displayOrder: orderA });
      const resB = await api.updateContent(token, itemB.id, { displayOrder: orderB });
      setContentItems((prev) =>
        prev.map((c) =>
          c.id === resA.item.id ? resA.item : c.id === resB.item.id ? resB.item : c
        )
      );
      showNotice('success', `Reordered "${itemA.title}" (#${orderA}).`);
    } catch (err) {
      showNotice('error', err instanceof ApiError ? err.message : 'Reorder failed.');
    }
  };

  const handleSaveMeetingUpdate = async () => {
    if (!token || !user || !selectedMeeting) return;
    try {
      const res = await api.updateMeeting(token, selectedMeeting.id, {
        status: meetingStatusDraft,
        internalNotes: meetingNoteDraft,
        notifyRequester: true,
      });
      setSelectedMeeting(res.item);
      setMeetings((prev) => prev.map((m) => (m.id === res.item.id ? res.item : m)));
      const note = res.emailNotification
        ? ` (${res.emailNotification.notificationLog})`
        : '';
      showNotice(
        res.emailNotification?.notificationStatus === 'failed' ? 'error' : 'success',
        `Meeting ${res.item.referenceCode} saved & updated to ${res.item.status} live.${note}`
      );
    } catch (err) {
      showNotice('error', err instanceof ApiError ? err.message : 'Could not update meeting.');
    }
  };

  const handleRetryNotification = async () => {
    if (!token || !user || !selectedMeeting) return;
    setRetryingEmail(true);
    try {
      const res = await api.retryMeetingNotification(token, selectedMeeting.id);
      setSelectedMeeting(res.item);
      setMeetings((prev) => prev.map((m) => (m.id === res.item.id ? res.item : m)));
      showNotice(
        res.item.notificationStatus === 'sent' ? 'success' : 'error',
        res.item.notificationLog
      );
    } catch (err) {
      showNotice('error', err instanceof ApiError ? err.message : 'Retry failed.');
    } finally {
      setRetryingEmail(false);
    }
  };

  const handleDeleteMeeting = async (mtg: MeetingRequestRecord) => {
    if (!token || !user) return;
    try {
      await api.deleteMeeting(token, mtg.id);
      if (selectedMeeting?.id === mtg.id) {
        setSelectedMeeting(null);
      }
      setMeetings((prev) => prev.filter((m) => m.id !== mtg.id));
      showNotice('success', `Removed meeting request ${mtg.referenceCode}.`);
    } catch (err) {
      showNotice('error', err instanceof ApiError ? err.message : 'Could not delete meeting.');
    }
  };

  const handleSaveEnquiryUpdate = async (
    enq: EnquiryRecord,
    payload: { status: EnquiryRecord['status']; internalNotes: string }
  ): Promise<EnquiryRecord | null> => {
    if (!token || !user) return null;
    try {
      const res = await api.updateEnquiry(token, enq.id, payload);
      setEnquiries((prev) => prev.map((e) => (e.id === res.item.id ? res.item : e)));
      const note = res.emailNotification
        ? ` (${res.emailNotification.notificationLog})`
        : '';
      showNotice(
        res.emailNotification?.notificationStatus === 'failed' ? 'error' : 'success',
        `Enquiry ${res.item.referenceCode} saved & updated to ${res.item.status} live.${note}`
      );
      return res.item;
    } catch (err) {
      showNotice('error', err instanceof ApiError ? err.message : 'Could not update enquiry.');
      return null;
    }
  };

  const handleDeleteEnquiry = async (enq: EnquiryRecord) => {
    if (!token || !user) return;
    try {
      await api.deleteEnquiry(token, enq.id);
      setEnquiries((prev) => prev.filter((e) => e.id !== enq.id));
      showNotice('success', `Removed enquiry ${enq.referenceCode}.`);
    } catch (err) {
      showNotice('error', err instanceof ApiError ? err.message : 'Could not delete enquiry.');
    }
  };

  const handleAssetCreated = (asset: AssetRecord) => {
    setAssets((prev) => [asset, ...prev.filter((a) => a.id !== asset.id)]);
  };

  const handleFileUpload = async (file: File) => {
    if (!token || !user) return;
    setUploadProgress(3);
    setUploadStatusMsg(`Preparing "${file.name}"...`);
    try {
      await api.uploadFileSmartWithProgress(
        token,
        file,
        uploadCategory,
        (pct) => {
          setUploadProgress(pct);
          setUploadStatusMsg(`Uploading "${file.name}" (${pct}%)...`);
        }
      );
      setUploadStatusMsg(null);
      setUploadProgress(null);
      showNotice('success', `Uploaded "${file.name}".`);
      await loadDashboardData(token, user);
    } catch (err) {
      setUploadStatusMsg(null);
      setUploadProgress(null);
      showNotice('error', err instanceof ApiError ? err.message : 'File upload rejected.');
    }
  };

  const handleReplaceAsset = async (asset: AssetRecord, file: File) => {
    if (!token || !user) return;
    setUploadStatusMsg(`Preparing replacement for "${asset.originalName}"...`);
    setUploadProgress(3);
    try {
      await api.uploadFileSmartWithProgress(
        token,
        file,
        asset.category,
        (pct) => {
          setUploadProgress(pct);
          setUploadStatusMsg(`Uploading replacement "${file.name}" (${pct}%)...`);
        },
        asset.id
      );
      setUploadStatusMsg(null);
      setUploadProgress(null);
      showNotice('success', `Replaced "${asset.originalName}" with "${file.name}".`);
      await loadDashboardData(token, user);
    } catch (err) {
      setUploadStatusMsg(null);
      setUploadProgress(null);
      showNotice('error', err instanceof ApiError ? err.message : 'File replacement rejected.');
    }
  };

  const handleAssignPortraitOrCv = async (asset: AssetRecord, slot: 'portrait' | 'cv') => {
    if (!token || !user) return;
    try {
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

  const handleSaveProfile = async (patch: Partial<ProfileSettings>) => {
    if (!token || !user) return;
    setSavingProfile(true);
    try {
      const res = await api.updateProfileSettings(token, patch);
      setSettings(res.settings);
      showNotice('success', 'Official profile saved & live across the website.');
      await loadDashboardData(token, user);
    } catch (err) {
      showNotice('error', err instanceof ApiError ? err.message : 'Unable to save profile.');
    } finally {
      setSavingProfile(false);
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

  const handleDeleteUser = async (target: UserProfile) => {
    if (!token || !user) return;
    try {
      await api.deleteUser(token, target.id);
      showNotice('success', `Deleted staff account "${target.displayName}" (${target.email}).`);
      await loadDashboardData(token, user);
    } catch (err) {
      showNotice('error', err instanceof ApiError ? err.message : 'Unable to delete staff account.');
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

  const handleStartMfaEnroll = async () => {
    if (!token) return;
    try {
      const res = await api.enrollMfa(token);
      setMfaSetup({ factorId: res.factorId, qrCode: res.qrCode, secret: res.secret });
    } catch (err) {
      showNotice('error', err instanceof ApiError ? err.message : 'Unable to start 2FA setup.');
    }
  };

  const handleConfirmMfaEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !user || !mfaSetup) return;
    try {
      await api.verifyMfaEnrollment(token, { factorId: mfaSetup.factorId, code: mfaSetupCode });
      setMfaSetup(null);
      setMfaSetupCode('');
      showNotice('success', 'TOTP Two-Factor Authentication enabled on your account.');
      await loadDashboardData(token, user);
    } catch (err) {
      showNotice('error', err instanceof ApiError ? err.message : 'Invalid authenticator code.');
    }
  };

  const handleDisableMfa = async (factorId: string) => {
    if (!token || !user) return;
    try {
      await api.unenrollMfa(token, factorId);
      showNotice('success', 'Removed 2FA authenticator factor.');
      await loadDashboardData(token, user);
    } catch (err) {
      showNotice('error', err instanceof ApiError ? err.message : 'Unable to remove 2FA factor.');
    }
  };

  const handleRetentionCleanup = async () => {
    if (!token || !user) return;
    setRunningRetention(true);
    try {
      const res = await api.runRetentionCleanup(token);
      showNotice(
        'success',
        `Retention policy (${res.retentionDays} days): anonymized ${res.anonymizedMeetings} meeting(s) and ${res.anonymizedEnquiries} enquiry record(s).`
      );
      await loadDashboardData(token, user);
    } catch (err) {
      showNotice('error', err instanceof ApiError ? err.message : 'Retention cleanup failed.');
    } finally {
      setRunningRetention(false);
    }
  };

  if (loadingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FBF9F4]">
        <p className="text-sm text-[#4A5B68]">Checking office session...</p>
      </div>
    );
  }

  if (authCheckError && !token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FBF9F4] px-5">
        <div className="w-full max-w-md border border-[#E5E0D5] bg-white p-8 text-center">
          <h1 className="font-serif text-2xl font-medium text-[#14212B]">
            Office Portal Temporarily Unavailable
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#4A5B68]">{authCheckError}</p>
          <button
            type="button"
            onClick={() => setAuthRetrySeq((n) => n + 1)}
            className="mt-6 bg-[#0F5C5E] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0B4648]"
          >
            Retry Session Check
          </button>
        </div>
      </div>
    );
  }

  if (!token || !user || recoveryActive) {
    return (
      <AdminAuthScreen
        needsBootstrap={Boolean(authStatus?.needsBootstrap)}
        onLogin={(nextToken, nextUser) => {
          setRecoveryActive(false);
          onLogin(nextToken, nextUser);
        }}
      />
    );
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode; visible: boolean }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" />, visible: true },
    { id: 'content', label: 'Content Manager', icon: <FileText className="h-4 w-4" />, visible: true },
    {
      id: 'profile',
      label: 'Profile & Bio',
      icon: <UserCheck className="h-4 w-4" />,
      visible: canPerformRoleAction(user.role, 'settings:manage'),
    },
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
      {/* Left Sidebar (256px, viewport-pinned so navigation and Sign Out stay fixed) */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[#E5E0D5] bg-white lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div className="shrink-0 border-b border-[#E5E0D5] px-6 py-5">
          <Link to="/" className="font-serif text-lg font-semibold text-[#14212B] hover:text-[#0F5C5E]">
            Dr. Madhavan Nair Rajeevan
          </Link>
          <p className="mt-1 text-xs text-[#4A5B68]">Office CMS Workspace</p>
        </div>

        <nav aria-label="Admin Navigation" className="flex-1 space-y-1 overflow-y-auto p-3">
          {navItems
            .filter((n) => n.visible)
            .map((item) => (
              <button
                key={item.id}
                type="button"
                aria-current={tab === item.id ? 'page' : undefined}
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

        <div className="shrink-0 border-t border-[#E5E0D5] p-4">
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
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D5] bg-white px-4 py-3 sm:gap-4 sm:px-8 sm:py-3.5">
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
        <div className="sticky top-0 z-30 flex gap-1 overflow-x-auto border-b border-[#E5E0D5] bg-[#F2EFE8] px-3 py-2 lg:hidden">
          {navItems
            .filter((n) => n.visible)
            .map((item) => (
              <button
                key={item.id}
                type="button"
                aria-current={tab === item.id ? 'page' : undefined}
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

        <main className="flex-1 p-4 sm:p-8">
          {banner && (
            <div
              role="status"
              aria-live="polite"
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
              analytics={analytics}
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
              onUpdateDisplayOrder={handleUpdateDisplayOrder}
              onSwapDisplayOrder={handleSwapDisplayOrder}
              onAssetCreated={handleAssetCreated}
              onSaved={async (saved) => {
                setEditingItem(undefined);
                showNotice('success', `Saved "${saved.title}" (${saved.status}).`);
                await loadDashboardData(token, user);
              }}
            />
          )}

          {tab === 'profile' && (
            <AdminProfileTab
              token={token}
              profile={settings?.profile ?? null}
              assets={assets}
              saving={savingProfile}
              onAssetCreated={handleAssetCreated}
              onSaveProfile={handleSaveProfile}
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
              retryingEmail={retryingEmail}
              onSaveMeetingUpdate={handleSaveMeetingUpdate}
              onRetryNotification={handleRetryNotification}
              onDeleteMeeting={handleDeleteMeeting}
              onSaveEnquiryUpdate={handleSaveEnquiryUpdate}
              onDeleteEnquiry={handleDeleteEnquiry}
            />
          )}

          {tab === 'assets' && (
            <AdminMediaLibraryTab
              userRole={user.role}
              assets={assets}
              uploadCategory={uploadCategory}
              setUploadCategory={setUploadCategory}
              uploadStatusMsg={uploadStatusMsg}
              uploadProgress={uploadProgress}
              onFileDrop={handleFileUpload}
              onReplaceAsset={handleReplaceAsset}
              onAssignPortraitOrCv={handleAssignPortraitOrCv}
            />
          )}

          {tab === 'users' && (
            <AdminUsersTab
              currentUser={user}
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
              onDeleteUser={handleDeleteUser}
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
              runningRetention={runningRetention}
              infrastructure={infrastructure}
              mfaSupported={mfaSupported}
              mfaFactors={mfaFactors}
              mfaSetup={mfaSetup}
              setMfaSetup={setMfaSetup}
              mfaSetupCode={mfaSetupCode}
              setMfaSetupCode={setMfaSetupCode}
              onSaveRouting={handleSaveRouting}
              onSendTestEmail={handleSendTestEmail}
              onStartMfaEnroll={handleStartMfaEnroll}
              onConfirmMfaEnroll={handleConfirmMfaEnroll}
              onDisableMfa={handleDisableMfa}
              onRetentionCleanup={handleRetentionCleanup}
            />
          )}

          {tab === 'audit' && (
            <AdminAuditTab
              auditLogs={auditLogs}
              loading={loadingAudit}
              error={auditError}
              onRefresh={() => refreshAuditLogs(token, user)}
            />
          )}
        </main>
      </div>
    </div>
  );
}
