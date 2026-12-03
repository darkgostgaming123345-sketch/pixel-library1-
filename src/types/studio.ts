export type LedColor = string | null;

export type LedGrid = LedColor[][];

export type ProjectionMode = 'square' | 'radial' | 'arc';

export type PageRoute =
  | 'home'
  | 'designer'
  | 'sizes'
  | 'gallery'
  | 'viewer'
  | 'videos'
  | 'admin'
  | 'screenshot-upload';

export interface LedSizeProfile {
  idx: number;
  label: string;
  shortLabel: string;
  rows: number;
  cols: number;
  totalPixels: number;
  controllerType: string;
  isBorder: boolean;
  borderConfig?: string;
  isWs2811: boolean;
}

export interface LedPattern {
  id: string;
  name: string;
  description: string;
  sizeIdx: number;
  sizeLabel: string;
  dims: string;
  rows: number;
  cols: number;
  borderConfig?: string;
  ws2811Config: boolean;
  defaultMode: ProjectionMode;
  status: 'Published' | 'Draft';
  grid: LedGrid;
  screenshotUrl?: string;
  ownerUid?: string;
  createdAt?: string;
  updatedAt: string;
  isSeedFallback?: boolean;
}

export type VideoCategory = 'WS2811' | 'RADIAL' | 'BORDER';

export interface HardwareVideo {
  id: string;
  title: string;
  category: VideoCategory;
  duration: string;
  description: string;
  sizeLabel: string;
  variant: 'chevron' | 'radial' | 'border' | 'ws2811';
  videoUrl?: string;
  thumbnailUrl?: string;
  status: 'Published' | 'Draft';
  ownerUid?: string;
  createdAt?: string;
  updatedAt?: string;
  isSeedFallback?: boolean;
}

export interface ScreenshotImportRecord {
  id: string;
  fileName: string;
  storageUrl?: string;
  sizeIdx: number;
  sizeLabel: string;
  rows: number;
  cols: number;
  pixels: string[];
  status: 'PendingReview' | 'Approved' | 'SavedDraft';
  ownerUid: string;
  createdAt: string;
}
