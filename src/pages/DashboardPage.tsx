import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Search, SlidersHorizontal, RotateCcw, ArrowDown, Compass, Star, LayoutGrid } from 'lucide-react';
import { EXHIBITION_CATEGORIES } from '../data/exhibitionData.ts';
import { fetchProjects } from '../lib/api.ts';
import { useIsDesktop } from '../hooks/useIsDesktop.ts';
import type { ProjectWithRatings } from '../types/exhibition.ts';
import { ExhibitionStage3D } from '../components/three/ExhibitionStage3D.tsx';
import { MobileExhibitionHero } from '../components/MobileExhibitionHero.tsx';
import { TiltProjectCard } from '../components/TiltProjectCard.tsx';

export function DashboardPage() {
  const isDesktop = useIsDesktop();
  const [projects, setProjects] = useState<ProjectWithRatings[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [playableOnly, setPlayableOnly] = useState<boolean>(false);

  const loadCatalog = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchProjects();
      setProjects(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load exhibition catalog.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCatalog();
  }, []);

  const featuredProjects = useMemo(
    () => projects.filter((p) => p.isFeatured),
    [projects]
  );

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (playableOnly && !p.launchUrl) return false;
      if (q) {
        const hay = [
          p.projectCode,
          String(p.excelId),
          p.title,
          p.picName,
          p.nimPic,
          p.nimMember1 ?? '',
          p.nimMember2 ?? '',
          p.description,
          p.category,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [projects, searchQuery, selectedCategory, playableOnly]);

  const totalPlayable = useMemo(
    () => projects.filter((p) => Boolean(p.launchUrl)).length,
    [projects]
  );

  const totalReviews = useMemo(
    () => projects.reduce((acc, p) => acc + p.ratingCount, 0),
    [projects]
  );

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <main id="floor-top" className="min-h-screen bg-[#0B0B0D] pb-16 md:pb-0">
      {/* Hero Section: Real 3D Exhibition Hall on Laptop/Desktop, Swipeable Touch Booth Deck on Phone */}
      <section className="relative border-b border-white/10">
        {isDesktop ? (
          <div className="relative min-h-[560px] lg:min-h-[620px] flex items-center">
            <div className="absolute inset-0">
              <ExhibitionStage3D projects={projects} activeCategory={selectedCategory} />
            </div>

            <div className="relative z-10 mx-auto w-full max-w-[1440px] px-4 py-16 sm:px-8 lg:py-24 pointer-events-none">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                className="max-w-xl pointer-events-auto"
              >
                <p className="text-xs font-mono-tabular uppercase tracking-widest text-[#FF3B1D]">
                  Interactive 3D Exhibition Floor · {projects.length || 35} Booths
                </p>

                <h1 className="mt-3 font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-bold leading-[1.06] text-[#F4F4F0] text-balance">
                  Sanyo Exhibition
                </h1>

                <p className="mt-4 max-w-lg text-base sm:text-lg text-neutral-300 leading-relaxed">
                  Click any 3D kiosk on the exhibition floor or browse the directory below to test each web build, inspect its station, and submit your live rating.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => scrollToSection('catalog')}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-sm bg-[#F4F4F0] text-[#0B0B0D] text-sm font-semibold hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Browse All Exhibits
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSection('featured')}
                    className="px-5 py-3 rounded-sm border border-white/20 bg-[#131316]/95 text-[#F4F4F0] text-sm font-semibold hover:border-white/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Featured Lineup
                  </button>
                </div>
              </motion.div>
            </div>
          </div>
        ) : (
          <MobileExhibitionHero
            projects={projects}
            activeCategory={selectedCategory}
            loading={loading}
            onJumpCatalog={() => scrollToSection('catalog')}
            onJumpFeatured={() => scrollToSection('featured')}
          />
        )}

        {/* Full-Width 4-Column Exhibition Metrics Strip */}
        <div className="border-t border-white/10 bg-[#0E0E11]">
          <div className="mx-auto grid max-w-[1440px] grid-cols-2 divide-x divide-y divide-white/10 sm:grid-cols-4 sm:divide-y-0">
            <div className="px-4 py-4 sm:px-6 sm:py-5">
              <p className="text-[11px] sm:text-xs text-neutral-400">Registered Projects</p>
              <p className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#F4F4F0] tabular-nums">
                {loading ? '—' : projects.length}
              </p>
            </div>
            <div className="px-4 py-4 sm:px-6 sm:py-5">
              <p className="text-[11px] sm:text-xs text-neutral-400">Playable Web Builds</p>
              <p className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#F4F4F0] tabular-nums">
                {loading ? '—' : totalPlayable}
              </p>
            </div>
            <div className="px-4 py-4 sm:px-6 sm:py-5">
              <p className="text-[11px] sm:text-xs text-neutral-400">Visitor Ratings Logged</p>
              <p className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#FF3B1D] tabular-nums">
                {loading ? '—' : totalReviews}
              </p>
            </div>
            <div className="px-4 py-4 sm:px-6 sm:py-5">
              <p className="text-[11px] sm:text-xs text-neutral-400">Exhibition Categories</p>
              <p className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#F4F4F0] tabular-nums">
                {EXHIBITION_CATEGORIES.length}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Exhibits Section */}
      {featuredProjects.length > 0 && (
        <section
          id="featured"
          className="mx-auto max-w-[1440px] px-4 py-10 sm:py-14 sm:px-8 border-b border-white/10"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-mono-tabular uppercase tracking-widest text-[#FF3B1D]">
                Curated Highlights
              </p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#F4F4F0]">
                Featured Exhibition Floor
              </h2>
            </div>
            <p className="text-sm text-neutral-400">
              Select an exhibit to launch the game, inspect its kiosk, and leave feedback.
            </p>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
            {featuredProjects.map((project) => (
              <TiltProjectCard key={project.projectCode} project={project} />
            ))}
          </div>
        </section>
      )}

      {/* Search, Category Filters & Interactive Project Gallery */}
      <section id="catalog" className="mx-auto max-w-[1440px] px-4 py-10 sm:py-14 sm:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-mono-tabular uppercase tracking-widest text-neutral-400">
              Complete Directory
            </p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#F4F4F0]">
              All Exhibition Projects
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
            <div className="relative flex-1 sm:w-80">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-500"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, code (PRJ001), PIC, NIM..."
                aria-label="Search projects"
                className="w-full min-h-[44px] rounded-sm border border-white/15 bg-[#131316] pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:border-white focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setPlayableOnly((v) => !v)}
              className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-sm border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                playableOnly
                  ? 'border-[#FF3B1D] bg-[#FF3B1D]/15 text-white'
                  : 'border-white/15 bg-[#131316] text-neutral-300 hover:border-white/35'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Playable Link Only
            </button>
          </div>
        </div>

        {/* Category Segmented Filter Bar — Single-row horizontal swipe on mobile */}
        <div
          role="tablist"
          aria-label="Filter projects by category"
          className="mt-5 sm:mt-6 flex flex-nowrap md:flex-wrap items-center gap-1.5 p-1.5 rounded-sm bg-[#0E0E11] border border-white/10 overflow-x-auto no-scrollbar"
        >
          {['All', ...EXHIBITION_CATEGORIES].map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#F4F4F0] text-[#0B0B0D]'
                    : 'text-neutral-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex items-center justify-between text-xs text-neutral-400 font-mono-tabular">
          <span>
            Showing {filteredProjects.length} of {projects.length} projects
          </span>
          {(searchQuery || selectedCategory !== 'All' || playableOnly) && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('All');
                setPlayableOnly(false);
              }}
              className="inline-flex items-center gap-1.5 text-[#FF3B1D] hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset Filters
            </button>
          )}
        </div>

        {loading ? (
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-76 rounded-sm bg-[#131316] border border-white/10"
              />
            ))}
          </div>
        ) : error ? (
          <div className="mt-8 expo-panel rounded-sm p-8 text-center">
            <p className="text-base text-rose-300">{error}</p>
            <button
              type="button"
              onClick={() => void loadCatalog()}
              className="mt-4 px-5 py-2.5 rounded-sm bg-[#F4F4F0] text-[#0B0B0D] text-sm font-semibold hover:bg-white cursor-pointer"
            >
              Retry Loading Catalog
            </button>
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="mt-8 expo-panel rounded-sm p-10 text-center">
            <p className="text-base font-semibold text-white">
              No projects match your current filters.
            </p>
            <p className="mt-1.5 text-sm text-neutral-400">
              Try clearing your search query or selecting All categories.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredProjects.map((project) => (
              <TiltProjectCard key={project.projectCode} project={project} />
            ))}
          </div>
        )}
      </section>

      <footer className="border-t border-white/10 bg-[#0E0E11] py-8">
        <div className="mx-auto flex max-w-[1440px] flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-8 text-xs text-neutral-400">
          <p className="font-mono-tabular">
            Sanyo Exhibition · Interactive Game Catalog
          </p>
          <p className="text-center sm:text-right">
            All project records loaded directly from the exhibition source dataset.
          </p>
        </div>
      </footer>

      {/* Mobile Bottom Thumb Navigation Bar (stays well under 15% sticky cap alongside top header) */}
      <nav
        aria-label="Mobile quick navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-14 border-t border-white/10 bg-[#0B0B0D]/95 backdrop-blur-md grid grid-cols-3"
      >
        <button
          type="button"
          onClick={() => scrollToSection('floor-top')}
          className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-neutral-300 active:text-white cursor-pointer"
        >
          <Compass className="h-4 w-4 text-[#FF3B1D]" aria-hidden="true" />
          <span>Spotlight</span>
        </button>
        <button
          type="button"
          onClick={() => scrollToSection('featured')}
          className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-neutral-300 active:text-white cursor-pointer"
        >
          <Star className="h-4 w-4" aria-hidden="true" />
          <span>Featured</span>
        </button>
        <button
          type="button"
          onClick={() => scrollToSection('catalog')}
          className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-neutral-300 active:text-white cursor-pointer"
        >
          <LayoutGrid className="h-4 w-4" aria-hidden="true" />
          <span>Catalog</span>
        </button>
      </nav>
    </main>
  );
}
