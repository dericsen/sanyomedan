import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, Gamepad2, Users, FileText, AlertTriangle } from 'lucide-react';
import { fetchProjectDetail, unlockProjectWithNfcTap } from '../lib/api.ts';
import type { BoothAccessMethod, ProjectDetailResponse } from '../types/exhibition.ts';
import { RatingSection } from '../components/RatingSection.tsx';
import { ProjectArtifact3D } from '../components/three/ProjectArtifact3D.tsx';

function formatMemberValue(raw: string | null): string {
  if (!raw || raw.trim() === '' || raw.trim() === '-' || raw.trim() === '--') {
    return 'Not specified in catalog';
  }
  return raw;
}

export function ProjectDetailPage() {
  const { projectCode } = useParams<{ projectCode: string }>();
  const [, setSearchParams] = useSearchParams();
  const [detail, setDetail] = useState<ProjectDetailResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [notFound, setNotFound] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [tapNotice, setTapNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const loadDetail = async (code: string, tapToken: string | null, method: BoothAccessMethod) => {
    setLoading(true);
    setError(null);
    setNotFound(false);
    setTapNotice(null);

    try {
      if (tapToken) {
        try {
          const unlocked = await unlockProjectWithNfcTap(code, tapToken, method);
          setDetail(unlocked);
          setTapNotice({
            type: 'success',
            text:
              method === 'qr'
                ? `QR booth pass verified — rating is now unlocked for ${unlocked.project.projectCode}.`
                : `NFC booth pass verified — rating is now unlocked for ${unlocked.project.projectCode}.`,
          });
          return;
        } catch (tapErr) {
          setTapNotice({
            type: 'error',
            text:
              tapErr instanceof Error
                ? tapErr.message
                : 'Invalid booth token. Please tap the NFC card or scan the QR code at this booth.',
          });
        }
      }

      const data = await fetchProjectDetail(code);
      setDetail(data);
    } catch (err) {
      if (err instanceof Error && err.message === 'PROJECT_NOT_FOUND') {
        setNotFound(true);
      } else {
        setError(err instanceof Error ? err.message : 'Unable to load project.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    window.scrollTo({ top: 0 });
    if (projectCode) {
      const params = new URLSearchParams(window.location.search);
      const tapToken = params.get('tap');
      const method: BoothAccessMethod = params.get('via') === 'qr' ? 'qr' : 'nfc';
      if (tapToken !== null || params.has('via')) {
        setSearchParams({}, { replace: true });
      }
      void loadDetail(projectCode, tapToken, method);
    }
  }, [projectCode]);

  if (loading) {
    return (
      <main className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 space-y-8">
        <div className="h-8 w-48 rounded-sm bg-[#131316]" />
        <div className="h-96 rounded-sm bg-[#131316] border border-white/10" />
        <div className="h-80 rounded-sm bg-[#131316] border border-white/10" />
      </main>
    );
  }

  if (notFound || !detail) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-20 text-center">
        <AlertTriangle className="mx-auto h-10 w-10 text-[#FF3B1D]" aria-hidden="true" />
        <h1 className="mt-4 font-display text-3xl font-bold text-white">Project Not Found</h1>
        <p className="mt-2 text-neutral-400">
          {error || `No visible exhibition project matches code "${projectCode ?? ''}".`}
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-sm bg-[#F4F4F0] text-[#0B0B0D] text-sm font-semibold hover:bg-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Return to Exhibition Catalog
        </Link>
      </main>
    );
  }

  const { project } = detail;

  return (
    <main className="min-h-screen bg-[#0B0B0D] pb-24 md:pb-20">
      <div className="mx-auto max-w-[1440px] px-4 pt-5 sm:pt-8 sm:px-8 space-y-6 sm:space-y-10">
        {/* Top Breadcrumb + Identity Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-white/10 pb-5 sm:pb-6">
          <div>
            <Link
              to="/"
              className="inline-flex min-h-[40px] items-center gap-2 text-xs font-semibold text-neutral-300 hover:text-white transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Exhibition Catalog
            </Link>

            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-neutral-400 font-mono-tabular">
              <span className="text-[#FF3B1D] font-semibold">{project.projectCode}</span>
              <span aria-hidden="true">·</span>
              <span>Excel ID {project.excelId}</span>
              <span aria-hidden="true">·</span>
              <span>{project.category}</span>
              <span aria-hidden="true">·</span>
              <span>{project.inputMode}</span>
            </div>

            <h1 className="mt-2 font-display text-2xl sm:text-4xl lg:text-5xl font-bold text-[#F4F4F0] text-balance">
              {project.title}
            </h1>
          </div>

          {project.launchUrl ? (
            <a
              href={project.launchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-sm bg-[#FF3B1D] text-white text-sm font-semibold hover:bg-[#e53216] transition-colors whitespace-nowrap shrink-0"
            >
              <Gamepad2 className="h-4 w-4" aria-hidden="true" />
              Launch &amp; Play Game
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          ) : (
            <div className="px-4 py-2.5 rounded-sm border border-white/15 bg-[#131316] text-xs font-mono-tabular text-neutral-400 shrink-0 w-fit">
              Play link not provided in catalog
            </div>
          )}
        </div>

        {/* TOP SECTION — USER RATING & FEEDBACK */}
        <RatingSection detail={detail} onUpdated={setDetail} tapNotice={tapNotice} />

        {/* PROJECT DOSSIER & CORRELATED 3D BOOTH STATION */}
        <section
          aria-labelledby="project-dossier-heading"
          className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start"
        >
          {/* Left Column: 3D Exhibition Booth Preview + Launch Panel */}
          <div className="lg:col-span-5 space-y-6">
            <ProjectArtifact3D project={project} />

            <div className="expo-panel rounded-sm p-6 space-y-4">
              <h3 className="font-display text-lg font-bold text-[#F4F4F0]">Access &amp; Launch</h3>
              {project.launchUrl ? (
                <>
                  <p className="text-sm text-neutral-300">
                    Open the playable build in a new browser tab to test controls, gameplay, and audio before rating.
                  </p>
                  <a
                    href={project.launchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-sm bg-[#F4F4F0] text-[#0B0B0D] text-sm font-semibold hover:bg-white transition-colors"
                  >
                    Open Game Destination
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                  <p className="text-xs font-mono-tabular text-neutral-500 break-all">
                    Source URL: {project.rawLink}
                  </p>
                </>
              ) : (
                <div className="space-y-2">
                  <p className="text-sm text-neutral-200 font-medium">
                    No playable destination URL was included in the Excel source for this entry.
                  </p>
                  <p className="text-xs text-neutral-400">
                    Visit the physical booth for {project.projectCode} ({project.picName}) to try the live build on-site.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Verbatim Excel Metadata & Description */}
          <div className="lg:col-span-7 space-y-6">
            <div className="expo-panel rounded-sm p-6 sm:p-8">
              <div className="flex items-center gap-2 text-neutral-400 text-xs font-mono-tabular uppercase tracking-widest">
                <FileText className="h-4 w-4 text-[#FF3B1D]" aria-hidden="true" />
                <h2 id="project-dossier-heading">Game Description</h2>
              </div>

              <div className="mt-4 text-base text-neutral-200 leading-relaxed whitespace-pre-line max-w-prose">
                {project.description.trim() ? (
                  project.description
                ) : (
                  <p className="text-sm italic text-neutral-500">
                    No written description provided in the catalog submission.
                  </p>
                )}
              </div>
            </div>

            <div className="expo-panel rounded-sm p-6 sm:p-8">
              <div className="flex items-center gap-2 text-neutral-400 text-xs font-mono-tabular uppercase tracking-widest">
                <Users className="h-4 w-4 text-[#FF3B1D]" aria-hidden="true" />
                <h3>Catalog Record &amp; Development Team</h3>
              </div>

              <dl className="mt-5 divide-y divide-white/10 text-sm">
                <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <dt className="text-neutral-400">Project Code / Excel ID</dt>
                  <dd className="sm:col-span-2 font-mono-tabular text-white">
                    {project.projectCode} (Row {project.excelRow} · ID {project.excelId})
                  </dd>
                </div>
                <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <dt className="text-neutral-400">Game Title (Judul Game)</dt>
                  <dd className="sm:col-span-2 text-white font-semibold">{project.title}</dd>
                </div>
                <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <dt className="text-neutral-400">Person In Charge (Name)</dt>
                  <dd className="sm:col-span-2 text-white">{project.picName}</dd>
                </div>
                <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <dt className="text-neutral-400">NIM PIC</dt>
                  <dd className="sm:col-span-2 font-mono-tabular text-neutral-200">
                    {project.nimPic}
                  </dd>
                </div>
                <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <dt className="text-neutral-400">NIM Anggota 1</dt>
                  <dd className="sm:col-span-2 font-mono-tabular text-neutral-300">
                    {formatMemberValue(project.nimMember1)}
                  </dd>
                </div>
                <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <dt className="text-neutral-400">NIM Anggota 2</dt>
                  <dd className="sm:col-span-2 font-mono-tabular text-neutral-300">
                    {formatMemberValue(project.nimMember2)}
                  </dd>
                </div>
                <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <dt className="text-neutral-400">Input / Control Profile</dt>
                  <dd className="sm:col-span-2 text-neutral-200">{project.inputMode}</dd>
                </div>
              </dl>
            </div>
          </div>
        </section>
      </div>

      {/* Mobile Sticky Bottom Play Action Bar (Thumb Zone) */}
      {project.launchUrl && (
        <div className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-white/10 bg-[#0B0B0D]/95 backdrop-blur-md px-4 py-2.5">
          <a
            href={project.launchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-sm bg-[#FF3B1D] text-white text-sm font-semibold active:scale-[0.99] transition-transform whitespace-nowrap"
          >
            <Gamepad2 className="h-4 w-4" aria-hidden="true" />
            Launch &amp; Play Game
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      )}
    </main>
  );
}
