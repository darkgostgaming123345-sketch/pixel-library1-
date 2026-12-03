import { HardwareVideo, LedGrid, LedPattern, LedSizeProfile } from '../types/studio';

export const LED_COLORS = {
  BLUE: '#1A75FF',
  RED: '#FF1E2D',
  GREEN: '#00E640',
  WHITE: '#FFFFFF',
  CYAN: '#00E5FF',
  ORANGE: '#FF7A2F',
  PURPLE: '#A855F7',
} as const;

export const LED_SIZES: LedSizeProfile[] = [
  { idx: 0, label: '6 inch - 5x15', shortLabel: '6 inch · 5x15', rows: 5, cols: 15, totalPixels: 75, controllerType: 'Standard Matrix', isBorder: false, isWs2811: false },
  { idx: 1, label: '8 inch - 5x15', shortLabel: '8 inch · 5x15', rows: 5, cols: 15, totalPixels: 75, controllerType: 'Standard Matrix', isBorder: false, isWs2811: false },
  { idx: 2, label: '10 inch - 5x15', shortLabel: '10 inch · 5x15', rows: 5, cols: 15, totalPixels: 75, controllerType: 'Standard Matrix', isBorder: false, isWs2811: false },
  { idx: 3, label: '1 feet - 6x19', shortLabel: '1 feet · 6x19', rows: 6, cols: 19, totalPixels: 114, controllerType: 'Standard Matrix', isBorder: false, isWs2811: false },
  { idx: 4, label: '1 feet - 6x17', shortLabel: '1 feet · 6x17', rows: 6, cols: 17, totalPixels: 102, controllerType: 'Standard Matrix', isBorder: false, isWs2811: false },
  { idx: 5, label: '15 inch - 8x23', shortLabel: '15 inch · 8x23', rows: 8, cols: 23, totalPixels: 184, controllerType: 'Standard Matrix', isBorder: false, isWs2811: false },
  { idx: 6, label: '16 inch - 8x23', shortLabel: '16 inch · 8x23', rows: 8, cols: 23, totalPixels: 184, controllerType: 'Standard Matrix', isBorder: false, isWs2811: false },
  { idx: 7, label: '1.5 feet - 10x27', shortLabel: '1.5 feet · 10x27', rows: 10, cols: 27, totalPixels: 270, controllerType: 'Standard Matrix', isBorder: false, isWs2811: false },
  { idx: 8, label: '2 feet - 12x31', shortLabel: '2 feet · 12x31', rows: 12, cols: 31, totalPixels: 372, controllerType: 'Standard Matrix', isBorder: false, isWs2811: false },
  { idx: 9, label: '2.5 feet - 16x31', shortLabel: '2.5 feet · 16x31', rows: 16, cols: 31, totalPixels: 496, controllerType: 'Standard Matrix', isBorder: false, isWs2811: false },
  { idx: 10, label: '3 feet - 20x37', shortLabel: '3 feet · 20x37', rows: 20, cols: 37, totalPixels: 740, controllerType: 'Standard Matrix', isBorder: false, isWs2811: false },
  { idx: 11, label: '3 feet - 16x37 (5x73 Border)', shortLabel: '3 feet · 16x37', rows: 16, cols: 37, totalPixels: 592, controllerType: '5x73 Border', isBorder: true, borderConfig: '5x73 Border', isWs2811: false },
  { idx: 12, label: '4 feet - 24x41', shortLabel: '4 feet · 24x41', rows: 24, cols: 41, totalPixels: 984, controllerType: 'Standard Matrix', isBorder: false, isWs2811: false },
  { idx: 13, label: '4 feet - 20x41 (5x81 Border)', shortLabel: '4 feet · 20x41', rows: 20, cols: 41, totalPixels: 820, controllerType: '5x81 Border', isBorder: true, borderConfig: '5x81 Border', isWs2811: false },
  { idx: 14, label: '5 feet - 35x61', shortLabel: '5 feet · 35x61', rows: 35, cols: 61, totalPixels: 2135, controllerType: 'High-Density', isBorder: false, isWs2811: false },
  { idx: 15, label: '5 feet - 26x61 (7x121 Border)', shortLabel: '5 feet · 26x61', rows: 26, cols: 61, totalPixels: 1586, controllerType: '7x121 Border', isBorder: true, borderConfig: '7x121 Border', isWs2811: false },
  { idx: 16, label: '5 feet - 16x41 (WS2811)', shortLabel: '5 feet · 16x41', rows: 16, cols: 41, totalPixels: 656, controllerType: 'WS2811 Addressable', isBorder: false, isWs2811: true },
  { idx: 17, label: '6 feet - 18x43 (WS2811)', shortLabel: '6 feet · 18x43', rows: 18, cols: 43, totalPixels: 774, controllerType: 'WS2811 Addressable', isBorder: false, isWs2811: true },
  { idx: 18, label: '6 feet - 30x71 (7x141 Border)', shortLabel: '6 feet · 30x71', rows: 30, cols: 71, totalPixels: 2130, controllerType: '7x141 Border', isBorder: true, borderConfig: '7x141 Border', isWs2811: false },
];

export function flattenGrid(grid: LedGrid): string[] {
  const flat: string[] = [];
  for (let r = 0; r < grid.length; r++) {
    const row = grid[r];
    for (let c = 0; c < row.length; c++) {
      flat.push(row[c] ?? '');
    }
  }
  return flat;
}

export function unflattenGrid(pixels: string[], rows: number, cols: number): LedGrid {
  const grid: LedGrid = [];
  for (let r = 0; r < rows; r++) {
    const row: Array<string | null> = [];
    for (let c = 0; c < cols; c++) {
      const val = pixels[r * cols + c];
      row.push(val && val.length > 0 ? val : null);
    }
    grid.push(row);
  }
  return grid;
}

export function createDefaultPattern(rows: number, cols: number): LedGrid {
  const { BLUE, RED, GREEN, WHITE } = LED_COLORS;
  const g: LedGrid = Array.from({ length: rows }, () => Array(cols).fill(null));
  const period = 8;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const m = c % period;
      const normR = r / Math.max(1, rows - 1);
      if (normR <= 0.36) {
        const vPos = Math.abs(m - 3.5);
        if (Math.abs(r - (3.5 - vPos)) < 0.7 || (r === 0 && (m === 1 || m === 5))) {
          g[r][c] = WHITE;
        } else if (r <= Math.floor(rows * 0.25) || (m >= 2 && m <= 5)) {
          g[r][c] = BLUE;
        }
      } else if (normR <= 0.68) {
        const midRow = Math.round(rows * 0.5);
        const wave = Math.abs((c % 8) - 4);
        if (Math.floor(c / 8) % 2 === 0) {
          if (r === midRow - 2 + Math.floor(wave / 2)) g[r][c] = GREEN;
        } else {
          if (r === midRow - 2 + Math.floor(wave / 2)) g[r][c] = RED;
        }
        if (normR < 0.45 && (m === 2 || m === 6)) g[r][c] = RED;
      } else {
        const bWave = (c + r) % 4 === 0 || (c - r + 40) % 4 === 0;
        if (r === rows - 1 && m % 4 === 3) {
          g[r][c] = BLUE;
        } else if (bWave) {
          g[r][c] = WHITE;
        }
      }
    }
  }
  return g;
}

export function createStarburstPattern(rows: number, cols: number): LedGrid {
  const { BLUE, RED, GREEN, WHITE } = LED_COLORS;
  const g: LedGrid = Array.from({ length: rows }, () => Array(cols).fill(null));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (r < Math.ceil(rows * 0.25)) {
        g[r][c] = WHITE;
      } else if (r === Math.floor(rows * 0.45) && c % 2 === 0) {
        g[r][c] = GREEN;
      } else if (r === Math.floor(rows * 0.55) && c % 3 === 0) {
        g[r][c] = RED;
      } else if (r > Math.floor(rows * 0.62)) {
        g[r][c] = BLUE;
      }
    }
  }
  return g;
}

export function createBorderLatticePattern(rows: number, cols: number): LedGrid {
  const { BLUE, RED, GREEN } = LED_COLORS;
  const g: LedGrid = Array.from({ length: rows }, () => Array(cols).fill(null));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (r === 0 || r === rows - 1 || c === 0 || c === cols - 1) {
        g[r][c] = GREEN;
      } else if ((r + c) % 4 === 0) {
        g[r][c] = BLUE;
      } else if ((r - c + 60) % 5 === 0) {
        g[r][c] = RED;
      }
    }
  }
  return g;
}

export function createSweepPattern(rows: number, cols: number, seed: number): LedGrid {
  const palette = [LED_COLORS.BLUE, LED_COLORS.RED, LED_COLORS.GREEN, LED_COLORS.WHITE];
  const g: LedGrid = Array.from({ length: rows }, () => Array(cols).fill(null));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const hit = (r + c + seed * 2) % 5 === 0 || (r < 3 && c % 2 === 0);
      if (hit) {
        g[r][c] = palette[(r + c + seed) % palette.length];
      }
    }
  }
  return g;
}

export const INITIAL_PATTERNS: LedPattern[] = [
  {
    id: 'aurora-chevron-wave',
    name: 'Aurora Chevron Wave',
    description: 'Read-only public inspection view. Verified for 12x31 matrix controllers.',
    sizeIdx: 8,
    sizeLabel: LED_SIZES[8].label,
    dims: '12x31',
    rows: 12,
    cols: 31,
    ws2811Config: false,
    defaultMode: 'square',
    status: 'Published',
    grid: createDefaultPattern(12, 31),
    createdAt: '2026-12-01',
    updatedAt: '2026-12-01',
    isSeedFallback: true,
  },
  {
    id: 'solaris-starburst-ring',
    name: 'Solaris Starburst Ring',
    description: 'High-symmetry polar starburst calibrated for 360-degree radial displays.',
    sizeIdx: 10,
    sizeLabel: LED_SIZES[10].label,
    dims: '20x37',
    rows: 20,
    cols: 37,
    ws2811Config: false,
    defaultMode: 'radial',
    status: 'Published',
    grid: createStarburstPattern(20, 37),
    createdAt: '2026-12-01',
    updatedAt: '2026-12-01',
    isSeedFallback: true,
  },
  {
    id: 'cobalt-crown-270',
    name: 'Cobalt Crown 270',
    description: 'Quarter-cutout 270-degree arc sequence with balanced cobalt and crimson rings.',
    sizeIdx: 9,
    sizeLabel: LED_SIZES[9].label,
    dims: '16x31',
    rows: 16,
    cols: 31,
    ws2811Config: false,
    defaultMode: 'arc',
    status: 'Draft',
    grid: createSweepPattern(16, 31, 2),
    createdAt: '2026-12-02',
    updatedAt: '2026-12-02',
    isSeedFallback: true,
  },
  {
    id: 'crimson-horizon-sweep',
    name: 'Crimson Horizon Sweep',
    description: 'Wide-format 24x41 diagonal wave sequence for 4-foot outdoor installations.',
    sizeIdx: 12,
    sizeLabel: LED_SIZES[12].label,
    dims: '24x41',
    rows: 24,
    cols: 41,
    ws2811Config: false,
    defaultMode: 'square',
    status: 'Published',
    grid: createSweepPattern(24, 41, 3),
    createdAt: '2026-12-02',
    updatedAt: '2026-12-02',
    isSeedFallback: true,
  },
  {
    id: 'emerald-lattice-pulse',
    name: 'Emerald Lattice Pulse',
    description: 'Perimeter-framed border matrix combining emerald edges with interior lattice pulses.',
    sizeIdx: 15,
    sizeLabel: LED_SIZES[15].label,
    dims: '26x61',
    rows: 26,
    cols: 61,
    borderConfig: '7x121 Border',
    ws2811Config: false,
    defaultMode: 'square',
    status: 'Published',
    grid: createBorderLatticePattern(26, 61),
    createdAt: '2026-12-02',
    updatedAt: '2026-12-02',
    isSeedFallback: true,
  },
  {
    id: 'polar-vortex-quad',
    name: 'Polar Vortex Quad',
    description: 'Full-scale 6-foot 30x71 border rig sequence tuned for multi-mode projection.',
    sizeIdx: 18,
    sizeLabel: LED_SIZES[18].label,
    dims: '30x71',
    rows: 30,
    cols: 71,
    borderConfig: '7x141 Border',
    ws2811Config: false,
    defaultMode: 'radial',
    status: 'Published',
    grid: createSweepPattern(30, 71, 5),
    createdAt: '2026-12-03',
    updatedAt: '2026-12-03',
    isSeedFallback: true,
  },
];

export const INITIAL_VIDEOS: HardwareVideo[] = [
  {
    id: 'vid-12x31-arc',
    title: 'Mapping 12x31 Square Grids to 3/4 Arc Controllers',
    category: 'RADIAL',
    duration: '03:42',
    description: 'Live bench test showing real-time polar coordinate output on 2-foot panels.',
    sizeLabel: '2 FEET (12x31)',
    variant: 'chevron',
    status: 'Published',
    createdAt: '2026-12-01',
    updatedAt: '2026-12-01',
    isSeedFallback: true,
  },
  {
    id: 'vid-30x71-border',
    title: '6 Feet 30x71 (7x141 Border) Festival Stage Test',
    category: 'BORDER',
    duration: '05:18',
    description: 'High-brightness electric blue and red wave sequences at 100% power.',
    sizeLabel: '6 FEET (30x71)',
    variant: 'border',
    status: 'Published',
    createdAt: '2026-12-01',
    updatedAt: '2026-12-01',
    isSeedFallback: true,
  },
  {
    id: 'vid-ws2811-timing',
    title: '5 Feet 16x41 WS2811 Strip Timing Calibration',
    category: 'WS2811',
    duration: '02:54',
    description: 'Verifying frame rate and color accuracy on WS2811 addressable strings.',
    sizeLabel: '5 FEET (16x41)',
    variant: 'ws2811',
    status: 'Published',
    createdAt: '2026-12-02',
    updatedAt: '2026-12-02',
    isSeedFallback: true,
  },
  {
    id: 'vid-arc-270-demo',
    title: '3/4 Arc 270-Degree Quarter-Cutout Demo',
    category: 'RADIAL',
    duration: '04:10',
    description: 'Comparing Radial 360° and 3/4 Arc 270° projections side by side.',
    sizeLabel: '3 FEET (20x37)',
    variant: 'radial',
    status: 'Published',
    createdAt: '2026-12-02',
    updatedAt: '2026-12-02',
    isSeedFallback: true,
  },
  {
    id: 'vid-border-chase',
    title: '3 Feet 16x37 (5x73 Border) Perimeter Chase',
    category: 'BORDER',
    duration: '03:15',
    description: 'Synchronized border chase with inner chevron green and red waves.',
    sizeLabel: '3 FEET (16x37)',
    variant: 'border',
    status: 'Published',
    createdAt: '2026-12-02',
    updatedAt: '2026-12-02',
    isSeedFallback: true,
  },
  {
    id: 'vid-ws2811-outdoor',
    title: '6 Feet 18x43 WS2811 Outdoor Rig Walkthrough',
    category: 'WS2811',
    duration: '06:05',
    description: 'Full installation overview and power injection checklist.',
    sizeLabel: '6 FEET (18x43)',
    variant: 'ws2811',
    status: 'Published',
    createdAt: '2026-12-03',
    updatedAt: '2026-12-03',
    isSeedFallback: true,
  },
];
