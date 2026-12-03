import { useEffect, useRef } from 'react';
import { LedGrid, ProjectionMode } from '../types/studio';
import { RenderOptions, renderProjectionToCanvas } from '../utils/canvasRenderer';

interface PatternCanvasProps {
  grid: LedGrid;
  mode: ProjectionMode;
  width: number;
  height: number;
  className?: string;
  options?: RenderOptions;
}

export function PatternCanvas({
  grid,
  mode,
  width,
  height,
  className = 'w-full h-auto',
  options,
}: PatternCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!canvasRef.current || !Array.isArray(grid) || !grid.length || !Array.isArray(grid[0])) return;
    renderProjectionToCanvas(canvasRef.current, grid, mode, options);
  }, [grid, mode, width, height, options]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className={className}
    />
  );
}
