import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Shield, Eye, EyeOff, Star, Trash2, LogOut, Lock, Copy, Check, RefreshCw, Nfc } from 'lucide-react';
import {
  deleteAdminReview,
  fetchAdminOverview,
  fetchAdminStatus,
  loginAdmin,
  moderateAdminReview,
  rotateAdminProjectTapToken,
  setupAdminPassword,
  updateAdminProject,
} from '../lib/api.ts';
import type { AdminOverviewResponse } from '../types/exhibition.ts';

export function AdminPage() {
  const [token, setToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<{
    configured: boolean;
    source: 'env' | 'claimed' | 'unclaimed';
  } | null>(null);
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(false);

  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [activeTab, setActiveTab] = useState<'projects' | 'nfc' | 'reviews'>('projects');
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [nfcBaseUrl, setNfcBaseUrl] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.origin : ''
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [rotatingCode, setRotatingCode] = useState<string | null>(null);

  const loadAdminStatus = () => {
    setAuthError(null);
    void fetchAdminStatus()
      .then(setAuthStatus)
      .catch((err) =>
        setAuthError(err instanceof Error ? err.message : 'Unable to check admin configuration.')
      );
  };

  useEffect(() => {
    loadAdminStatus();
  }, []);

  const handleLoadOverview = async (bearer: string) => {
    try {
      const data = await fetchAdminOverview(bearer);
      setOverview(data);
    } catch (err) {
      if (err instanceof Error && err.message === 'ADMIN_UNAUTHORIZED') {
        setToken(null);
        setOverview(null);
      } else {
        setActionError(err instanceof Error ? err.message : 'Failed to load admin data.');
      }
    }
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (password.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthLoading(true);
    try {
      const issued = await setupAdminPassword(password);
      setToken(issued);
      setPassword('');
      setConfirmPassword('');
      setAuthStatus({ configured: true, source: 'claimed' });
      await handleLoadOverview(issued);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Setup failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const issued = await loginAdmin(password);
      setToken(issued);
      setPassword('');
      await handleLoadOverview(issued);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleToggleProject = async (
    code: string,
    updates: { isVisible?: boolean; isFeatured?: boolean }
  ) => {
    if (!token) return;
    setActionError(null);
    try {
      const updated = await updateAdminProject(token, code, updates);
      setOverview(updated);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleToggleReviewVisibility = async (reviewId: number, nextHidden: boolean) => {
    if (!token) return;
    setActionError(null);
    try {
      const updated = await moderateAdminReview(token, reviewId, nextHidden);
      setOverview(updated);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Moderation failed.');
    }
  };

  const handleDeleteReview = async (reviewId: number) => {
    if (!token) return;
    setActionError(null);
    try {
      const updated = await deleteAdminReview(token, reviewId);
      setOverview(updated);
      setConfirmDeleteId(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const buildNfcUrl = (projectCode: string, tapToken: string): string => {
    const cleanBase = nfcBaseUrl.trim().replace(/\/+$/, '');
    const pathPart = `/project/${encodeURIComponent(projectCode)}?tap=${encodeURIComponent(tapToken)}`;
    return cleanBase ? `${cleanBase}${pathPart}` : pathPart;
  };

  const handleCopyText = async (key: string, text: string) => {
    setActionError(null);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      setActionError('Clipboard copy was blocked by the browser. Please copy the URL manually.');
    }
  };

  const handleRotateTapToken = async (code: string) => {
    if (!token) return;
    setActionError(null);
    setRotatingCode(code);
    try {
      const updated = await rotateAdminProjectTapToken(token, code);
      setOverview(updated);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to regenerate NFC token.');
    } finally {
      setRotatingCode(null);
    }
  };

  if (!token) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 sm:py-24">
        <div className="expo-panel rounded-sm p-6 sm:p-8">
          <div className="flex items-center gap-2.5 text-[#FF3B1D]">
            <Lock className="h-5 w-5" aria-hidden="true" />
            <h1 className="font-display text-2xl font-bold text-white">Exhibition Admin</h1>
          </div>

          {!authStatus ? (
            authError ? (
              <div className="mt-4 space-y-4">
                <p className="text-sm text-rose-300">{authError}</p>
                <button
                  type="button"
                  onClick={loadAdminStatus}
                  className="px-4 py-2 rounded-sm bg-[#F4F4F0] text-[#0B0B0D] text-xs font-semibold hover:bg-white cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : (
              <p className="mt-4 text-sm text-neutral-400">Checking authentication status...</p>
            )
          ) : !authStatus.configured ? (
            <form onSubmit={handleSetup} className="mt-5 space-y-4">
              <p className="text-sm text-neutral-300 leading-relaxed">
                No admin passcode is configured yet. Create the initial organizer passcode to protect catalog visibility and review moderation.
              </p>
              <div>
                <label htmlFor="setup-pass" className="block text-xs font-medium text-neutral-300">
                  Create Admin Passcode
                </label>
                <input
                  id="setup-pass"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-sm border border-white/15 bg-[#0E0E11] px-3.5 py-2.5 text-sm text-white focus:border-white focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="setup-confirm" className="block text-xs font-medium text-neutral-300">
                  Confirm Passcode
                </label>
                <input
                  id="setup-confirm"
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-sm border border-white/15 bg-[#0E0E11] px-3.5 py-2.5 text-sm text-white focus:border-white focus:outline-none"
                />
              </div>
              {authError && <p className="text-xs text-rose-300">{authError}</p>}
              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-2.5 rounded-sm bg-[#F4F4F0] text-[#0B0B0D] text-sm font-semibold hover:bg-white disabled:opacity-50 cursor-pointer"
              >
                {authLoading ? 'Initializing...' : 'Claim Admin Console'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="mt-5 space-y-4">
              <p className="text-sm text-neutral-300">
                Sign in with your organizer passcode to manage project visibility and moderate visitor feedback.
              </p>
              <div>
                <label htmlFor="admin-pass" className="block text-xs font-medium text-neutral-300">
                  Admin Passcode
                </label>
                <input
                  id="admin-pass"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-sm border border-white/15 bg-[#0E0E11] px-3.5 py-2.5 text-sm text-white focus:border-white focus:outline-none"
                />
              </div>
              {authError && <p className="text-xs text-rose-300">{authError}</p>}
              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-2.5 rounded-sm bg-[#F4F4F0] text-[#0B0B0D] text-sm font-semibold hover:bg-white disabled:opacity-50 cursor-pointer"
              >
                {authLoading ? 'Signing In...' : 'Sign In to Admin'}
              </button>
            </form>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-10 sm:px-8 space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-white/10 pb-6">
        <div className="flex items-center gap-3">
          <Shield className="h-6 w-6 text-[#FF3B1D]" aria-hidden="true" />
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Exhibition Moderation Console
            </h1>
            <p className="text-sm text-neutral-400">
              Manage public catalog visibility, featured highlights, and submitted reviews.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setToken(null);
            setOverview(null);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-sm border border-white/15 text-xs font-semibold text-neutral-300 hover:border-white/40 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          Sign Out
        </button>
      </div>

      {actionError && (
        <div className="rounded-sm border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {actionError}
        </div>
      )}

      {!overview ? (
        <p className="text-sm text-neutral-400">Loading exhibition management data...</p>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="expo-panel rounded-sm p-5">
              <p className="text-xs text-neutral-400">Total Projects</p>
              <p className="mt-1 font-display text-2xl font-bold text-white tabular-nums">
                {overview.stats.totalProjects}
              </p>
            </div>
            <div className="expo-panel rounded-sm p-5">
              <p className="text-xs text-neutral-400">Publicly Visible</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#F4F4F0] tabular-nums">
                {overview.stats.visibleProjects}
              </p>
            </div>
            <div className="expo-panel rounded-sm p-5">
              <p className="text-xs text-neutral-400">Submitted Reviews</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#FF3B1D] tabular-nums">
                {overview.stats.totalReviews}
              </p>
            </div>
            <div className="expo-panel rounded-sm p-5">
              <p className="text-xs text-neutral-400">Moderated / Hidden</p>
              <p className="mt-1 font-display text-2xl font-bold text-neutral-200 tabular-nums">
                {overview.stats.hiddenReviews}
              </p>
            </div>
          </div>

          <div className="flex flex-nowrap items-center gap-1.5 p-1 rounded-sm bg-[#0E0E11] border border-white/10 w-full sm:w-fit overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveTab('projects')}
              className={`min-h-[40px] px-4 py-2 text-xs font-semibold rounded-sm cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'projects'
                  ? 'bg-[#F4F4F0] text-[#0B0B0D]'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Projects ({overview.projects.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('nfc')}
              className={`min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-sm cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'nfc'
                  ? 'bg-[#F4F4F0] text-[#0B0B0D]'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Nfc className="h-3.5 w-3.5" aria-hidden="true" />
              NFC Booth Links ({overview.projects.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('reviews')}
              className={`min-h-[40px] px-4 py-2 text-xs font-semibold rounded-sm cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'reviews'
                  ? 'bg-[#F4F4F0] text-[#0B0B0D]'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              Ratings &amp; Feedback ({overview.reviews.length})
            </button>
          </div>

          {activeTab === 'projects' ? (
            <>
              <div className="md:hidden space-y-3">
                {overview.projects.map((p) => (
                  <div key={p.projectCode} className="expo-panel rounded-sm p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          to={`/project/${p.projectCode}`}
                          className="text-xs font-mono-tabular text-[#FF3B1D] hover:underline"
                        >
                          {p.projectCode}
                        </Link>
                        <p className="mt-0.5 font-semibold text-white truncate">{p.title}</p>
                        <p className="text-xs text-neutral-400 truncate">{p.picName}</p>
                      </div>
                      <span className="text-xs font-mono-tabular text-neutral-200 shrink-0">
                        {p.avgRating !== null ? `${p.avgRating.toFixed(1)} (${p.ratingCount})` : '—'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          void handleToggleProject(p.projectCode, { isFeatured: !p.isFeatured })
                        }
                        className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-sm text-xs font-semibold cursor-pointer ${
                          p.isFeatured
                            ? 'bg-[#FF3B1D]/15 text-[#FF3B1D] border border-[#FF3B1D]/50'
                            : 'bg-[#0E0E11] text-neutral-400 border border-white/10'
                        }`}
                      >
                        <Star className="h-3.5 w-3.5" aria-hidden="true" />
                        {p.isFeatured ? 'Featured' : 'Standard'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void handleToggleProject(p.projectCode, { isVisible: !p.isVisible })
                        }
                        className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-sm text-xs font-semibold cursor-pointer ${
                          p.isVisible
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
                            : 'bg-rose-500/15 text-rose-300 border border-rose-500/40'
                        }`}
                      >
                        {p.isVisible ? (
                          <>
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            Visible
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                            Hidden
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="hidden md:block expo-panel rounded-sm overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/10 bg-[#0E0E11] text-xs text-neutral-400 uppercase">
                  <tr>
                    <th className="px-4 py-3.5">Code</th>
                    <th className="px-4 py-3.5">Game Title</th>
                    <th className="px-4 py-3.5">PIC</th>
                    <th className="px-4 py-3.5">Rating</th>
                    <th className="px-4 py-3.5">Featured</th>
                    <th className="px-4 py-3.5">Visibility</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {overview.projects.map((p) => (
                    <tr key={p.projectCode} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3.5 font-mono-tabular text-[#FF3B1D]">
                        <Link to={`/project/${p.projectCode}`} className="hover:underline">
                          {p.projectCode}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 font-medium text-white">{p.title}</td>
                      <td className="px-4 py-3.5 text-neutral-300">{p.picName}</td>
                      <td className="px-4 py-3.5 font-mono-tabular text-neutral-200">
                        {p.avgRating !== null ? `${p.avgRating.toFixed(1)} (${p.ratingCount})` : '—'}
                      </td>
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() =>
                            void handleToggleProject(p.projectCode, { isFeatured: !p.isFeatured })
                          }
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm text-xs font-semibold cursor-pointer ${
                            p.isFeatured
                              ? 'bg-[#FF3B1D]/15 text-[#FF3B1D] border border-[#FF3B1D]/50'
                              : 'bg-[#0E0E11] text-neutral-400 border border-white/10'
                          }`}
                        >
                          <Star className="h-3.5 w-3.5" aria-hidden="true" />
                          {p.isFeatured ? 'Featured' : 'Standard'}
                        </button>
                      </td>
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() =>
                            void handleToggleProject(p.projectCode, { isVisible: !p.isVisible })
                          }
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm text-xs font-semibold cursor-pointer ${
                            p.isVisible
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
                              : 'bg-rose-500/15 text-rose-300 border border-rose-500/40'
                          }`}
                        >
                          {p.isVisible ? (
                            <>
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              Visible
                            </>
                          ) : (
                            <>
                              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                              Hidden
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          ) : activeTab === 'nfc' ? (
            <div className="space-y-4">
              <div className="expo-panel rounded-sm p-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div className="space-y-1.5 flex-1 max-w-xl">
                  <label htmlFor="nfc-base-url" className="block text-xs font-semibold text-neutral-200">
                    Exhibition Domain Base URL (for writing NFC tags)
                  </label>
                  <p className="text-xs text-neutral-400">
                    Each booth URL below contains its unique <span className="font-mono-tabular text-neutral-200">?tap=</span> token. Write each URL to its matching booth NFC card.
                  </p>
                  <input
                    id="nfc-base-url"
                    type="url"
                    value={nfcBaseUrl}
                    onChange={(e) => setNfcBaseUrl(e.target.value)}
                    placeholder="https://your-exhibition-domain.com"
                    className="mt-2 w-full rounded-sm border border-white/15 bg-[#0E0E11] px-3.5 py-2 text-xs font-mono-tabular text-white focus:border-white focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const allLines = overview.projects
                      .map((p) => `${p.projectCode}\t${p.title}\t${buildNfcUrl(p.projectCode, p.nfcTapToken)}`)
                      .join('\n');
                    void handleCopyText('ALL', allLines);
                  }}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-sm bg-[#F4F4F0] text-[#0B0B0D] text-xs font-semibold hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedKey === 'ALL' ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Copied All 19 Links
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy All 19 Links
                    </>
                  )}
                </button>
              </div>

              <div className="md:hidden space-y-3">
                {overview.projects.map((p) => {
                  const fullUrl = buildNfcUrl(p.projectCode, p.nfcTapToken);
                  const isCopied = copiedKey === p.projectCode;
                  const isRotating = rotatingCode === p.projectCode;
                  return (
                    <div key={p.projectCode} className="expo-panel rounded-sm p-4 space-y-3">
                      <div>
                        <span className="text-xs font-mono-tabular text-[#FF3B1D]">{p.projectCode}</span>
                        <p className="mt-0.5 font-semibold text-white">{p.title}</p>
                        <p className="text-xs text-neutral-400">{p.picName}</p>
                      </div>
                      <code className="block truncate font-mono-tabular text-[11px] text-neutral-300 bg-[#0E0E11] border border-white/10 px-2.5 py-2 rounded-sm">
                        {fullUrl}
                      </code>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => void handleCopyText(p.projectCode, fullUrl)}
                          className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-sm border border-white/20 bg-[#18181C] text-xs font-semibold text-[#F4F4F0] cursor-pointer"
                        >
                          {isCopied ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              Copy URL
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={isRotating}
                          onClick={() => void handleRotateTapToken(p.projectCode)}
                          className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-sm border border-white/10 bg-[#0E0E11] text-xs font-semibold text-neutral-300 disabled:opacity-45 cursor-pointer"
                        >
                          <RefreshCw
                            className={`h-3.5 w-3.5 ${isRotating ? 'animate-spin' : ''}`}
                            aria-hidden="true"
                          />
                          Rotate
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="hidden md:block expo-panel rounded-sm overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-white/10 bg-[#0E0E11] text-xs text-neutral-400 uppercase">
                    <tr>
                      <th className="px-4 py-3.5">Booth</th>
                      <th className="px-4 py-3.5">Game &amp; PIC</th>
                      <th className="px-4 py-3.5">NFC Tap URL</th>
                      <th className="px-4 py-3.5">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {overview.projects.map((p) => {
                      const fullUrl = buildNfcUrl(p.projectCode, p.nfcTapToken);
                      const isCopied = copiedKey === p.projectCode;
                      const isRotating = rotatingCode === p.projectCode;
                      return (
                        <tr key={p.projectCode} className="hover:bg-white/[0.02]">
                          <td className="px-4 py-3.5 font-mono-tabular text-[#FF3B1D] whitespace-nowrap">
                            {p.projectCode}
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-medium text-white">{p.title}</p>
                            <p className="text-xs text-neutral-400">{p.picName}</p>
                          </td>
                          <td className="px-4 py-3.5">
                            <code className="block max-w-md truncate font-mono-tabular text-xs text-neutral-300 bg-[#0E0E11] border border-white/10 px-2.5 py-1.5 rounded-sm">
                              {fullUrl}
                            </code>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void handleCopyText(p.projectCode, fullUrl)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-white/20 bg-[#18181C] text-xs font-semibold text-[#F4F4F0] hover:bg-white/10 whitespace-nowrap cursor-pointer"
                              >
                                {isCopied ? (
                                  <>
                                    <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                                    Copied
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                    Copy URL
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={isRotating}
                                onClick={() => void handleRotateTapToken(p.projectCode)}
                                title="Generate a new secret ?tap= token (invalidates the old NFC URL)"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-white/10 bg-[#0E0E11] text-xs font-semibold text-neutral-300 hover:border-white/35 hover:text-white disabled:opacity-45 whitespace-nowrap cursor-pointer"
                              >
                                <RefreshCw
                                  className={`h-3.5 w-3.5 ${isRotating ? 'animate-spin' : ''}`}
                                  aria-hidden="true"
                                />
                                Rotate
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {overview.reviews.length === 0 ? (
                <div className="expo-panel rounded-sm p-8 text-center text-sm text-neutral-400">
                  No visitor ratings or feedback have been submitted yet.
                </div>
              ) : (
                overview.reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="expo-panel rounded-sm p-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular">
                        <span className="text-[#FF3B1D]">{rev.projectCode}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-white font-semibold">{rev.projectTitle}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-neutral-200">{rev.rating} / 5 stars</span>
                        {rev.isHidden && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-rose-300">Hidden from public</span>
                          </>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-neutral-200">{rev.visitorName}</p>
                      <p className="text-sm text-neutral-300">
                        {rev.comment || '(Star rating submitted without written comment)'}
                      </p>
                      <p className="text-xs font-mono-tabular text-neutral-500">
                        {new Date(rev.createdAt).toLocaleString()}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleToggleReviewVisibility(rev.id, !rev.isHidden)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-sm border border-white/15 bg-[#0E0E11] text-xs font-semibold text-neutral-200 hover:border-white/40 cursor-pointer"
                      >
                        {rev.isHidden ? (
                          <>
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            Restore
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                            Hide
                          </>
                        )}
                      </button>

                      {confirmDeleteId === rev.id ? (
                        <button
                          type="button"
                          onClick={() => void handleDeleteReview(rev.id)}
                          className="px-3 py-2 rounded-sm bg-rose-600 text-white text-xs font-semibold hover:bg-rose-500 cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(rev.id)}
                          aria-label={`Delete review ${rev.id}`}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-sm border border-rose-500/40 bg-rose-500/10 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}
    </main>
  );
}
