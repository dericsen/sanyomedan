import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUpRight, Star } from 'lucide-react';
import type { ProjectWithRatings } from '../types/exhibition.ts';
import { GameVisualPlate } from './GameVisualPlate.tsx';

interface MobileExhibitionHeroProps {
  projects: ProjectWithRatings[];
  activeCategory: string;
  loading: boolean;
  onJumpCatalog: () => void;
  onJumpFeatured: () => void;
}

export function MobileExhibitionHero({
  projects,
  activeCategory,
  loading,
  onJumpCatalog,
  onJumpFeatured,
}: MobileExhibitionHeroProps) {
  const spotlightProjects = useMemo(() => {
    const pool =
      activeCategory !== 'All'
        ? projects.filter((p) => p.category === activeCategory)
        : projects;
    const featuredFirst = [...pool].sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));
    return featuredFirst.slice(0, 10);
  }, [projects, activeCategory]);

  return (
    <div className="relative bg-[#0B0B0D] expo-grid-bg">
      <div className="mx-auto max-w-[1440px] px-4 pt-6 pb-8">
        <p className="text-[11px] font-mono-tabular uppercase tracking-widest text-[#FF3B1D]">
          Mobile Exhibition Guide · {projects.length || 43} Booths
        </p>

        <h1 className="mt-2 font-display text-3xl font-bold leading-[1.08] text-[#F4F4F0] text-balance">
          Sanyo Exhibition
        </h1>

        <p className="mt-2.5 text-sm text-neutral-300 leading-relaxed">
          Swipe spotlight booths below or browse the directory to play each web build and rate at the booth via NFC.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onJumpCatalog}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-sm bg-[#F4F4F0] text-[#0B0B0D] text-xs font-semibold active:scale-[0.98] transition-transform whitespace-nowrap cursor-pointer"
          >
            Browse Catalog
            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onJumpFeatured}
            className="min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 rounded-sm border border-white/20 bg-[#131316] text-[#F4F4F0] text-xs font-semibold active:scale-[0.98] transition-transform whitespace-nowrap cursor-pointer"
          >
            Featured Lineup
          </button>
        </div>

        {/* Swipeable Mobile Booth Deck */}
        <div className="mt-7">
          <div className="flex items-center justify-between text-[11px] font-mono-tabular text-neutral-400 mb-3">
            <span>
              {activeCategory === 'All' ? 'Spotlight Booths' : `${activeCategory} Booths`}
            </span>
            <span>Swipe to explore</span>
          </div>

          {loading ? (
            <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-4 px-4">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="w-[78vw] max-w-[300px] h-52 shrink-0 rounded-sm bg-[#131316] border border-white/10"
                />
              ))}
            </div>
          ) : spotlightProjects.length > 0 ? (
            <div className="flex gap-3.5 overflow-x-auto snap-x snap-mandatory no-scrollbar -mx-4 px-4 pb-1">
              {spotlightProjects.map((project) => (
                <Link
                  key={project.projectCode}
                  to={`/project/${project.projectCode}`}
                  className="w-[80vw] max-w-[308px] shrink-0 snap-start expo-panel rounded-sm overflow-hidden active:scale-[0.99] transition-transform flex flex-col justify-between"
                >
                  <div>
                    <div className="relative h-28 w-full border-b border-white/10">
                      <GameVisualPlate project={project} />
                      <div className="absolute top-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-mono-tabular">
                        <span className="text-[#FF3B1D] font-semibold">
                          {project.projectCode}
                        </span>
                        <span className={project.launchUrl ? 'text-neutral-200' : 'text-neutral-500'}>
                          {project.launchUrl ? 'Web Build' : 'Booth Demo'}
                        </span>
                      </div>
                    </div>

                    <div className="p-4">
                      <p className="text-[11px] text-neutral-400 truncate">
                        {project.category} · {project.inputMode}
                      </p>
                      <h2 className="mt-1 font-display text-base font-bold text-[#F4F4F0] truncate">
                        {project.title}
                      </h2>
                      <p className="mt-1 text-xs text-neutral-400 truncate">
                        PIC: {project.picName}
                      </p>
                    </div>
                  </div>

                  <div className="px-4 py-3 border-t border-white/10 flex items-center justify-between text-xs min-h-[44px]">
                    {project.avgRating !== null ? (
                      <span className="inline-flex items-center gap-1 font-mono-tabular text-[#F4F4F0] font-medium">
                        <Star className="h-3.5 w-3.5 fill-[#FF3B1D] text-[#FF3B1D]" aria-hidden="true" />
                        {project.avgRating.toFixed(1)}
                        <span className="text-neutral-500">({project.ratingCount})</span>
                      </span>
                    ) : (
                      <span className="text-neutral-500 font-mono-tabular">Unrated</span>
                    )}
                    <span className="inline-flex items-center gap-1 font-semibold text-[#F4F4F0]">
                      Open Booth
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#FF3B1D]" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
