import { useEffect, useMemo, useRef, useState } from 'react';
import { useStudio } from '../context/StudioContext';
import { createDefaultPattern, LED_COLORS } from '../data/ledProfiles';
import { VideoCategory } from '../types/studio';
import { renderPolarToCanvas, renderSquareToCanvas } from '../utils/canvasRenderer';

const CATEGORIES: Array<{ id: 'ALL' | VideoCategory; label: string }> = [
  { id: 'ALL', label: 'All Videos' },
  { id: 'WS2811', label: 'WS2811' },
  { id: 'RADIAL', label: 'Radial / Arc' },
  { id: 'BORDER', label: 'Border Panels' },
];

export function VideoGalleryPage() {
  const { videos, selectedVideoId, isAdmin, dbLoading } = useStudio();
  const [activeCategory, setActiveCategory] = useState<'ALL' | VideoCategory>('ALL');

  const visibleVideos = useMemo(
    () => videos.filter((v) => isAdmin || v.status === 'Published'),
    [videos, isAdmin]
  );

  const [currentVideoId, setCurrentVideoId] = useState<string>(
    selectedVideoId || visibleVideos[0]?.id || ''
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [tick, setTick] = useState(0);
  const playerCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const playerContainerRef = useRef<HTMLDivElement | null>(null);
  const videoElementRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (selectedVideoId && visibleVideos.some((v) => v.id === selectedVideoId)) {
      setCurrentVideoId(selectedVideoId);
      setIsPlaying(false);
    }
  }, [selectedVideoId, visibleVideos]);

  const currentVideo = useMemo(
    () => visibleVideos.find((v) => v.id === currentVideoId) || visibleVideos[0],
    [visibleVideos, currentVideoId]
  );

  const filteredVideos = useMemo(
    () => visibleVideos.filter((v) => activeCategory === 'ALL' || v.category === activeCategory),
    [visibleVideos, activeCategory]
  );

  const hasNativeMp4 = Boolean(currentVideo?.videoUrl);

  useEffect(() => {
    if (!isPlaying || hasNativeMp4) return;
    const id = window.setInterval(() => {
      setTick((t) => (t + 1) % 360);
    }, 90);
    return () => window.clearInterval(id);
  }, [isPlaying, hasNativeMp4]);

  useEffect(() => {
    const canvas = playerCanvasRef.current;
    if (!canvas || !currentVideo || hasNativeMp4) return;
    const baseGrid = createDefaultPattern(12, 31);
    const shifted = baseGrid.map((row, r) =>
      row.map((cell, c) => {
        if (currentVideo.variant === 'border' && (r === 0 || r === 11 || c === 0 || c === 30)) {
          return (c + r + Math.floor(tick / 4)) % 3 === 0 ? LED_COLORS.GREEN : LED_COLORS.BLUE;
        }
        const shiftedCol = (c + Math.floor(tick / 5)) % 31;
        return baseGrid[r][shiftedCol] ?? cell;
      })
    );

    if (currentVideo.category === 'RADIAL') {
      renderPolarToCanvas(canvas, shifted, 'arc', {
        rotationDeg: tick,
        glowPx: 10,
      });
    } else {
      renderSquareToCanvas(canvas, shifted, {
        glowPx: 10,
        cellGap: 3,
      });
    }
  }, [currentVideo, tick, hasNativeMp4]);

  const handleTogglePlay = () => {
    if (hasNativeMp4 && videoElementRef.current) {
      if (videoElementRef.current.paused) {
        videoElementRef.current.play().catch(() => {});
        setIsPlaying(true);
      } else {
        videoElementRef.current.pause();
        setIsPlaying(false);
      }
      return;
    }
    setIsPlaying((p) => !p);
  };

  const handleToggleFullscreen = () => {
    const el = hasNativeMp4 ? videoElementRef.current : playerContainerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-dark-on-surface">
            LED Hardware Video Gallery
          </h1>
          <p className="text-body-md text-dark-on-surface-variant">
            Watch verified controller output, WS2811 bench tests, and multi-mode LED installations in read-only playback mode.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-xs">
          {CATEGORIES.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={
                  active
                    ? 'px-gutter-sm py-gutter-xs rounded-sm bg-dark-primary text-dark-on-primary font-label text-label-sm whitespace-nowrap shrink-0 cursor-pointer'
                    : 'px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface-variant font-label text-label-sm hover:text-dark-on-surface whitespace-nowrap shrink-0 cursor-pointer'
                }
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </section>

      {dbLoading && visibleVideos.length === 0 && (
        <section className="bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-gutter-xl text-center font-mono text-label-md text-dark-secondary">
          Loading published hardware videos...
        </section>
      )}

      {/* Featured Responsive Video Player */}
      {currentVideo && (
        <section className="bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-gutter-md grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-center">
          <div
            ref={playerContainerRef}
            className="lg:col-span-8 bg-dark-surface-container-lowest border border-dark-outline-variant rounded-md aspect-video relative overflow-hidden flex flex-col items-center justify-center"
          >
            {hasNativeMp4 ? (
              <video
                ref={videoElementRef}
                key={currentVideo.videoUrl}
                src={currentVideo.videoUrl}
                poster={currentVideo.thumbnailUrl}
                controls
                playsInline
                preload="metadata"
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                className="w-full h-full object-contain bg-black"
              />
            ) : (
              <>
                <canvas
                  ref={playerCanvasRef}
                  width={640}
                  height={360}
                  className={`w-full h-full object-contain rounded transition-opacity duration-200 p-gutter-md ${
                    isPlaying ? 'opacity-100' : 'opacity-40'
                  }`}
                />
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-gutter-sm p-gutter-lg pointer-events-none">
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    aria-label={isPlaying ? 'Pause featured video' : 'Play featured video'}
                    className="pointer-events-auto w-16 h-16 rounded-full bg-dark-primary text-dark-on-primary flex items-center justify-center hover:bg-dark-secondary transition-colors duration-state-change shadow-lg cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-headline-lg" aria-hidden="true">
                      {isPlaying ? 'pause' : 'play_arrow'}
                    </span>
                  </button>
                  {!isPlaying && (
                    <>
                      <span className="font-headline text-title-lg text-dark-on-surface text-center drop-shadow">
                        {currentVideo.title}
                      </span>
                      <span className="font-mono text-label-sm text-dark-secondary tabular-nums">
                        {currentVideo.duration} · {currentVideo.category} · {currentVideo.sizeLabel}
                      </span>
                    </>
                  )}
                </div>
                {isPlaying && (
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-gutter-sm bg-dark-surface/90 border border-dark-outline-variant rounded px-gutter-sm py-gutter-xs">
                    <span className="font-mono text-label-sm text-led-green tabular-nums">
                      PLAYING HARDWARE FEED · {currentVideo.sizeLabel}
                    </span>
                    <span className="font-mono text-label-sm text-dark-on-surface-variant tabular-nums">
                      {currentVideo.duration}
                    </span>
                  </div>
                )}
              </>
            )}
          </div>
          <div className="lg:col-span-4 flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-xs">
              <span className="font-mono text-label-sm text-led-cyan">
                {currentVideo.category} · {currentVideo.sizeLabel}
              </span>
              {currentVideo.status === 'Draft' && (
                <span className="font-mono text-label-sm text-led-orange">DRAFT</span>
              )}
            </div>
            <h2 className="font-headline text-headline-md text-dark-on-surface">
              {currentVideo.title}
            </h2>
            <p className="text-body-md text-dark-on-surface-variant">
              {currentVideo.description}
            </p>
            <div className="pt-gutter-sm flex flex-wrap items-center gap-gutter-sm">
              <button
                type="button"
                onClick={handleTogglePlay}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-dark-primary text-dark-on-primary font-label text-label-md hover:bg-dark-secondary cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  {isPlaying ? 'pause' : 'play_arrow'}
                </span>
                <span>{isPlaying ? 'Pause' : 'Play Video'}</span>
              </button>
              <button
                type="button"
                onClick={handleToggleFullscreen}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-dark-surface-container-high border border-dark-outline-variant text-dark-on-surface font-label text-label-md hover:border-dark-secondary cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  fullscreen
                </span>
                <span>Fullscreen</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Video Cards Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
        {filteredVideos.map((v) => {
          const isSelected = currentVideo?.id === v.id;
          return (
            <article
              key={v.id}
              className={`h-full bg-dark-surface-container-low border rounded-md p-gutter-md flex flex-col gap-gutter-md transition-colors duration-state-change ${
                isSelected ? 'border-dark-secondary' : 'border-dark-outline-variant'
              }`}
            >
              <div className="bg-dark-surface-container-lowest border border-dark-outline-variant rounded aspect-video flex items-center justify-center relative overflow-hidden">
                {v.thumbnailUrl && (
                  <img
                    src={v.thumbnailUrl}
                    alt={`${v.title} thumbnail`}
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 w-full h-full object-cover opacity-70"
                  />
                )}
                <button
                  type="button"
                  onClick={() => {
                    setCurrentVideoId(v.id);
                    setIsPlaying(true);
                  }}
                  className="relative z-10 w-12 h-12 rounded-full bg-dark-surface-container-high border border-dark-secondary text-dark-secondary flex items-center justify-center hover:bg-dark-secondary hover:text-dark-on-secondary transition-colors duration-state-change cursor-pointer"
                  aria-label={`Play ${v.title}`}
                >
                  <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                    play_arrow
                  </span>
                </button>
                <span className="absolute bottom-2 right-2 z-10 px-gutter-xs py-0.5 rounded-sm bg-dark-surface text-dark-on-surface font-mono text-label-sm tabular-nums">
                  {v.duration}
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs flex-1">
                <span className="font-mono text-label-sm text-led-cyan">
                  {v.category} · {v.sizeLabel}
                </span>
                <h3 className="font-headline text-title-md text-dark-on-surface">{v.title}</h3>
                <p className="text-body-sm text-dark-on-surface-variant">{v.description}</p>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
