import { el, svgEl } from './api.js';

/**
 * Renders architectural game-specific schematic artwork directly correlated
 * with each project's mechanics, controls, and title using pure SVG DOM elements.
 */
export function renderGameVisualPlate(project) {
  const id = Number(project.excelId) || 0;
  const code = String(project.projectCode || 'PRJ');
  const accent = '#FF3B1D';
  const muted = 'rgba(255,255,255,0.16)';
  const subtle = 'rgba(255,255,255,0.07)';
  const bright = 'rgba(244,244,240,0.82)';

  const g = buildSchematicGroup(id, code, { accent, muted, subtle, bright });
  const patternId = `grid-${code}-${Math.random().toString(36).slice(2, 7)}`;

  const svg = svgEl(
    'svg',
    {
      viewBox: '0 0 300 144',
      preserveAspectRatio: 'xMidYMid slice',
      'aria-hidden': 'true',
      style: 'width:100%;height:100%;display:block;',
    },
    [
      svgEl('defs', {}, [
        svgEl('pattern', { id: patternId, width: 24, height: 24, patternUnits: 'userSpaceOnUse' }, [
          svgEl('path', {
            d: 'M 24 0 L 0 0 0 24',
            fill: 'none',
            stroke: 'rgba(255,255,255,0.035)',
            'stroke-width': '0.7',
          }),
        ]),
      ]),
      svgEl('rect', { width: 300, height: 144, fill: `url(#${patternId})` }),
      g,
    ]
  );

  return el('div', {
    style: 'position:relative;width:100%;height:100%;background:#0E0E11;overflow:hidden;',
  }, [svg]);
}

function buildSchematicGroup(id, code, { accent, muted, subtle, bright }) {
  const g = svgEl('g');

  // 1: Keyfall Typing
  if (id === 1) {
    [
      { x: 52, y: 24, k: 'K' },
      { x: 108, y: 48, k: 'E' },
      { x: 164, y: 18, k: 'Y' },
      { x: 220, y: 56, k: 'F' },
    ].forEach((item) => {
      g.appendChild(
        svgEl('g', {}, [
          svgEl('line', { x1: item.x + 14, y1: 0, x2: item.x + 14, y2: item.y, stroke: muted, 'stroke-dasharray': '3 3' }),
          svgEl('rect', { x: item.x, y: item.y, width: 28, height: 28, rx: 3, fill: '#16161A', stroke: bright, 'stroke-width': 1.2 }),
          svgEl('text', { x: item.x + 14, y: item.y + 18, 'text-anchor': 'middle', fill: bright, 'font-size': 11, 'font-family': 'JetBrains Mono' }, item.k),
        ])
      );
    });
    g.appendChild(svgEl('line', { x1: 24, y1: 112, x2: 276, y2: 112, stroke: accent, 'stroke-width': 1.5 }));
    g.appendChild(svgEl('rect', { x: 44, y: 122, width: 212, height: 10, rx: 2, fill: subtle }));
    return g;
  }

  // 2 & 18: QUANTIX / Block Number
  if (id === 2 || id === 18) {
    g.appendChild(svgEl('rect', { x: 46, y: 20, width: 208, height: 104, fill: 'none', stroke: muted, 'stroke-width': 1 }));
    g.appendChild(svgEl('rect', { x: 46, y: 20, width: 96, height: 52, fill: 'rgba(255,59,29,0.14)', stroke: accent, 'stroke-width': 1.3 }));
    g.appendChild(svgEl('rect', { x: 142, y: 20, width: 112, height: 52, fill: '#18181D', stroke: bright, 'stroke-width': 1 }));
    g.appendChild(svgEl('rect', { x: 46, y: 72, width: 144, height: 52, fill: '#18181D', stroke: muted, 'stroke-width': 1 }));
    g.appendChild(svgEl('rect', { x: 190, y: 72, width: 64, height: 52, fill: '#18181D', stroke: bright, 'stroke-width': 1 }));
    g.appendChild(svgEl('text', { x: 94, y: 51, 'text-anchor': 'middle', fill: bright, 'font-size': 13, 'font-family': 'JetBrains Mono' }, id === 2 ? '3 × 4' : '4'));
    g.appendChild(svgEl('text', { x: 198, y: 51, 'text-anchor': 'middle', fill: bright, 'font-size': 13, 'font-family': 'JetBrains Mono' }, id === 2 ? '6 + 6' : '3'));
    g.appendChild(svgEl('text', { x: 118, y: 103, 'text-anchor': 'middle', fill: muted, 'font-size': 12, 'font-family': 'JetBrains Mono' }, id === 2 ? 'MATCH = 12' : 'AREA = 6'));
    return g;
  }

  // 3: ATC Tower Indonesia
  if (id === 3) {
    g.appendChild(svgEl('circle', { cx: 150, cy: 72, r: 52, fill: 'none', stroke: muted, 'stroke-width': 1 }));
    g.appendChild(svgEl('circle', { cx: 150, cy: 72, r: 34, fill: 'none', stroke: muted, 'stroke-width': 1, 'stroke-dasharray': '3 3' }));
    g.appendChild(svgEl('circle', { cx: 150, cy: 72, r: 16, fill: 'none', stroke: muted, 'stroke-width': 1 }));
    g.appendChild(svgEl('line', { x1: 82, y1: 72, x2: 218, y2: 72, stroke: subtle, 'stroke-width': 1 }));
    g.appendChild(svgEl('line', { x1: 150, y1: 12, x2: 150, y2: 132, stroke: subtle, 'stroke-width': 1 }));
    g.appendChild(svgEl('line', { x1: 150, y1: 72, x2: 192, y2: 38, stroke: accent, 'stroke-width': 1.6 }));
    g.appendChild(svgEl('polygon', { points: '122,52 129,56 122,60', fill: bright }));
    g.appendChild(svgEl('polygon', { points: '182,84 174,88 182,92', fill: accent }));
    g.appendChild(svgEl('text', { x: 202, y: 34, fill: bright, 'font-size': 9, 'font-family': 'JetBrains Mono' }, 'RWY 25R'));
    return g;
  }

  // 4: NEXORA
  if (id === 4) {
    [54, 42, 30, 19, 10].forEach((r, idx) => {
      g.appendChild(
        svgEl('polygon', {
          points: `150,${72 - r} ${150 + r * 1.45},${72 - r * 0.4} ${150 + r * 0.9},${72 + r} ${150 - r * 0.9},${72 + r} ${150 - r * 1.45},${72 - r * 0.4}`,
          fill: 'none',
          stroke: idx === 1 ? accent : muted,
          'stroke-width': idx === 1 ? 1.6 : 1,
        })
      );
    });
    g.appendChild(svgEl('circle', { cx: 150, cy: 112, r: 5, fill: bright }));
    g.appendChild(svgEl('circle', { cx: 182, cy: 58, r: 3.5, fill: accent }));
    return g;
  }

  // 5, 6, 16: SHADOW THIEF & ECHOLON
  if (id === 5 || id === 6 || id === 16) {
    g.appendChild(svgEl('rect', { x: 44, y: 22, width: 212, height: 100, fill: 'none', stroke: muted, 'stroke-width': 1 }));
    g.appendChild(svgEl('line', { x1: 108, y1: 22, x2: 108, y2: 86, stroke: bright, 'stroke-width': 2 }));
    g.appendChild(svgEl('line', { x1: 186, y1: 54, x2: 186, y2: 122, stroke: bright, 'stroke-width': 2 }));
    if (id === 16) {
      g.appendChild(svgEl('circle', { cx: 76, cy: 96, r: 14, fill: 'none', stroke: accent, 'stroke-width': 1.3 }));
      g.appendChild(svgEl('circle', { cx: 76, cy: 96, r: 28, fill: 'none', stroke: muted, 'stroke-width': 1, 'stroke-dasharray': '4 3' }));
      g.appendChild(svgEl('circle', { cx: 76, cy: 96, r: 44, fill: 'none', stroke: subtle, 'stroke-width': 1 }));
      g.appendChild(svgEl('circle', { cx: 76, cy: 96, r: 3.5, fill: bright }));
    } else {
      g.appendChild(svgEl('polygon', { points: '214,42 134,26 146,84', fill: 'rgba(255,59,29,0.16)', stroke: accent, 'stroke-width': 1 }));
      g.appendChild(svgEl('circle', { cx: 214, cy: 42, r: 4, fill: accent }));
      g.appendChild(svgEl('rect', { x: 64, y: 88, width: 16, height: 16, fill: 'none', stroke: bright, 'stroke-width': 1.5 }));
    }
    return g;
  }

  // 7: Haunted Crates
  if (id === 7) {
    for (let c = 0; c < 5; c++) {
      for (let r = 0; r < 3; r++) {
        g.appendChild(svgEl('rect', { x: 62 + c * 35, y: 22 + r * 35, width: 33, height: 33, fill: 'none', stroke: subtle, 'stroke-width': 1 }));
      }
    }
    g.appendChild(svgEl('rect', { x: 99, y: 59, width: 29, height: 29, fill: '#1C1C22', stroke: bright, 'stroke-width': 1.4 }));
    g.appendChild(svgEl('line', { x1: 99, y1: 59, x2: 128, y2: 88, stroke: muted, 'stroke-width': 1 }));
    g.appendChild(svgEl('rect', { x: 169, y: 59, width: 29, height: 29, fill: 'none', stroke: accent, 'stroke-width': 1.5, 'stroke-dasharray': '3 2' }));
    g.appendChild(svgEl('circle', { cx: 78, cy: 73, r: 6, fill: bright }));
    return g;
  }

  // 8 & 11: AMPUN PAK!
  if (id === 8 || id === 11) {
    const bars = [14, 24, 42, 60, 32, 18, 50, 26, 16, 36, 20];
    g.appendChild(svgEl('line', { x1: 34, y1: 112, x2: 266, y2: 112, stroke: bright, 'stroke-width': 1.4 }));
    bars.forEach((h, i) => {
      g.appendChild(svgEl('rect', { x: 44 + i * 19, y: 104 - h, width: 8, height: h, fill: h >= 42 ? accent : muted }));
    });
    g.appendChild(svgEl('rect', { x: 208, y: 84, width: 16, height: 28, fill: 'none', stroke: bright, 'stroke-width': 1.3 }));
    return g;
  }

  // 9: aether blade
  if (id === 9) {
    g.appendChild(svgEl('ellipse', { cx: 150, cy: 84, rx: 88, ry: 34, fill: 'none', stroke: muted, 'stroke-width': 1.2 }));
    g.appendChild(svgEl('ellipse', { cx: 150, cy: 84, rx: 56, ry: 20, fill: 'none', stroke: subtle, 'stroke-width': 1 }));
    g.appendChild(svgEl('polygon', { points: '150,18 157,72 150,82 143,72', fill: bright }));
    g.appendChild(svgEl('line', { x1: 132, y1: 74, x2: 168, y2: 74, stroke: accent, 'stroke-width': 2 }));
    g.appendChild(svgEl('line', { x1: 150, y1: 82, x2: 150, y2: 98, stroke: bright, 'stroke-width': 2 }));
    return g;
  }

  // 10: server down
  if (id === 10) {
    g.appendChild(svgEl('rect', { x: 44, y: 24, width: 66, height: 96, fill: '#141418', stroke: muted, 'stroke-width': 1.2 }));
    g.appendChild(svgEl('rect', { x: 190, y: 24, width: 66, height: 96, fill: '#141418', stroke: muted, 'stroke-width': 1.2 }));
    [38, 62, 86].forEach((y, i) => {
      g.appendChild(svgEl('rect', { x: 54, y, width: 46, height: 12, fill: subtle, stroke: i === 1 ? accent : muted }));
      g.appendChild(svgEl('rect', { x: 200, y, width: 46, height: 12, fill: subtle, stroke: muted }));
    });
    g.appendChild(svgEl('path', { d: 'M110 44 C150 44, 150 92, 190 92', fill: 'none', stroke: accent, 'stroke-width': 1.6 }));
    g.appendChild(svgEl('path', { d: 'M110 68 C145 68, 155 44, 190 44', fill: 'none', stroke: bright, 'stroke-width': 1.3 }));
    return g;
  }

  // 12: BitBlade
  if (id === 12) {
    g.appendChild(svgEl('rect', { x: 142, y: 64, width: 16, height: 16, fill: bright }));
    g.appendChild(svgEl('circle', { cx: 150, cy: 72, r: 46, fill: 'none', stroke: muted, 'stroke-width': 1, 'stroke-dasharray': '4 4' }));
    [[68, 34], [226, 40], [74, 110], [232, 106], [150, 20]].forEach(([cx, cy]) => {
      g.appendChild(svgEl('rect', { x: cx - 5, y: cy - 5, width: 10, height: 10, fill: accent }));
    });
    return g;
  }

  // 13: STICKART
  if (id === 13) {
    g.appendChild(svgEl('rect', { x: 52, y: 28, width: 118, height: 78, fill: 'rgba(255,255,255,0.03)', stroke: bright, 'stroke-width': 1, 'stroke-dasharray': '4 3' }));
    g.appendChild(svgEl('circle', { cx: 110, cy: 54, r: 9, fill: 'none', stroke: bright, 'stroke-width': 1.5 }));
    g.appendChild(svgEl('line', { x1: 110, y1: 63, x2: 110, y2: 86, stroke: bright, 'stroke-width': 1.5 }));
    g.appendChild(svgEl('line', { x1: 94, y1: 72, x2: 126, y2: 72, stroke: bright, 'stroke-width': 1.5 }));
    g.appendChild(svgEl('polygon', { points: '196,46 218,86 205,83 198,94', fill: accent }));
    return g;
  }

  // 14: the last
  if (id === 14) {
    g.appendChild(svgEl('line', { x1: 32, y1: 30, x2: 268, y2: 30, stroke: bright, 'stroke-width': 2 }));
    g.appendChild(svgEl('line', { x1: 32, y1: 114, x2: 268, y2: 114, stroke: bright, 'stroke-width': 2 }));
    g.appendChild(svgEl('path', { d: 'M52 114 L82 88 L112 114', fill: 'none', stroke: accent, 'stroke-width': 1.5 }));
    g.appendChild(svgEl('path', { d: 'M168 30 L198 56 L228 30', fill: 'none', stroke: bright, 'stroke-width': 1.5 }));
    g.appendChild(svgEl('line', { x1: 140, y1: 42, x2: 140, y2: 102, stroke: muted, 'stroke-dasharray': '3 3' }));
    g.appendChild(svgEl('polygon', { points: '140,42 135,50 145,50', fill: accent }));
    g.appendChild(svgEl('polygon', { points: '140,102 135,94 145,94', fill: bright }));
    return g;
  }

  // 15: DUEL ARENA
  if (id === 15) {
    g.appendChild(svgEl('rect', { x: 44, y: 22, width: 212, height: 100, fill: 'none', stroke: muted, 'stroke-width': 1.2 }));
    g.appendChild(svgEl('line', { x1: 150, y1: 22, x2: 150, y2: 122, stroke: subtle, 'stroke-width': 1, 'stroke-dasharray': '4 4' }));
    g.appendChild(svgEl('rect', { x: 64, y: 58, width: 22, height: 22, fill: 'none', stroke: bright, 'stroke-width': 1.6 }));
    g.appendChild(svgEl('rect', { x: 214, y: 58, width: 22, height: 22, fill: 'none', stroke: accent, 'stroke-width': 1.6 }));
    g.appendChild(svgEl('line', { x1: 92, y1: 69, x2: 136, y2: 69, stroke: bright, 'stroke-width': 1.5 }));
    g.appendChild(svgEl('line', { x1: 164, y1: 69, x2: 208, y2: 69, stroke: accent, 'stroke-width': 1.5 }));
    g.appendChild(svgEl('text', { x: 75, y: 102, 'text-anchor': 'middle', fill: muted, 'font-size': 9, 'font-family': 'JetBrains Mono' }, 'P1'));
    g.appendChild(svgEl('text', { x: 225, y: 102, 'text-anchor': 'middle', fill: accent, 'font-size': 9, 'font-family': 'JetBrains Mono' }, 'P2'));
    return g;
  }

  // 17: Western Reflex Duel
  if (id === 17) {
    g.appendChild(svgEl('circle', { cx: 150, cy: 72, r: 40, fill: 'none', stroke: muted, 'stroke-width': 1.2 }));
    g.appendChild(svgEl('circle', { cx: 150, cy: 72, r: 14, fill: 'none', stroke: accent, 'stroke-width': 1.6 }));
    g.appendChild(svgEl('line', { x1: 92, y1: 72, x2: 208, y2: 72, stroke: bright, 'stroke-width': 1 }));
    g.appendChild(svgEl('line', { x1: 150, y1: 18, x2: 150, y2: 126, stroke: bright, 'stroke-width': 1 }));
    g.appendChild(svgEl('text', { x: 206, y: 42, fill: accent, 'font-size': 10, 'font-family': 'JetBrains Mono' }, '0.18s'));
    return g;
  }

  // 19: Pose Battle
  if (id === 19) {
    g.appendChild(svgEl('rect', { x: 44, y: 20, width: 212, height: 104, fill: 'none', stroke: muted, 'stroke-width': 1 }));
    g.appendChild(svgEl('circle', { cx: 104, cy: 42, r: 7, fill: 'none', stroke: bright, 'stroke-width': 1.4 }));
    g.appendChild(svgEl('polyline', { points: '84,54 104,58 124,44', fill: 'none', stroke: bright, 'stroke-width': 1.4 }));
    g.appendChild(svgEl('line', { x1: 104, y1: 58, x2: 104, y2: 86, stroke: bright, 'stroke-width': 1.4 }));
    g.appendChild(svgEl('polyline', { points: '90,112 104,86 118,112', fill: 'none', stroke: bright, 'stroke-width': 1.4 }));
    g.appendChild(svgEl('circle', { cx: 196, cy: 42, r: 7, fill: 'none', stroke: accent, 'stroke-width': 1.4 }));
    g.appendChild(svgEl('polyline', { points: '176,44 196,58 216,54', fill: 'none', stroke: accent, 'stroke-width': 1.4 }));
    g.appendChild(svgEl('line', { x1: 196, y1: 58, x2: 196, y2: 86, stroke: accent, 'stroke-width': 1.4 }));
    g.appendChild(svgEl('polyline', { points: '182,112 196,86 210,112', fill: 'none', stroke: accent, 'stroke-width': 1.4 }));
    return g;
  }

  // 20: Zombie Outbreak 2
  if (id === 20) {
    g.appendChild(svgEl('rect', { x: 52, y: 20, width: 196, height: 104, fill: 'none', stroke: muted, 'stroke-width': 1 }));
    g.appendChild(svgEl('circle', { cx: 150, cy: 72, r: 34, fill: 'none', stroke: accent, 'stroke-width': 1.5, 'stroke-dasharray': '6 4' }));
    g.appendChild(svgEl('circle', { cx: 150, cy: 72, r: 10, fill: 'none', stroke: bright, 'stroke-width': 1.5 }));
    g.appendChild(svgEl('line', { x1: 96, y1: 72, x2: 134, y2: 72, stroke: bright, 'stroke-width': 1.2 }));
    g.appendChild(svgEl('line', { x1: 166, y1: 72, x2: 204, y2: 72, stroke: bright, 'stroke-width': 1.2 }));
    g.appendChild(svgEl('line', { x1: 150, y1: 26, x2: 150, y2: 56, stroke: bright, 'stroke-width': 1.2 }));
    g.appendChild(svgEl('line', { x1: 150, y1: 88, x2: 150, y2: 118, stroke: bright, 'stroke-width': 1.2 }));
    g.appendChild(svgEl('text', { x: 64, y: 38, fill: accent, 'font-size': 9, 'font-family': 'JetBrains Mono' }, 'CV-AIM LOCK'));
    return g;
  }

  // 21: Prop Hunt Sibandang
  if (id === 21) {
    g.appendChild(svgEl('path', { d: 'M56 96 Q98 32 156 44 Q212 52 242 88 Q190 116 122 110 Z', fill: 'rgba(255,255,255,0.03)', stroke: bright, 'stroke-width': 1.3 }));
    g.appendChild(svgEl('polygon', { points: '148,54 166,70 130,70', fill: 'none', stroke: accent, 'stroke-width': 1.5 }));
    g.appendChild(svgEl('rect', { x: 136, y: 70, width: 24, height: 16, fill: 'none', stroke: bright, 'stroke-width': 1.2 }));
    g.appendChild(svgEl('circle', { cx: 96, cy: 82, r: 7, fill: 'none', stroke: muted, 'stroke-width': 1.2, 'stroke-dasharray': '3 2' }));
    g.appendChild(svgEl('circle', { cx: 204, cy: 78, r: 7, fill: 'none', stroke: accent, 'stroke-width': 1.2 }));
    g.appendChild(svgEl('text', { x: 58, y: 34, fill: muted, 'font-size': 9, 'font-family': 'JetBrains Mono' }, 'SIBANDANG · TOBA'));
    return g;
  }

  // 22: Gyris: Gyro Tetris
  if (id === 22) {
    g.appendChild(svgEl('rect', { x: 92, y: 18, width: 116, height: 108, fill: 'none', stroke: muted, 'stroke-width': 1 }));
    g.appendChild(
      svgEl('g', { transform: 'rotate(-8 150 64)' }, [
        svgEl('rect', { x: 128, y: 38, width: 22, height: 22, fill: 'rgba(255,59,29,0.22)', stroke: accent, 'stroke-width': 1.4 }),
        svgEl('rect', { x: 150, y: 38, width: 22, height: 22, fill: 'rgba(255,59,29,0.22)', stroke: accent, 'stroke-width': 1.4 }),
        svgEl('rect', { x: 150, y: 60, width: 22, height: 22, fill: 'rgba(255,59,29,0.22)', stroke: accent, 'stroke-width': 1.4 }),
        svgEl('rect', { x: 172, y: 60, width: 22, height: 22, fill: 'rgba(255,59,29,0.22)', stroke: accent, 'stroke-width': 1.4 }),
      ])
    );
    g.appendChild(svgEl('rect', { x: 98, y: 102, width: 24, height: 20, fill: '#18181D', stroke: bright, 'stroke-width': 1 }));
    g.appendChild(svgEl('rect', { x: 124, y: 102, width: 24, height: 20, fill: '#18181D', stroke: bright, 'stroke-width': 1 }));
    g.appendChild(svgEl('text', { x: 218, y: 40, fill: accent, 'font-size': 9, 'font-family': 'JetBrains Mono' }, 'GYRO'));
    return g;
  }

  // 23: ARCADE HUB
  if (id === 23) {
    [0, 1, 2].forEach((i) => {
      g.appendChild(svgEl('rect', { x: 42 + i * 74, y: 26, width: 66, height: 92, rx: 2, fill: '#141418', stroke: i === 1 ? accent : bright, 'stroke-width': i === 1 ? 1.5 : 1 }));
      g.appendChild(svgEl('rect', { x: 52 + i * 74, y: 38, width: 46, height: 32, fill: subtle, stroke: muted }));
      g.appendChild(svgEl('circle', { cx: 75 + i * 74, cy: 92, r: 6, fill: i === 1 ? accent : muted }));
    });
    return g;
  }

  // 24: slay od odivene
  if (id === 24) {
    g.appendChild(svgEl('polygon', { points: '150,18 168,54 150,78 132,54', fill: 'rgba(255,59,29,0.16)', stroke: accent, 'stroke-width': 1.4 }));
    [0, 1, 2].forEach((c) => {
      g.appendChild(svgEl('rect', { x: 84 + c * 46, y: 74 + (c === 1 ? -6 : 2), width: 38, height: 52, rx: 2, fill: '#15151A', stroke: c === 1 ? accent : bright, 'stroke-width': 1.2 }));
    });
    return g;
  }

  // 25: GhostHunter
  if (id === 25) {
    g.appendChild(svgEl('circle', { cx: 150, cy: 72, r: 46, fill: 'none', stroke: muted, 'stroke-width': 1 }));
    g.appendChild(svgEl('circle', { cx: 150, cy: 72, r: 24, fill: 'none', stroke: accent, 'stroke-width': 1.2, 'stroke-dasharray': '4 3' }));
    g.appendChild(svgEl('path', { d: 'M138 78 Q150 48 162 78 L156 74 L150 80 L144 74 Z', fill: 'rgba(244,244,240,0.16)', stroke: bright, 'stroke-width': 1.3 }));
    g.appendChild(svgEl('circle', { cx: 192, cy: 48, r: 4, fill: accent }));
    return g;
  }

  // 26, 36, 38: PixelGrind / PixelGrinder
  if (id === 26 || id === 36 || id === 38) {
    g.appendChild(svgEl('line', { x1: 126, y1: 96, x2: 174, y2: 48, stroke: bright, 'stroke-width': 3 }));
    g.appendChild(svgEl('line', { x1: 126, y1: 78, x2: 144, y2: 96, stroke: accent, 'stroke-width': 2.5 }));
    [[68, 44], [224, 46], [74, 104], [228, 102]].forEach(([cx, cy]) => {
      g.appendChild(svgEl('rect', { x: cx - 8, y: cy - 6, width: 16, height: 12, rx: 3, fill: 'rgba(255,59,29,0.22)', stroke: accent, 'stroke-width': 1.2 }));
    });
    return g;
  }

  // 27 & 41: Kensei
  if (id === 27 || id === 41) {
    g.appendChild(svgEl('line', { x1: 78, y1: 106, x2: 198, y2: 34, stroke: bright, 'stroke-width': 2.2 }));
    g.appendChild(svgEl('line', { x1: 222, y1: 106, x2: 102, y2: 34, stroke: accent, 'stroke-width': 2.2 }));
    g.appendChild(svgEl('circle', { cx: 150, cy: 63, r: 14, fill: 'none', stroke: accent, 'stroke-width': 1.4, 'stroke-dasharray': '3 3' }));
    g.appendChild(svgEl('text', { x: 150, y: 124, 'text-anchor': 'middle', fill: muted, 'font-size': 9, 'font-family': 'JetBrains Mono' }, 'PARRY · POSTURE'));
    return g;
  }

  // 28: Subway Surfer
  if (id === 28) {
    g.appendChild(svgEl('line', { x1: 92, y1: 20, x2: 48, y2: 128, stroke: muted, 'stroke-width': 1.2 }));
    g.appendChild(svgEl('line', { x1: 150, y1: 20, x2: 150, y2: 128, stroke: subtle, 'stroke-width': 1, 'stroke-dasharray': '4 4' }));
    g.appendChild(svgEl('line', { x1: 208, y1: 20, x2: 252, y2: 128, stroke: muted, 'stroke-width': 1.2 }));
    g.appendChild(svgEl('rect', { x: 132, y: 76, width: 36, height: 26, fill: '#18181D', stroke: accent, 'stroke-width': 1.5 }));
    g.appendChild(svgEl('circle', { cx: 102, cy: 96, r: 8, fill: bright }));
    g.appendChild(svgEl('text', { x: 64, y: 34, fill: accent, 'font-size': 9, 'font-family': 'JetBrains Mono' }, 'WEBCAM'));
    return g;
  }

  // 29: Uno-stacko
  if (id === 29) {
    [0, 1, 2, 3, 4].forEach((row) => {
      g.appendChild(svgEl('rect', {
        x: 108 + (row === 2 ? 18 : 0),
        y: 28 + row * 18,
        width: 84,
        height: 14,
        fill: row === 2 ? 'rgba(255,59,29,0.2)' : '#16161B',
        stroke: row === 2 ? accent : bright,
        'stroke-width': 1.2,
      }));
    });
    g.appendChild(svgEl('text', { x: 150, y: 132, 'text-anchor': 'middle', fill: muted, 'font-size': 9, 'font-family': 'JetBrains Mono' }, 'STACKO TOWER'));
    return g;
  }

  // 30: CarbonClash
  if (id === 30) {
    g.appendChild(svgEl('path', { d: 'M84 96 A66 66 0 0 1 216 96', fill: 'none', stroke: muted, 'stroke-width': 3 }));
    g.appendChild(svgEl('path', { d: 'M150 30 A66 66 0 0 1 216 96', fill: 'none', stroke: accent, 'stroke-width': 3 }));
    g.appendChild(svgEl('line', { x1: 150, y1: 96, x2: 188, y2: 52, stroke: bright, 'stroke-width': 2 }));
    g.appendChild(svgEl('circle', { cx: 150, cy: 96, r: 6, fill: accent }));
    g.appendChild(svgEl('text', { x: 150, y: 120, 'text-anchor': 'middle', fill: bright, 'font-size': 10, 'font-family': 'JetBrains Mono' }, 'CO₂ CLASH'));
    return g;
  }

  // 31: Buah!! - Gabung Buah Nusantara
  if (id === 31) {
    g.appendChild(svgEl('rect', { x: 76, y: 20, width: 148, height: 104, fill: 'none', stroke: muted, 'stroke-width': 1.2 }));
    g.appendChild(svgEl('line', { x1: 76, y1: 40, x2: 224, y2: 40, stroke: accent, 'stroke-width': 1, 'stroke-dasharray': '4 3' }));
    g.appendChild(svgEl('circle', { cx: 116, cy: 94, r: 18, fill: 'rgba(255,255,255,0.06)', stroke: bright, 'stroke-width': 1.4 }));
    g.appendChild(svgEl('circle', { cx: 158, cy: 88, r: 22, fill: 'rgba(255,59,29,0.16)', stroke: accent, 'stroke-width': 1.5 }));
    g.appendChild(svgEl('circle', { cx: 196, cy: 100, r: 13, fill: 'rgba(255,255,255,0.06)', stroke: bright, 'stroke-width': 1.3 }));
    g.appendChild(svgEl('circle', { cx: 150, cy: 30, r: 7, fill: accent }));
    return g;
  }

  // 32: Cacing Cacing Naga Naga
  if (id === 32) {
    g.appendChild(svgEl('ellipse', { cx: 150, cy: 80, rx: 92, ry: 38, fill: 'none', stroke: muted, 'stroke-width': 1.2 }));
    g.appendChild(svgEl('path', { d: 'M84 90 Q114 54 148 76 T214 62', fill: 'none', stroke: accent, 'stroke-width': 3 }));
    g.appendChild(svgEl('circle', { cx: 216, cy: 62, r: 7, fill: bright }));
    g.appendChild(svgEl('polygon', { points: '150,24 162,42 150,50 138,42', fill: 'rgba(255,59,29,0.22)', stroke: accent, 'stroke-width': 1.3 }));
    g.appendChild(svgEl('text', { x: 150, y: 132, 'text-anchor': 'middle', fill: muted, 'font-size': 9, 'font-family': 'JetBrains Mono' }, 'CO-OP ARENA · DRAGON'));
    return g;
  }

  // 33: Your Past Life
  if (id === 33) {
    g.appendChild(svgEl('ellipse', { cx: 204, cy: 72, rx: 20, ry: 38, fill: 'rgba(255,59,29,0.12)', stroke: accent, 'stroke-width': 1.5 }));
    g.appendChild(svgEl('rect', { x: 76, y: 54, width: 22, height: 36, fill: 'none', stroke: muted, 'stroke-width': 1.3, 'stroke-dasharray': '3 2' }));
    g.appendChild(svgEl('rect', { x: 128, y: 54, width: 22, height: 36, fill: '#18181D', stroke: bright, 'stroke-width': 1.5 }));
    g.appendChild(svgEl('path', { d: 'M98 72 L124 72', stroke: accent, 'stroke-width': 1.4, 'stroke-dasharray': '3 2' }));
    g.appendChild(svgEl('text', { x: 150, y: 128, 'text-anchor': 'middle', fill: muted, 'font-size': 9, 'font-family': 'JetBrains Mono' }, 'SHADOW LOOP'));
    return g;
  }

  // 34: Liga Kampunk
  if (id === 34) {
    g.appendChild(svgEl('rect', { x: 48, y: 22, width: 204, height: 100, fill: 'none', stroke: bright, 'stroke-width': 1.3 }));
    g.appendChild(svgEl('line', { x1: 150, y1: 22, x2: 150, y2: 122, stroke: muted, 'stroke-width': 1.2 }));
    g.appendChild(svgEl('circle', { cx: 150, cy: 72, r: 20, fill: 'none', stroke: muted, 'stroke-width': 1.2 }));
    g.appendChild(svgEl('rect', { x: 48, y: 48, width: 24, height: 48, fill: 'none', stroke: muted, 'stroke-width': 1 }));
    g.appendChild(svgEl('rect', { x: 228, y: 48, width: 24, height: 48, fill: 'none', stroke: muted, 'stroke-width': 1 }));
    g.appendChild(svgEl('circle', { cx: 150, cy: 72, r: 4, fill: accent }));
    return g;
  }

  // 35: Street Hoops 2027
  if (id === 35) {
    g.appendChild(svgEl('rect', { x: 52, y: 22, width: 196, height: 100, fill: 'none', stroke: muted, 'stroke-width': 1.2 }));
    g.appendChild(svgEl('path', { d: 'M92 22 A58 58 0 0 0 208 22', fill: 'none', stroke: bright, 'stroke-width': 1.3 }));
    g.appendChild(svgEl('circle', { cx: 150, cy: 54, r: 14, fill: 'rgba(255,59,29,0.18)', stroke: accent, 'stroke-width': 1.8 }));
    g.appendChild(svgEl('line', { x1: 126, y1: 32, x2: 174, y2: 32, stroke: bright, 'stroke-width': 2.5 }));
    g.appendChild(svgEl('text', { x: 150, y: 106, 'text-anchor': 'middle', fill: muted, 'font-size': 9, 'font-family': 'JetBrains Mono' }, 'STREET HOOPS · 2027'));
    return g;
  }

  // 37: Lintas Sumatra Racer
  if (id === 37) {
    g.appendChild(svgEl('line', { x1: 114, y1: 24, x2: 40, y2: 124, stroke: bright, 'stroke-width': 1.4 }));
    g.appendChild(svgEl('line', { x1: 186, y1: 24, x2: 260, y2: 124, stroke: bright, 'stroke-width': 1.4 }));
    g.appendChild(svgEl('line', { x1: 150, y1: 28, x2: 150, y2: 120, stroke: muted, 'stroke-width': 1.2, 'stroke-dasharray': '6 5' }));
    g.appendChild(svgEl('rect', { x: 132, y: 74, width: 36, height: 22, rx: 3, fill: '#18181D', stroke: accent, 'stroke-width': 1.6 }));
    g.appendChild(svgEl('line', { x1: 140, y1: 98, x2: 136, y2: 116, stroke: accent, 'stroke-width': 1.8 }));
    g.appendChild(svgEl('line', { x1: 160, y1: 98, x2: 164, y2: 116, stroke: accent, 'stroke-width': 1.8 }));
    g.appendChild(svgEl('circle', { cx: 204, cy: 48, r: 6, fill: 'none', stroke: accent, 'stroke-width': 1.4 }));
    g.appendChild(svgEl('text', { x: 68, y: 34, fill: accent, 'font-size': 9, 'font-family': 'JetBrains Mono' }, 'NITRO · SUMATRA'));
    return g;
  }

  // 39: Carbon Guess
  if (id === 39) {
    g.appendChild(svgEl('rect', { x: 52, y: 24, width: 84, height: 96, fill: 'none', stroke: muted, 'stroke-width': 1.1 }));
    g.appendChild(svgEl('rect', { x: 164, y: 24, width: 84, height: 96, fill: 'none', stroke: accent, 'stroke-width': 1.3 }));
    g.appendChild(svgEl('rect', { x: 74, y: 72, width: 40, height: 38, fill: subtle, stroke: bright, 'stroke-width': 1.2 }));
    g.appendChild(svgEl('rect', { x: 186, y: 42, width: 40, height: 68, fill: 'rgba(255,59,29,0.2)', stroke: accent, 'stroke-width': 1.4 }));
    g.appendChild(svgEl('text', { x: 94, y: 60, 'text-anchor': 'middle', fill: muted, 'font-size': 11, 'font-family': 'JetBrains Mono' }, 'A'));
    g.appendChild(svgEl('text', { x: 206, y: 36, 'text-anchor': 'middle', fill: accent, 'font-size': 11, 'font-family': 'JetBrains Mono' }, 'B > CO₂'));
    return g;
  }

  // 40: Sawitnation
  if (id === 40) {
    g.appendChild(svgEl('path', { d: 'M40 108 Q106 88 158 96 T262 84', fill: 'none', stroke: muted, 'stroke-width': 1.4 }));
    g.appendChild(svgEl('rect', { x: 86, y: 66, width: 54, height: 24, rx: 2, fill: '#18181D', stroke: bright, 'stroke-width': 1.5 }));
    g.appendChild(svgEl('rect', { x: 140, y: 72, width: 18, height: 18, rx: 2, fill: '#18181D', stroke: accent, 'stroke-width': 1.5 }));
    g.appendChild(svgEl('circle', { cx: 102, cy: 92, r: 6, fill: '#0E0E11', stroke: bright, 'stroke-width': 1.5 }));
    g.appendChild(svgEl('circle', { cx: 144, cy: 92, r: 6, fill: '#0E0E11', stroke: accent, 'stroke-width': 1.5 }));
    g.appendChild(svgEl('path', { d: 'M214 84 L214 44 M214 44 L196 52 M214 44 L232 52 M214 44 L202 32 M214 44 L226 32', stroke: accent, 'stroke-width': 1.3 }));
    g.appendChild(svgEl('text', { x: 54, y: 34, fill: muted, 'font-size': 9, 'font-family': 'JetBrains Mono' }, 'CONVOY · FUEL & BOSS'));
    return g;
  }

  // 42: Ludo Chaos
  if (id === 42) {
    g.appendChild(svgEl('rect', { x: 98, y: 20, width: 104, height: 104, fill: 'none', stroke: muted, 'stroke-width': 1.2 }));
    g.appendChild(svgEl('rect', { x: 104, y: 26, width: 32, height: 32, fill: 'rgba(255,59,29,0.16)', stroke: accent, 'stroke-width': 1.2 }));
    g.appendChild(svgEl('rect', { x: 164, y: 26, width: 32, height: 32, fill: subtle, stroke: bright, 'stroke-width': 1.2 }));
    g.appendChild(svgEl('rect', { x: 104, y: 86, width: 32, height: 32, fill: subtle, stroke: bright, 'stroke-width': 1.2 }));
    g.appendChild(svgEl('rect', { x: 164, y: 86, width: 32, height: 32, fill: 'rgba(255,59,29,0.16)', stroke: accent, 'stroke-width': 1.2 }));
    g.appendChild(svgEl('polygon', { points: '150,58 164,72 150,86 136,72', fill: '#16161B', stroke: accent, 'stroke-width': 1.4 }));
    g.appendChild(svgEl('line', { x1: 56, y1: 92, x2: 94, y2: 54, stroke: accent, 'stroke-width': 1.8, 'stroke-dasharray': '3 2' }));
    g.appendChild(svgEl('text', { x: 216, y: 42, fill: accent, 'font-size': 9, 'font-family': 'JetBrains Mono' }, '2× DICE'));
    return g;
  }

  // 43: Pc Dungeon
  if (id === 43) {
    g.appendChild(svgEl('rect', { x: 50, y: 24, width: 84, height: 96, fill: 'none', stroke: muted, 'stroke-width': 1.1 }));
    g.appendChild(svgEl('polygon', { points: '92,42 114,68 92,94 70,68', fill: 'rgba(255,59,29,0.14)', stroke: accent, 'stroke-width': 1.3 }));
    g.appendChild(svgEl('path', { d: 'M134 72 L172 72', stroke: accent, 'stroke-width': 1.4, 'stroke-dasharray': '3 3' }));
    g.appendChild(svgEl('rect', { x: 176, y: 28, width: 70, height: 88, rx: 2, fill: '#16161B', stroke: bright, 'stroke-width': 1.4 }));
    g.appendChild(svgEl('rect', { x: 188, y: 40, width: 46, height: 22, fill: subtle, stroke: accent, 'stroke-width': 1 }));
    g.appendChild(svgEl('circle', { cx: 211, cy: 86, r: 14, fill: 'none', stroke: bright, 'stroke-width': 1.3 }));
    g.appendChild(svgEl('circle', { cx: 211, cy: 86, r: 4, fill: accent }));
    return g;
  }

  // Fallback architectural schematic
  g.appendChild(svgEl('rect', { x: 64, y: 28, width: 172, height: 88, fill: 'none', stroke: muted, 'stroke-width': 1.2 }));
  g.appendChild(svgEl('circle', { cx: 150, cy: 72, r: 24, fill: 'none', stroke: accent, 'stroke-width': 1.4 }));
  g.appendChild(svgEl('text', { x: 150, y: 75, 'text-anchor': 'middle', fill: bright, 'font-size': 10, 'font-family': 'JetBrains Mono' }, code));
  return g;
}
