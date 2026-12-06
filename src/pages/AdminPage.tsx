import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Shield,
  Eye,
  EyeOff,
  Star,
  Trash2,
  LogOut,
  Lock,
  Copy,
  Check,
  RefreshCw,
  Nfc,
  QrCode,
  Printer,
  Download,
  FileSpreadsheet,
  Search,
  X,
} from 'lucide-react';
import {
  deleteAdminReview,
  fetchAdminOverview,
  fetchAdminStatus,
  loginAdmin,
  moderateAdminReview,
  resetAllAdminReviews,
  rotateAdminProjectTapToken,
  setupAdminPassword,
  updateAdminProject,
  updateAdminSettings,
} from '../lib/api.ts';
import {
  QrCodePreview,
  downloadBoothQrPosterPng,
  downloadSelectedBoothQrZip,
  generateQrDataUrl,
} from '../components/QrCodePreview.tsx';
import { downloadReviewsExcel } from '../lib/exportReviewsExcel.ts';
import type {
  AdminOverviewResponse,
  AdminProjectItem,
  RatingLimitMode,
} from '../types/exhibition.ts';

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
  const [qrModalProject, setQrModalProject] = useState<AdminProjectItem | null>(null);
  const [printingQr, setPrintingQr] = useState<boolean>(false);
  const [downloadingQr, setDownloadingQr] = useState<boolean>(false);
  const [selectedQrCodes, setSelectedQrCodes] = useState<string[]>([]);
  const [qrSearch, setQrSearch] = useState<string>('');
  const [projectSearch, setProjectSearch] = useState<string>('');
  const [reviewSearch, setReviewSearch] = useState<string>('');
  const [reviewProjectFilter, setReviewProjectFilter] = useState<string>('ALL');
  const [savingSetting, setSavingSetting] = useState<boolean>(false);
  const [confirmResetReviews, setConfirmResetReviews] = useState<boolean>(false);
  const [resettingReviews, setResettingReviews] = useState<boolean>(false);
  const [includeEmptyExcelSheets, setIncludeEmptyExcelSheets] = useState<boolean>(false);
  const [printItems, setPrintItems] = useState<
    { project: AdminProjectItem; qrUrl: string; qrDataUrl: string }[]
  >([]);
  const [printTriggerId, setPrintTriggerId] = useState<number>(0);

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

  useEffect(() => {
    const cleanupPrint = () => {
      document.body.classList.remove('printing-qr-sheet');
    };
    window.addEventListener('afterprint', cleanupPrint);
    return () => {
      window.removeEventListener('afterprint', cleanupPrint);
      cleanupPrint();
    };
  }, []);

  useEffect(() => {
    if (printTriggerId === 0 || printItems.length === 0) return;
    document.body.classList.add('printing-qr-sheet');
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        window.print();
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [printTriggerId, printItems]);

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

  const buildQrUrl = (projectCode: string, tapToken: string): string => {
    return `${buildNfcUrl(projectCode, tapToken)}&via=qr`;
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
      setQrModalProject((prev) =>
        prev && prev.projectCode === code
          ? updated.projects.find((item) => item.projectCode === code) ?? null
          : prev
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to regenerate booth token.');
    } finally {
      setRotatingCode(null);
    }
  };

  const handlePrintQrCards = async (projectsToPrint: AdminProjectItem[]) => {
    if (projectsToPrint.length === 0) return;
    setActionError(null);
    setPrintingQr(true);
    try {
      const prepared = await Promise.all(
        projectsToPrint.map(async (project) => {
          const qrUrl = buildQrUrl(project.projectCode, project.nfcTapToken);
          const qrDataUrl = await generateQrDataUrl(qrUrl, projectsToPrint.length === 1 ? 520 : 340);
          return { project, qrUrl, qrDataUrl };
        })
      );
      setPrintItems(prepared);
      setPrintTriggerId((id) => id + 1);
    } catch {
      setActionError('Failed to prepare QR code sheet for printing.');
    } finally {
      setPrintingQr(false);
    }
  };

  const handleDownloadQrPng = async (project: AdminProjectItem) => {
    setActionError(null);
    try {
      await downloadBoothQrPosterPng(project, buildQrUrl(project.projectCode, project.nfcTapToken));
    } catch {
      setActionError('Failed to download booth QR image.');
    }
  };

  const handleToggleQrSelection = (projectCode: string) => {
    setSelectedQrCodes((prev) =>
      prev.includes(projectCode)
        ? prev.filter((code) => code !== projectCode)
        : [...prev, projectCode]
    );
  };

  const handleDownloadSelectedQr = async (projectsToDownload: AdminProjectItem[]) => {
    if (projectsToDownload.length === 0) return;
    setActionError(null);
    setDownloadingQr(true);
    try {
      await downloadSelectedBoothQrZip(
        projectsToDownload.map((project) => ({
          project,
          qrUrl: buildQrUrl(project.projectCode, project.nfcTapToken),
        }))
      );
    } catch {
      setActionError('Failed to generate selected QR downloads.');
    } finally {
      setDownloadingQr(false);
    }
  };

  const handleChangeRatingLimitMode = async (mode: RatingLimitMode) => {
    if (!token || !overview || overview.ratingLimitMode === mode) return;
    setActionError(null);
    setSavingSetting(true);
    try {
      const updated = await updateAdminSettings(token, { ratingLimitMode: mode });
      setOverview(updated);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update rating limit setting.');
    } finally {
      setSavingSetting(false);
    }
  };

  const handleResetAllReviews = async () => {
    if (!token) return;
    setActionError(null);
    setResettingReviews(true);
    try {
      const updated = await resetAllAdminReviews(token);
      setOverview(updated);
      setConfirmResetReviews(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to reset all ratings.');
    } finally {
      setResettingReviews(false);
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
    <>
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
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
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
              <p className="text-xs text-neutral-400">NFC Taps (All Booths)</p>
              <p className="mt-1 font-display text-2xl font-bold text-white tabular-nums">
                {overview.stats.totalNfcTaps}
              </p>
            </div>
            <div className="expo-panel rounded-sm p-5 col-span-2 md:col-span-1">
              <p className="text-xs text-neutral-400">QR Scans (All Booths)</p>
              <p className="mt-1 font-display text-2xl font-bold text-white tabular-nums">
                {overview.stats.totalQrScans}
              </p>
            </div>
          </div>

          <div className="expo-panel rounded-sm p-4 sm:p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-neutral-200">
                Device Rating Limit Policy
              </p>
              <p className="text-xs text-neutral-400">
                {overview.ratingLimitMode === 'global'
                  ? 'Strict Mode Active: Each visitor device can submit only 1 rating across the entire exhibition.'
                  : 'Per-Booth Mode Active: Each visitor device can submit 1 rating per game booth.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-sm bg-[#0E0E11] border border-white/10 shrink-0">
              <button
                type="button"
                disabled={savingSetting}
                onClick={() => void handleChangeRatingLimitMode('global')}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-sm text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                  overview.ratingLimitMode === 'global'
                    ? 'bg-[#FF3B1D] text-white'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                1x Per Device (Entire Expo)
              </button>
              <button
                type="button"
                disabled={savingSetting}
                onClick={() => void handleChangeRatingLimitMode('per_booth')}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-sm text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                  overview.ratingLimitMode === 'per_booth'
                    ? 'bg-[#F4F4F0] text-[#0B0B0D]'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                1x Per Booth
              </button>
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
              <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
              NFC &amp; QR Booths ({overview.projects.length})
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
            (() => {
              const pQuery = projectSearch.trim().toLowerCase();
              const filteredProjects = pQuery
                ? overview.projects.filter((p) =>
                    `${p.projectCode} ${p.title} ${p.picName} ${p.nimPic} ${p.nimMember1 ?? ''} ${p.nimMember2 ?? ''} ${p.category}`
                      .toLowerCase()
                      .includes(pQuery)
                  )
                : overview.projects;

              return (
            <div className="space-y-4">
              <div className="expo-panel rounded-sm p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 sm:max-w-md">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-neutral-500"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={projectSearch}
                    onChange={(e) => setProjectSearch(e.target.value)}
                    placeholder="Search projects by code, title, PIC, NIM, or category..."
                    aria-label="Search admin projects"
                    className="w-full rounded-sm border border-white/15 bg-[#0E0E11] pl-9 pr-3.5 py-2 text-xs text-white placeholder:text-neutral-500 focus:border-white focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-3 text-xs font-mono-tabular text-neutral-400">
                  <span>
                    Showing {filteredProjects.length} of {overview.projects.length} projects
                  </span>
                  {pQuery && (
                    <button
                      type="button"
                      onClick={() => setProjectSearch('')}
                      className="text-[#FF3B1D] hover:text-white cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {filteredProjects.length === 0 ? (
                <div className="expo-panel rounded-sm p-8 text-center text-sm text-neutral-400">
                  No projects match &ldquo;{projectSearch}&rdquo;.
                </div>
              ) : (
                <>
              <div className="md:hidden space-y-3">
                {filteredProjects.map((p) => (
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
                  {filteredProjects.map((p) => (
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
              )}
            </div>
              );
            })()
          ) : activeTab === 'nfc' ? (
            (() => {
              const selectedSet = new Set(selectedQrCodes);
              const query = qrSearch.trim().toLowerCase();
              const visibleQrProjects = query
                ? overview.projects.filter((p) =>
                    `${p.projectCode} ${p.title} ${p.picName} ${p.category}`
                      .toLowerCase()
                      .includes(query)
                  )
                : overview.projects;
              const selectedProjects = overview.projects.filter((p) =>
                selectedSet.has(p.projectCode)
              );
              const allVisibleSelected =
                visibleQrProjects.length > 0 &&
                visibleQrProjects.every((p) => selectedSet.has(p.projectCode));

              return (
            <div className="space-y-4">
              <div className="expo-panel rounded-sm p-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div className="space-y-1.5 flex-1 max-w-xl">
                  <label htmlFor="nfc-base-url" className="block text-xs font-semibold text-neutral-200">
                    Exhibition Domain Base URL (for NFC tags &amp; printable QR posters)
                  </label>
                  <p className="text-xs text-neutral-400">
                    Visitors with NFC phones use the NFC link (<span className="font-mono-tabular text-neutral-200">?tap=</span>), while visitors without NFC scan the printed QR code (<span className="font-mono-tabular text-neutral-200">&amp;via=qr</span>). Both are tracked separately per booth in the database.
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

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    disabled={printingQr}
                    onClick={() => void handlePrintQrCards(overview.projects)}
                    className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-sm bg-[#FF3B1D] text-white text-xs font-semibold hover:bg-[#e53216] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                    {printingQr ? 'Preparing QR Sheet...' : `Print All ${overview.projects.length} QR Cards`}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const allLines = [
                        'CODE\tTITLE\tNFC_URL\tQR_URL\tNFC_TAPS\tQR_SCANS',
                        ...overview.projects.map(
                          (p) =>
                            `${p.projectCode}\t${p.title}\t${buildNfcUrl(p.projectCode, p.nfcTapToken)}\t${buildQrUrl(p.projectCode, p.nfcTapToken)}\t${p.nfcTapCount}\t${p.qrScanCount}`
                        ),
                      ].join('\n');
                      void handleCopyText('ALL', allLines);
                    }}
                    className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-sm bg-[#F4F4F0] text-[#0B0B0D] text-xs font-semibold hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'ALL' ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Copied All {overview.projects.length} Links
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copy All {overview.projects.length} Links
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Multi-Select QR Download & Print Toolbar */}
              <div className="expo-panel rounded-sm p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
                  <div className="relative w-full sm:w-64">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-neutral-500"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={qrSearch}
                      onChange={(e) => setQrSearch(e.target.value)}
                      placeholder="Filter booths by code, title, or PIC..."
                      aria-label="Filter booths for QR download"
                      className="w-full rounded-sm border border-white/15 bg-[#0E0E11] pl-9 pr-3 py-2 text-xs text-white placeholder:text-neutral-500 focus:border-white focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono-tabular text-neutral-300">
                      {selectedProjects.length} of {overview.projects.length} selected
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedQrCodes(overview.projects.map((p) => p.projectCode))
                      }
                      className="px-2.5 py-1.5 rounded-sm border border-white/15 bg-[#0E0E11] text-neutral-200 hover:border-white/35 cursor-pointer"
                    >
                      Select All
                    </button>
                    {query && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = new Set(selectedQrCodes);
                          for (const p of visibleQrProjects) next.add(p.projectCode);
                          setSelectedQrCodes(Array.from(next));
                        }}
                        className="px-2.5 py-1.5 rounded-sm border border-white/15 bg-[#0E0E11] text-neutral-200 hover:border-white/35 cursor-pointer"
                      >
                        Select Visible ({visibleQrProjects.length})
                      </button>
                    )}
                    {selectedProjects.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedQrCodes([])}
                        className="px-2.5 py-1.5 rounded-sm border border-white/15 bg-[#0E0E11] text-neutral-400 hover:text-white cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={selectedProjects.length === 0 || downloadingQr}
                    onClick={() => void handleDownloadSelectedQr(selectedProjects)}
                    className="min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-sm bg-[#F4F4F0] text-[#0B0B0D] text-xs font-semibold hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    {downloadingQr
                      ? 'Building Download...'
                      : selectedProjects.length <= 1
                        ? `Download Selected QR (${selectedProjects.length})`
                        : `Download Selected QR ZIP (${selectedProjects.length})`}
                  </button>

                  <button
                    type="button"
                    disabled={selectedProjects.length === 0 || printingQr}
                    onClick={() => void handlePrintQrCards(selectedProjects)}
                    className="min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-sm border border-[#FF3B1D]/55 bg-[#FF3B1D]/15 text-white text-xs font-semibold hover:bg-[#FF3B1D]/25 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5 text-[#FF3B1D]" aria-hidden="true" />
                    Print Selected QR ({selectedProjects.length})
                  </button>
                </div>
              </div>

              <div className="md:hidden space-y-3">
                {visibleQrProjects.map((p) => {
                  const nfcUrl = buildNfcUrl(p.projectCode, p.nfcTapToken);
                  const qrUrl = buildQrUrl(p.projectCode, p.nfcTapToken);
                  const isCopiedNfc = copiedKey === `nfc-${p.projectCode}`;
                  const isCopiedQr = copiedKey === `qr-${p.projectCode}`;
                  const isRotating = rotatingCode === p.projectCode;
                  const isSelected = selectedSet.has(p.projectCode);
                  return (
                    <div
                      key={p.projectCode}
                      className={`expo-panel rounded-sm p-4 space-y-3 ${
                        isSelected ? 'ring-1 ring-[#FF3B1D]/70' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleQrSelection(p.projectCode)}
                              aria-label={`Select ${p.projectCode} for QR download`}
                              className="h-4 w-4 accent-[#FF3B1D] rounded-sm cursor-pointer"
                            />
                            <span className="text-xs font-mono-tabular text-[#FF3B1D]">
                              {p.projectCode}
                            </span>
                          </label>
                          <p className="mt-1 font-semibold text-white">{p.title}</p>
                          <p className="text-xs text-neutral-400">{p.picName}</p>
                          <div className="mt-2 flex items-center gap-3 text-[11px] font-mono-tabular">
                            <span className="inline-flex items-center gap-1 text-neutral-200">
                              <Nfc className="h-3.5 w-3.5 text-[#FF3B1D]" aria-hidden="true" />
                              Tap: {p.nfcTapCount}
                            </span>
                            <span className="inline-flex items-center gap-1 text-neutral-200">
                              <QrCode className="h-3.5 w-3.5 text-neutral-300" aria-hidden="true" />
                              Scan: {p.qrScanCount}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setQrModalProject(p)}
                          aria-label={`Enlarge QR code for ${p.projectCode}`}
                          className="shrink-0 cursor-pointer"
                        >
                          <QrCodePreview value={qrUrl} label={`QR code for ${p.title}`} size={76} />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => void handleCopyText(`nfc-${p.projectCode}`, nfcUrl)}
                          className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-sm border border-white/20 bg-[#18181C] text-xs font-semibold text-[#F4F4F0] cursor-pointer"
                        >
                          {isCopiedNfc ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                              NFC Copied
                            </>
                          ) : (
                            <>
                              <Nfc className="h-3.5 w-3.5 text-[#FF3B1D]" aria-hidden="true" />
                              Copy NFC
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCopyText(`qr-${p.projectCode}`, qrUrl)}
                          className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-sm border border-white/20 bg-[#18181C] text-xs font-semibold text-[#F4F4F0] cursor-pointer"
                        >
                          {isCopiedQr ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                              QR Copied
                            </>
                          ) : (
                            <>
                              <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                              Copy QR URL
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={printingQr}
                          onClick={() => void handlePrintQrCards([p])}
                          className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-sm bg-[#FF3B1D]/15 border border-[#FF3B1D]/45 text-xs font-semibold text-[#F4F4F0] cursor-pointer"
                        >
                          <Printer className="h-3.5 w-3.5 text-[#FF3B1D]" aria-hidden="true" />
                          Print QR
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDownloadQrPng(p)}
                          className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-sm border border-white/15 bg-[#0E0E11] text-xs font-semibold text-neutral-200 cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          Save PNG
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={isRotating}
                        onClick={() => void handleRotateTapToken(p.projectCode)}
                        className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-sm border border-white/10 bg-[#0E0E11] text-xs font-semibold text-neutral-300 disabled:opacity-45 cursor-pointer"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${isRotating ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        Rotate Booth Token (NFC &amp; QR)
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="hidden md:block expo-panel rounded-sm overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-white/10 bg-[#0E0E11] text-xs text-neutral-400 uppercase">
                    <tr>
                      <th className="px-4 py-3.5 w-10">
                        <input
                          type="checkbox"
                          checked={allVisibleSelected}
                          onChange={() => {
                            if (allVisibleSelected) {
                              const visibleSet = new Set(visibleQrProjects.map((p) => p.projectCode));
                              setSelectedQrCodes((prev) => prev.filter((c) => !visibleSet.has(c)));
                            } else {
                              const next = new Set(selectedQrCodes);
                              for (const p of visibleQrProjects) next.add(p.projectCode);
                              setSelectedQrCodes(Array.from(next));
                            }
                          }}
                          aria-label="Select all visible booths"
                          className="h-4 w-4 accent-[#FF3B1D] rounded-sm cursor-pointer"
                        />
                      </th>
                      <th className="px-4 py-3.5">Booth</th>
                      <th className="px-4 py-3.5">Game &amp; PIC</th>
                      <th className="px-4 py-3.5">Tap vs Scan</th>
                      <th className="px-4 py-3.5">QR Code</th>
                      <th className="px-4 py-3.5">NFC &amp; QR URLs</th>
                      <th className="px-4 py-3.5">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {visibleQrProjects.map((p) => {
                      const nfcUrl = buildNfcUrl(p.projectCode, p.nfcTapToken);
                      const qrUrl = buildQrUrl(p.projectCode, p.nfcTapToken);
                      const isCopiedNfc = copiedKey === `nfc-${p.projectCode}`;
                      const isCopiedQr = copiedKey === `qr-${p.projectCode}`;
                      const isRotating = rotatingCode === p.projectCode;
                      const isSelected = selectedSet.has(p.projectCode);
                      return (
                        <tr
                          key={p.projectCode}
                          className={`hover:bg-white/[0.02] ${isSelected ? 'bg-[#FF3B1D]/[0.05]' : ''}`}
                        >
                          <td className="px-4 py-3.5 align-top">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleQrSelection(p.projectCode)}
                              aria-label={`Select ${p.projectCode} for QR download`}
                              className="h-4 w-4 mt-0.5 accent-[#FF3B1D] rounded-sm cursor-pointer"
                            />
                          </td>
                          <td className="px-4 py-3.5 font-mono-tabular text-[#FF3B1D] whitespace-nowrap align-top">
                            {p.projectCode}
                          </td>
                          <td className="px-4 py-3.5 align-top">
                            <p className="font-medium text-white">{p.title}</p>
                            <p className="text-xs text-neutral-400">{p.picName}</p>
                          </td>
                          <td className="px-4 py-3.5 align-top whitespace-nowrap">
                            <div className="space-y-1 text-xs font-mono-tabular">
                              <div className="flex items-center gap-1.5 text-neutral-200">
                                <Nfc className="h-3.5 w-3.5 text-[#FF3B1D]" aria-hidden="true" />
                                <span>Tap: {p.nfcTapCount}</span>
                              </div>
                              <div className="flex items-center gap-1.5 text-neutral-300">
                                <QrCode className="h-3.5 w-3.5 text-neutral-400" aria-hidden="true" />
                                <span>Scan: {p.qrScanCount}</span>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 align-top">
                            <button
                              type="button"
                              onClick={() => setQrModalProject(p)}
                              title="Click to enlarge or print this booth QR card"
                              className="cursor-pointer hover:opacity-90 transition-opacity"
                            >
                              <QrCodePreview value={qrUrl} label={`QR code for ${p.title}`} size={72} />
                            </button>
                          </td>
                          <td className="px-4 py-3.5 align-top space-y-2 max-w-sm">
                            <div className="flex items-center gap-1.5">
                              <code className="flex-1 truncate font-mono-tabular text-[11px] text-neutral-300 bg-[#0E0E11] border border-white/10 px-2 py-1 rounded-sm">
                                {nfcUrl}
                              </code>
                              <button
                                type="button"
                                onClick={() => void handleCopyText(`nfc-${p.projectCode}`, nfcUrl)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm border border-white/20 bg-[#18181C] text-[11px] font-semibold text-[#F4F4F0] hover:bg-white/10 whitespace-nowrap cursor-pointer"
                              >
                                {isCopiedNfc ? (
                                  <>
                                    <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                                    NFC
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3 w-3" aria-hidden="true" />
                                    NFC
                                  </>
                                )}
                              </button>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <code className="flex-1 truncate font-mono-tabular text-[11px] text-neutral-400 bg-[#0E0E11] border border-white/10 px-2 py-1 rounded-sm">
                                {qrUrl}
                              </code>
                              <button
                                type="button"
                                onClick={() => void handleCopyText(`qr-${p.projectCode}`, qrUrl)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm border border-white/20 bg-[#18181C] text-[11px] font-semibold text-[#F4F4F0] hover:bg-white/10 whitespace-nowrap cursor-pointer"
                              >
                                {isCopiedQr ? (
                                  <>
                                    <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                                    QR
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3 w-3" aria-hidden="true" />
                                    QR
                                  </>
                                )}
                              </button>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 align-top">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                disabled={printingQr}
                                onClick={() => void handlePrintQrCards([p])}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm bg-[#FF3B1D]/15 border border-[#FF3B1D]/45 text-xs font-semibold text-white hover:bg-[#FF3B1D]/25 whitespace-nowrap cursor-pointer"
                              >
                                <Printer className="h-3.5 w-3.5 text-[#FF3B1D]" aria-hidden="true" />
                                Print QR
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDownloadQrPng(p)}
                                title="Download printable PNG poster card"
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm border border-white/15 bg-[#0E0E11] text-xs font-semibold text-neutral-200 hover:border-white/35 whitespace-nowrap cursor-pointer"
                              >
                                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                PNG
                              </button>
                              <button
                                type="button"
                                disabled={isRotating}
                                onClick={() => void handleRotateTapToken(p.projectCode)}
                                title="Generate a new secret booth token (updates both NFC & QR URLs)"
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm border border-white/10 bg-[#0E0E11] text-xs font-semibold text-neutral-300 hover:border-white/35 hover:text-white disabled:opacity-45 whitespace-nowrap cursor-pointer"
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
              );
            })()
          ) : (
            (() => {
              const reviewedCodeSet = new Set(overview.reviews.map((r) => r.projectCode));
              const excelProjectSheetCount = includeEmptyExcelSheets
                ? overview.projects.length
                : overview.projects.filter((p) => reviewedCodeSet.has(p.projectCode)).length;
              const rQuery = reviewSearch.trim().toLowerCase();
              const filteredReviews = overview.reviews.filter((rev) => {
                if (reviewProjectFilter !== 'ALL' && rev.projectCode !== reviewProjectFilter) {
                  return false;
                }
                if (rQuery) {
                  const hay = `${rev.projectCode} ${rev.projectTitle} ${rev.visitorName} ${rev.comment} ${rev.rating} ${rev.ipAddress ?? ''} ${rev.deviceHash ?? ''} ${rev.userAgent ?? ''}`
                    .toLowerCase();
                  if (!hay.includes(rQuery)) return false;
                }
                return true;
              });

              return (
            <div className="space-y-4">
              <div className="expo-panel rounded-sm p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-neutral-200">
                    Visitor Ratings &amp; Feedback Log ({overview.reviews.length})
                  </p>
                  <p className="text-xs text-neutral-400">
                    Export an Excel (.xlsx) workbook with Summary, All Reviews, and separate sheets per project ({excelProjectSheetCount} project {excelProjectSheetCount === 1 ? 'sheet' : 'sheets'}).
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <label className="inline-flex items-center gap-2 px-3 py-1.5 min-h-[38px] rounded-sm border border-white/10 bg-[#0E0E11] text-xs text-neutral-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={includeEmptyExcelSheets}
                      onChange={(e) => setIncludeEmptyExcelSheets(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#FF3B1D] rounded-sm cursor-pointer"
                    />
                    Include empty projects
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      setActionError(null);
                      try {
                        downloadReviewsExcel(overview, {
                          includeEmptyProjects: includeEmptyExcelSheets,
                        });
                      } catch (err) {
                        setActionError(
                          err instanceof Error ? err.message : 'Failed to generate Excel file.'
                        );
                      }
                    }}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-sm bg-[#F4F4F0] text-[#0B0B0D] text-xs font-semibold hover:bg-white transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-[#0B0B0D]" aria-hidden="true" />
                    Download Excel ({excelProjectSheetCount} {excelProjectSheetCount === 1 ? 'Sheet' : 'Sheets'})
                  </button>

                  {overview.reviews.length > 0 && (
                    <>
                      {confirmResetReviews ? (
                        <>
                          <button
                            type="button"
                            disabled={resettingReviews}
                            onClick={() => void handleResetAllReviews()}
                            className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-sm bg-rose-600 text-white text-xs font-semibold hover:bg-rose-500 disabled:opacity-50 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            {resettingReviews ? 'Resetting...' : 'Confirm Reset All Ratings'}
                          </button>
                          <button
                            type="button"
                            disabled={resettingReviews}
                            onClick={() => setConfirmResetReviews(false)}
                            className="min-h-[38px] px-3 py-1.5 rounded-sm border border-white/15 bg-[#0E0E11] text-xs font-semibold text-neutral-300 hover:text-white cursor-pointer"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmResetReviews(true)}
                          className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-sm border border-rose-500/40 bg-rose-500/10 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Reset All Ratings
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div className="expo-panel rounded-sm p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
                  <div className="relative flex-1 sm:max-w-md">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-neutral-500"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={reviewSearch}
                      onChange={(e) => setReviewSearch(e.target.value)}
                      placeholder="Search by project, visitor name, comment, IP, or device ID..."
                      aria-label="Search visitor reviews"
                      className="w-full rounded-sm border border-white/15 bg-[#0E0E11] pl-9 pr-3.5 py-2 text-xs text-white placeholder:text-neutral-500 focus:border-white focus:outline-none"
                    />
                  </div>

                  <select
                    value={reviewProjectFilter}
                    onChange={(e) => setReviewProjectFilter(e.target.value)}
                    aria-label="Filter reviews by project"
                    className="rounded-sm border border-white/15 bg-[#0E0E11] px-3 py-2 text-xs text-white focus:border-white focus:outline-none sm:max-w-xs"
                  >
                    <option value="ALL">All Projects ({overview.reviews.length})</option>
                    {overview.projects.map((p) => {
                      const count = overview.reviews.filter((r) => r.projectCode === p.projectCode).length;
                      return (
                        <option key={p.projectCode} value={p.projectCode}>
                          {p.projectCode} · {p.title} ({count})
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="flex items-center gap-3 text-xs font-mono-tabular text-neutral-400">
                  <span>
                    Showing {filteredReviews.length} of {overview.reviews.length} reviews
                  </span>
                  {(rQuery || reviewProjectFilter !== 'ALL') && (
                    <button
                      type="button"
                      onClick={() => {
                        setReviewSearch('');
                        setReviewProjectFilter('ALL');
                      }}
                      className="text-[#FF3B1D] hover:text-white cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {overview.reviews.length === 0 ? (
                <div className="expo-panel rounded-sm p-8 text-center text-sm text-neutral-400">
                  No visitor ratings or feedback have been submitted yet.
                </div>
              ) : filteredReviews.length === 0 ? (
                <div className="expo-panel rounded-sm p-8 text-center text-sm text-neutral-400">
                  No reviews match your current search or project filter.
                </div>
              ) : (
                filteredReviews.map((rev) => (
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
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[11px] font-mono-tabular text-neutral-400">
                        <span>
                          IP:{' '}
                          <span className={rev.ipAddress ? 'text-neutral-200 select-all' : 'text-neutral-500'}>
                            {rev.ipAddress || 'Not recorded (before IP logging)'}
                          </span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Device ID:{' '}
                          <span className="text-neutral-200 select-all">
                            {rev.deviceHash || '—'}
                          </span>
                        </span>
                        {rev.userAgent && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate max-w-md" title={rev.userAgent}>
                              Agent: <span className="text-neutral-300">{rev.userAgent}</span>
                            </span>
                          </>
                        )}
                      </div>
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
              );
            })()
          )}
        </>
      )}

      {/* Enlarged QR Code Inspection & Print Modal */}
      {qrModalProject && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="qr-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="expo-panel w-full max-w-md rounded-sm p-6 space-y-5 relative">
            <button
              type="button"
              onClick={() => setQrModalProject(null)}
              aria-label="Close QR preview"
              className="absolute top-4 right-4 h-9 w-9 inline-flex items-center justify-center rounded-sm border border-white/15 text-neutral-300 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>

            <div>
              <span className="text-xs font-mono-tabular text-[#FF3B1D]">
                {qrModalProject.projectCode} · {qrModalProject.category}
              </span>
              <h2 id="qr-modal-title" className="mt-1 font-display text-xl font-bold text-white pr-8">
                {qrModalProject.title}
              </h2>
              <p className="text-xs text-neutral-400">
                PIC: {qrModalProject.picName} · NFC Taps: {qrModalProject.nfcTapCount} · QR Scans:{' '}
                {qrModalProject.qrScanCount}
              </p>
            </div>

            <div className="flex justify-center bg-white p-5 rounded-sm">
              <QrCodePreview
                value={buildQrUrl(qrModalProject.projectCode, qrModalProject.nfcTapToken)}
                label={`Printable QR code for ${qrModalProject.title}`}
                size={224}
                className="p-0"
              />
            </div>

            <code className="block truncate font-mono-tabular text-[11px] text-neutral-300 bg-[#0E0E11] border border-white/10 px-3 py-2 rounded-sm">
              {buildQrUrl(qrModalProject.projectCode, qrModalProject.nfcTapToken)}
            </code>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={printingQr}
                onClick={() => void handlePrintQrCards([qrModalProject])}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-sm bg-[#FF3B1D] text-white text-xs font-semibold hover:bg-[#e53216] cursor-pointer"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                Print Booth QR
              </button>
              <button
                type="button"
                onClick={() => void handleDownloadQrPng(qrModalProject)}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-sm bg-[#F4F4F0] text-[#0B0B0D] text-xs font-semibold hover:bg-white cursor-pointer"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download PNG
              </button>
            </div>
          </div>
        </div>
      )}
    </main>

    {/* Dedicated Print-Only White-Paper Sheet for Single or Bulk Booth QR Cards */}
    <section
      id="qr-print-sheet"
      aria-hidden="true"
      className="qr-print-only bg-white text-[#0B0B0D] p-2"
    >
      {printItems.length === 1 ? (
        <div className="mx-auto max-w-[540px] border-2 border-[#0B0B0D] p-8 text-center">
          <div className="mx-auto mb-3 h-1.5 w-20 bg-[#FF3B1D]" />
          <p className="font-mono text-sm font-bold tracking-widest uppercase text-[#52525B]">
            SANYO EXHIBITION · {printItems[0].project.projectCode}
          </p>
          <h2 className="mt-2 text-3xl font-extrabold text-[#0B0B0D]">
            {printItems[0].project.title}
          </h2>
          <p className="mt-1 text-sm font-medium text-[#3F3F46]">
            PIC: {printItems[0].project.picName} · {printItems[0].project.category}
          </p>
          <div className="my-6 flex justify-center">
            <img
              src={printItems[0].qrDataUrl}
              alt={`QR Code ${printItems[0].project.projectCode}`}
              className="h-[340px] w-[340px]"
            />
          </div>
          <p className="border-t border-[#E4E4E7] pt-4 text-base font-bold uppercase tracking-wide text-[#0B0B0D]">
            Scan QR Code to Rate This Booth
          </p>
          <p className="mt-1 text-xs text-[#52525B]">
            For phones without NFC — open camera &amp; scan to unlock booth rating
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          {printItems.map(({ project, qrDataUrl }) => (
            <div
              key={project.projectCode}
              className="border border-[#18181B] p-4 flex items-center gap-4 break-inside-avoid"
            >
              <img
                src={qrDataUrl}
                alt={`QR Code ${project.projectCode}`}
                className="h-[136px] w-[136px] shrink-0"
              />
              <div className="min-w-0">
                <p className="font-mono text-xs font-bold text-[#FF3B1D]">{project.projectCode}</p>
                <p className="mt-0.5 text-sm font-bold text-[#0B0B0D] leading-snug line-clamp-2">
                  {project.title}
                </p>
                <p className="mt-1 text-[11px] text-[#3F3F46] truncate">PIC: {project.picName}</p>
                <p className="mt-2 text-[10px] font-semibold uppercase tracking-wide text-[#0B0B0D]">
                  Scan QR to Rate Booth
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
    </>
  );
}
