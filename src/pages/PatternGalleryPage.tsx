import { useMemo, useState } from 'react';
import { PatternCanvas } from '../components/PatternCanvas';
import { useStudio } from '../context/StudioContext';
import { LED_SIZES } from '../data/ledProfiles';

export function PatternGalleryPage() {
  const { patterns, navigate, dbLoading } = useStudio();
  const [searchQuery, setSearchQuery] = useState('');
  const [sizeFilter, setSizeFilter] = useState('ALL');

  const publishedPatterns = useMemo(
    () => patterns.filter((p) => p && p.status === 'Published' && Array.isArray(p.grid)),
    [patterns]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publishedPatterns.filter((p) => {
      const matchQ =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sizeLabel.toLowerCase().includes(q) ||
        p.dims.toLowerCase().includes(q) ||
        (p.borderConfig && p.borderConfig.toLowerCase().includes(q)) ||
        (p.ws2811Config && 'ws2811'.includes(q));
      const matchF = sizeFilter === 'ALL' || String(p.sizeIdx) === sizeFilter;
      return matchQ && matchF;
    });
  }, [publishedPatterns, searchQuery, sizeFilter]);

  return (
    <div className="flex flex-col gap-gutter-lg">
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-dark-on-surface">
            Public Pattern Gallery
          </h1>
          <p className="text-body-md text-dark-on-surface-variant">
            Browse published LED pixel patterns in read-only mode across all 19 calibrated hardware dimensions.
          </p>
        </div>
        <span className="font-mono text-label-sm text-dark-secondary px-gutter-sm py-gutter-xs rounded-full bg-dark-surface-container-low border border-dark-outline-variant w-fit">
          {dbLoading ? 'SYNCING LIBRARY...' : `READ-ONLY PUBLIC LIBRARY · ${publishedPatterns.length} PUBLISHED`}
        </span>
      </section>

      {/* Search & Size Filters */}
      <section className="bg-dark-surface-container-low border border-dark-outline-variant rounded-md p-gutter-md grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-end">
        <div className="md:col-span-7">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-dark-on-surface">
              Search patterns
            </span>
            <div className="relative flex items-center">
              <span
                aria-hidden="true"
                className="material-symbols-outlined absolute left-gutter-md text-dark-outline text-title-lg pointer-events-none"
              >
                search
              </span>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by pattern name, dimension (e.g. 12x31), Border, or WS2811..."
                className="w-full rounded bg-dark-surface-container border border-dark-outline-variant pl-10 pr-gutter-md py-gutter-sm text-body-md text-dark-on-surface placeholder:text-dark-outline focus:border-dark-secondary focus:ring-1 focus:ring-dark-secondary focus:outline-none"
              />
            </div>
          </label>
        </div>
        <div className="md:col-span-5">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-dark-on-surface">
              Filter by LED Size
            </span>
            <select
              value={sizeFilter}
              onChange={(e) => setSizeFilter(e.target.value)}
              className="w-full rounded bg-dark-surface-container border border-dark-outline-variant px-gutter-md py-gutter-sm text-body-md text-dark-on-surface focus:border-dark-secondary focus:ring-1 focus:ring-dark-secondary focus:outline-none"
            >
              <option value="ALL">All 19 LED Sizes</option>
              {LED_SIZES.map((sz) => (
                <option key={sz.idx} value={String(sz.idx)}>
                  {sz.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {/* Pattern Card Grid */}
      {filtered.length === 0 ? (
        <section className="bg-dark-surface-container-low border border-dark-outline-variant rounded-md p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
          <span className="material-symbols-outlined text-display-lg text-dark-outline" aria-hidden="true">
            grid_off
          </span>
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-title-lg text-dark-on-surface">
              No matching published patterns
            </h2>
            <p className="text-body-md text-dark-on-surface-variant">
              Adjust your search query or LED size filter to browse published layouts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSizeFilter('ALL');
            }}
            className="px-gutter-md py-gutter-xs rounded bg-dark-surface-container-high border border-dark-outline-variant font-label text-label-md text-dark-secondary hover:border-dark-secondary cursor-pointer"
          >
            Reset Filters
          </button>
        </section>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
          {filtered.map((pattern) => (
            <article
              key={pattern.id}
              className="h-full bg-dark-surface-container-low border border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-md hover:border-dark-outline transition-colors duration-state-change"
            >
              <div className="bg-dark-surface-container-lowest border border-dark-outline-variant rounded p-gutter-sm flex items-center justify-center">
                <PatternCanvas
                  grid={pattern.grid}
                  mode={pattern.defaultMode}
                  width={320}
                  height={140}
                />
              </div>
              <header className="flex flex-col gap-gutter-xs flex-1">
                <div className="flex items-center justify-between gap-gutter-xs">
                  <span className="font-mono text-label-sm text-led-green">
                    {pattern.status.toUpperCase()}
                  </span>
                  <span className="font-mono text-label-sm text-dark-on-surface-variant tabular-nums">
                    {pattern.updatedAt}
                  </span>
                </div>
                <h2 className="font-headline text-title-lg text-dark-on-surface">
                  {pattern.name}
                </h2>
                <p className="font-mono text-body-sm text-dark-on-surface-variant tabular-nums">
                  {pattern.sizeLabel}
                </p>
              </header>
              <footer className="pt-gutter-xs border-t border-dark-outline-variant flex items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-xs flex-wrap">
                  <span className="font-mono text-label-sm text-dark-secondary tabular-nums">
                    {pattern.dims}
                  </span>
                  {pattern.borderConfig && (
                    <span className="font-mono text-label-sm text-led-green">
                      · {pattern.borderConfig}
                    </span>
                  )}
                  {pattern.ws2811Config && (
                    <span className="font-mono text-label-sm text-led-cyan">
                      · WS2811
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => navigate('viewer', { patternId: pattern.id })}
                  className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant font-label text-label-md hover:border-dark-secondary hover:text-dark-secondary whitespace-nowrap shrink-0 cursor-pointer"
                >
                  View Pattern
                </button>
              </footer>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
