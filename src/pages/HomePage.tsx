import { useMemo } from 'react';
import { PatternCanvas } from '../components/PatternCanvas';
import { useStudio } from '../context/StudioContext';
import { createDefaultPattern, INITIAL_PATTERNS, LED_SIZES } from '../data/ledProfiles';

const SUMMARY_SIZE_INDICES = [0, 3, 8, 12, 18];

export function HomePage() {
  const { patterns, videos, navigate } = useStudio();

  const publishedPatterns = useMemo(
    () => patterns.filter((p) => p && p.status === 'Published' && Array.isArray(p.grid)),
    [patterns]
  );

  const heroPattern = publishedPatterns[0] || patterns.find((p) => Array.isArray(p?.grid)) || INITIAL_PATTERNS[0];
  const heroGrid = heroPattern?.grid ?? createDefaultPattern(12, 31);

  const featuredPatterns = useMemo(() => {
    const preferredIds = [
      'aurora-chevron-wave',
      'solaris-starburst-ring',
      'emerald-lattice-pulse',
    ];
    const picked = preferredIds
      .map((id) => publishedPatterns.find((p) => p.id === id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p && Array.isArray(p.grid)));
    for (const p of publishedPatterns) {
      if (picked.length >= 3) break;
      if (!picked.some((item) => item.id === p.id)) picked.push(p);
    }
    return picked.slice(0, 3);
  }, [publishedPatterns]);

  const latestVideos = videos.slice(0, 2);

  return (
    <>
      {/* Hero Section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
        <div className="lg:col-span-6 flex flex-col gap-gutter-md">
          <span className="inline-flex w-fit items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-dark-surface-container-low border border-dark-outline-variant font-mono text-label-sm text-dark-secondary">
            19 LED MATRIX PROFILES · WS2811 &amp; BORDER READY
          </span>
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-dark-on-surface text-balance">
            LED Pixel Pattern Studio
          </h1>
          <p className="text-body-lg text-dark-on-surface-variant max-w-prose text-pretty">
            Program, preview, and compare custom LED pixel patterns across 19 calibrated hardware dimensions. Inspect Square grids, Radial rings, and 3/4 Arc projections side by side before deploying to controllers.
          </p>
          <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-xs">
            <button
              type="button"
              onClick={() => navigate('designer', { sizeIdx: 8, editPatternId: null })}
              className="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded bg-dark-primary text-dark-on-primary font-label text-label-lg hover:bg-dark-secondary transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                tune
              </span>
              <span>Open Designer</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('gallery')}
              className="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant font-label text-label-lg hover:border-dark-secondary hover:text-dark-secondary transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                grid_view
              </span>
              <span>Explore Patterns</span>
            </button>
          </div>
        </div>

        {/* Hero LED Pixel Artwork (Square + Radial/Arc Live Preview) */}
        <div className="lg:col-span-6 bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between border-b border-dark-outline-variant pb-gutter-xs gap-gutter-sm">
            <span className="font-mono text-label-md text-led-green tabular-nums">
              LIVE STUDIO PREVIEW · 2 FEET (12x31)
            </span>
            <span className="font-mono text-label-sm text-dark-secondary shrink-0">
              SQUARE + 3/4 ARC
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md items-center">
            <div className="bg-dark-surface-container-lowest border border-dark-outline-variant rounded p-gutter-sm flex items-center justify-center">
              <PatternCanvas
                grid={heroGrid}
                mode="square"
                width={280}
                height={170}
              />
            </div>
            <div className="bg-dark-surface-container-lowest border border-dark-outline-variant rounded p-gutter-sm flex items-center justify-center">
              <PatternCanvas
                grid={heroGrid}
                mode="arc"
                width={220}
                height={170}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Featured LED Patterns */}
      <section className="flex flex-col gap-gutter-lg">
        <div className="flex items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-lg text-dark-on-surface">
              Featured LED Patterns
            </h2>
            <p className="text-body-md text-dark-on-surface-variant">
              Curated matrix compositions calibrated for multi-mode projection.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('gallery')}
            className="font-label text-label-lg text-dark-secondary hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            View All Patterns
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
          {featuredPatterns.map((pattern) => {
            const profile = LED_SIZES[pattern.sizeIdx];
            const modeTag =
              pattern.defaultMode === 'radial'
                ? 'RADIAL / 3/4 ARC'
                : pattern.sizeIdx === 15
                  ? 'ALL 3 MODES'
                  : 'SQUARE / RADIAL';
            const modeColor =
              pattern.defaultMode === 'radial'
                ? 'text-led-cyan'
                : pattern.sizeIdx === 15
                  ? 'text-led-purple'
                  : 'text-dark-secondary';

            return (
              <article
                key={pattern.id}
                className="h-full bg-dark-surface-container-low border border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-md"
              >
                <div className="bg-dark-surface-container-lowest border border-dark-outline-variant rounded p-gutter-sm flex items-center justify-center">
                  <PatternCanvas
                    grid={pattern.grid}
                    mode={pattern.defaultMode}
                    width={320}
                    height={140}
                  />
                </div>
                <div className="flex flex-col gap-gutter-xs flex-1">
                  <h3 className="font-headline text-title-lg text-dark-on-surface">
                    {pattern.name}
                  </h3>
                  <p className="font-mono text-body-sm text-dark-on-surface-variant tabular-nums">
                    {pattern.sizeLabel} · {profile ? `${profile.totalPixels} LEDs` : `${pattern.rows * pattern.cols} LEDs`}
                  </p>
                </div>
                <footer className="pt-gutter-xs border-t border-dark-outline-variant flex items-center justify-between gap-gutter-sm">
                  <span className={`font-mono text-label-sm ${modeColor}`}>
                    {modeTag}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('viewer', { patternId: pattern.id })}
                    className="px-gutter-md py-gutter-xs rounded bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant font-label text-label-md hover:border-dark-secondary hover:text-dark-secondary whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    View Pattern
                  </button>
                </footer>
              </article>
            );
          })}
        </div>
      </section>

      {/* Available LED Sizes Summary */}
      <section className="bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-dark-on-surface">
              Available LED Sizes
            </h2>
            <p className="text-body-md text-dark-on-surface-variant">
              From compact 6-inch (5x15) panels up to 6-foot (30x71) border-framed installations.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('sizes')}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-dark-surface-container-high border border-dark-outline-variant font-label text-label-md text-dark-on-surface hover:border-dark-secondary hover:text-dark-secondary whitespace-nowrap shrink-0 cursor-pointer"
          >
            Inspect All 19 Sizes
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-gutter-sm">
          {SUMMARY_SIZE_INDICES.map((idx) => {
            const sz = LED_SIZES[idx];
            const highlighted = idx === 8;
            return (
              <button
                key={sz.idx}
                type="button"
                onClick={() => navigate('designer', { sizeIdx: sz.idx, editPatternId: null })}
                className={
                  highlighted
                    ? 'p-gutter-sm rounded bg-dark-surface-container border border-dark-secondary font-mono text-label-sm text-dark-secondary text-left truncate cursor-pointer'
                    : 'p-gutter-sm rounded bg-dark-surface-container border border-dark-outline-variant font-mono text-label-sm text-dark-on-surface hover:border-dark-secondary text-left truncate cursor-pointer'
                }
                title={`Open ${sz.label} in Pixel Designer`}
              >
                {sz.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Latest Videos */}
      <section className="flex flex-col gap-gutter-lg">
        <div className="flex items-center justify-between gap-gutter-md">
          <h2 className="font-headline text-headline-lg text-dark-on-surface">
            Latest Hardware Demos
          </h2>
          <button
            type="button"
            onClick={() => navigate('videos')}
            className="font-label text-label-lg text-dark-secondary hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open Video Gallery
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
          {latestVideos.map((video) => (
            <article
              key={video.id}
              onClick={() => navigate('videos', { videoId: video.id })}
              className="bg-dark-surface-container-low border border-dark-outline-variant rounded-md p-gutter-md flex items-center gap-gutter-md hover:border-dark-secondary transition-colors duration-state-change cursor-pointer"
            >
              <div className="w-32 h-20 rounded bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-headline-lg text-dark-secondary" aria-hidden="true">
                  play_circle
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-mono text-label-sm text-led-cyan">
                  {video.category} · {video.sizeLabel}
                </span>
                <h3 className="font-headline text-title-md text-dark-on-surface">
                  {video.title}
                </h3>
                <p className="text-body-sm text-dark-on-surface-variant">
                  {video.description}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
