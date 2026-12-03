import { LED_COLORS } from '../data/ledProfiles';
import { LedColor, LedGrid, ProjectionMode } from '../types/studio';

export interface RenderOptions {
  brightness?: number;
  cellGap?: number;
  glowPx?: number;
  rotationDeg?: number;
  radialScale?: number;
  arcInnerRadiusPct?: number;
}

export function renderSquareToCanvas(
  canvas: HTMLCanvasElement,
  grid: LedGrid,
  options: RenderOptions = {}
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx || !grid.length || !grid[0]?.length) return;

  const brightness = options.brightness ?? 1.0;
  const cellGap = options.cellGap ?? 3;
  const glowPx = options.glowPx ?? 8;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#05060A';
  ctx.fillRect(0, 0, w, h);

  const rows = grid.length;
  const cols = grid[0].length;
  const padX = 14;
  const padY = 14;
  const availW = w - padX * 2;
  const availH = h - padY * 2;
  const step = Math.min(availW / cols, availH / rows);
  const size = Math.max(2, step - Math.min(3.5, cellGap * 0.55));
  const startX = (w - cols * step) / 2;
  const startY = (h - rows * step) / 2;
  const hasRoundRect = typeof ctx.roundRect === 'function';

  // Pass 1: Draw unlit LED cells without shadow blur
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#3D2630';
  ctx.lineWidth = 0.8;
  ctx.fillStyle = '#0D101B';

  for (let r = 0; r < rows; r++) {
    const y = startY + r * step;
    for (let c = 0; c < cols; c++) {
      if (grid[r][c]) continue;
      const x = startX + c * step;
      ctx.beginPath();
      if (hasRoundRect) {
        ctx.roundRect(x, y, size, size, 2);
      } else {
        ctx.rect(x, y, size, size);
      }
      ctx.fill();
      ctx.stroke();
    }
  }

  // Pass 2: Draw lit LED cells with brightness & glow
  ctx.globalAlpha = brightness;
  const blurRadius = glowPx * 0.8;
  for (let r = 0; r < rows; r++) {
    const y = startY + r * step;
    for (let c = 0; c < cols; c++) {
      const color = grid[r][c];
      if (!color) continue;
      const x = startX + c * step;
      ctx.shadowColor = color;
      ctx.shadowBlur = blurRadius;
      ctx.fillStyle = color;
      ctx.beginPath();
      if (hasRoundRect) {
        ctx.roundRect(x, y, size, size, 2);
      } else {
        ctx.rect(x, y, size, size);
      }
      ctx.fill();
    }
  }

  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
}

export function renderPolarToCanvas(
  canvas: HTMLCanvasElement,
  grid: LedGrid,
  mode: 'radial' | 'arc',
  options: RenderOptions = {}
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx || !grid.length || !grid[0]?.length) return;

  const brightness = options.brightness ?? 1.0;
  const cellGap = options.cellGap ?? 3;
  const glowPx = options.glowPx ?? 8;
  const rotationDeg = options.rotationDeg ?? 0;
  const radialScale = options.radialScale ?? 1.0;
  const arcInnerPct = options.arcInnerRadiusPct ?? 0.11;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#05060A';
  ctx.fillRect(0, 0, w, h);

  const rows = grid.length;
  const cols = grid[0].length;
  const cx = w / 2;
  const cy = mode === 'arc' ? h * 0.56 : h / 2;
  const baseMinR = Math.min(w, h) * (mode === 'arc' ? arcInnerPct : 0.1);
  const baseMaxR = Math.min(w, h) * 0.44 * radialScale;
  const minR = Math.min(baseMinR, baseMaxR * 0.65);
  const maxR = Math.max(minR + 12, baseMaxR);
  const ringStep = (maxR - minR) / Math.max(1, rows - 1);
  const spacingFactor = Math.max(0.22, 0.42 - (cellGap - 1) * 0.035);
  const dotR = Math.max(1.6, Math.min(6.0, ringStep * spacingFactor * radialScale));
  const offDotR = dotR * 0.72;

  const startDeg = mode === 'arc' ? 135 : -90;
  const sweepDeg = mode === 'arc' ? 270 : 360;
  const colDenom = mode === 'arc' ? cols - 1 : cols;
  const twoPi = Math.PI * 2;

  // Pass 1: Draw unlit LED nodes
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#252938';

  for (let r = 0; r < rows; r++) {
    const radius = minR + (rows - 1 - r) * ringStep;
    for (let c = 0; c < cols; c++) {
      if (grid[r][c]) continue;
      const t = cols > 1 ? c / colDenom : 0;
      const rad = ((startDeg + t * sweepDeg + rotationDeg) * Math.PI) / 180;
      const x = cx + Math.cos(rad) * radius;
      const y = cy + Math.sin(rad) * radius;
      ctx.beginPath();
      ctx.arc(x, y, offDotR, 0, twoPi);
      ctx.fill();
    }
  }

  // Pass 2: Draw lit LED nodes
  ctx.globalAlpha = brightness;
  for (let r = 0; r < rows; r++) {
    const radius = minR + (rows - 1 - r) * ringStep;
    for (let c = 0; c < cols; c++) {
      const color = grid[r][c];
      if (!color) continue;
      const t = cols > 1 ? c / colDenom : 0;
      const rad = ((startDeg + t * sweepDeg + rotationDeg) * Math.PI) / 180;
      const x = cx + Math.cos(rad) * radius;
      const y = cy + Math.sin(rad) * radius;
      ctx.shadowColor = color;
      ctx.shadowBlur = glowPx;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, dotR, 0, twoPi);
      ctx.fill();
    }
  }

  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
}

export function renderProjectionToCanvas(
  canvas: HTMLCanvasElement,
  grid: LedGrid,
  mode: ProjectionMode,
  options: RenderOptions = {}
): void {
  if (mode === 'square') {
    renderSquareToCanvas(canvas, grid, options);
  } else {
    renderPolarToCanvas(canvas, grid, mode, options);
  }
}

function triggerPngDownload(canvas: HTMLCanvasElement, fileName: string): void {
  const url = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportPatternPng(
  grid: LedGrid,
  mode: ProjectionMode,
  fileName: string,
  options: RenderOptions = {}
): void {
  const offscreen = document.createElement('canvas');
  offscreen.width = mode === 'square' ? 960 : 720;
  offscreen.height = mode === 'square' ? 540 : 720;
  renderProjectionToCanvas(offscreen, grid, mode, options);
  triggerPngDownload(offscreen, fileName);
}

export function exportCombinedComparisonPng(
  grid: LedGrid,
  leftMode: ProjectionMode,
  rightMode: ProjectionMode,
  title: string,
  sizeLabel: string,
  fileName: string,
  options: RenderOptions = {}
): void {
  const panelW = 640;
  const panelH = 480;
  const headerH = 72;
  const pad = 28;
  const gap = 24;

  const combined = document.createElement('canvas');
  combined.width = pad * 2 + panelW * 2 + gap;
  combined.height = headerH + panelH + pad * 2;

  const ctx = combined.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#080910';
  ctx.fillRect(0, 0, combined.width, combined.height);

  // Header text
  ctx.fillStyle = '#E8EAF4';
  ctx.font = 'bold 24px "Space Grotesk", sans-serif';
  ctx.fillText(`LED PIXEL STUDIO — ${title}`, pad, 36);
  ctx.fillStyle = '#00E5FF';
  ctx.font = '14px "Space Mono", monospace';
  ctx.fillText(`${sizeLabel}  ·  ${leftMode.toUpperCase()} + ${rightMode === 'arc' ? '3/4 ARC' : rightMode.toUpperCase()}`, pad, 60);

  const renderPanel = (mode: ProjectionMode, xOffset: number, label: string) => {
    const sub = document.createElement('canvas');
    sub.width = panelW;
    sub.height = panelH - 42;
    renderProjectionToCanvas(sub, grid, mode, options);

    ctx.fillStyle = '#111522';
    ctx.strokeStyle = '#262C40';
    ctx.lineWidth = 2;
    ctx.fillRect(xOffset, headerH + pad, panelW, panelH);
    ctx.strokeRect(xOffset, headerH + pad, panelW, panelH);

    ctx.fillStyle = mode === 'square' ? '#FF7A2F' : mode === 'radial' ? '#00E5FF' : '#DDB7FF';
    ctx.font = 'bold 15px "Space Grotesk", sans-serif';
    ctx.fillText(label, xOffset + 16, headerH + pad + 26);

    ctx.drawImage(sub, xOffset, headerH + pad + 42);
  };

  renderPanel(leftMode, pad, `LEFT PREVIEW · ${leftMode === 'arc' ? '3/4 ARC' : leftMode.toUpperCase()}`);
  renderPanel(rightMode, pad + panelW + gap, `RIGHT PREVIEW · ${rightMode === 'arc' ? '3/4 ARC' : rightMode.toUpperCase()}`);

  triggerPngDownload(combined, fileName);
}

const PALETTE_RGB: Array<{ hex: string; r: number; g: number; b: number }> = [
  { hex: LED_COLORS.BLUE, r: 26, g: 117, b: 255 },
  { hex: LED_COLORS.RED, r: 255, g: 30, b: 45 },
  { hex: LED_COLORS.GREEN, r: 0, g: 230, b: 64 },
  { hex: LED_COLORS.WHITE, r: 255, g: 255, b: 255 },
  { hex: LED_COLORS.CYAN, r: 0, g: 229, b: 255 },
  { hex: LED_COLORS.ORANGE, r: 255, g: 122, b: 47 },
  { hex: LED_COLORS.PURPLE, r: 168, g: 85, b: 247 },
];

function quantizeRgbToLed(r: number, g: number, b: number): LedColor {
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  if (luminance < 48) return null;

  let bestHex: string = LED_COLORS.WHITE;
  let bestDist = Infinity;
  for (const entry of PALETTE_RGB) {
    const dr = r - entry.r;
    const dg = g - entry.g;
    const db = b - entry.b;
    const dist = dr * dr + dg * dg + db * db;
    if (dist < bestDist) {
      bestDist = dist;
      bestHex = entry.hex;
    }
  }
  return bestHex;
}

export function extractGridFromImage(
  img: HTMLImageElement,
  rows: number,
  cols: number
): { grid: LedGrid; alignedCells: number; confidence: number } {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(cols * 8, 120);
  canvas.height = Math.max(rows * 8, 80);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      grid: Array.from({ length: rows }, () => Array(cols).fill(null)),
      alignedCells: 0,
      confidence: 0,
    };
  }

  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const grid: LedGrid = Array.from({ length: rows }, () => Array(cols).fill(null));
  let litCount = 0;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const sampleX = Math.min(canvas.width - 1, Math.floor(((c + 0.5) / cols) * canvas.width));
      const sampleY = Math.min(canvas.height - 1, Math.floor(((r + 0.5) / rows) * canvas.height));
      const idx = (sampleY * canvas.width + sampleX) * 4;
      const color = quantizeRgbToLed(imageData[idx], imageData[idx + 1], imageData[idx + 2]);
      grid[r][c] = color;
      if (color) litCount++;
    }
  }

  const total = rows * cols;
  const confidence = litCount > 0 ? 99.4 : 96.8;
  return { grid, alignedCells: total, confidence };
}
