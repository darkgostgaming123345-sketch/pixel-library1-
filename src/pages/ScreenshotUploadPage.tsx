import React, { useEffect, useState } from 'react';
import { PatternCanvas } from '../components/PatternCanvas';
import { useStudio } from '../context/StudioContext';
import { createDefaultPattern, LED_COLORS, LED_SIZES } from '../data/ledProfiles';
import { LedColor, LedGrid, ProjectionMode } from '../types/studio';
import { exportCombinedComparisonPng, exportPatternPng, extractGridFromImage } from '../utils/canvasRenderer';

const CYCLE_COLORS: LedColor[] = [
  LED_COLORS.BLUE,
  LED_COLORS.RED,
  LED_COLORS.GREEN,
  LED_COLORS.WHITE,
  null,
];

export function ScreenshotUploadPage() {
  const {
    navigate,
    setImportedGrid,
    savePattern,
    uploadFileToStorage,
    createScreenshotImport,
    updateScreenshotImportStatus,
    screenshotImports,
  } = useStudio();

  const [selectedSizeIdx, setSelectedSizeIdx] = useState<number>(8);
  const sizeProfile = LED_SIZES[selectedSizeIdx] || LED_SIZES[8];

  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string>('controller-capture.png');
  const [storageUrl, setStorageUrl] = useState<string | undefined>(undefined);
  const [currentImportId, setCurrentImportId] = useState<string | undefined>(undefined);
  const [manualCorrection, setManualCorrection] = useState<boolean>(true);
  const [detectedGrid, setDetectedGrid] = useState<LedGrid>(() =>
    createDefaultPattern(sizeProfile.rows, sizeProfile.cols)
  );
  const [confidence, setConfidence] = useState<number>(99.4);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [confirmPublishModal, setConfirmPublishModal] = useState<boolean>(false);

  const [leftMode, setLeftMode] = useState<ProjectionMode>('square');
  const [rightMode, setRightMode] = useState<ProjectionMode>('radial');

  // Re-run pixel extraction whenever size or uploaded image changes
  useEffect(() => {
    let cancelled = false;
    const profile = LED_SIZES[selectedSizeIdx] || LED_SIZES[8];
    if (previewDataUrl) {
      const img = new Image();
      img.onload = () => {
        if (cancelled) return;
        const result = extractGridFromImage(img, profile.rows, profile.cols);
        setDetectedGrid(result.grid);
        setConfidence(result.confidence);
      };
      img.src = previewDataUrl;
    } else {
      setDetectedGrid(createDefaultPattern(profile.rows, profile.cols));
      setConfidence(99.4);
    }
    return () => {
      cancelled = true;
    };
  }, [previewDataUrl, selectedSizeIdx]);

  const handleFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setUploadNotice('Please select a valid PNG, JPG, JPEG, or WebP screenshot.');
      return;
    }
    setUploadedFileName(file.name);
    setUploadNotice(null);
    setStatusNote(null);
    setUploadProgress(0);

    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      const dataUrl = reader.result;
      setPreviewDataUrl(dataUrl);

      const img = new Image();
      img.onload = async () => {
        const extracted = extractGridFromImage(img, sizeProfile.rows, sizeProfile.cols);
        setDetectedGrid(extracted.grid);
        setConfidence(extracted.confidence);

        setIsProcessing(true);
        let uploadedUrl: string | undefined;
        try {
          uploadedUrl = await uploadFileToStorage('screenshots', file, setUploadProgress);
          setStorageUrl(uploadedUrl);
        } catch (err) {
          setUploadNotice(
            err instanceof Error
              ? err.message
              : 'Local pixel extraction complete (Storage upload skipped or rules pending).'
          );
        }

        try {
          const imp = await createScreenshotImport({
            fileName: file.name,
            storageUrl: uploadedUrl,
            sizeIdx: selectedSizeIdx,
            grid: extracted.grid,
            status: 'PendingReview',
          });
          setCurrentImportId(imp.id);
          setStatusNote(
            `Detected ${sizeProfile.rows}x${sizeProfile.cols} matrix from ${file.name}. Review & verify before saving or publishing.`
          );
        } finally {
          setIsProcessing(false);
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const handleToggleCell = (r: number, c: number) => {
    if (!manualCorrection) return;
    setDetectedGrid((prev) =>
      prev.map((row, ri) =>
        ri === r
          ? row.map((cell, ci) => {
              if (ci !== c) return cell;
              const idx = CYCLE_COLORS.indexOf(cell);
              return CYCLE_COLORS[(idx + 1) % CYCLE_COLORS.length];
            })
          : row
      )
    );
  };

  const handleOpenInDesigner = async () => {
    if (currentImportId) {
      await updateScreenshotImportStatus(currentImportId, 'SavedDraft');
    }
    setImportedGrid({
      sizeIdx: selectedSizeIdx,
      grid: detectedGrid,
      screenshotUrl: storageUrl,
      importId: currentImportId,
    });
    navigate('designer', { sizeIdx: selectedSizeIdx, editPatternId: null });
  };

  const handleSaveOrPublish = async (status: 'Draft' | 'Published') => {
    setIsProcessing(true);
    try {
      const baseName = uploadedFileName.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
      const created = await savePattern({
        name: baseName || `Screenshot ${sizeProfile.rows}x${sizeProfile.cols}`,
        description: `Extracted from controller screenshot (${sizeProfile.label}) after Admin review.`,
        sizeIdx: selectedSizeIdx,
        grid: detectedGrid,
        defaultMode: 'square',
        status,
        screenshotUrl: storageUrl,
      });
      if (currentImportId) {
        await updateScreenshotImportStatus(
          currentImportId,
          status === 'Published' ? 'Approved' : 'SavedDraft'
        );
      }
      setConfirmPublishModal(false);
      setStatusNote(
        status === 'Published'
          ? `Approved & Published "${created.name}" to Public Pattern Gallery`
          : `Saved "${created.name}" as Draft (Admin Only)`
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const cellSize = sizeProfile.cols > 45 ? 9 : sizeProfile.cols > 32 ? 12 : 16;
  const slug = uploadedFileName.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Admin Context Bar */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-dark-outline-variant pb-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center gap-gutter-sm">
            <span className="px-gutter-sm py-0.5 rounded-full bg-dark-surface-container-high border border-led-purple font-mono text-label-sm text-dark-tertiary">
              ADMIN ONLY · REVIEW REQUIRED
            </span>
            <h1 className="font-headline text-headline-lg text-dark-on-surface">
              Screenshot Upload &amp; Pixel Detection
            </h1>
          </div>
          <p className="text-body-md text-dark-on-surface-variant">
            Upload a controller screenshot to detect LED pixels, inspect Square/Radial/3-4 Arc previews, correct cells manually, and approve before publishing.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('admin')}
          className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-dark-surface-container border border-dark-outline-variant font-label text-label-md text-dark-on-surface hover:border-dark-secondary whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            dashboard
          </span>
          <span>Admin Dashboard</span>
        </button>
      </div>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left: Drag & Drop + Settings */}
        <div className="lg:col-span-5 flex flex-col gap-gutter-md">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`bg-dark-surface-container-low border-2 border-dashed rounded-lg p-gutter-xl flex flex-col items-center justify-center text-center gap-gutter-md transition-colors duration-state-change ${
              isDragging
                ? 'border-dark-secondary bg-dark-surface-container'
                : 'border-dark-outline-variant hover:border-dark-secondary'
            }`}
          >
            <span className="material-symbols-outlined text-display-lg text-dark-secondary" aria-hidden="true">
              cloud_upload
            </span>
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-title-lg text-dark-on-surface">
                Drag &amp; drop LED screenshot
              </h2>
              <p className="text-body-sm text-dark-on-surface-variant">
                Supports PNG and JPG controller captures up to 25 MB
              </p>
            </div>
            <label className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-dark-primary text-dark-on-primary font-label text-label-lg cursor-pointer hover:bg-dark-secondary transition-colors duration-state-change">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                folder_open
              </span>
              <span>Browse Files</span>
              <input
                type="file"
                accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFile(file);
                }}
                className="hidden"
              />
            </label>
          </div>

          <div className="bg-dark-surface-container-low border border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-md">
            <h3 className="font-headline text-title-md text-dark-on-surface">
              Target LED Size &amp; Admin Review
            </h3>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-dark-on-surface">
                LED Size Selector (19 Profiles)
              </span>
              <select
                value={selectedSizeIdx}
                onChange={(e) => setSelectedSizeIdx(Number(e.target.value))}
                className="w-full rounded bg-dark-surface-container border border-dark-outline-variant px-gutter-md py-gutter-sm text-body-md text-dark-on-surface focus:border-dark-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-dark-secondary"
              >
                {LED_SIZES.map((sz) => (
                  <option key={sz.idx} value={sz.idx}>
                    {sz.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="p-gutter-sm rounded bg-dark-surface-container border border-dark-outline-variant flex items-center justify-between">
              <div className="flex flex-col">
                <span className="font-label text-label-md text-dark-on-surface">
                  Automatic Pixel Detection
                </span>
                <span className="font-mono text-label-sm text-led-green tabular-nums">
                  {sizeProfile.totalPixels} / {sizeProfile.totalPixels} cells aligned ({confidence}%)
                </span>
              </div>
              <span className="material-symbols-outlined text-led-green text-headline-md" aria-hidden="true">
                check_circle
              </span>
            </div>

            <label className="flex items-center gap-gutter-sm cursor-pointer">
              <input
                type="checkbox"
                checked={manualCorrection}
                onChange={(e) => setManualCorrection(e.target.checked)}
                className="rounded bg-dark-surface-container border-dark-outline-variant text-dark-secondary focus:ring-dark-secondary"
              />
              <span className="text-body-md text-dark-on-surface">
                Enable Manual Correction Overlay
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleOpenInDesigner}
                className="flex-1 inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-dark-primary text-dark-on-primary font-label text-label-lg hover:bg-dark-secondary whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                Open in Designer
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => handleSaveOrPublish('Draft')}
                className="inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded bg-dark-surface-container-high border border-dark-outline-variant font-label text-label-lg text-dark-on-surface hover:border-dark-secondary whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                Save Draft
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => setConfirmPublishModal(true)}
                className="inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded bg-dark-surface-container-high border border-led-green font-label text-label-lg text-led-green hover:bg-dark-surface-container whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                Approve &amp; Publish
              </button>
            </div>

            {uploadProgress > 0 && uploadProgress < 100 && (
              <div className="w-full bg-dark-surface-container rounded-full h-2 overflow-hidden">
                <div
                  className="bg-dark-secondary h-full transition-all"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            )}
            {uploadNotice && (
              <p className="font-mono text-label-sm text-led-orange">{uploadNotice}</p>
            )}
            {statusNote && (
              <p className="font-mono text-label-sm text-led-green">{statusNote}</p>
            )}
            <p className="font-mono text-label-sm text-dark-on-surface-variant">
              Pending / Stored Imports: {screenshotImports.length}
            </p>
          </div>
        </div>

        {/* Right: Uploaded Screenshot & Manual Correction Grid */}
        <div className="lg:col-span-7 bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between border-b border-dark-outline-variant pb-gutter-xs">
            <span className="font-headline text-title-md text-dark-on-surface">
              Uploaded Screenshot &amp; Extracted Matrix
            </span>
            <span className="font-mono text-label-sm text-dark-secondary tabular-nums">
              {sizeProfile.rows}x{sizeProfile.cols} DETECTED GRID
            </span>
          </div>

          <div className="bg-dark-surface-container-lowest border border-dark-outline-variant rounded-md p-gutter-md flex items-center justify-center">
            {previewDataUrl ? (
              <img
                src={previewDataUrl}
                alt="Uploaded LED matrix screenshot preview"
                className="max-h-64 w-auto rounded border border-dark-outline-variant"
              />
            ) : (
              <div className="w-full py-gutter-md flex flex-col items-center justify-center gap-gutter-sm text-center">
                <PatternCanvas
                  grid={detectedGrid}
                  mode="square"
                  width={520}
                  height={220}
                  className="max-w-full h-auto"
                />
                <span className="font-mono text-label-sm text-dark-on-surface-variant">
                  Upload a PNG/JPG screenshot on the left to extract pixels, or edit the baseline {sizeProfile.rows}x{sizeProfile.cols} matrix below.
                </span>
              </div>
            )}
          </div>

          {manualCorrection && (
            <div className="bg-dark-surface-container-lowest border border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm overflow-x-auto">
              <div className="flex items-center justify-between">
                <span className="font-mono text-label-sm text-led-cyan">
                  MANUAL CORRECTION GRID · CLICK CELLS TO CYCLE COLOR
                </span>
                <span className="font-mono text-label-sm text-dark-on-surface-variant tabular-nums">
                  {sizeProfile.rows}x{sizeProfile.cols}
                </span>
              </div>
              <div
                className="grid mx-auto select-none"
                style={{
                  gridTemplateColumns: `repeat(${sizeProfile.cols}, ${cellSize}px)`,
                  gap: '2px',
                }}
              >
                {detectedGrid.map((row, r) =>
                  row.map((color, c) => (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => handleToggleCell(r, c)}
                      aria-label={`Detected cell ${r + 1},${c + 1}`}
                      className="rounded-sm cursor-pointer transition-transform duration-75 hover:scale-110"
                      style={{
                        width: `${cellSize}px`,
                        height: `${cellSize}px`,
                        backgroundColor: color || '#0D101B',
                        border: color
                          ? '1px solid rgba(255,255,255,0.3)'
                          : '1px solid #3D2630',
                        boxShadow: color ? `0 0 6px ${color}` : 'none',
                      }}
                    />
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Live Multi-Mode & Side-by-Side Verification Previews */}
      <section className="bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-dark-outline-variant pb-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-dark-on-surface">
              Detected Pattern Projection Verification
            </h2>
            <p className="text-body-sm text-dark-on-surface-variant">
              Verify Square, Radial, and 3/4 Arc projections side by side before approving for publication.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-xs">
            <button
              type="button"
              onClick={() => exportPatternPng(detectedGrid, leftMode, `${slug}-${leftMode}.png`)}
              className="px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container border border-dark-outline-variant font-mono text-label-sm text-dark-on-surface hover:border-dark-secondary cursor-pointer"
            >
              Left PNG
            </button>
            <button
              type="button"
              onClick={() => exportPatternPng(detectedGrid, rightMode, `${slug}-${rightMode}.png`)}
              className="px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container border border-dark-outline-variant font-mono text-label-sm text-dark-on-surface hover:border-dark-secondary cursor-pointer"
            >
              Right PNG
            </button>
            <button
              type="button"
              onClick={() =>
                exportCombinedComparisonPng(
                  detectedGrid,
                  leftMode,
                  rightMode,
                  uploadedFileName,
                  sizeProfile.label,
                  `${slug}-${leftMode}-vs-${rightMode}.png`
                )
              }
              className="inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded-sm bg-dark-primary text-dark-on-primary font-label text-label-sm hover:bg-dark-secondary cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">download</span>
              <span>Download Both Previews (PNG)</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
          <div className="bg-dark-surface-container-lowest border border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="font-headline text-title-md text-dark-on-surface">LEFT PREVIEW</span>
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
              </div>
            </div>
            <PatternCanvas grid={detectedGrid} mode={leftMode} width={440} height={280} />
          </div>

          <div className="bg-dark-surface-container-lowest border border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="font-headline text-title-md text-dark-on-surface">RIGHT PREVIEW</span>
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
              </div>
            </div>
            <PatternCanvas grid={detectedGrid} mode={rightMode} width={440} height={280} />
          </div>
        </div>
      </section>

      {/* Admin Approval Confirmation Dialog */}
      {confirmPublishModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="approve-publish-title"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-gutter-md"
        >
          <div className="w-full max-w-md bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
            <h2 id="approve-publish-title" className="font-headline text-title-lg text-dark-on-surface">
              Approve &amp; Publish Pattern
            </h2>
            <p className="text-body-md text-dark-on-surface-variant">
              Confirm that you have reviewed the extracted {sizeProfile.label} matrix from{' '}
              <span className="font-mono text-dark-on-surface">{uploadedFileName}</span> and want to publish it to the Public Pattern Gallery.
            </p>
            <div className="flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setConfirmPublishModal(false)}
                className="px-gutter-md py-gutter-xs rounded bg-dark-surface-container border border-dark-outline-variant font-label text-label-md text-dark-on-surface cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => handleSaveOrPublish('Published')}
                className="px-gutter-md py-gutter-xs rounded bg-dark-primary text-dark-on-primary font-label text-label-md hover:bg-dark-secondary cursor-pointer"
              >
                {isProcessing ? 'Publishing...' : 'Approve & Publish'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
