import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CalendarClock,
  FileText,
  FolderOpen,
  History,
  LayoutDashboard,
  LogOut,
  Plus,
  Settings,
  ShieldCheck,
  Upload,
  Users,
} from 'lucide-react';
import { api, ApiError, type AdminOverviewResponse, type AuthStatusResponse } from '../lib/api';
import { Link, usePageSeo } from '../lib/router';
import { canPerformRoleAction } from '../shared/validation';
import { AdminContentEditor } from '../components/AdminContentEditor';
import { TurnstileWidget } from '../components/TurnstileWidget';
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

const MEETING_STATUSES: MeetingStatus[] = [
  'New',
  'Under Review',
  'More Information Required',
  'Proposed',
  'Confirmed',
  'Declined',
  'Cancelled',
  'Closed',
];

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

  // Auth form fields
  const [email, setEmail] = useState('office.admin@rajeevan-portfolio.edu');
  const [displayName, setDisplayName] = useState('Office Super Administrator');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [mfaChallenge, setMfaChallenge] = useState<{ factorId: string; token: string } | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [retryingEmail, setRetryingEmail] = useState(false);
  const [runningRetention, setRunningRetention] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);

  // Dashboard State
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
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  const [recoveryToken, setRecoveryToken] = useState<string | null>(null);
  const [newRecoveryPass, setNewRecoveryPass] = useState('');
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
  const [analytics, setAnalytics] = useState<{
    totalPageViews: number;
    meetingCompletions: number;
    enquiryCompletions: number;
    topPages: Array<{ label: string; count: number }>;
    topPublications: Array<{ label: string; count: number }>;
    topSearchTerms: Array<{ label: string; count: number }>;
  } | null>(null);
  const [banner, setBanner] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  usePageSeo({
    title: 'Office CMS Portal — Dr. Madhavan Nair Rajeevan',
    description: 'Protected administration dashboard for the Office of Dr. Madhavan Nair Rajeevan.',
  });

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.hash) {
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const accessToken = hashParams.get('access_token');
      const type = hashParams.get('type');
      if (accessToken && type === 'recovery') {
        setRecoveryToken(accessToken);
        window.history.replaceState({}, '', window.location.pathname);
      }
    }

    api
      .getAuthStatus(token)
      .then((res) => {
        setAuthStatus(res);
        if (res.authenticated && res.user && !token) {
          onLogin('cookie-session', res.user);
        }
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

      if (canPerformRoleAction(activeUser.role, 'content:read_all')) {
        const analyticsRes = await api.getAnalytics(activeToken);
        setAnalytics(analyticsRes.summary);
      }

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
      const mfaRes = await api.getMfaStatus(activeToken).catch(() => null);
      if (mfaRes) {
        setMfaSupported(mfaRes.supported);
        setMfaFactors(mfaRes.factors);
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

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await api.bootstrapAdmin({ email, displayName, password });
      onLogin(res.token, res.user);
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : 'Unable to initialize administrator.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfo(null);
    setAuthBusy(true);
    try {
      const res = await api.login({ email, password, turnstileToken });
      if (res.mfaRequired && res.factorId && res.mfaChallengeToken) {
        setMfaChallenge({ factorId: res.factorId, token: res.mfaChallengeToken });
        setPassword('');
        setTurnstileReset((n) => n + 1);
        return;
      }
      if (res.token && res.user) {
        onLogin(res.token, res.user);
        setPassword('');
      }
    } catch (err) {
      setTurnstileReset((n) => n + 1);
      setAuthError(err instanceof ApiError ? err.message : 'Sign-in failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleVerifyMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaChallenge) return;
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await api.verifyMfa({
        mfaChallengeToken: mfaChallenge.token,
        factorId: mfaChallenge.factorId,
        code: mfaCode,
      });
      setMfaChallenge(null);
      setMfaCode('');
      onLogin(res.token, res.user);
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : 'MFA verification failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfo(null);
    setAuthBusy(true);
    try {
      const res = await api.requestPasswordReset(email);
      setAuthInfo(res.message);
      setResetMode(false);
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : 'Unable to request password recovery.');
    } finally {
      setAuthBusy(false);
    }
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

  const handleRetryNotification = async () => {
    if (!token || !user || !selectedMeeting) return;
    setRetryingEmail(true);
    try {
      const res = await api.retryMeetingNotification(token, selectedMeeting.id);
      setSelectedMeeting(res.item);
      showNotice(
        res.item.notificationStatus === 'sent' ? 'success' : 'error',
        res.item.notificationLog
      );
      await loadDashboardData(token, user);
    } catch (err) {
      showNotice('error', err instanceof ApiError ? err.message : 'Retry failed.');
    } finally {
      setRetryingEmail(false);
    }
  };

  const handleCompletePasswordRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryToken) return;
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await api.updatePasswordWithRecovery({
        accessToken: recoveryToken,
        password: newRecoveryPass,
      });
      setRecoveryToken(null);
      setNewRecoveryPass('');
      setAuthInfo(res.message);
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : 'Unable to update password.');
    } finally {
      setAuthBusy(false);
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

  const handleReplaceAsset = async (asset: AssetRecord, file: File) => {
    if (!token || !user) return;
    setUploadStatusMsg(`Preparing replacement for "${asset.originalName}"...`);
    setUploadProgress(5);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const base64Data = typeof reader.result === 'string' ? reader.result : '';
        await api.replaceAssetWithProgress(
          token,
          asset.id,
          {
            originalName: file.name,
            mimeType: file.type || 'application/octet-stream',
            base64Data,
          },
          (pct) => {
            setUploadProgress(pct);
            setUploadStatusMsg(`Uploading replacement "${file.name}" (${pct}%)...`);
          }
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
    reader.readAsDataURL(file);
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

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!token || !user) return;
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadProgress(5);
    setUploadStatusMsg(`Preparing "${file.name}"...`);
    const reader = new FileReader();
    reader.onprogress = (evt) => {
      if (evt.lengthComputable) {
        const pct = Math.min(25, Math.round((evt.loaded / evt.total) * 25));
        setUploadProgress(pct);
      }
    };
    reader.onload = async () => {
      try {
        const base64Data = typeof reader.result === 'string' ? reader.result : '';
        await api.uploadAssetWithProgress(
          token,
          {
            originalName: file.name,
            mimeType: file.type || 'application/octet-stream',
            base64Data,
            accessLevel: uploadAccess,
            category: uploadCategory,
          },
          (pct) => {
            const scaled = Math.max(25, pct);
            setUploadProgress(scaled);
            setUploadStatusMsg(`Uploading "${file.name}" (${scaled}%)...`);
          }
        );
        setUploadStatusMsg(null);
        setUploadProgress(null);
        showNotice('success', `Uploaded "${file.name}" (${uploadAccess}).`);
        await loadDashboardData(token, user);
      } catch (err) {
        setUploadStatusMsg(null);
        setUploadProgress(null);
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

  // ============================================================================
  // UNAUTHENTICATED VIEW: First-Run Claim OR Standard Sign-In
  // ============================================================================
  if (!token || !user) {
    const isBootstrap = Boolean(authStatus?.needsBootstrap);

    return (
      <div className="flex min-h-screen flex-col justify-between bg-[#FBF9F4] px-5 py-12">
        <div className="mx-auto w-full max-w-md">
          <Link to="/" className="text-xs font-medium text-[#0F5C5E] hover:underline">
            ← Return to Public Portfolio
          </Link>

          <div className="mt-6 border border-[#E5E0D5] bg-white p-7 sm:p-8">
            <div className="flex items-center gap-2 text-xs font-medium text-[#0F5C5E]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Office of Dr. Madhavan Nair Rajeevan</span>
            </div>

            <h1 className="mt-3 font-serif text-2xl font-medium text-[#14212B]">
              {isBootstrap ? 'Initialize Office Administrator' : 'Office CMS Sign-In'}
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[#4A5B68]">
              {isBootstrap
                ? 'First-run security setup: claim the Super Admin account with a strong password (hashed server-side via scrypt). Once claimed, this setup form locks automatically.'
                : 'Sign in with your authorized VC Office credentials to manage publications, media, and incoming meeting requests.'}
            </p>

            {authError && (
              <div
                role="alert"
                className="mt-5 border border-[#B91C1C]/35 bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#B91C1C]"
              >
                {authError}
              </div>
            )}

            {authInfo && (
              <div
                role="status"
                className="mt-5 border border-[#0F5C5E]/35 bg-[#F0FDFA] px-3.5 py-2.5 text-xs text-[#0F5C5E]"
              >
                {authInfo}
              </div>
            )}

            {recoveryToken ? (
              <form onSubmit={handleCompletePasswordRecovery} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="adm-new-pass" className="block text-xs font-medium text-[#14212B]">
                    Choose New Password (min 8 chars)
                  </label>
                  <input
                    id="adm-new-pass"
                    type="password"
                    required
                    minLength={8}
                    value={newRecoveryPass}
                    onChange={(e) => setNewRecoveryPass(e.target.value)}
                    placeholder="••••••••"
                    className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 text-sm text-[#14212B]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full bg-[#0F5C5E] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0B4648] disabled:opacity-60"
                >
                  {authBusy ? 'Updating Password...' : 'Set New Password'}
                </button>
                <button
                  type="button"
                  onClick={() => setRecoveryToken(null)}
                  className="w-full text-center text-xs text-[#4A5B68] hover:underline"
                >
                  Cancel recovery
                </button>
              </form>
            ) : mfaChallenge ? (
              <form onSubmit={handleVerifyMfa} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="adm-mfa" className="block text-xs font-medium text-[#14212B]">
                    Authenticator Verification Code (TOTP)
                  </label>
                  <input
                    id="adm-mfa"
                    type="text"
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    required
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value)}
                    placeholder="123456"
                    className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 font-mono text-sm tracking-widest text-[#14212B]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full bg-[#0F5C5E] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0B4648] disabled:opacity-60"
                >
                  {authBusy ? 'Verifying MFA...' : 'Verify & Enter Office Portal'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMfaChallenge(null);
                    setMfaCode('');
                  }}
                  className="w-full text-center text-xs text-[#4A5B68] hover:underline"
                >
                  Cancel and return to sign-in
                </button>
              </form>
            ) : resetMode && !isBootstrap ? (
              <form onSubmit={handlePasswordReset} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="adm-reset-email" className="block text-xs font-medium text-[#14212B]">
                    Registered Staff Email
                  </label>
                  <input
                    id="adm-reset-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 text-sm text-[#14212B]"
                  />
                </div>
                {!isBootstrap && (
                  <TurnstileWidget onToken={setTurnstileToken} resetSignal={turnstileReset} />
                )}

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full bg-[#0F5C5E] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0B4648] disabled:opacity-60"
                >
                  {authBusy ? 'Sending Recovery...' : 'Send Password Recovery Link'}
                </button>
                <button
                  type="button"
                  onClick={() => setResetMode(false)}
                  className="w-full text-center text-xs text-[#4A5B68] hover:underline"
                >
                  Back to Sign-In
                </button>
              </form>
            ) : (
              <form
                onSubmit={isBootstrap ? handleBootstrap : handleSignIn}
                className="mt-6 space-y-4"
              >
                <div>
                  <label htmlFor="adm-email" className="block text-xs font-medium text-[#14212B]">
                    Administrator Email
                  </label>
                  <input
                    id="adm-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 text-sm text-[#14212B]"
                  />
                </div>

                {isBootstrap && (
                  <div>
                    <label htmlFor="adm-name" className="block text-xs font-medium text-[#14212B]">
                      Display Name
                    </label>
                    <input
                      id="adm-name"
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 text-sm text-[#14212B]"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="adm-pass" className="block text-xs font-medium text-[#14212B]">
                    {isBootstrap ? 'Choose Strong Password (min 8 chars)' : 'Password'}
                  </label>
                  <input
                    id="adm-pass"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 text-sm text-[#14212B]"
                  />
                </div>

                {!isBootstrap && (
                  <TurnstileWidget onToken={setTurnstileToken} resetSignal={turnstileReset} />
                )}

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full bg-[#0F5C5E] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0B4648] disabled:opacity-60"
                >
                  {authBusy
                    ? 'Verifying...'
                    : isBootstrap
                    ? 'Claim Super Admin & Enter CMS'
                    : 'Sign In to Office Portal'}
                </button>

                {!isBootstrap && (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError(null);
                      setResetMode(true);
                    }}
                    className="w-full text-center text-xs text-[#0F5C5E] hover:underline"
                  >
                    Forgot password or need recovery?
                  </button>
                )}
              </form>
            )}
          </div>
        </div>

        <p className="mt-8 text-center text-xs text-[#4A5B68]">
          Protected workspace · HttpOnly signed session cookies &amp; RBAC enforced · All actions logged.
        </p>
      </div>
    );
  }

  // ============================================================================
  // AUTHENTICATED ADMIN DASHBOARD WORKSPACE
  // ============================================================================
  const filteredContent = contentItems.filter((item) => {
    if (contentTypeFilter && item.contentType !== contentTypeFilter) return false;
    if (contentStatusFilter && item.status !== contentStatusFilter) return false;
    return true;
  });

  const filteredMeetings = meetingStatusFilter
    ? meetings.filter((m) => m.status === meetingStatusFilter)
    : meetings;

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

        <main className="flex-1 p-5 sm:p-8">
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

          {/* TAB 1: OVERVIEW */}
          {tab === 'overview' && overview && (
            <div className="space-y-8">
              <div>
                <h1 className="font-serif text-3xl font-medium text-[#14212B]">
                  Office Dashboard Overview
                </h1>
                <p className="mt-1 text-sm text-[#4A5B68]">
                  Manage academic records, review publication drafts, and coordinate incoming
                  meeting requests.
                </p>
              </div>

              {/* Operational Alerts */}
              {overview.alerts.length > 0 && (
                <div className="space-y-2.5">
                  {overview.alerts.map((alert, i) => (
                    <div
                      key={i}
                      className={`flex items-start gap-3 border px-4 py-3 text-xs leading-relaxed ${
                        alert.level === 'warning'
                          ? 'border-[#9A6B2F]/40 bg-[#FEFCE8] text-[#9A6B2F]'
                          : 'border-[#E5E0D5] bg-white text-[#4A5B68]'
                      }`}
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{alert.message}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Summary Metric Strip */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="border border-[#E5E0D5] bg-white p-5">
                  <p className="text-xs text-[#4A5B68]">Published Content</p>
                  <p className="mt-2 font-mono text-3xl font-medium tabular-nums text-[#14212B]">
                    {overview.counts.published}
                  </p>
                </div>
                <div className="border border-[#E5E0D5] bg-white p-5">
                  <p className="text-xs text-[#4A5B68]">Drafts &amp; Pending Review</p>
                  <p className="mt-2 font-mono text-3xl font-medium tabular-nums text-[#14212B]">
                    {overview.counts.drafts + overview.counts.pendingReview}
                  </p>
                  <p className="mt-1 text-xs text-[#4A5B68]">
                    {overview.counts.drafts} drafts · {overview.counts.pendingReview} in review
                  </p>
                </div>
                <div className="border border-[#E5E0D5] bg-white p-5">
                  <p className="text-xs text-[#4A5B68]">New Meeting Requests</p>
                  <p className="mt-2 font-mono text-3xl font-medium tabular-nums text-[#0F5C5E]">
                    {overview.counts.newMeetings}
                  </p>
                  <p className="mt-1 text-xs text-[#4A5B68]">
                    {overview.counts.newEnquiries} new general enquiries
                  </p>
                </div>
                <div className="border border-[#E5E0D5] bg-white p-5">
                  <p className="text-xs text-[#4A5B68]">Uploaded Media Files</p>
                  <p className="mt-2 font-mono text-3xl font-medium tabular-nums text-[#14212B]">
                    {overview.counts.assets}
                  </p>
                </div>
              </div>

              {/* Quick Actions */}
              {canPerformRoleAction(user.role, 'content:create_edit') && (
                <div className="border border-[#E5E0D5] bg-white p-6">
                  <h2 className="font-serif text-lg font-medium text-[#14212B]">Quick Actions</h2>
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    {(
                      [
                        ['publication', 'Add Publication'],
                        ['research', 'Add Research Program'],
                        ['article', 'Add Article / Essay'],
                        ['media', 'Add Video / Podcast'],
                        ['talk_event', 'Add Talk / Event'],
                        ['gallery', 'Add Gallery Photo'],
                      ] as const
                    ).map(([type, label]) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => {
                          setNewContentType(type);
                          setEditingItem(null);
                          setTab('content');
                        }}
                        className="border border-[#E5E0D5] bg-[#FBF9F4] px-4 py-2 text-xs font-medium text-[#14212B] hover:border-[#0F5C5E] hover:text-[#0F5C5E]"
                      >
                        + {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Privacy-Conscious Site Analytics (Zero-PII Aggregates, PRD §12.3) */}
              {analytics && (
                <div className="border border-[#E5E0D5] bg-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E0D5] pb-3">
                    <div>
                      <h2 className="font-serif text-lg font-medium text-[#14212B]">
                        Privacy-Conscious Analytics (Zero-PII)
                      </h2>
                      <p className="text-xs text-[#4A5B68]">
                        Aggregate page views, popular publications, search terms, and Connect
                        completions without cookies or visitor PII.
                      </p>
                    </div>
                    <div className="flex gap-4 font-mono text-xs text-[#0F5C5E]">
                      <span>Views: {analytics.totalPageViews}</span>
                      <span>Meetings: {analytics.meetingCompletions}</span>
                      <span>Enquiries: {analytics.enquiryCompletions}</span>
                    </div>
                  </div>
                  <div className="mt-4 grid gap-4 md:grid-cols-3 text-xs">
                    <div>
                      <p className="font-medium text-[#14212B]">Top Public Pages</p>
                      <ul className="mt-2 space-y-1 text-[#4A5B68]">
                        {analytics.topPages.length === 0 ? (
                          <li>No page view aggregates recorded yet.</li>
                        ) : (
                          analytics.topPages.slice(0, 5).map((p) => (
                            <li key={p.label} className="flex justify-between font-mono">
                              <span className="truncate">{p.label}</span>
                              <span>{p.count}</span>
                            </li>
                          ))
                        )}
                      </ul>
                    </div>
                    <div>
                      <p className="font-medium text-[#14212B]">Popular Publications</p>
                      <ul className="mt-2 space-y-1 text-[#4A5B68]">
                        {analytics.topPublications.length === 0 ? (
                          <li>No publication views recorded yet.</li>
                        ) : (
                          analytics.topPublications.slice(0, 5).map((p) => (
                            <li key={p.label} className="flex justify-between font-mono">
                              <span className="truncate">{p.label}</span>
                              <span>{p.count}</span>
                            </li>
                          ))
                        )}
                      </ul>
                    </div>
                    <div>
                      <p className="font-medium text-[#14212B]">Top Search Terms</p>
                      <ul className="mt-2 space-y-1 text-[#4A5B68]">
                        {analytics.topSearchTerms.length === 0 ? (
                          <li>No search queries recorded yet.</li>
                        ) : (
                          analytics.topSearchTerms.slice(0, 5).map((p) => (
                            <li key={p.label} className="flex justify-between font-mono">
                              <span className="truncate">{p.label}</span>
                              <span>{p.count}</span>
                            </li>
                          ))
                        )}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {/* Recent Activity */}
              <div className="border border-[#E5E0D5] bg-white">
                <div className="border-b border-[#E5E0D5] px-6 py-4">
                  <h2 className="font-serif text-lg font-medium text-[#14212B]">
                    Recent Office Activity
                  </h2>
                </div>
                <div className="divide-y divide-[#E5E0D5]">
                  {overview.recentActivity.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-col justify-between gap-1 px-6 py-3.5 text-xs sm:flex-row sm:items-center"
                    >
                      <div>
                        <span className="font-medium text-[#14212B]">{log.actorName}</span>{' '}
                        <span className="text-[#4A5B68]">— {log.summary}</span>
                      </div>
                      <span className="font-mono tabular-nums text-[#4A5B68]">
                        {log.timestamp.slice(0, 16).replace('T', ' ')} UTC
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CONTENT MANAGER */}
          {tab === 'content' && (
            <div className="space-y-6">
              {editingItem !== undefined ? (
                <AdminContentEditor
                  token={token}
                  userRole={user.role}
                  assets={assets}
                  initialItem={editingItem}
                  defaultType={newContentType}
                  onCancel={() => setEditingItem(undefined)}
                  onSaved={async (saved) => {
                    setEditingItem(undefined);
                    showNotice('success', `Saved "${saved.title}" (${saved.status}).`);
                    await loadDashboardData(token, user);
                  }}
                />
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h1 className="font-serif text-3xl font-medium text-[#14212B]">
                        Content Manager
                      </h1>
                      <p className="mt-1 text-sm text-[#4A5B68]">
                        Drafts and unpublished records remain hidden from public pages and sitemaps.
                      </p>
                    </div>
                    {canPerformRoleAction(user.role, 'content:create_edit') && (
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
                              {item.verificationStatus === 'verified'
                                ? 'Verified'
                                : 'Pending review'}
                            </td>
                            <td className="px-4 py-3.5 font-mono text-xs whitespace-nowrap tabular-nums text-[#4A5B68]">
                              {item.updatedAt.slice(0, 10)}
                            </td>
                            <td className="px-4 py-3.5 text-right text-xs whitespace-nowrap">
                              <div className="inline-flex items-center gap-3">
                                {canPerformRoleAction(user.role, 'content:create_edit') && (
                                  <button
                                    type="button"
                                    onClick={() => setEditingItem(item)}
                                    className="font-medium text-[#0F5C5E] hover:underline"
                                  >
                                    Edit
                                  </button>
                                )}
                                {canPerformRoleAction(user.role, 'content:publish_unpublish') &&
                                  item.status !== 'published' && (
                                    <button
                                      type="button"
                                      onClick={() => handleQuickStatus(item, 'published')}
                                      className="font-medium text-[#166534] hover:underline"
                                    >
                                      Publish
                                    </button>
                                  )}
                                {canPerformRoleAction(user.role, 'content:publish_unpublish') &&
                                  item.status === 'published' && (
                                    <button
                                      type="button"
                                      onClick={() => handleQuickStatus(item, 'unpublished')}
                                      className="text-[#9A6B2F] hover:underline"
                                    >
                                      Unpublish
                                    </button>
                                  )}
                                {canPerformRoleAction(user.role, 'content:archive_restore') &&
                                  item.status !== 'archived' && (
                                    <button
                                      type="button"
                                      onClick={() => handleQuickStatus(item, 'archived')}
                                      className="inline-flex items-center gap-1 text-[#4A5B68] hover:text-[#14212B]"
                                    >
                                      <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                                      <span>Archive</span>
                                    </button>
                                  )}
                                {canPerformRoleAction(user.role, 'content:archive_restore') &&
                                  item.status === 'archived' && (
                                    <button
                                      type="button"
                                      onClick={() => handleQuickStatus(item, 'draft')}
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
          )}

          {/* TAB 3: MEETING REQUESTS & ENQUIRIES */}
          {tab === 'meetings' && (
            <div className="space-y-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-serif text-3xl font-medium text-[#14212B]">
                    Meeting Requests &amp; Enquiries
                  </h1>
                  <p className="mt-1 text-sm text-[#4A5B68]">
                    Requests are confidential to authorized PA, VC, and Admin roles. Mark Confirmed
                    only after explicit office confirmation.
                  </p>
                </div>
                <select
                  aria-label="Filter meeting requests by status"
                  value={meetingStatusFilter}
                  onChange={(e) => setMeetingStatusFilter(e.target.value)}
                  className="border border-[#E5E0D5] bg-white px-3 py-2 text-xs text-[#14212B]"
                >
                  <option value="">All statuses</option>
                  {MEETING_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-6 lg:grid-cols-12">
                <div className="border border-[#E5E0D5] bg-white lg:col-span-7">
                  <div className="border-b border-[#E5E0D5] px-5 py-3.5 text-xs font-medium text-[#4A5B68]">
                    Incoming Time-Slot Requests ({filteredMeetings.length})
                  </div>
                  <div className="divide-y divide-[#E5E0D5]">
                    {filteredMeetings.length === 0 ? (
                      <p className="p-6 text-sm text-[#4A5B68]">No requests in this status.</p>
                    ) : (
                      filteredMeetings.map((mtg) => (
                        <button
                          key={mtg.id}
                          type="button"
                          onClick={() => {
                            setSelectedMeeting(mtg);
                            setMeetingStatusDraft(mtg.status);
                            setMeetingNoteDraft(mtg.internalNotes || '');
                          }}
                          className={`block w-full px-5 py-4 text-left transition-colors ${
                            selectedMeeting?.id === mtg.id
                              ? 'bg-[#F2EFE8]'
                              : 'hover:bg-[#FBF9F4]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-mono font-medium text-[#0F5C5E]">
                              {mtg.referenceCode}
                            </span>
                            <span className="font-medium text-[#14212B]">{mtg.status}</span>
                          </div>
                          <p className="mt-1 font-medium text-sm text-[#14212B]">{mtg.purpose}</p>
                          <p className="mt-0.5 text-xs text-[#4A5B68]">
                            {mtg.requesterName}
                            {mtg.organization ? ` · ${mtg.organization}` : ''} · {mtg.meetingMode}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>

                {/* Inspector Panel */}
                <div className="border border-[#E5E0D5] bg-white p-6 lg:col-span-5">
                  {selectedMeeting ? (
                    <div className="space-y-4">
                      <div className="border-b border-[#E5E0D5] pb-3">
                        <p className="font-mono text-xs text-[#0F5C5E]">
                          {selectedMeeting.referenceCode}
                        </p>
                        <h2 className="mt-1 font-serif text-xl font-medium text-[#14212B]">
                          {selectedMeeting.purpose}
                        </h2>
                        <p className="mt-1 text-xs text-[#4A5B68]">
                          {selectedMeeting.requesterName} ({selectedMeeting.requesterEmail})
                          {selectedMeeting.phone ? ` · ${selectedMeeting.phone}` : ''}
                        </p>
                      </div>

                      <p className="text-sm leading-relaxed text-[#4A5B68]">
                        {selectedMeeting.message}
                      </p>

                      <div className="border-t border-[#E5E0D5] pt-3">
                        <p className="text-xs font-medium text-[#14212B]">
                          Preferred Time Windows ({selectedMeeting.timezone})
                        </p>
                        <ul className="mt-2 space-y-1 font-mono text-xs tabular-nums text-[#4A5B68]">
                          {selectedMeeting.preferredSlots.map((s, idx) => (
                            <li key={idx}>
                              {s.date} · {s.startTime} – {s.endTime}
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="border border-[#E5E0D5] bg-[#FBF9F4] p-3 text-xs text-[#4A5B68]">
                        <strong className="text-[#14212B]">Routing Log:</strong>{' '}
                        {selectedMeeting.notificationLog}
                        {selectedMeeting.notificationStatus !== 'sent' &&
                          canPerformRoleAction(user.role, 'meetings:manage') && (
                            <div className="mt-2">
                              <button
                                type="button"
                                disabled={retryingEmail}
                                onClick={handleRetryNotification}
                                className="border border-[#0F5C5E] bg-white px-3 py-1 text-xs font-medium text-[#0F5C5E] hover:bg-[#0F5C5E]/5 disabled:opacity-60"
                              >
                                {retryingEmail ? 'Retrying...' : 'Retry Email Notification'}
                              </button>
                            </div>
                          )}
                      </div>

                      {canPerformRoleAction(user.role, 'meetings:manage') && (
                        <div className="space-y-3 border-t border-[#E5E0D5] pt-4">
                          <div>
                            <label
                              htmlFor="mtg-status-select"
                              className="block text-xs font-medium text-[#14212B]"
                            >
                              Request Status
                            </label>
                            <select
                              id="mtg-status-select"
                              value={meetingStatusDraft}
                              onChange={(e) =>
                                setMeetingStatusDraft(e.target.value as MeetingStatus)
                              }
                              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
                            >
                              {MEETING_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label
                              htmlFor="mtg-notes"
                              className="block text-xs font-medium text-[#14212B]"
                            >
                              Internal Office Notes
                            </label>
                            <textarea
                              id="mtg-notes"
                              rows={3}
                              value={meetingNoteDraft}
                              onChange={(e) => setMeetingNoteDraft(e.target.value)}
                              className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={handleSaveMeetingUpdate}
                            className="bg-[#0F5C5E] px-4 py-2 text-xs font-medium text-white hover:bg-[#0B4648]"
                          >
                            Save Status &amp; Notes
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-[#4A5B68]">
                      Select a meeting request from the queue to review requester details, preferred
                      slots, routing status, and internal notes.
                    </p>
                  )}
                </div>
              </div>

              {/* General Enquiries Table */}
              <div className="border border-[#E5E0D5] bg-white">
                <div className="border-b border-[#E5E0D5] px-5 py-3.5 text-xs font-medium text-[#4A5B68]">
                  General Enquiries ({enquiries.length})
                </div>
                <div className="divide-y divide-[#E5E0D5]">
                  {enquiries.map((enq) => (
                    <div key={enq.id} className="px-5 py-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-mono text-[#0F5C5E]">{enq.referenceCode}</span>
                        <span className="font-medium text-[#14212B]">{enq.status}</span>
                      </div>
                      <p className="mt-1 font-medium text-sm text-[#14212B]">{enq.subject}</p>
                      <p className="mt-0.5 text-xs text-[#4A5B68]">
                        {enq.name} ({enq.email}) {enq.organization ? `· ${enq.organization}` : ''}
                      </p>
                      <p className="mt-2 text-xs text-[#4A5B68]">{enq.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: MEDIA LIBRARY */}
          {tab === 'assets' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-serif text-3xl font-medium text-[#14212B]">Media Library</h1>
                <p className="mt-1 text-sm text-[#4A5B68]">
                  Upload approved PDFs, official portrait photography, and CV documents (max 5 MB;
                  validated by MIME and file signature; private by default).
                </p>
              </div>

              {canPerformRoleAction(user.role, 'media:upload') && (
                <div className="border border-[#E5E0D5] bg-white p-6">
                  <div className="grid gap-4 sm:grid-cols-3 sm:items-end">
                    <div>
                      <label htmlFor="asset-cat" className="block text-xs font-medium text-[#14212B]">
                        Asset Category
                      </label>
                      <select
                        id="asset-cat"
                        value={uploadCategory}
                        onChange={(e) =>
                          setUploadCategory(e.target.value as AssetRecord['category'])
                        }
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
                          onChange={handleFileUpload}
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
                            onClick={() => handleToggleAssetAccess(asset)}
                            className="font-medium text-[#0F5C5E] hover:underline"
                          >
                            Make {asset.accessLevel === 'public' ? 'Private' : 'Public'}
                          </button>
                          {canPerformRoleAction(user.role, 'media:upload') && (
                            <label className="cursor-pointer font-medium text-[#4A5B68] hover:text-[#0F5C5E] hover:underline">
                              Replace File
                              <input
                                type="file"
                                accept=".pdf,.jpg,.jpeg,.png,.webp"
                                onChange={(ev) => {
                                  const f = ev.target.files?.[0];
                                  if (f) void handleReplaceAsset(asset, f);
                                  ev.target.value = '';
                                }}
                                className="sr-only"
                              />
                            </label>
                          )}
                          {canPerformRoleAction(user.role, 'settings:manage') &&
                            asset.mimeType.startsWith('image/') && (
                              <button
                                type="button"
                                onClick={() => handleAssignPortraitOrCv(asset, 'portrait')}
                                className="text-[#14212B] hover:text-[#0F5C5E] hover:underline"
                              >
                                Set as Official Portrait
                              </button>
                            )}
                          {canPerformRoleAction(user.role, 'settings:manage') &&
                            asset.mimeType === 'application/pdf' && (
                              <button
                                type="button"
                                onClick={() => handleAssignPortraitOrCv(asset, 'cv')}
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
          )}

          {/* TAB 5: USERS & RBAC */}
          {tab === 'users' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-serif text-3xl font-medium text-[#14212B]">
                  Users &amp; Role-Based Access Control
                </h1>
                <p className="mt-1 text-sm text-[#4A5B68]">
                  Assign least-privilege office roles. Self-escalation is blocked on the server.
                </p>
              </div>

              <form
                onSubmit={handleCreateUser}
                className="grid gap-4 border border-[#E5E0D5] bg-white p-6 sm:grid-cols-5 sm:items-end"
              >
                <div>
                  <label htmlFor="nu-name" className="block text-xs font-medium text-[#14212B]">
                    Display Name
                  </label>
                  <input
                    id="nu-name"
                    type="text"
                    required
                    value={newUserName}
                    onChange={(e) => setNewUserName(e.target.value)}
                    className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="nu-email" className="block text-xs font-medium text-[#14212B]">
                    Email
                  </label>
                  <input
                    id="nu-email"
                    type="email"
                    required
                    value={newUserEmail}
                    onChange={(e) => setNewUserEmail(e.target.value)}
                    className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="nu-role" className="block text-xs font-medium text-[#14212B]">
                    Role
                  </label>
                  <select
                    id="nu-role"
                    value={newUserRole}
                    onChange={(e) => setNewUserRole(e.target.value as UserRole)}
                    className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
                  >
                    <option value="editor">Editor</option>
                    <option value="publisher">Publisher</option>
                    <option value="pa_coordinator">PA / Meeting Coordinator</option>
                    <option value="vc_viewer">VC Viewer / Approver</option>
                    <option value="super_admin">Super Admin</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="nu-pass" className="block text-xs font-medium text-[#14212B]">
                    Initial Password
                  </label>
                  <input
                    id="nu-pass"
                    type="password"
                    required
                    minLength={8}
                    value={newUserPass}
                    onChange={(e) => setNewUserPass(e.target.value)}
                    className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="bg-[#0F5C5E] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#0B4648]"
                >
                  Add Staff Account
                </button>
              </form>

              <div className="border border-[#E5E0D5] bg-white">
                <div className="divide-y divide-[#E5E0D5]">
                  {users.map((u) => (
                    <div
                      key={u.id}
                      className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 text-sm"
                    >
                      <div>
                        <p className="font-medium text-[#14212B]">{u.displayName}</p>
                        <p className="text-xs text-[#4A5B68]">
                          {u.email} · Status: {u.status}
                        </p>
                      </div>
                      <select
                        aria-label={`Change role for ${u.displayName}`}
                        value={u.role}
                        onChange={(e) => handleUpdateUserRole(u, e.target.value as UserRole)}
                        className="border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-1.5 text-xs"
                      >
                        <option value="super_admin">Super Admin</option>
                        <option value="publisher">Publisher</option>
                        <option value="editor">Editor</option>
                        <option value="pa_coordinator">PA / Coordinator</option>
                        <option value="vc_viewer">VC Viewer</option>
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: SETTINGS & PA/VC EMAIL ROUTING */}
          {tab === 'settings' && (
            <div className="max-w-3xl space-y-6">
              <div>
                <h1 className="font-serif text-3xl font-medium text-[#14212B]">
                  Meeting Request Routing &amp; Office Settings
                </h1>
                <p className="mt-1 text-sm text-[#4A5B68]">
                  Configure where incoming meeting requests are routed (PA_EMAIL or VC_EMAIL).
                  Recipient addresses are stored strictly in protected settings—never hardcoded.
                </p>
              </div>

              <form
                onSubmit={handleSaveRouting}
                className="space-y-5 border border-[#E5E0D5] bg-white p-6"
              >
                <div>
                  <label htmlFor="set-mode" className="block text-xs font-medium text-[#14212B]">
                    Active Routing Mode
                  </label>
                  <select
                    id="set-mode"
                    value={routingMode}
                    onChange={(e) => setRoutingMode(e.target.value as RoutingMode)}
                    className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 text-sm"
                  >
                    <option value="PA_EMAIL">PA_EMAIL — Route to Personal Assistant Inbox</option>
                    <option value="VC_EMAIL">VC_EMAIL — Route Directly to Designated VC Inbox</option>
                  </select>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="set-pa" className="block text-xs font-medium text-[#14212B]">
                      Configured PA Recipient Email
                    </label>
                    <input
                      id="set-pa"
                      type="email"
                      value={paEmail}
                      onChange={(e) => setPaEmail(e.target.value)}
                      placeholder="Supplied by VC Office"
                      className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="set-vc" className="block text-xs font-medium text-[#14212B]">
                      Configured VC Recipient Email
                    </label>
                    <input
                      id="set-vc"
                      type="email"
                      value={vcEmail}
                      onChange={(e) => setVcEmail(e.target.value)}
                      placeholder="Supplied by VC Office"
                      className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="set-tz" className="block text-xs font-medium text-[#14212B]">
                    Default Office Time Zone
                  </label>
                  <input
                    id="set-tz"
                    type="text"
                    value={officeTz}
                    onChange={(e) => setOfficeTz(e.target.value)}
                    className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 font-mono text-sm"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    className="bg-[#0F5C5E] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0B4648]"
                  >
                    Save Routing Configuration
                  </button>
                  <button
                    type="button"
                    disabled={testingEmail}
                    onClick={handleSendTestEmail}
                    className="border border-[#0F5C5E] bg-white px-5 py-2.5 text-sm font-medium text-[#0F5C5E] hover:bg-[#0F5C5E]/5 disabled:opacity-60"
                  >
                    {testingEmail ? 'Sending Test...' : 'Send Live Test Email'}
                  </button>
                </div>
              </form>

              {/* Two-Factor Authentication (Supabase Auth TOTP 2FA) */}
              <section className="space-y-4 border border-[#E5E0D5] bg-white p-6">
                <div className="border-b border-[#E5E0D5] pb-3">
                  <h2 className="font-serif text-xl font-medium text-[#14212B]">
                    Administrator Two-Factor Authentication (TOTP 2FA)
                  </h2>
                  <p className="mt-1 text-xs text-[#4A5B68]">
                    Protect privileged VC Office accounts with an authenticator app when signed in
                    via Supabase Auth.
                  </p>
                </div>

                {!mfaSupported ? (
                  <p className="text-xs text-[#4A5B68]">
                    Sign in with a Supabase Auth staff account (with `SUPABASE_URL` &amp;
                    `SUPABASE_ANON_KEY` configured) to enroll or manage TOTP 2FA factors.
                  </p>
                ) : (
                  <div className="space-y-4 text-xs">
                    {mfaFactors.length > 0 && (
                      <div className="space-y-2">
                        {mfaFactors.map((f) => (
                          <div
                            key={f.id}
                            className="flex items-center justify-between border border-[#E5E0D5] bg-[#FBF9F4] px-3.5 py-2.5"
                          >
                            <span>
                              <strong className="text-[#14212B]">{f.friendlyName}</strong> ·{' '}
                              <span className="font-mono text-[#166534]">{f.status}</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDisableMfa(f.id)}
                              className="text-[#B91C1C] hover:underline"
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {mfaSetup ? (
                      <form onSubmit={handleConfirmMfaEnroll} className="space-y-3 border border-[#E5E0D5] bg-[#FBF9F4] p-4">
                        <p className="font-medium text-[#14212B]">
                          Scan QR code in Google Authenticator / 1Password / Microsoft Authenticator:
                        </p>
                        <img
                          src={mfaSetup.qrCode}
                          alt="TOTP 2FA QR Code"
                          className="h-40 w-40 border border-[#E5E0D5] bg-white p-2"
                        />
                        <p className="font-mono text-[11px] text-[#4A5B68] break-all">
                          Manual secret: {mfaSetup.secret}
                        </p>
                        <div className="flex flex-wrap items-center gap-3">
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="\d{6}"
                            maxLength={6}
                            required
                            value={mfaSetupCode}
                            onChange={(e) => setMfaSetupCode(e.target.value)}
                            placeholder="6-digit code"
                            className="w-36 border border-[#E5E0D5] bg-white px-3 py-2 font-mono text-sm"
                          />
                          <button
                            type="submit"
                            className="bg-[#0F5C5E] px-4 py-2 font-medium text-white hover:bg-[#0B4648]"
                          >
                            Confirm &amp; Activate 2FA
                          </button>
                          <button
                            type="button"
                            onClick={() => setMfaSetup(null)}
                            className="text-[#4A5B68] hover:underline"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={handleStartMfaEnroll}
                        className="border border-[#0F5C5E] bg-white px-4 py-2 font-medium text-[#0F5C5E] hover:bg-[#0F5C5E]/5"
                      >
                        Enroll TOTP Authenticator App
                      </button>
                    )}
                  </div>
                )}
              </section>

              {/* Production Infrastructure Readiness (Supabase, Email, Vercel) */}
              {infrastructure && (
                <section className="space-y-4 border border-[#E5E0D5] bg-white p-6">
                  <div className="border-b border-[#E5E0D5] pb-3">
                    <h2 className="font-serif text-xl font-medium text-[#14212B]">
                      Production Infrastructure Readiness
                    </h2>
                    <p className="mt-1 text-xs text-[#4A5B68]">
                      Managed PostgreSQL &amp; Storage (Supabase), live transactional email
                      (Resend / SMTP / Amazon SES), and Vercel production hosting status.
                    </p>
                  </div>

                  <div className="grid gap-4 md:grid-cols-3">
                    <div className="border border-[#E5E0D5] bg-[#FBF9F4] p-4 text-xs">
                      <p className="font-medium text-[#14212B]">Managed Database &amp; Storage</p>
                      <p
                        className={`mt-1.5 font-mono ${
                          infrastructure.database.configured ? 'text-[#166534]' : 'text-[#9A6B2F]'
                        }`}
                      >
                        {infrastructure.database.configured
                          ? 'Supabase PostgreSQL Live'
                          : 'Local Fallback (Set SUPABASE_URL)'}
                      </p>
                      <p className="mt-2 leading-relaxed text-[#4A5B68]">
                        Buckets:{' '}
                        <span className="font-mono text-[#14212B]">
                          {infrastructure.database.publicBucket}
                        </span>{' '}
                        /{' '}
                        <span className="font-mono text-[#14212B]">
                          {infrastructure.database.privateBucket}
                        </span>
                        . RLS SQL migration ready in{' '}
                        <span className="font-mono">supabase/migrations/</span>.
                      </p>
                      <p className="mt-1.5 text-[#4A5B68]">
                        {infrastructure.database.automatedBackupsNote}
                      </p>
                    </div>

                    <div className="border border-[#E5E0D5] bg-[#FBF9F4] p-4 text-xs">
                      <p className="font-medium text-[#14212B]">Transactional Email Delivery</p>
                      <p
                        className={`mt-1.5 font-mono ${
                          infrastructure.email.configured ? 'text-[#166534]' : 'text-[#9A6B2F]'
                        }`}
                      >
                        {infrastructure.email.provider === 'resend'
                          ? 'Resend API Active'
                          : infrastructure.email.provider === 'smtp_or_ses'
                          ? 'SMTP / Amazon SES Active'
                          : 'Dashboard Queue (Set Resend/SMTP)'}
                      </p>
                      <p className="mt-2 leading-relaxed text-[#4A5B68]">
                        {infrastructure.email.fromAddress
                          ? `Sender: ${infrastructure.email.fromAddress}`
                          : 'Configure RESEND_API_KEY + EMAIL_FROM or SMTP_HOST/SMTP_FROM with SPF, DKIM, and DMARC DNS records.'}
                      </p>
                    </div>

                    <div className="border border-[#E5E0D5] bg-[#FBF9F4] p-4 text-xs">
                      <p className="font-medium text-[#14212B]">Hosting &amp; Custom Domain</p>
                      <p
                        className={`mt-1.5 font-mono ${
                          infrastructure.hosting.vercelDeployment
                            ? 'text-[#166534]'
                            : 'text-[#0F5C5E]'
                        }`}
                      >
                        {infrastructure.hosting.vercelDeployment
                          ? 'Running on Vercel'
                          : 'Vercel Deployment Ready'}
                      </p>
                      <p className="mt-2 leading-relaxed text-[#4A5B68] break-all">
                        {infrastructure.hosting.appUrl
                          ? `Domain: ${infrastructure.hosting.appUrl}`
                          : 'Configured with vercel.json, api/index.ts, HSTS/CSP headers, and /api/health.'}
                      </p>
                    </div>
                  </div>
                  <div className="border-t border-[#E5E0D5] pt-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="text-xs text-[#4A5B68]">
                      <p className="font-medium text-[#14212B]">
                        Data Retention &amp; Privacy Anonymization (PRD §10.1)
                      </p>
                      <p className="mt-0.5">
                        Anonymize requester PII on closed, declined, or cancelled requests older than
                        the configured retention period.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={runningRetention}
                      onClick={handleRetentionCleanup}
                      className="border border-[#B45309]/40 bg-[#FFFBEB] px-4 py-2 text-xs font-medium text-[#92400E] hover:bg-[#FEF3C7] disabled:opacity-60"
                    >
                      {runningRetention ? 'Running Policy...' : 'Run Retention Cleanup'}
                    </button>
                  </div>
                </section>
              )}
            </div>
          )}

          {/* TAB 7: AUDIT LOG */}
          {tab === 'audit' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-serif text-3xl font-medium text-[#14212B]">
                  Administrative Audit Log
                </h1>
                <p className="mt-1 text-sm text-[#4A5B68]">
                  Immutable trail of authentication events, publication transitions, meeting
                  updates, file uploads, and routing changes.
                </p>
              </div>

              <div className="overflow-x-auto border border-[#E5E0D5] bg-white">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E5E0D5] bg-[#FBF9F4] font-medium text-[#4A5B68]">
                      <th className="px-4 py-3">Timestamp (UTC)</th>
                      <th className="px-4 py-3">Actor</th>
                      <th className="px-4 py-3">Action</th>
                      <th className="px-4 py-3">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E0D5]">
                    {auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="px-4 py-3 font-mono tabular-nums text-[#4A5B68] whitespace-nowrap">
                          {log.timestamp.slice(0, 19).replace('T', ' ')}
                        </td>
                        <td className="px-4 py-3 text-[#14212B] whitespace-nowrap">
                          {log.actorName} ({log.actorRole})
                        </td>
                        <td className="px-4 py-3 font-mono text-[#0F5C5E] whitespace-nowrap">
                          {log.action}
                        </td>
                        <td className="px-4 py-3 text-[#4A5B68]">{log.summary}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
