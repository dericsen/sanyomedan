import type { GameProject } from '../types/exhibition.ts';

interface GameVisualPlateProps {
  project: Pick<GameProject, 'projectCode' | 'title' | 'category' | 'inputMode' | 'excelId'>;
  className?: string;
}

/**
 * Renders crisp architectural game-specific schematic artwork directly correlated
 * with each project's actual mechanics, controls, and title.
 */
export function GameVisualPlate({ project, className = '' }: GameVisualPlateProps) {
  const id = project.excelId;
  const accent = '#FF3B1D';
  const muted = 'rgba(255,255,255,0.16)';
  const subtle = 'rgba(255,255,255,0.07)';
  const bright = 'rgba(244,244,240,0.82)';

  const renderSchematic = () => {
    // 1: Keyfall Typing
    if (id === 1) {
      return (
        <g>
          {[
            { x: 52, y: 24, k: 'K' },
            { x: 108, y: 48, k: 'E' },
            { x: 164, y: 18, k: 'Y' },
            { x: 220, y: 56, k: 'F' },
          ].map((item) => (
            <g key={item.k}>
              <line x1={item.x + 14} y1={0} x2={item.x + 14} y2={item.y} stroke={muted} strokeDasharray="3 3" />
              <rect x={item.x} y={item.y} width="28" height="28" rx="3" fill="#16161A" stroke={bright} strokeWidth="1.2" />
              <text x={item.x + 14} y={item.y + 18} textAnchor="middle" fill={bright} fontSize="11" fontFamily="JetBrains Mono">
                {item.k}
              </text>
            </g>
          ))}
          <line x1="24" y1="112" x2="276" y2="112" stroke={accent} strokeWidth="1.5" />
          <rect x="44" y="122" width="212" height="10" rx="2" fill={subtle} />
        </g>
      );
    }

    // 2 & 18: QUANTIX / Block Number (Math / Grid Blocks)
    if (id === 2 || id === 18) {
      return (
        <g>
          <rect x="46" y="20" width="208" height="104" fill="none" stroke={muted} strokeWidth="1" />
          <rect x="46" y="20" width="96" height="52" fill="rgba(255,59,29,0.14)" stroke={accent} strokeWidth="1.3" />
          <rect x="142" y="20" width="112" height="52" fill="#18181D" stroke={bright} strokeWidth="1" />
          <rect x="46" y="72" width="144" height="52" fill="#18181D" stroke={muted} strokeWidth="1" />
          <rect x="190" y="72" width="64" height="52" fill="#18181D" stroke={bright} strokeWidth="1" />
          <text x="94" y="51" textAnchor="middle" fill={bright} fontSize="13" fontFamily="JetBrains Mono">
            {id === 2 ? '3 × 4' : '4'}
          </text>
          <text x="198" y="51" textAnchor="middle" fill={bright} fontSize="13" fontFamily="JetBrains Mono">
            {id === 2 ? '6 + 6' : '3'}
          </text>
          <text x="118" y="103" textAnchor="middle" fill={muted} fontSize="12" fontFamily="JetBrains Mono">
            {id === 2 ? 'MATCH = 12' : 'AREA = 6'}
          </text>
        </g>
      );
    }

    // 3: ATC Tower Indonesia (Radar & Runways)
    if (id === 3) {
      return (
        <g>
          <circle cx="150" cy="72" r="52" fill="none" stroke={muted} strokeWidth="1" />
          <circle cx="150" cy="72" r="34" fill="none" stroke={muted} strokeWidth="1" strokeDasharray="3 3" />
          <circle cx="150" cy="72" r="16" fill="none" stroke={muted} strokeWidth="1" />
          <line x1="82" y1="72" x2="218" y2="72" stroke={subtle} strokeWidth="1" />
          <line x1="150" y1="12" x2="150" y2="132" stroke={subtle} strokeWidth="1" />
          <line x1="150" y1="72" x2="192" y2="38" stroke={accent} strokeWidth="1.6" />
          <polygon points="122,52 129,56 122,60" fill={bright} />
          <polygon points="182,84 174,88 182,92" fill={accent} />
          <text x="202" y="34" fill={bright} fontSize="9" fontFamily="JetBrains Mono">RWY 25R</text>
        </g>
      );
    }

    // 4: NEXORA (360° Tunnel Reflex)
    if (id === 4) {
      return (
        <g>
          {[54, 42, 30, 19, 10].map((r, idx) => (
            <polygon
              key={r}
              points={`150,${72 - r} ${150 + r * 1.45},${72 - r * 0.4} ${150 + r * 0.9},${72 + r} ${150 - r * 0.9},${72 + r} ${150 - r * 1.45},${72 - r * 0.4}`}
              fill="none"
              stroke={idx === 1 ? accent : muted}
              strokeWidth={idx === 1 ? 1.6 : 1}
            />
          ))}
          <circle cx="150" cy="112" r="5" fill={bright} />
          <circle cx="182" cy="58" r="3.5" fill={accent} />
        </g>
      );
    }

    // 5, 6, 16: SHADOW THIEF & ECHOLON (Stealth Raycast / Acoustic Waves)
    if (id === 5 || id === 6 || id === 16) {
      return (
        <g>
          <rect x="44" y="22" width="212" height="100" fill="none" stroke={muted} strokeWidth="1" />
          <line x1="108" y1="22" x2="108" y2="86" stroke={bright} strokeWidth="2" />
          <line x1="186" y1="54" x2="186" y2="122" stroke={bright} strokeWidth="2" />
          {id === 16 ? (
            <>
              <circle cx="76" cy="96" r="14" fill="none" stroke={accent} strokeWidth="1.3" />
              <circle cx="76" cy="96" r="28" fill="none" stroke={muted} strokeWidth="1" strokeDasharray="4 3" />
              <circle cx="76" cy="96" r="44" fill="none" stroke={subtle} strokeWidth="1" />
              <circle cx="76" cy="96" r="3.5" fill={bright} />
            </>
          ) : (
            <>
              <polygon points="214,42 134,26 146,84" fill="rgba(255,59,29,0.16)" stroke={accent} strokeWidth="1" />
              <circle cx="214" cy="42" r="4" fill={accent} />
              <rect x="64" y="88" width="16" height="16" fill="none" stroke={bright} strokeWidth="1.5" />
            </>
          )}
        </g>
      );
    }

    // 7: Haunted Crates (Sokoban Grid)
    if (id === 7) {
      return (
        <g>
          {[0, 1, 2, 3, 4].map((c) =>
            [0, 1, 2].map((r) => (
              <rect
                key={`${c}-${r}`}
                x={62 + c * 35}
                y={22 + r * 35}
                width="33"
                height="33"
                fill="none"
                stroke={subtle}
                strokeWidth="1"
              />
            ))
          )}
          <rect x="99" y="59" width="29" height="29" fill="#1C1C22" stroke={bright} strokeWidth="1.4" />
          <line x1="99" y1="59" x2="128" y2="88" stroke={muted} strokeWidth="1" />
          <rect x="169" y="59" width="29" height="29" fill="none" stroke={accent} strokeWidth="1.5" strokeDasharray="3 2" />
          <circle cx="78" cy="73" r="6" fill={bright} />
        </g>
      );
    }

    // 8 & 11: AMPUN PAK! (Voice-Jump Runner + Audio Waveform)
    if (id === 8 || id === 11) {
      const bars = [14, 24, 42, 60, 32, 18, 50, 26, 16, 36, 20];
      return (
        <g>
          <line x1="34" y1="112" x2="266" y2="112" stroke={bright} strokeWidth="1.4" />
          {bars.map((h, i) => (
            <rect
              key={i}
              x={44 + i * 19}
              y={104 - h}
              width="8"
              height={h}
              fill={h >= 42 ? accent : muted}
            />
          ))}
          <rect x="208" y="84" width="16" height="28" fill="none" stroke={bright} strokeWidth="1.3" />
        </g>
      );
    }

    // 9: aether blade (Colosseum Gladiator Arena + Blade)
    if (id === 9) {
      return (
        <g>
          <ellipse cx="150" cy="84" rx="88" ry="34" fill="none" stroke={muted} strokeWidth="1.2" />
          <ellipse cx="150" cy="84" rx="56" ry="20" fill="none" stroke={subtle} strokeWidth="1" />
          <polygon points="150,18 157,72 150,82 143,72" fill={bright} />
          <line x1="132" y1="74" x2="168" y2="74" stroke={accent} strokeWidth="2" />
          <line x1="150" y1="82" x2="150" y2="98" stroke={bright} strokeWidth="2" />
        </g>
      );
    }

    // 10: server down (Rack Nodes & Patch Cables)
    if (id === 10) {
      return (
        <g>
          <rect x="44" y="24" width="66" height="96" fill="#141418" stroke={muted} strokeWidth="1.2" />
          <rect x="190" y="24" width="66" height="96" fill="#141418" stroke={muted} strokeWidth="1.2" />
          {[38, 62, 86].map((y, i) => (
            <g key={y}>
              <rect x="54" y={y} width="46" height="12" fill={subtle} stroke={i === 1 ? accent : muted} />
              <rect x="200" y={y} width="46" height="12" fill={subtle} stroke={muted} />
            </g>
          ))}
          <path d="M110 44 C150 44, 150 92, 190 92" fill="none" stroke={accent} strokeWidth="1.6" />
          <path d="M110 68 C145 68, 155 44, 190 44" fill="none" stroke={bright} strokeWidth="1.3" />
        </g>
      );
    }

    // 12: BitBlade (Top-Down Wave Survivor)
    if (id === 12) {
      return (
        <g>
          <rect x="142" y="64" width="16" height="16" fill={bright} />
          <circle cx="150" cy="72" r="46" fill="none" stroke={muted} strokeWidth="1" strokeDasharray="4 4" />
          {[
            [68, 34],
            [226, 40],
            [74, 110],
            [232, 106],
            [150, 20],
          ].map(([cx, cy], idx) => (
            <rect key={idx} x={cx - 5} y={cy - 5} width="10" height="10" fill={accent} />
          ))}
        </g>
      );
    }

    // 13: STICKART (Sketchbook Cursor + Drag-Select Box)
    if (id === 13) {
      return (
        <g>
          <rect x="52" y="28" width="118" height="78" fill="rgba(255,255,255,0.03)" stroke={bright} strokeWidth="1" strokeDasharray="4 3" />
          <circle cx="110" cy="54" r="9" fill="none" stroke={bright} strokeWidth="1.5" />
          <line x1="110" y1="63" x2="110" y2="86" stroke={bright} strokeWidth="1.5" />
          <line x1="94" y1="72" x2="126" y2="72" stroke={bright} strokeWidth="1.5" />
          <polygon points="196,46 218,86 205,83 198,94" fill={accent} />
        </g>
      );
    }

    // 14: the last (Gravity-Flip Silhouette Corridor)
    if (id === 14) {
      return (
        <g>
          <line x1="32" y1="30" x2="268" y2="30" stroke={bright} strokeWidth="2" />
          <line x1="32" y1="114" x2="268" y2="114" stroke={bright} strokeWidth="2" />
          <path d="M52 114 L82 88 L112 114" fill="none" stroke={accent} strokeWidth="1.5" />
          <path d="M168 30 L198 56 L228 30" fill="none" stroke={bright} strokeWidth="1.5" />
          <line x1="140" y1="42" x2="140" y2="102" stroke={muted} strokeDasharray="3 3" />
          <polygon points="140,42 135,50 145,50" fill={accent} />
          <polygon points="140,102 135,94 145,94" fill={bright} />
        </g>
      );
    }

    // 15: DUEL ARENA (2-Player Symmetrical Robot Arena)
    if (id === 15) {
      return (
        <g>
          <rect x="44" y="22" width="212" height="100" fill="none" stroke={muted} strokeWidth="1.2" />
          <line x1="150" y1="22" x2="150" y2="122" stroke={subtle} strokeWidth="1" strokeDasharray="4 4" />
          <rect x="64" y="58" width="22" height="22" fill="none" stroke={bright} strokeWidth="1.6" />
          <rect x="214" y="58" width="22" height="22" fill="none" stroke={accent} strokeWidth="1.6" />
          <line x1="92" y1="69" x2="136" y2="69" stroke={bright} strokeWidth="1.5" />
          <line x1="164" y1="69" x2="208" y2="69" stroke={accent} strokeWidth="1.5" />
          <text x="75" y="102" textAnchor="middle" fill={muted} fontSize="9" fontFamily="JetBrains Mono">P1</text>
          <text x="225" y="102" textAnchor="middle" fill={accent} fontSize="9" fontFamily="JetBrains Mono">P2</text>
        </g>
      );
    }

    // 17: Western Reflex Duel (Reaction Crosshair)
    if (id === 17) {
      return (
        <g>
          <circle cx="150" cy="72" r="40" fill="none" stroke={muted} strokeWidth="1.2" />
          <circle cx="150" cy="72" r="14" fill="none" stroke={accent} strokeWidth="1.6" />
          <line x1="92" y1="72" x2="208" y2="72" stroke={bright} strokeWidth="1" />
          <line x1="150" y1="18" x2="150" y2="126" stroke={bright} strokeWidth="1" />
          <text x="206" y="42" fill={accent} fontSize="10" fontFamily="JetBrains Mono">0.18s</text>
        </g>
      );
    }

    // 19: Pose Battle (Webcam Dual Pose Skeleton)
    return (
      <g>
        <rect x="44" y="20" width="212" height="104" fill="none" stroke={muted} strokeWidth="1" />
        {/* Player 1 skeleton */}
        <circle cx="104" cy="42" r="7" fill="none" stroke={bright} strokeWidth="1.4" />
        <polyline points="84,54 104,58 124,44" fill="none" stroke={bright} strokeWidth="1.4" />
        <line x1="104" y1="58" x2="104" y2="86" stroke={bright} strokeWidth="1.4" />
        <polyline points="90,112 104,86 118,112" fill="none" stroke={bright} strokeWidth="1.4" />
        {/* Player 2 skeleton */}
        <circle cx="196" cy="42" r="7" fill="none" stroke={accent} strokeWidth="1.4" />
        <polyline points="176,44 196,58 216,54" fill="none" stroke={accent} strokeWidth="1.4" />
        <line x1="196" y1="58" x2="196" y2="86" stroke={accent} strokeWidth="1.4" />
        <polyline points="182,112 196,86 210,112" fill="none" stroke={accent} strokeWidth="1.4" />
      </g>
    );
  };

  return (
    <div className={`relative w-full h-full bg-[#0E0E11] overflow-hidden ${className}`}>
      <svg
        viewBox="0 0 300 144"
        className="w-full h-full"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <pattern id={`grid-${project.projectCode}`} width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(255,255,255,0.035)" strokeWidth="0.7" />
          </pattern>
        </defs>
        <rect width="300" height="144" fill={`url(#grid-${project.projectCode})`} />
        {renderSchematic()}
      </svg>
    </div>
  );
}
