import { useMemo, useState } from 'react';
import { PatternCanvas } from '../components/PatternCanvas';
import { useStudio } from '../context/StudioContext';
import { INITIAL_PATTERNS, LED_SIZES } from '../data/ledProfiles';
import { ProjectionMode } from '../types/studio';
import { exportCombinedComparisonPng, exportPatternPng } from '../utils/canvasRenderer';

const PRESETS: Array<{ id: string; label: string; left: ProjectionMode; right: ProjectionMode }> = [
  { id: 'square,radial', label: 'Square + Radial', left: 'square', right: 'radial' },
  { id: 'square,arc', label: 'Square + 3/4 Arc', left: 'square', right: 'arc' },
  { id: 'radial,arc', label: 'Radial + 3/4 Arc', left: 'radial', right: 'arc' },
  { id: 'radial,square', label: 'Radial + Square', left: 'radial', right: 'square' },
  { id: 'arc,square', label: '3/4 Arc + Square', left: 'arc', right: 'square' },
];

export function PublicPatternViewerPage() {
  const { patterns, selectedPatternId, videos, navigate } = useStudio();
  const [leftMode, setLeftMode] = useState<ProjectionMode>('square');
  const [rightMode, setRightMode] = useState<ProjectionMode>('radial');
  const [brightnessPct, setBrightnessPct] = useState<number>(100);
  const [rotationDeg, setRotationDeg] = useState<number>(0);
  const [radialScale, setRadialScale] = useState<number>(1.0);
  const [arcInnerRadiusPct, setArcInnerRadiusPct] = useState<number>(11);

  const pattern =
    patterns.find((p) => p.id === selectedPatternId && p.status === 'Published' && Array.isArray(p.grid)) ||
    patterns.find((p) => p.status === 'Published' && Array.isArray(p.grid)) ||
    INITIAL_PATTERNS[0];

  const profile = LED_SIZES[pattern.sizeIdx];
  const totalPixels = profile ? profile.totalPixels : pattern.rows * pattern.cols;
  const relatedVideos = useMemo(
    () => videos.filter((v) => v.status === 'Published').slice(0, 2),
    [videos]
  );

  const renderOptions = useMemo(
    () => ({
      brightness: brightnessPct / 100,
      rotationDeg,
      radialScale,
      arcInnerRadiusPct: arcInnerRadiusPct / 100,
    }),
    [brightnessPct, rotationDeg, radialScale, arcInnerRadiusPct]
  );

  const slug = pattern.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Read-Only Pattern Header */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md border-b border-dark-outline-variant pb-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <button
            type="button"
            onClick={() => navigate('gallery')}
            className="inline-flex items-center gap-gutter-xs font-label text-label-md text-dark-secondary hover:underline w-fit cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              arrow_back
            </span>
            <span>Back to Pattern Gallery</span>
          </button>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <h1 className="font-headline text-headline-lg text-dark-on-surface">
              {pattern.name}
            </h1>
            <span className="px-gutter-sm py-0.5 rounded-full bg-dark-surface-container border border-led-green/40 font-mono text-label-sm text-led-green">
              READ-ONLY PUBLISHED
            </span>
          </div>
          <p className="text-body-md text-dark-on-surface-variant">
            {pattern.description}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <div className="px-gutter-md py-gutter-xs rounded bg-dark-surface-container-low border border-dark-outline-variant flex flex-col">
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              Hardware Profile · Published {pattern.updatedAt}
            </span>
            <span className="font-mono text-title-md text-dark-secondary tabular-nums">
              {pattern.sizeLabel} ({totalPixels.toLocaleString()} LEDs)
            </span>
          </div>
        </div>
      </section>

      {/* Non-Destructive Public Inspection Controls */}
      <section aria-label="Public View Inspection Controls" className="bg-dark-surface-container-low border border-dark-outline-variant rounded-md p-gutter-md grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between">
            <label htmlFor="viewer-brightness" className="font-label text-label-sm text-dark-on-surface-variant">
              Brightness
            </label>
            <span className="font-mono text-label-sm text-dark-secondary tabular-nums">{brightnessPct}%</span>
          </div>
          <input
            id="viewer-brightness"
            type="range"
            min={30}
            max={100}
            value={brightnessPct}
            onChange={(e) => setBrightnessPct(Number(e.target.value))}
            className="w-full accent-dark-secondary cursor-pointer"
          />
        </div>
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between">
            <label htmlFor="viewer-rotation" className="font-label text-label-sm text-dark-on-surface-variant">
              Radial / Arc Rotation
            </label>
            <span className="font-mono text-label-sm text-dark-secondary tabular-nums">{rotationDeg}°</span>
          </div>
          <input
            id="viewer-rotation"
            type="range"
            min={0}
            max={360}
            step={15}
            value={rotationDeg}
            onChange={(e) => setRotationDeg(Number(e.target.value))}
            className="w-full accent-dark-secondary cursor-pointer"
          />
        </div>
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between">
            <label htmlFor="viewer-scale" className="font-label text-label-sm text-dark-on-surface-variant">
              Radial / Arc Size
            </label>
            <span className="font-mono text-label-sm text-dark-secondary tabular-nums">{Math.round(radialScale * 100)}%</span>
          </div>
          <input
            id="viewer-scale"
            type="range"
            min={65}
            max={120}
            step={5}
            value={Math.round(radialScale * 100)}
            onChange={(e) => setRadialScale(Number(e.target.value) / 100)}
            className="w-full accent-dark-secondary cursor-pointer"
          />
        </div>
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between">
            <label htmlFor="viewer-radius" className="font-label text-label-sm text-dark-on-surface-variant">
              3/4 Arc Inner Radius
            </label>
            <span className="font-mono text-label-sm text-dark-secondary tabular-nums">{arcInnerRadiusPct}%</span>
          </div>
          <input
            id="viewer-radius"
            type="range"
            min={6}
            max={24}
            step={1}
            value={arcInnerRadiusPct}
            onChange={(e) => setArcInnerRadiusPct(Number(e.target.value))}
            className="w-full accent-dark-secondary cursor-pointer"
          />
        </div>
      </section>

      {/* All Three Previews (Square, Radial, 3/4 Arc) */}
      <section aria-label="Pattern Projection Modes" className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-md items-stretch">
        <div className="bg-dark-surface-container-low border border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-xs">
            <span className="font-headline text-title-md text-led-orange">SQUARE PREVIEW</span>
            <div className="flex items-center gap-gutter-xs">
              <span className="font-mono text-label-sm text-dark-on-surface-variant tabular-nums">
                {pattern.dims}
              </span>
              <button
                type="button"
                onClick={() => exportPatternPng(pattern.grid, 'square', `${slug}-square.png`, renderOptions)}
                className="inline-flex items-center gap-1 px-gutter-xs py-0.5 rounded-sm bg-dark-surface-container border border-dark-outline-variant font-mono text-label-sm text-dark-on-surface-variant hover:text-dark-secondary hover:border-dark-secondary cursor-pointer"
              >
                <span className="material-symbols-outlined text-body-sm" aria-hidden="true">download</span>
                <span>PNG</span>
              </button>
            </div>
          </div>
          <div className="bg-dark-surface-container-lowest border border-dark-outline-variant rounded p-gutter-sm flex-1 flex items-center justify-center">
            <PatternCanvas grid={pattern.grid} mode="square" width={340} height={220} className="max-w-full h-auto" options={renderOptions} />
          </div>
        </div>

        <div className="bg-dark-surface-container-low border border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-xs">
            <span className="font-headline text-title-md text-led-cyan">RADIAL PREVIEW</span>
            <div className="flex items-center gap-gutter-xs">
              <span className="font-mono text-label-sm text-dark-on-surface-variant tabular-nums">
                360° RING
              </span>
              <button
                type="button"
                onClick={() => exportPatternPng(pattern.grid, 'radial', `${slug}-radial.png`, renderOptions)}
                className="inline-flex items-center gap-1 px-gutter-xs py-0.5 rounded-sm bg-dark-surface-container border border-dark-outline-variant font-mono text-label-sm text-dark-on-surface-variant hover:text-dark-secondary hover:border-dark-secondary cursor-pointer"
              >
                <span className="material-symbols-outlined text-body-sm" aria-hidden="true">download</span>
                <span>PNG</span>
              </button>
            </div>
          </div>
          <div className="bg-dark-surface-container-lowest border border-dark-outline-variant rounded p-gutter-sm flex-1 flex items-center justify-center">
            <PatternCanvas grid={pattern.grid} mode="radial" width={340} height={220} className="max-w-full h-auto" options={renderOptions} />
          </div>
        </div>

        <div className="bg-dark-surface-container-low border border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-xs">
            <span className="font-headline text-title-md text-led-purple">3/4 ARC PREVIEW</span>
            <div className="flex items-center gap-gutter-xs">
              <span className="font-mono text-label-sm text-dark-on-surface-variant tabular-nums">
                270° ARC
              </span>
              <button
                type="button"
                onClick={() => exportPatternPng(pattern.grid, 'arc', `${slug}-arc.png`, renderOptions)}
                className="inline-flex items-center gap-1 px-gutter-xs py-0.5 rounded-sm bg-dark-surface-container border border-dark-outline-variant font-mono text-label-sm text-dark-on-surface-variant hover:text-dark-secondary hover:border-dark-secondary cursor-pointer"
              >
                <span className="material-symbols-outlined text-body-sm" aria-hidden="true">download</span>
                <span>PNG</span>
              </button>
            </div>
          </div>
          <div className="bg-dark-surface-container-lowest border border-dark-outline-variant rounded p-gutter-sm flex-1 flex items-center justify-center">
            <PatternCanvas grid={pattern.grid} mode="arc" width={340} height={220} className="max-w-full h-auto" options={renderOptions} />
          </div>
        </div>
      </section>

      {/* Read-Only Side-by-Side Comparison */}
      <section aria-label="Side-by-Side Comparison" className="bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-dark-outline-variant pb-gutter-sm">
          <h2 className="font-headline text-headline-md text-dark-on-surface">
            Side-by-Side Comparison
          </h2>
          <div className="flex flex-wrap items-center gap-gutter-xs">
            {PRESETS.map((pair) => {
              const active = leftMode === pair.left && rightMode === pair.right;
              return (
                <button
                  key={pair.id}
                  type="button"
                  onClick={() => {
                    setLeftMode(pair.left);
                    setRightMode(pair.right);
                  }}
                  className={
                    active
                      ? 'px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container border border-dark-secondary font-label text-label-sm text-dark-secondary whitespace-nowrap shrink-0 cursor-pointer'
                      : 'px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container border border-dark-outline-variant font-label text-label-sm text-dark-on-surface-variant hover:text-dark-on-surface whitespace-nowrap shrink-0 cursor-pointer'
                  }
                >
                  {pair.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() =>
                exportCombinedComparisonPng(
                  pattern.grid,
                  leftMode,
                  rightMode,
                  pattern.name,
                  pattern.sizeLabel,
                  `${slug}-${leftMode}-vs-${rightMode}.png`,
                  renderOptions
                )
              }
              className="inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded-sm bg-dark-primary text-dark-on-primary font-label text-label-sm hover:bg-dark-secondary whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">download</span>
              <span>Download Both Previews (PNG)</span>
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
          <div className="bg-dark-surface-container-lowest border border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
              <span className="font-headline text-title-md text-dark-on-surface">
                LEFT PREVIEW · {leftMode === 'arc' ? '3/4 ARC' : leftMode.toUpperCase()}
              </span>
              <div className="flex items-center gap-gutter-xs">
                {(['square', 'radial', 'arc'] as ProjectionMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setLeftMode(m)}
                    className={`px-gutter-xs py-0.5 rounded-sm bg-dark-surface-container border font-label text-label-sm cursor-pointer ${
                      leftMode === m
                        ? 'border-dark-secondary text-dark-secondary'
                        : 'border-dark-outline-variant text-dark-on-surface-variant'
                    }`}
                  >
                    {m === 'arc' ? '3/4 Arc' : m[0].toUpperCase() + m.slice(1)}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => exportPatternPng(pattern.grid, leftMode, `${slug}-left-${leftMode}.png`, renderOptions)}
                  className="px-gutter-xs py-0.5 rounded-sm bg-dark-surface-container border border-dark-outline-variant font-mono text-label-sm text-dark-on-surface-variant hover:text-dark-secondary cursor-pointer"
                >
                  PNG
                </button>
              </div>
            </div>
            <PatternCanvas grid={pattern.grid} mode={leftMode} width={460} height={300} options={renderOptions} />
          </div>
          <div className="bg-dark-surface-container-lowest border border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
              <span className="font-headline text-title-md text-dark-on-surface">
                RIGHT PREVIEW · {rightMode === 'arc' ? '3/4 ARC' : rightMode.toUpperCase()}
              </span>
              <div className="flex items-center gap-gutter-xs">
                {(['square', 'radial', 'arc'] as ProjectionMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setRightMode(m)}
                    className={`px-gutter-xs py-0.5 rounded-sm bg-dark-surface-container border font-label text-label-sm cursor-pointer ${
                      rightMode === m
                        ? 'border-dark-secondary text-dark-secondary'
                        : 'border-dark-outline-variant text-dark-on-surface-variant'
                    }`}
                  >
                    {m === 'arc' ? '3/4 Arc' : m[0].toUpperCase() + m.slice(1)}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => exportPatternPng(pattern.grid, rightMode, `${slug}-right-${rightMode}.png`, renderOptions)}
                  className="px-gutter-xs py-0.5 rounded-sm bg-dark-surface-container border border-dark-outline-variant font-mono text-label-sm text-dark-on-surface-variant hover:text-dark-secondary cursor-pointer"
                >
                  PNG
                </button>
              </div>
            </div>
            <PatternCanvas grid={pattern.grid} mode={rightMode} width={460} height={300} options={renderOptions} />
          </div>
        </div>
      </section>

      {/* Published Videos for This Pattern */}
      {relatedVideos.length > 0 && (
        <section className="flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-md text-dark-on-surface">
            Published Hardware Videos
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            {relatedVideos.map((vid) => (
              <article key={vid.id} className="bg-dark-surface-container-low border border-dark-outline-variant rounded-md p-gutter-md flex items-center gap-gutter-md">
                <button
                  type="button"
                  onClick={() => navigate('videos', { videoId: vid.id })}
                  aria-label={`Play ${vid.title}`}
                  className="w-24 h-16 rounded bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center shrink-0 hover:border-dark-secondary cursor-pointer"
                >
                  <span className="material-symbols-outlined text-headline-md text-dark-secondary" aria-hidden="true">
                    play_arrow
                  </span>
                </button>
                <div className="flex flex-col gap-gutter-xs">
                  <h3 className="font-headline text-title-md text-dark-on-surface">
                    {vid.title}
                  </h3>
                  <span className="font-mono text-label-sm text-dark-on-surface-variant tabular-nums">
                    {vid.duration} · {vid.sizeLabel}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
