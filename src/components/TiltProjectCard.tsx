import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Star } from 'lucide-react';
import type { ProjectWithRatings } from '../types/exhibition.ts';
import { GameVisualPlate } from './GameVisualPlate.tsx';

interface TiltProjectCardProps {
  project: ProjectWithRatings;
}

export function TiltProjectCard({ project }: TiltProjectCardProps) {
  const cardRef = useRef<HTMLAnchorElement | null>(null);
  const [tilt, setTilt] = useState<{ rx: number; ry: number; active: boolean }>({
    rx: 0,
    ry: 0,
    active: false,
  });

  const memberCount =
    1 +
    (project.nimMember1 && project.nimMember1 !== '-' && project.nimMember1 !== '--' ? 1 : 0) +
    (project.nimMember2 && project.nimMember2 !== '-' && project.nimMember2 !== '--' ? 1 : 0);

  const handlePointerMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (e.pointerType === 'touch') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-py * 5.5).toFixed(2)),
      ry: Number((px * 5.5).toFixed(2)),
      active: true,
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0, active: false });
  };

  return (
    <Link
      ref={cardRef}
      to={`/project/${project.projectCode}`}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{
        transform: `perspective(1000px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateZ(0)`,
        transition: tilt.active
          ? 'transform 90ms ease-out, border-color 180ms ease'
          : 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1), border-color 180ms ease',
      }}
      className="group flex flex-col justify-between expo-panel rounded-sm overflow-hidden hover:border-white/30 active:scale-[0.99] will-change-transform"
    >
      <div>
        {/* Correlated Procedural Schematic Header */}
        <div className="relative h-28 sm:h-36 w-full border-b border-white/10">
          <GameVisualPlate project={project} />
          <div className="absolute top-2.5 sm:top-3 left-3.5 sm:left-4 right-3.5 sm:right-4 flex items-center justify-between text-[11px] font-mono-tabular">
            <span className="text-[#F4F4F0] font-semibold">{project.projectCode}</span>
            <span className={project.launchUrl ? 'text-neutral-300' : 'text-neutral-500'}>
              {project.launchUrl ? 'Web Build' : 'Booth Demo'}
            </span>
          </div>
        </div>

        {/* Card Body */}
        <div className="p-4 sm:p-5">
          {/* Zero-Pill Metadata */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-neutral-400">
            <span className="text-neutral-200">{project.category}</span>
            <span aria-hidden="true">·</span>
            <span>{project.inputMode}</span>
          </div>

          <h3 className="mt-1.5 sm:mt-2 font-display text-base sm:text-lg font-bold text-[#F4F4F0] group-hover:text-white transition-colors line-clamp-1">
            {project.title}
          </h3>

          <p className="mt-1.5 sm:mt-2 text-xs sm:text-sm text-neutral-400 leading-relaxed line-clamp-2">
            {project.description.trim() ? (
              project.description
            ) : (
              <span className="italic text-neutral-500">
                No written description provided in the catalog submission.
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Card Footer */}
      <div className="px-4 sm:px-5 py-3 sm:py-3.5 border-t border-white/10 flex items-center justify-between gap-3 text-xs min-h-[44px]">
        <div className="min-w-0">
          <p className="text-neutral-200 font-medium truncate">{project.picName}</p>
          <p className="text-neutral-500 font-mono-tabular">
            {memberCount} {memberCount === 1 ? 'Member' : 'Members'} · ID {project.excelId}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {project.avgRating !== null ? (
            <span className="inline-flex items-center gap-1 font-mono-tabular text-[#F4F4F0] font-medium">
              <Star className="h-3.5 w-3.5 fill-[#FF3B1D] text-[#FF3B1D]" aria-hidden="true" />
              {project.avgRating.toFixed(1)}
              <span className="text-neutral-500">({project.ratingCount})</span>
            </span>
          ) : (
            <span className="text-neutral-500 font-mono-tabular">Unrated</span>
          )}
          <ArrowUpRight
            className="h-4 w-4 text-neutral-500 group-hover:text-[#FF3B1D] transition-colors"
            aria-hidden="true"
          />
        </div>
      </div>
    </Link>
  );
}
