import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PatternCanvas } from '../components/PatternCanvas';
import { useStudio } from '../context/StudioContext';
import { LED_COLORS, LED_SIZES } from '../data/ledProfiles';
import { LedColor, LedGrid, ProjectionMode } from '../types/studio';
import { exportCombinedComparisonPng, exportPatternPng } from '../utils/canvasRenderer';

interface LedMatrixCellProps {
  r: number;
  c: number;
  color: LedColor;
  cellSize: number;
  brightnessPct: number;
  glowPx: number;
  isAdmin: boolean;
  onStartPaint: (r: number, c: number) => void;
  onDragPaint: (r: number, c: number) => void;
}

const LedMatrixCell = React.memo(function LedMatrixCell({
  r,
  c,
  color,
  cellSize,
  brightnessPct,
  glowPx,
  isAdmin,
  onStartPaint,
  onDragPaint,
}: LedMatrixCellProps) {
  const style: React.CSSProperties = {
    width: `${cellSize}px`,
    height: `${cellSize}px`,
    backgroundColor: color || '#0D101B',
    opacity: color ? brightnessPct / 100 : 1,
    border: color ? '1px solid rgba(255,255,255,0.25)' : '1px solid #3D2630',
    boxShadow: color && glowPx > 0 ? `0 0 ${glowPx}px ${color}` : 'none',
  };

  if (!isAdmin) {
    return (
      <div
        aria-label={`Row ${r + 1} Column ${c + 1} ${color || 'OFF'}`}
        className="rounded-sm"
        style={style}
      />
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Row ${r + 1} Column ${c + 1} ${color || 'OFF'}`}
      onMouseDown={(e) => {
        e.preventDefault();
        onStartPaint(r, c);
      }}
      onMouseEnter={() => onDragPaint(r, c)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onStartPaint(r, c);
        }
      }}
      className="led-cell rounded-sm"
      style={style}
    />
  );
});

const PRESET_COLORS: Array<{ color: string; name: string; dotClass: string }> = [
  { color: LED_COLORS.BLUE, name: 'BLUE', dotClass: 'bg-led-blue' },
  { color: LED_COLORS.RED, name: 'RED', dotClass: 'bg-led-red' },
  { color: LED_COLORS.GREEN, name: 'GREEN', dotClass: 'bg-led-green' },
  { color: LED_COLORS.WHITE, name: 'WHITE', dotClass: 'bg-led-white' },
];

const COMPARISON_PRESETS: Array<{ label: string; left: ProjectionMode; right: ProjectionMode }> = [
  { label: 'Square + Radial', left: 'square', right: 'radial' },
  { label: 'Square + 3/4 Arc', left: 'square', right: 'arc' },
  { label: 'Radial + 3/4 Arc', left: 'radial', right: 'arc' },
  { label: 'Radial + Square', left: 'radial', right: 'square' },
  { label: '3/4 Arc + Square', left: 'arc', right: 'square' },
];

export function PixelDesignerPage() {
  const {
    isAdmin,
    patterns,
    activeSizeIdx,
    setActiveSizeIdx,
    getSizeGrid,
    setSizeGrid,
    editingPatternId,
    importedGrid,
    setImportedGrid,
    savePattern,
    navigate,
  } = useStudio();

  const sizeProfile = LED_SIZES[activeSizeIdx] || LED_SIZES[8];
  const editingPattern = useMemo(
    () => (isAdmin && editingPatternId ? patterns.find((p) => p.id === editingPatternId) || null : null),
    [isAdmin, editingPatternId, patterns]
  );

  const [gridData, setGridData] = useState<LedGrid>(() => {
    if (isAdmin && importedGrid && importedGrid.sizeIdx === activeSizeIdx) {
      return importedGrid.grid.map((r) => r.slice());
    }
    if (editingPattern && editingPattern.sizeIdx === activeSizeIdx) {
      return editingPattern.grid.map((r) => r.slice());
    }
    return getSizeGrid(activeSizeIdx);
  });

  const [undoStack, setUndoStack] = useState<LedGrid[]>([]);
  const [redoStack, setRedoStack] = useState<LedGrid[]>([]);

  const [activeColor, setActiveColor] = useState<string>(LED_COLORS.BLUE);
  const [customColor, setCustomColor] = useState<string>('#00E5FF');
  const [toolLabel, setToolLabel] = useState<string>('PAINT: BLUE');
  const [isEraser, setIsEraser] = useState<boolean>(false);
  const [isFill, setIsFill] = useState<boolean>(false);
  const isMouseDownRef = useRef<boolean>(false);

  const [primaryMode, setPrimaryMode] = useState<ProjectionMode>('square');
  const [leftMode, setLeftMode] = useState<ProjectionMode>('square');
  const [rightMode, setRightMode] = useState<ProjectionMode>('radial');

  const [squareZoom, setSquareZoom] = useState<number>(1.0);
  const [brightnessPct, setBrightnessPct] = useState<number>(100);
  const [cellGap, setCellGap] = useState<number>(3);
  const [glowPx, setGlowPx] = useState<number>(10);
  const [rotationDeg, setRotationDeg] = useState<number>(0);
  const [radialScale, setRadialScale] = useState<number>(1.0);
  const [arcInnerRadiusPct, setArcInnerRadiusPct] = useState<number>(11);
  const [statusToast, setStatusToast] = useState<string>('Ready');

  // Save Modal State (Admin-only)
  const [showSaveModal, setShowSaveModal] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [patternName, setPatternName] = useState<string>(
    editingPattern ? editingPattern.name : ''
  );
  const [patternDesc, setPatternDesc] = useState<string>(
    editingPattern ? editingPattern.description : ''
  );
  const [patternStatus, setPatternStatus] = useState<'Published' | 'Draft'>(
    editingPattern ? editingPattern.status : 'Published'
  );
  const [screenshotUrl, setScreenshotUrl] = useState<string | undefined>(
    editingPattern?.screenshotUrl
  );

  // Sync when entering from Screenshot Upload or Edit Pattern (Admin only)
  useEffect(() => {
    if (isAdmin && importedGrid) {
      const sz = LED_SIZES[importedGrid.sizeIdx] || sizeProfile;
      setActiveSizeIdx(sz.idx);
      const nextGrid = importedGrid.grid.map((r) => r.slice());
      setGridData(nextGrid);
      setSizeGrid(sz.idx, nextGrid);
      setScreenshotUrl(importedGrid.screenshotUrl);
      setUndoStack([]);
      setRedoStack([]);
      setStatusToast(`Loaded detected ${sz.label} matrix`);
      setImportedGrid(null);
      return;
    }
    if (editingPattern) {
      setActiveSizeIdx(editingPattern.sizeIdx);
      const nextGrid = editingPattern.grid.map((r) => r.slice());
      setGridData(nextGrid);
      setSizeGrid(editingPattern.sizeIdx, nextGrid);
      setPatternName(editingPattern.name);
      setPatternDesc(editingPattern.description || '');
      setPatternStatus(editingPattern.status);
      setScreenshotUrl(editingPattern.screenshotUrl);
      setUndoStack([]);
      setRedoStack([]);
      setStatusToast(`Editing "${editingPattern.name}"`);
    }
  }, [editingPattern, importedGrid, isAdmin, setActiveSizeIdx, setImportedGrid, setSizeGrid, sizeProfile]);

  useEffect(() => {
    const onMouseUp = () => {
      isMouseDownRef.current = false;
    };
    window.addEventListener('mouseup', onMouseUp);
    return () => window.removeEventListener('mouseup', onMouseUp);
  }, []);

  const handleSelectSize = (idx: number) => {
    // Persist current size's working grid before switching tabs
    setSizeGrid(activeSizeIdx, gridData);
    const sz = LED_SIZES[idx];
    setActiveSizeIdx(idx);
    setGridData(getSizeGrid(idx));
    setUndoStack([]);
    setRedoStack([]);
    setStatusToast(`Switched to ${sz.label}`);
  };

  const pushSnapshot = useCallback((current: LedGrid) => {
    setUndoStack((prev) => {
      const next = [...prev, current.map((r) => r.slice())];
      return next.length > 30 ? next.slice(next.length - 30) : next;
    });
    setRedoStack([]);
  }, []);

  const applyPaintAt = useCallback(
    (r: number, c: number, isInitialClick: boolean) => {
      if (!isAdmin) return;
      setGridData((prev) => {
        if (isInitialClick) {
          pushSnapshot(prev);
        }
        const replacement: LedColor = isEraser ? null : activeColor;
        let updated = prev;
        if (isFill) {
          const target = prev[r][c];
          if (target === replacement) return prev;
          const next = prev.map((row) => row.slice());
          const queue: Array<[number, number]> = [[r, c]];
          const visited = new Set<string>();
          while (queue.length > 0) {
            const [cr, cc] = queue.shift()!;
            const key = `${cr},${cc}`;
            if (visited.has(key)) continue;
            visited.add(key);
            if (cr < 0 || cr >= next.length || cc < 0 || cc >= next[0].length) continue;
            if (next[cr][cc] !== target) continue;
            next[cr][cc] = replacement;
            queue.push([cr + 1, cc], [cr - 1, cc], [cr, cc + 1], [cr, cc - 1]);
          }
          updated = next;
        } else {
          if (prev[r][c] === replacement) return prev;
          updated = prev.map((row, ri) =>
            ri === r ? row.map((cell, ci) => (ci === c ? replacement : cell)) : row
          );
        }
        setSizeGrid(activeSizeIdx, updated);
        return updated;
      });
    },
    [isAdmin, activeColor, isEraser, isFill, pushSnapshot, activeSizeIdx, setSizeGrid]
  );

  const handleStartPaint = useCallback(
    (r: number, c: number) => {
      isMouseDownRef.current = true;
      applyPaintAt(r, c, true);
    },
    [applyPaintAt]
  );

  const handleDragPaint = useCallback(
    (r: number, c: number) => {
      if (isMouseDownRef.current) {
        applyPaintAt(r, c, false);
      }
    },
    [applyPaintAt]
  );

  const handleUndo = () => {
    if (!isAdmin || undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s, gridData.map((r) => r.slice())]);
    setGridData(prev);
    setSizeGrid(activeSizeIdx, prev);
    setStatusToast('Undid last stroke');
  };

  const handleRedo = () => {
    if (!isAdmin || redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s, gridData.map((r) => r.slice())]);
    setGridData(next);
    setSizeGrid(activeSizeIdx, next);
    setStatusToast('Redid stroke');
  };

  const handleClear = () => {
    if (!isAdmin) return;
    pushSnapshot(gridData);
    const cleared = gridData.map((row) => row.map(() => null));
    setGridData(cleared);
    setSizeGrid(activeSizeIdx, cleared);
    setStatusToast('Grid cleared');
  };

  const handleRotate = () => {
    setRotationDeg((d) => (d + 45) % 360);
    setStatusToast('Rotated polar projection +45°');
  };

  const renderOptions = useMemo(
    () => ({
      brightness: brightnessPct / 100,
      cellGap,
      glowPx,
      rotationDeg,
      radialScale,
      arcInnerRadiusPct: arcInnerRadiusPct / 100,
    }),
    [brightnessPct, cellGap, glowPx, rotationDeg, radialScale, arcInnerRadiusPct]
  );

  const slug = (patternName || sizeProfile.label).toLowerCase().replace(/[^a-z0-9]+/g, '-');

  const handleExportPng = (mode: ProjectionMode) => {
    exportPatternPng(gridData, mode, `${slug}-${mode}.png`, renderOptions);
    setStatusToast(`PNG exported (${sizeProfile.label} · ${mode === 'arc' ? '3/4 ARC' : mode.toUpperCase()})`);
  };

  const handleExportCombinedPng = () => {
    exportCombinedComparisonPng(
      gridData,
      leftMode,
      rightMode,
      patternName || `${sizeProfile.rows}x${sizeProfile.cols} Studio Pattern`,
      sizeProfile.label,
      `${slug}-${leftMode}-vs-${rightMode}.png`,
      renderOptions
    );
    setStatusToast('Exported combined side-by-side PNG');
  };

  const handleExportJson = () => {
    if (!isAdmin) return;
    const payload = {
      name: patternName || `Pattern ${sizeProfile.rows}x${sizeProfile.cols}`,
      size: sizeProfile.label,
      rows: gridData.length,
      cols: gridData[0]?.length || 0,
      borderConfig: sizeProfile.borderConfig || null,
      ws2811Config: sizeProfile.isWs2811,
      defaultMode: primaryMode,
      grid: gridData,
    };
    const jsonStr = JSON.stringify(payload, null, 2);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(jsonStr).catch(() => {});
    }
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `led-pattern-${sizeProfile.rows}x${sizeProfile.cols}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setStatusToast(`JSON matrix payload exported (${gridData.length}x${gridData[0]?.length || 0})`);
  };

  const handleConfirmSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      const saved = await savePattern({
        id: editingPattern?.id,
        name: patternName || `${sizeProfile.rows}x${sizeProfile.cols} Studio Pattern`,
        description: patternDesc,
        sizeIdx: activeSizeIdx,
        grid: gridData,
        defaultMode: primaryMode,
        status: patternStatus,
        screenshotUrl,
      });
      setPatternName(saved.name);
      setShowSaveModal(false);
      setStatusToast(`Saved "${saved.name}" (${saved.status}) to Firebase`);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to save pattern to Firestore.');
    } finally {
      setIsSaving(false);
    }
  };

  const centerCol = Math.ceil(sizeProfile.cols / 2);
  const baseCellSize = sizeProfile.cols > 45 ? 11 : sizeProfile.cols > 32 ? 15 : 22;
  const cellSize = Math.max(6, Math.round(baseCellSize * squareZoom));

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Studio Header Row */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <h1 className="font-headline text-headline-lg text-dark-on-surface">
              {isAdmin ? 'Pixel Designer Studio' : 'Hardware Projection Studio'}
            </h1>
            <span className="px-gutter-sm py-gutter-xs rounded-full bg-dark-surface-container-high border border-dark-outline-variant font-mono text-label-sm text-dark-secondary tabular-nums">
              {sizeProfile.label}
            </span>
            {sizeProfile.isBorder && (
              <span className="px-gutter-sm py-gutter-xs rounded-full bg-dark-surface-container border border-led-green/50 font-mono text-label-sm text-led-green">
                {sizeProfile.borderConfig}
              </span>
            )}
            {sizeProfile.isWs2811 && (
              <span className="px-gutter-sm py-gutter-xs rounded-full bg-dark-surface-container border border-led-cyan/50 font-mono text-label-sm text-led-cyan">
                WS2811 ADDRESSABLE
              </span>
            )}
          </div>
          <p className="text-body-md text-dark-on-surface-variant">
            {isAdmin
              ? 'Select an LED hardware configuration, paint glowing cells, and save or publish across Square, Radial, and 3/4 Arc projections.'
              : 'Read-only public inspection mode across all 19 LED configurations. Switch Square, Radial, and 3/4 Arc projections or download PNG previews.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          {isAdmin ? (
            <>
              <button
                type="button"
                onClick={() => {
                  if (!patternName) {
                    setPatternName(`${sizeProfile.rows}x${sizeProfile.cols} Custom Wave`);
                  }
                  setSaveError(null);
                  setShowSaveModal(true);
                }}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-dark-primary text-dark-on-primary font-label text-label-lg hover:bg-dark-secondary transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  save
                </span>
                <span>Save / Publish</span>
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant font-label text-label-lg hover:border-dark-secondary hover:text-dark-secondary transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  data_object
                </span>
                <span>Export JSON</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => navigate('admin')}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-dark-surface-container-low text-dark-on-surface border border-dark-outline-variant font-label text-label-md hover:border-dark-secondary hover:text-dark-secondary whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                lock
              </span>
              <span>Admin Login to Edit</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => handleExportPng(primaryMode)}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-dark-surface-container-low text-dark-on-surface border border-dark-outline-variant font-label text-label-lg hover:border-dark-secondary hover:text-dark-secondary transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              image
            </span>
            <span>Export {primaryMode === 'arc' ? '3/4 Arc' : primaryMode} PNG</span>
          </button>
        </div>
      </section>

      {/* 19 LED Size Selection Tabs */}
      <section aria-label="LED Size Selection" className="bg-dark-surface-container-low border border-dark-outline-variant rounded-md p-gutter-sm flex flex-col gap-gutter-xs">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm px-gutter-xs">
          <span className="font-label text-label-md text-dark-on-surface-variant">
            LED Size Configurations (All 19 Calibrated Profiles)
          </span>
          <span className="font-mono text-label-sm text-dark-secondary tabular-nums">
            {sizeProfile.rows}x{sizeProfile.cols} · {sizeProfile.totalPixels.toLocaleString()} LEDs · Center Col {centerCol}
          </span>
        </div>
        <div
          role="tablist"
          aria-label="19 LED size configurations"
          className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 gap-gutter-xs"
        >
          {LED_SIZES.map((sz) => {
            const selected = sz.idx === activeSizeIdx;
            return (
              <button
                key={sz.idx}
                type="button"
                role="tab"
                aria-selected={selected}
                title={sz.label}
                onClick={() => handleSelectSize(sz.idx)}
                className={
                  selected
                    ? 'px-gutter-xs py-gutter-xs rounded-sm bg-dark-primary text-dark-on-primary border border-dark-primary font-mono text-label-sm text-left truncate transition-colors duration-state-change cursor-pointer'
                    : 'px-gutter-xs py-gutter-xs rounded-sm bg-dark-surface-container text-dark-on-surface-variant border border-dark-outline-variant font-mono text-label-sm text-left truncate hover:text-dark-on-surface hover:border-dark-outline transition-colors duration-state-change cursor-pointer'
                }
              >
                {sz.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Studio Workspace: Controls + Primary Matrix/Preview */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md items-start">
        {/* Left Panel: Admin Editing Toolbar OR Public View Controls */}
        <aside
          aria-label={isAdmin ? 'LED Editing Toolbar' : 'Projection Display Controls'}
          className="xl:col-span-3 bg-dark-surface-container-low border border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-md"
        >
          <div className="flex items-center justify-between border-b border-dark-outline-variant pb-gutter-xs gap-gutter-xs">
            <h2 className="font-headline text-title-md text-dark-on-surface">
              {isAdmin ? 'Editing Toolbar' : 'View Controls'}
            </h2>
            <span className="font-mono text-label-sm text-dark-secondary truncate">
              {isAdmin ? toolLabel : 'READ-ONLY'}
            </span>
          </div>

          {isAdmin ? (
            <>
              {/* LED Color Palette (Admin Only) */}
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-dark-on-surface-variant">
                  LED Emitter Colors
                </span>
                <div className="grid grid-cols-3 gap-gutter-xs">
                  {PRESET_COLORS.map((item) => {
                    const selected = !isEraser && activeColor === item.color;
                    return (
                      <button
                        key={item.name}
                        type="button"
                        onClick={() => {
                          setIsEraser(false);
                          setActiveColor(item.color);
                          setToolLabel(`PAINT: ${item.name}`);
                        }}
                        className={`flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container border font-label text-label-sm text-dark-on-surface cursor-pointer ${
                          selected
                            ? 'border-dark-secondary'
                            : 'border-dark-outline-variant hover:border-dark-outline'
                        }`}
                      >
                        <span className={`w-3 h-3 rounded-full shrink-0 ${item.dotClass}`} />
                        <span>{item.name[0] + item.name.slice(1).toLowerCase()}</span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => {
                      setIsEraser(true);
                      setToolLabel('PAINT: OFF');
                    }}
                    className={`flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container border font-label text-label-sm text-dark-on-surface cursor-pointer ${
                      isEraser
                        ? 'border-dark-secondary'
                        : 'border-dark-outline-variant hover:border-dark-outline'
                    }`}
                  >
                    <span className="w-3 h-3 rounded-full bg-led-off border border-led-off-border shrink-0" />
                    <span>OFF</span>
                  </button>

                  <label className="flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface font-label text-label-sm cursor-pointer hover:border-dark-outline">
                    <input
                      type="color"
                      value={customColor}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCustomColor(val);
                        setIsEraser(false);
                        setActiveColor(val);
                        setToolLabel(`PAINT: ${val.toUpperCase()}`);
                      }}
                      className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"
                    />
                    <span>Custom</span>
                  </label>
                </div>
              </div>

              {/* Drawing Tools (Admin Only) */}
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-dark-on-surface-variant">
                  Tools &amp; History
                </span>
                <div className="grid grid-cols-3 gap-gutter-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setIsEraser(true);
                      setIsFill(false);
                      setToolLabel('TOOL: ERASER');
                    }}
                    className={`inline-flex items-center justify-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container border font-label text-label-sm text-dark-on-surface cursor-pointer ${
                      isEraser && !isFill
                        ? 'border-dark-secondary text-dark-secondary'
                        : 'border-dark-outline-variant hover:border-dark-secondary'
                    }`}
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      ink_eraser
                    </span>
                    <span>Eraser</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsFill((f) => {
                        const next = !f;
                        setToolLabel(next ? 'TOOL: FILL BUCKET' : 'PAINT: ACTIVE');
                        return next;
                      });
                    }}
                    className={`inline-flex items-center justify-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container border font-label text-label-sm text-dark-on-surface cursor-pointer ${
                      isFill
                        ? 'border-dark-secondary text-dark-secondary'
                        : 'border-dark-outline-variant hover:border-dark-secondary'
                    }`}
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      format_color_fill
                    </span>
                    <span>Fill</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleClear}
                    className="inline-flex items-center justify-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container border border-dark-outline-variant text-dark-error font-label text-label-sm hover:border-dark-error cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      delete_sweep
                    </span>
                    <span>Clear</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={undoStack.length === 0}
                    className="inline-flex items-center justify-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface font-label text-label-sm hover:border-dark-secondary disabled:opacity-40 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      undo
                    </span>
                    <span>Undo</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRedo}
                    disabled={redoStack.length === 0}
                    className="inline-flex items-center justify-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface font-label text-label-sm hover:border-dark-secondary disabled:opacity-40 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      redo
                    </span>
                    <span>Redo</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRotate}
                    className="inline-flex items-center justify-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface font-label text-label-sm hover:border-dark-secondary cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      rotate_right
                    </span>
                    <span>Rotate</span>
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="p-gutter-sm rounded bg-dark-surface-container border border-dark-outline-variant text-body-sm text-dark-on-surface-variant">
              Public visitors inspect published matrix layouts in read-only mode. Adjust projection display parameters below without modifying stored pattern data.
            </div>
          )}

          {/* Square Zoom Controls */}
          <div className="flex flex-col gap-gutter-xs border-t border-dark-outline-variant pt-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-dark-on-surface-variant">
                Square Grid Zoom
              </span>
              <span className="font-mono text-label-sm text-dark-secondary tabular-nums">
                {Math.round(squareZoom * 100)}%
              </span>
            </div>
            <div className="grid grid-cols-3 gap-gutter-xs">
              <button
                type="button"
                onClick={() => setSquareZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
                className="inline-flex items-center justify-center gap-1 px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container border border-dark-outline-variant font-label text-label-sm text-dark-on-surface hover:border-dark-secondary cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  zoom_out
                </span>
                <span>Out</span>
              </button>
              <button
                type="button"
                onClick={() => setSquareZoom(1.0)}
                className="px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container border border-dark-outline-variant font-mono text-label-sm text-dark-on-surface-variant hover:text-dark-on-surface cursor-pointer"
              >
                100%
              </button>
              <button
                type="button"
                onClick={() => setSquareZoom((z) => Math.min(2.0, Number((z + 0.15).toFixed(2))))}
                className="inline-flex items-center justify-center gap-1 px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container border border-dark-outline-variant font-label text-label-sm text-dark-on-surface hover:border-dark-secondary cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  zoom_in
                </span>
                <span>In</span>
              </button>
            </div>
          </div>

          {/* Sliders: Brightness, LED Spacing, Glow, Rotation, Size/Scale, Arc Radius */}
          <div className="flex flex-col gap-gutter-sm border-t border-dark-outline-variant pt-gutter-sm">
            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <label htmlFor="slider-brightness" className="font-label text-label-md text-dark-on-surface-variant">
                  Brightness
                </label>
                <span className="font-mono text-label-sm text-dark-secondary tabular-nums">
                  {brightnessPct}%
                </span>
              </div>
              <input
                id="slider-brightness"
                type="range"
                min={25}
                max={100}
                value={brightnessPct}
                onChange={(e) => setBrightnessPct(Number(e.target.value))}
                className="w-full accent-dark-secondary bg-dark-surface-container rounded cursor-pointer"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <label htmlFor="slider-spacing" className="font-label text-label-md text-dark-on-surface-variant">
                  LED Spacing
                </label>
                <span className="font-mono text-label-sm text-dark-secondary tabular-nums">
                  {cellGap}px
                </span>
              </div>
              <input
                id="slider-spacing"
                type="range"
                min={1}
                max={6}
                value={cellGap}
                onChange={(e) => setCellGap(Number(e.target.value))}
                className="w-full accent-dark-secondary bg-dark-surface-container rounded cursor-pointer"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <label htmlFor="slider-glow" className="font-label text-label-md text-dark-on-surface-variant">
                  Glow Intensity
                </label>
                <span className="font-mono text-label-sm text-dark-secondary tabular-nums">
                  {glowPx}px
                </span>
              </div>
              <input
                id="slider-glow"
                type="range"
                min={0}
                max={20}
                value={glowPx}
                onChange={(e) => setGlowPx(Number(e.target.value))}
                className="w-full accent-dark-secondary bg-dark-surface-container rounded cursor-pointer"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <label htmlFor="slider-rotation" className="font-label text-label-md text-dark-on-surface-variant">
                  Radial / Arc Rotation
                </label>
                <span className="font-mono text-label-sm text-dark-secondary tabular-nums">
                  {rotationDeg}°
                </span>
              </div>
              <input
                id="slider-rotation"
                type="range"
                min={0}
                max={360}
                step={15}
                value={rotationDeg}
                onChange={(e) => setRotationDeg(Number(e.target.value))}
                className="w-full accent-dark-secondary bg-dark-surface-container rounded cursor-pointer"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <label htmlFor="slider-radial-size" className="font-label text-label-md text-dark-on-surface-variant">
                  Radial / Arc Size
                </label>
                <span className="font-mono text-label-sm text-dark-secondary tabular-nums">
                  {Math.round(radialScale * 100)}%
                </span>
              </div>
              <input
                id="slider-radial-size"
                type="range"
                min={65}
                max={120}
                step={5}
                value={Math.round(radialScale * 100)}
                onChange={(e) => setRadialScale(Number(e.target.value) / 100)}
                className="w-full accent-dark-secondary bg-dark-surface-container rounded cursor-pointer"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <label htmlFor="slider-arc-radius" className="font-label text-label-md text-dark-on-surface-variant">
                  3/4 Arc Inner Radius
                </label>
                <span className="font-mono text-label-sm text-dark-secondary tabular-nums">
                  {arcInnerRadiusPct}%
                </span>
              </div>
              <input
                id="slider-arc-radius"
                type="range"
                min={6}
                max={24}
                step={1}
                value={arcInnerRadiusPct}
                onChange={(e) => setArcInnerRadiusPct(Number(e.target.value))}
                className="w-full accent-dark-secondary bg-dark-surface-container rounded cursor-pointer"
              />
            </div>
          </div>
        </aside>

        {/* Primary Matrix & Live Preview Panel */}
        <div className="xl:col-span-9 flex flex-col gap-gutter-md">
          <div className="bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-md">
            {/* Top Preview Header + 3 Preview Mode Buttons */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm border-b border-dark-outline-variant pb-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <span className="font-mono text-label-lg text-led-green">LIVE PREVIEW</span>
                <span className="inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full bg-dark-surface-container border border-led-purple font-mono text-label-sm text-dark-on-surface">
                  <span className="material-symbols-outlined text-body-sm text-led-purple" aria-hidden="true">
                    radio_button_checked
                  </span>
                  <span>{sizeProfile.rows}x{sizeProfile.cols} SYNCED</span>
                </span>
              </div>

              <div role="tablist" aria-label="Primary preview modes" className="flex flex-wrap items-center gap-gutter-sm">
                <button
                  type="button"
                  role="tab"
                  aria-selected={primaryMode === 'square'}
                  onClick={() => setPrimaryMode('square')}
                  className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-dark-surface-container text-led-orange border font-label text-label-lg transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
                    primaryMode === 'square'
                      ? 'border-led-orange'
                      : 'border-dark-outline-variant hover:border-led-orange'
                  }`}
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    grid_view
                  </span>
                  <span>SQUARE</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={primaryMode === 'radial'}
                  onClick={() => setPrimaryMode('radial')}
                  className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-dark-surface-container text-led-cyan border font-label text-label-lg transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
                    primaryMode === 'radial'
                      ? 'border-led-cyan'
                      : 'border-dark-outline-variant hover:border-led-cyan'
                  }`}
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    radio_button_checked
                  </span>
                  <span>RADIAL</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={primaryMode === 'arc'}
                  onClick={() => setPrimaryMode('arc')}
                  className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-dark-surface-container text-dark-tertiary border font-label text-label-lg transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer ${
                    primaryMode === 'arc'
                      ? 'border-led-purple'
                      : 'border-dark-outline-variant hover:border-led-purple'
                  }`}
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    donut_large
                  </span>
                  <span>3/4 ARC</span>
                </button>
              </div>
            </div>

            {/* Interactive Primary Viewport */}
            <div className="bg-dark-surface-container-lowest border border-dark-outline-variant rounded-md p-gutter-md flex flex-col items-center justify-center overflow-x-auto">
              {primaryMode === 'square' ? (
                <div className="w-full flex flex-col items-center gap-gutter-xs">
                  {/* Top Column Numbers */}
                  <div
                    className="flex items-center justify-center font-mono text-label-sm text-dark-on-surface-variant tabular-nums select-none"
                    style={{ gap: `${cellGap}px`, paddingLeft: '22px' }}
                  >
                    {Array.from({ length: sizeProfile.cols }, (_, idx) => {
                      const colNum = idx + 1;
                      const showNum = sizeProfile.cols <= 45 || colNum % 5 === 0 || colNum === centerCol;
                      return (
                        <span
                          key={colNum}
                          style={{ width: `${cellSize}px` }}
                          className={`text-center ${colNum === centerCol ? 'text-led-red font-bold' : ''}`}
                        >
                          {showNum ? colNum : ''}
                        </span>
                      );
                    })}
                  </div>

                  {/* Row Numbers + LED Cells */}
                  <div className="flex items-center gap-gutter-xs">
                    <div
                      className="flex flex-col items-end justify-center font-mono text-label-sm text-dark-on-surface-variant tabular-nums select-none"
                      style={{ gap: `${cellGap}px` }}
                    >
                      {Array.from({ length: sizeProfile.rows }, (_, idx) => (
                        <span
                          key={idx + 1}
                          style={{
                            height: `${cellSize}px`,
                            lineHeight: `${cellSize}px`,
                            width: '18px',
                          }}
                          className="text-right pr-1"
                        >
                          {idx + 1}
                        </span>
                      ))}
                    </div>

                    <div
                      className="grid select-none"
                      style={{
                        gridTemplateColumns: `repeat(${sizeProfile.cols}, ${cellSize}px)`,
                        gap: `${cellGap}px`,
                      }}
                    >
                      {gridData.map((row, r) =>
                        row.map((color, c) => (
                          <LedMatrixCell
                            key={`${r}-${c}`}
                            r={r}
                            c={c}
                            color={color}
                            cellSize={cellSize}
                            brightnessPct={brightnessPct}
                            glowPx={glowPx}
                            isAdmin={isAdmin}
                            onStartPaint={handleStartPaint}
                            onDragPaint={handleDragPaint}
                          />
                        ))
                      )}
                    </div>
                  </div>

                  {/* Bottom Column Numbers */}
                  <div
                    className="flex items-center justify-center font-mono text-label-sm text-dark-on-surface-variant tabular-nums select-none"
                    style={{ gap: `${cellGap}px`, paddingLeft: '22px' }}
                  >
                    {Array.from({ length: sizeProfile.cols }, (_, idx) => {
                      const colNum = idx + 1;
                      const showNum = sizeProfile.cols <= 45 || colNum % 5 === 0 || colNum === centerCol;
                      return (
                        <span
                          key={colNum}
                          style={{ width: `${cellSize}px` }}
                          className={`text-center ${colNum === centerCol ? 'text-led-red font-bold' : ''}`}
                        >
                          {showNum ? colNum : ''}
                        </span>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="w-full flex items-center justify-center py-gutter-md">
                  <PatternCanvas
                    grid={gridData}
                    mode={primaryMode}
                    width={460}
                    height={460}
                    className="max-w-full h-auto"
                    options={renderOptions}
                  />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-gutter-sm text-body-sm text-dark-on-surface-variant">
              <span>
                {isAdmin
                  ? 'Click or drag on any LED cell in Square mode to paint. Changes sync live to Radial and 3/4 Arc previews.'
                  : 'Square, Radial (360°), and 3/4 Arc (270°) projections share the same calibrated pixel matrix.'}
              </span>
              <span className="font-mono text-label-sm text-led-green">{statusToast}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Dedicated Side-by-Side Image Comparison Section */}
      <section aria-label="Side-by-Side Image Comparison" className="bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md border-b border-dark-outline-variant pb-gutter-sm">
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-md text-dark-on-surface">
              Side-by-Side Image Comparison
            </h2>
            <p className="text-body-sm text-dark-on-surface-variant">
              Compare Square, Radial, and 3/4 Arc projections simultaneously with independent selectors and combined PNG download.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-xs">
            <span className="font-label text-label-sm text-dark-on-surface-variant mr-gutter-xs">
              Presets:
            </span>
            {COMPARISON_PRESETS.map((preset) => {
              const active = leftMode === preset.left && rightMode === preset.right;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setLeftMode(preset.left);
                    setRightMode(preset.right);
                  }}
                  className={
                    active
                      ? 'px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container border border-dark-secondary font-label text-label-sm text-dark-secondary whitespace-nowrap shrink-0 cursor-pointer'
                      : 'px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container border border-dark-outline-variant font-label text-label-sm text-dark-on-surface-variant hover:text-dark-on-surface whitespace-nowrap shrink-0 cursor-pointer'
                  }
                >
                  {preset.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleExportCombinedPng}
              className="inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded-sm bg-dark-primary text-dark-on-primary font-label text-label-sm hover:bg-dark-secondary whitespace-nowrap shrink-0 cursor-pointer ml-gutter-xs"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                download
              </span>
              <span>Download Both Previews (PNG)</span>
            </button>
          </div>
        </div>

        {/* Equally Sized Dual Preview Panels (Vertical on mobile) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
          {/* LEFT PREVIEW */}
          <div className="bg-dark-surface-container-lowest border border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <span className="font-headline text-title-md text-dark-on-surface">
                  LEFT PREVIEW
                </span>
                <button
                  type="button"
                  onClick={() => handleExportPng(leftMode)}
                  title="Download Left Preview PNG"
                  className="inline-flex items-center gap-1 px-gutter-xs py-0.5 rounded-sm bg-dark-surface-container border border-dark-outline-variant font-mono text-label-sm text-dark-on-surface-variant hover:text-dark-secondary hover:border-dark-secondary cursor-pointer"
                >
                  <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                    download
                  </span>
                  <span>PNG</span>
                </button>
              </div>
              <div className="inline-flex items-center gap-gutter-xs" role="group" aria-label="Left preview mode">
                {(['square', 'radial', 'arc'] as ProjectionMode[]).map((m) => {
                  const active = leftMode === m;
                  const activeClass =
                    m === 'square'
                      ? 'border-led-orange text-led-orange'
                      : m === 'radial'
                        ? 'border-led-cyan text-led-cyan'
                        : 'border-led-purple text-led-purple';
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setLeftMode(m)}
                      className={
                        active
                          ? `px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container border font-label text-label-sm cursor-pointer ${activeClass}`
                          : 'px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface-variant font-label text-label-sm hover:text-dark-on-surface cursor-pointer'
                      }
                    >
                      {m === 'square' ? 'Square' : m === 'radial' ? 'Radial' : '3/4 Arc'}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex-1 min-h-80 flex items-center justify-center bg-dark-surface border border-dark-outline-variant rounded p-gutter-sm">
              <PatternCanvas
                grid={gridData}
                mode={leftMode}
                width={460}
                height={360}
                className="max-w-full h-auto"
                options={renderOptions}
              />
            </div>
          </div>

          {/* RIGHT PREVIEW */}
          <div className="bg-dark-surface-container-lowest border border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <span className="font-headline text-title-md text-dark-on-surface">
                  RIGHT PREVIEW
                </span>
                <button
                  type="button"
                  onClick={() => handleExportPng(rightMode)}
                  title="Download Right Preview PNG"
                  className="inline-flex items-center gap-1 px-gutter-xs py-0.5 rounded-sm bg-dark-surface-container border border-dark-outline-variant font-mono text-label-sm text-dark-on-surface-variant hover:text-dark-secondary hover:border-dark-secondary cursor-pointer"
                >
                  <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                    download
                  </span>
                  <span>PNG</span>
                </button>
              </div>
              <div className="inline-flex items-center gap-gutter-xs" role="group" aria-label="Right preview mode">
                {(['square', 'radial', 'arc'] as ProjectionMode[]).map((m) => {
                  const active = rightMode === m;
                  const activeClass =
                    m === 'square'
                      ? 'border-led-orange text-led-orange'
                      : m === 'radial'
                        ? 'border-led-cyan text-led-cyan'
                        : 'border-led-purple text-led-purple';
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setRightMode(m)}
                      className={
                        active
                          ? `px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container border font-label text-label-sm cursor-pointer ${activeClass}`
                          : 'px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface-variant font-label text-label-sm hover:text-dark-on-surface cursor-pointer'
                      }
                    >
                      {m === 'square' ? 'Square' : m === 'radial' ? 'Radial' : '3/4 Arc'}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex-1 min-h-80 flex items-center justify-center bg-dark-surface border border-dark-outline-variant rounded p-gutter-sm">
              <PatternCanvas
                grid={gridData}
                mode={rightMode}
                width={460}
                height={360}
                className="max-w-full h-auto"
                options={renderOptions}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Save Pattern Modal (Admin Only) */}
      {isAdmin && showSaveModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="save-modal-title"
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-gutter-md"
        >
          <form
            onSubmit={handleConfirmSave}
            className="w-full max-w-md bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between border-b border-dark-outline-variant pb-gutter-xs">
              <h2 id="save-modal-title" className="font-headline text-title-lg text-dark-on-surface">
                Save LED Pattern to Studio
              </h2>
              <button
                type="button"
                onClick={() => setShowSaveModal(false)}
                className="text-dark-on-surface-variant hover:text-dark-on-surface cursor-pointer"
                aria-label="Close save dialog"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-dark-on-surface">Pattern Name</span>
              <input
                type="text"
                required
                value={patternName}
                onChange={(e) => setPatternName(e.target.value)}
                placeholder="e.g. Aurora Chevron Wave"
                className="w-full rounded bg-dark-surface-container border border-dark-outline-variant px-gutter-md py-gutter-sm text-body-md text-dark-on-surface focus:border-dark-secondary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-dark-on-surface">Notes / Description</span>
              <textarea
                rows={2}
                value={patternDesc}
                onChange={(e) => setPatternDesc(e.target.value)}
                placeholder="Controller calibration notes..."
                className="w-full rounded bg-dark-surface-container border border-dark-outline-variant px-gutter-md py-gutter-sm text-body-md text-dark-on-surface focus:border-dark-secondary focus:outline-none"
              />
            </label>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-dark-on-surface">Visibility Status</span>
              <div className="grid grid-cols-2 gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => setPatternStatus('Published')}
                  className={`px-gutter-md py-gutter-xs rounded border font-label text-label-md cursor-pointer ${
                    patternStatus === 'Published'
                      ? 'bg-dark-surface-container border-led-green text-led-green'
                      : 'bg-dark-surface-container border-dark-outline-variant text-dark-on-surface-variant'
                  }`}
                >
                  Published (Gallery)
                </button>
                <button
                  type="button"
                  onClick={() => setPatternStatus('Draft')}
                  className={`px-gutter-md py-gutter-xs rounded border font-label text-label-md cursor-pointer ${
                    patternStatus === 'Draft'
                      ? 'bg-dark-surface-container border-led-orange text-led-orange'
                      : 'bg-dark-surface-container border-dark-outline-variant text-dark-on-surface-variant'
                  }`}
                >
                  Draft (Admin Only)
                </button>
              </div>
            </div>

            {saveError && (
              <p className="font-mono text-label-sm text-dark-error">{saveError}</p>
            )}

            <div className="flex items-center justify-end gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                onClick={() => setShowSaveModal(false)}
                className="px-gutter-md py-gutter-xs rounded bg-dark-surface-container border border-dark-outline-variant font-label text-label-md text-dark-on-surface cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-gutter-md py-gutter-xs rounded bg-dark-primary text-dark-on-primary font-label text-label-md hover:bg-dark-secondary disabled:opacity-50 cursor-pointer"
              >
                {isSaving ? 'Saving...' : 'Save to Studio'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
