import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  getFirebaseAuthErrorMessage,
  googleProvider,
  handleFirestoreError,
  OperationType,
  storage,
  testFirestoreConnection,
} from '../firebase';
import {
  createDefaultPattern,
  flattenGrid,
  INITIAL_PATTERNS,
  INITIAL_VIDEOS,
  LED_SIZES,
  unflattenGrid,
} from '../data/ledProfiles';
import {
  HardwareVideo,
  LedGrid,
  LedPattern,
  PageRoute,
  ProjectionMode,
  ScreenshotImportRecord,
  VideoCategory,
} from '../types/studio';

interface NavigationState {
  route: PageRoute;
  patternId: string;
  videoId: string;
}

export interface SavePatternInput {
  id?: string | null;
  name: string;
  description?: string;
  sizeIdx: number;
  grid: LedGrid;
  defaultMode: ProjectionMode;
  status: 'Published' | 'Draft';
  screenshotUrl?: string;
}

export interface SaveVideoInput {
  id?: string | null;
  title: string;
  description: string;
  category: VideoCategory;
  duration: string;
  sizeLabel: string;
  variant: 'chevron' | 'radial' | 'border' | 'ws2811';
  status: 'Published' | 'Draft';
  videoUrl?: string;
  thumbnailUrl?: string;
}

interface StudioContextValue {
  route: PageRoute;
  selectedPatternId: string;
  selectedVideoId: string;
  patterns: LedPattern[];
  videos: HardwareVideo[];
  screenshotImports: ScreenshotImportRecord[];
  activeSizeIdx: number;
  editingPatternId: string | null;
  importedGrid: { sizeIdx: number; grid: LedGrid; screenshotUrl?: string; importId?: string } | null;
  screenshotImportCount: number;
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  authLoading: boolean;
  authError: string | null;
  popupBlocked: boolean;
  dbLoading: boolean;
  syncError: string | null;
  signInAdmin: () => Promise<void>;
  signInAdminWithRedirect: () => Promise<void>;
  signOutAdmin: () => Promise<void>;
  navigate: (
    route: PageRoute,
    opts?: { patternId?: string; videoId?: string; sizeIdx?: number; editPatternId?: string | null }
  ) => void;
  setActiveSizeIdx: (idx: number) => void;
  getSizeGrid: (sizeIdx: number) => LedGrid;
  setSizeGrid: (sizeIdx: number, grid: LedGrid) => void;
  setImportedGrid: (
    payload: { sizeIdx: number; grid: LedGrid; screenshotUrl?: string; importId?: string } | null
  ) => void;
  savePattern: (input: SavePatternInput) => Promise<LedPattern>;
  togglePublishPattern: (id: string) => Promise<void>;
  deletePattern: (id: string) => Promise<void>;
  saveVideo: (input: SaveVideoInput) => Promise<HardwareVideo>;
  togglePublishVideo: (id: string) => Promise<void>;
  deleteVideo: (id: string) => Promise<void>;
  uploadFileToStorage: (
    folder: 'screenshots' | 'videos' | 'thumbnails' | 'patterns',
    file: File,
    onProgress?: (pct: number) => void
  ) => Promise<string>;
  createScreenshotImport: (input: {
    fileName: string;
    storageUrl?: string;
    sizeIdx: number;
    grid: LedGrid;
    status: 'PendingReview' | 'Approved' | 'SavedDraft';
  }) => Promise<ScreenshotImportRecord>;
  updateScreenshotImportStatus: (
    id: string,
    status: 'PendingReview' | 'Approved' | 'SavedDraft'
  ) => Promise<void>;
}

const StudioContext = createContext<StudioContextValue | null>(null);

const VALID_ROUTES: PageRoute[] = [
  'home',
  'designer',
  'sizes',
  'gallery',
  'viewer',
  'videos',
  'admin',
  'screenshot-upload',
];

function parseLocation(): NavigationState {
  const hashRaw = window.location.hash.replace(/^#\/?/, '');
  if (hashRaw.length > 0) {
    const [path, query] = hashRaw.split('?');
    const params = new URLSearchParams(query || '');
    const route = VALID_ROUTES.includes(path as PageRoute) ? (path as PageRoute) : 'home';
    return {
      route,
      patternId: params.get('pattern') || INITIAL_PATTERNS[0].id,
      videoId: params.get('video') || INITIAL_VIDEOS[0].id,
    };
  }

  const cleanPath = window.location.pathname.replace(/^\/+|\/+$/g, '');
  const searchParams = new URLSearchParams(window.location.search);
  const route = VALID_ROUTES.includes(cleanPath as PageRoute) ? (cleanPath as PageRoute) : 'home';
  return {
    route,
    patternId: searchParams.get('pattern') || INITIAL_PATTERNS[0].id,
    videoId: searchParams.get('video') || INITIAL_VIDEOS[0].id,
  };
}

function buildRouteUrl(route: PageRoute, patternId?: string, videoId?: string): string {
  const basePath = route === 'home' ? '/' : `/${route}`;
  const search = new URLSearchParams();
  if (route === 'viewer' && patternId) search.set('pattern', patternId);
  if (route === 'videos' && videoId) search.set('video', videoId);
  const q = search.toString();
  return q ? `${basePath}?${q}` : basePath;
}

function formatFirestoreDate(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString().slice(0, 10);
  }
  if (typeof val === 'string' && val.length >= 10) {
    return val.slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

function normalizeDuration(raw: string): string {
  const trimmed = raw.trim();
  if (/^[0-9]{1,2}:[0-9]{2}$/.test(trimmed)) return trimmed;
  return '03:30';
}

function mapDocToPattern(id: string, data: Record<string, unknown>): LedPattern | null {
  const rows = typeof data.rows === 'number' ? data.rows : 12;
  const cols = typeof data.cols === 'number' ? data.cols : 31;
  const sizeIdx = typeof data.sizeIdx === 'number' ? data.sizeIdx : 8;
  const pixels = Array.isArray(data.pixels) ? (data.pixels as string[]) : [];
  if (pixels.length === 0) return null;

  return {
    id,
    name: typeof data.name === 'string' ? data.name : 'Untitled Pattern',
    description: typeof data.description === 'string' ? data.description : '',
    sizeIdx,
    sizeLabel:
      typeof data.sizeLabel === 'string'
        ? data.sizeLabel
        : LED_SIZES[sizeIdx]?.label || '2 feet - 12x31',
    dims: typeof data.dims === 'string' ? data.dims : `${rows}x${cols}`,
    rows,
    cols,
    borderConfig: typeof data.borderConfig === 'string' ? data.borderConfig : undefined,
    ws2811Config: Boolean(data.ws2811Config),
    defaultMode:
      data.defaultMode === 'radial' || data.defaultMode === 'arc' ? data.defaultMode : 'square',
    status: data.status === 'Draft' ? 'Draft' : 'Published',
    grid: unflattenGrid(pixels, rows, cols),
    screenshotUrl: typeof data.screenshotUrl === 'string' ? data.screenshotUrl : undefined,
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : undefined,
    createdAt: formatFirestoreDate(data.createdAt),
    updatedAt: formatFirestoreDate(data.updatedAt),
    isSeedFallback: false,
  };
}

function mapDocToVideo(id: string, data: Record<string, unknown>): HardwareVideo {
  const cat =
    data.category === 'RADIAL' || data.category === 'BORDER' ? data.category : 'WS2811';
  const variant =
    data.variant === 'chevron' ||
    data.variant === 'radial' ||
    data.variant === 'border' ||
    data.variant === 'ws2811'
      ? data.variant
      : 'ws2811';
  return {
    id,
    title: typeof data.title === 'string' ? data.title : 'Hardware Demo',
    description: typeof data.description === 'string' ? data.description : '',
    category: cat,
    duration: typeof data.duration === 'string' ? data.duration : '03:00',
    sizeLabel: typeof data.sizeLabel === 'string' ? data.sizeLabel : '2 FEET (12x31)',
    variant,
    videoUrl: typeof data.videoUrl === 'string' ? data.videoUrl : undefined,
    thumbnailUrl: typeof data.thumbnailUrl === 'string' ? data.thumbnailUrl : undefined,
    status: data.status === 'Draft' ? 'Draft' : 'Published',
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : undefined,
    createdAt: formatFirestoreDate(data.createdAt),
    updatedAt: formatFirestoreDate(data.updatedAt),
    isSeedFallback: false,
  };
}

function validateStorageFile(
  folder: 'screenshots' | 'videos' | 'thumbnails' | 'patterns',
  file: File
): string | null {
  if (folder === 'videos') {
    const allowed = ['video/mp4', 'video/webm'];
    if (!allowed.includes(file.type)) {
      return 'Only MP4 or WebM video files are supported.';
    }
    if (file.size >= 150 * 1024 * 1024) {
      return 'Video file must be smaller than 150 MB.';
    }
    return null;
  }

  const allowedImages = ['image/png', 'image/jpeg', 'image/webp'];
  if (!allowedImages.includes(file.type)) {
    return 'Only PNG, JPG/JPEG, or WebP images are supported.';
  }
  const maxMb = folder === 'thumbnails' ? 10 : 25;
  if (file.size >= maxMb * 1024 * 1024) {
    return `Image file must be smaller than ${maxMb} MB.`;
  }
  return null;
}

function formatStorageError(error: unknown): string {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';
  switch (code) {
    case 'storage/unauthorized':
      return 'Firebase Storage denied this upload. Verify you are signed in as the Admin and that storage.rules are published in Firebase Console.';
    case 'storage/canceled':
      return 'File upload was canceled.';
    case 'storage/quota-exceeded':
      return 'Firebase Storage quota exceeded.';
    default:
      return error instanceof Error ? error.message : 'Unable to upload file to Firebase Storage.';
  }
}

export function StudioProvider({ children }: { children: React.ReactNode }) {
  const initialNav = parseLocation();
  const [route, setRoute] = useState<PageRoute>(initialNav.route);
  const [selectedPatternId, setSelectedPatternId] = useState<string>(initialNav.patternId);
  const [selectedVideoId, setSelectedVideoId] = useState<string>(initialNav.videoId);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [popupBlocked, setPopupBlocked] = useState<boolean>(false);

  const [firestorePatterns, setFirestorePatterns] = useState<LedPattern[] | null>(null);
  const [firestoreVideos, setFirestoreVideos] = useState<HardwareVideo[] | null>(null);
  const [screenshotImports, setScreenshotImports] = useState<ScreenshotImportRecord[]>([]);
  const [dbLoading, setDbLoading] = useState<boolean>(true);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [activeSizeIdx, setActiveSizeIdx] = useState<number>(8);
  const [editingPatternId, setEditingPatternId] = useState<string | null>(null);
  const [importedGrid, setImportedGrid] = useState<{
    sizeIdx: number;
    grid: LedGrid;
    screenshotUrl?: string;
    importId?: string;
  } | null>(null);

  // Per-size isolated working pattern state for all 19 LED configurations
  const [sizeGrids, setSizeGrids] = useState<Record<number, LedGrid>>({});
  const seedingRef = useRef<boolean>(false);
  const seededInSessionRef = useRef<boolean>(false);

  const getSizeGrid = useCallback(
    (sizeIdx: number): LedGrid => {
      const cached = sizeGrids[sizeIdx];
      if (cached && cached.length > 0) {
        return cached.map((r) => r.slice());
      }
      const profile = LED_SIZES[sizeIdx] || LED_SIZES[8];
      return createDefaultPattern(profile.rows, profile.cols);
    },
    [sizeGrids]
  );

  const setSizeGrid = useCallback((sizeIdx: number, grid: LedGrid) => {
    const cloned = grid.map((r) => r.slice());
    setSizeGrids((prev) => ({ ...prev, [sizeIdx]: cloned }));
  }, []);

  // Browser History (popstate) + Legacy Hash (hashchange) synchronization
  useEffect(() => {
    const syncFromUrl = () => {
      const next = parseLocation();
      setRoute(next.route);
      if (next.patternId) setSelectedPatternId(next.patternId);
      if (next.videoId) setSelectedVideoId(next.videoId);
    };
    window.addEventListener('popstate', syncFromUrl);
    window.addEventListener('hashchange', syncFromUrl);
    return () => {
      window.removeEventListener('popstate', syncFromUrl);
      window.removeEventListener('hashchange', syncFromUrl);
    };
  }, []);

  // Test Firestore connection + resolve any pending redirect sign-in on boot
  useEffect(() => {
    testFirestoreConnection();
    getRedirectResult(auth).catch((err) => {
      setAuthError(getFirebaseAuthErrorMessage(err));
    });
  }, []);

  // Firebase Auth listener + Admin verification
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError(null);
      setPopupBlocked(false);
      if (!nextUser) {
        setIsAdmin(false);
        setAuthReady(true);
        return;
      }

      if (!nextUser.emailVerified) {
        setIsAdmin(false);
        setAuthReady(true);
        return;
      }

      if (nextUser.email === BOOTSTRAPPED_ADMIN_EMAIL) {
        setIsAdmin(true);
        setAuthReady(true);
        return;
      }

      try {
        const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
        setIsAdmin(adminSnap.exists());
      } catch {
        setIsAdmin(false);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsubscribe();
  }, []);

  // Real-time Firestore subscriptions (scoped cleanly by role to satisfy security rules)
  useEffect(() => {
    if (!authReady) return;
    setDbLoading(true);
    setSyncError(null);

    const patternsQuery = isAdmin
      ? query(collection(db, 'patterns'))
      : query(collection(db, 'patterns'), where('status', '==', 'Published'));

    const videosQuery = isAdmin
      ? query(collection(db, 'videos'))
      : query(collection(db, 'videos'), where('status', '==', 'Published'));

    const unsubPatterns = onSnapshot(
      patternsQuery,
      (snapshot) => {
        const loaded: LedPattern[] = [];
        snapshot.forEach((docSnap) => {
          const mapped = mapDocToPattern(docSnap.id, docSnap.data() as Record<string, unknown>);
          if (mapped) loaded.push(mapped);
        });
        loaded.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
        setFirestorePatterns(loaded);
        setDbLoading(false);
      },
      (err) => {
        setDbLoading(false);
        setSyncError('Unable to sync published patterns from Firestore.');
        handleFirestoreError(err, OperationType.LIST, 'patterns');
      }
    );

    const unsubVideos = onSnapshot(
      videosQuery,
      (snapshot) => {
        const loaded: HardwareVideo[] = [];
        snapshot.forEach((docSnap) => {
          loaded.push(mapDocToVideo(docSnap.id, docSnap.data() as Record<string, unknown>));
        });
        loaded.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
        setFirestoreVideos(loaded);
      },
      (err) => {
        setSyncError('Unable to sync hardware videos from Firestore.');
        handleFirestoreError(err, OperationType.LIST, 'videos');
      }
    );

    let unsubImports: (() => void) | undefined;
    if (isAdmin) {
      unsubImports = onSnapshot(
        query(collection(db, 'screenshotImports')),
        (snapshot) => {
          const loaded: ScreenshotImportRecord[] = [];
          snapshot.forEach((docSnap) => {
            const d = docSnap.data() as Record<string, unknown>;
            loaded.push({
              id: docSnap.id,
              fileName: typeof d.fileName === 'string' ? d.fileName : 'screenshot.png',
              storageUrl: typeof d.storageUrl === 'string' ? d.storageUrl : undefined,
              sizeIdx: typeof d.sizeIdx === 'number' ? d.sizeIdx : 8,
              sizeLabel: typeof d.sizeLabel === 'string' ? d.sizeLabel : '2 feet - 12x31',
              rows: typeof d.rows === 'number' ? d.rows : 12,
              cols: typeof d.cols === 'number' ? d.cols : 31,
              pixels: Array.isArray(d.pixels) ? (d.pixels as string[]) : [],
              status:
                d.status === 'Approved' || d.status === 'SavedDraft'
                  ? d.status
                  : 'PendingReview',
              ownerUid: typeof d.ownerUid === 'string' ? d.ownerUid : '',
              createdAt: formatFirestoreDate(d.createdAt),
            });
          });
          setScreenshotImports(loaded);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'screenshotImports');
        }
      );
    } else {
      setScreenshotImports([]);
    }

    return () => {
      unsubPatterns();
      unsubVideos();
      if (unsubImports) unsubImports();
    };
  }, [authReady, isAdmin]);

  // Seed initial patterns, videos, and 19 LED sizes when Admin connects to an empty database
  useEffect(() => {
    if (!authReady || !isAdmin || !user || seedingRef.current) return;
    if (firestorePatterns === null || firestoreVideos === null) return;

    if (firestorePatterns.length === 0 && firestoreVideos.length === 0) {
      seedingRef.current = true;
      (async () => {
        try {
          for (const p of INITIAL_PATTERNS) {
            const profile = LED_SIZES[p.sizeIdx] || LED_SIZES[8];
            const payload: Record<string, unknown> = {
              name: p.name,
              description: p.description,
              sizeIdx: profile.idx,
              sizeLabel: profile.label,
              dims: p.dims,
              rows: p.rows,
              cols: p.cols,
              ws2811Config: profile.isWs2811,
              pixels: flattenGrid(p.grid),
              defaultMode: p.defaultMode,
              status: p.status,
              ownerUid: user.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            if (profile.borderConfig) {
              payload.borderConfig = profile.borderConfig;
            }
            await setDoc(doc(db, 'patterns', p.id), payload);
          }

          for (const v of INITIAL_VIDEOS) {
            await setDoc(doc(db, 'videos', v.id), {
              title: v.title,
              description: v.description,
              category: v.category,
              duration: normalizeDuration(v.duration),
              sizeLabel: v.sizeLabel,
              variant: v.variant,
              status: v.status,
              ownerUid: user.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }

          for (const sz of LED_SIZES) {
            await setDoc(doc(db, 'ledSizes', `size-${String(sz.idx).padStart(2, '0')}`), {
              idx: sz.idx,
              label: sz.label,
              rows: sz.rows,
              cols: sz.cols,
              totalPixels: sz.totalPixels,
              controllerType: sz.controllerType,
            });
          }
          seededInSessionRef.current = true;
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, 'seed-initial-data');
        }
      })();
    } else if (firestorePatterns.length > 0 || firestoreVideos.length > 0) {
      seededInSessionRef.current = true;
    }
  }, [authReady, isAdmin, user, firestorePatterns, firestoreVideos]);

  // Expose live Firestore data, falling back to read-only INITIAL_* when Firestore is not yet seeded
  const patterns = useMemo(() => {
    if (firestorePatterns && (firestorePatterns.length > 0 || seededInSessionRef.current)) {
      return firestorePatterns;
    }
    return isAdmin
      ? INITIAL_PATTERNS
      : INITIAL_PATTERNS.filter((p) => p.status === 'Published');
  }, [firestorePatterns, isAdmin]);

  const videos = useMemo(() => {
    if (firestoreVideos && (firestoreVideos.length > 0 || seededInSessionRef.current)) {
      return firestoreVideos;
    }
    return isAdmin
      ? INITIAL_VIDEOS
      : INITIAL_VIDEOS.filter((v) => v.status === 'Published');
  }, [firestoreVideos, isAdmin]);

  const verifyAdminAccount = useCallback(async (signedUser: User) => {
    if (!signedUser.emailVerified) {
      await signOut(auth);
      setAuthError('Your Google account email must be verified to access Admin Studio.');
      return;
    }
    if (signedUser.email !== BOOTSTRAPPED_ADMIN_EMAIL) {
      const adminSnap = await getDoc(doc(db, 'admins', signedUser.uid));
      if (!adminSnap.exists()) {
        setAuthError(
          `Signed in as ${signedUser.email}, which is not registered as a Studio Administrator.`
        );
      }
    }
  }, []);

  const signInAdmin = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    setPopupBlocked(false);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      await verifyAdminAccount(result.user);
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      if (code === 'auth/popup-blocked') {
        setPopupBlocked(true);
      }
      setAuthError(getFirebaseAuthErrorMessage(err));
    } finally {
      setAuthLoading(false);
    }
  }, [verifyAdminAccount]);

  const signInAdminWithRedirect = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (err) {
      setAuthError(getFirebaseAuthErrorMessage(err));
      setAuthLoading(false);
    }
  }, []);

  const signOutAdmin = useCallback(async () => {
    setAuthLoading(true);
    try {
      await signOut(auth);
      setIsAdmin(false);
      setAuthError(null);
      setPopupBlocked(false);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const navigate = useCallback(
    (
      nextRoute: PageRoute,
      opts?: { patternId?: string; videoId?: string; sizeIdx?: number; editPatternId?: string | null }
    ) => {
      if (opts?.sizeIdx !== undefined) {
        setActiveSizeIdx(opts.sizeIdx);
      }
      if (opts?.editPatternId !== undefined) {
        setEditingPatternId(opts.editPatternId);
      } else if (nextRoute === 'designer' && opts?.sizeIdx !== undefined) {
        setEditingPatternId(null);
      }

      const nextPattern = opts?.patternId ?? selectedPatternId;
      const nextVideo = opts?.videoId ?? selectedVideoId;
      if (opts?.patternId) setSelectedPatternId(opts.patternId);
      if (opts?.videoId) setSelectedVideoId(opts.videoId);

      setRoute(nextRoute);
      const nextUrl = buildRouteUrl(nextRoute, nextPattern, nextVideo);
      if (window.location.pathname + window.location.search !== nextUrl || window.location.hash) {
        window.history.pushState(null, '', nextUrl);
      }
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    },
    [selectedPatternId, selectedVideoId]
  );

  const savePattern = useCallback(
    async (input: SavePatternInput): Promise<LedPattern> => {
      if (!isAdmin || !user) {
        throw new Error('Administrator authentication is required to save patterns.');
      }
      const profile = LED_SIZES[input.sizeIdx] || LED_SIZES[8];
      const clonedGrid = input.grid.map((row) => row.slice());
      const pixels = flattenGrid(clonedGrid);
      const existing = input.id ? patterns.find((p) => p.id === input.id) : undefined;
      const targetId = existing ? existing.id : `pat-${Date.now().toString(36)}`;
      const cleanName =
        input.name.trim().slice(0, 120) || `Custom ${profile.rows}x${profile.cols} Pattern`;
      const cleanDesc = (
        input.description?.trim() ||
        existing?.description ||
        `Calibrated ${profile.label} LED matrix composition (${profile.totalPixels} LEDs).`
      ).slice(0, 500);

      const docRef = doc(db, 'patterns', targetId);
      const nowDate = new Date().toISOString().slice(0, 10);

      try {
        if (existing && !existing.isSeedFallback) {
          const updatePayload: Record<string, unknown> = {
            name: cleanName,
            description: cleanDesc,
            sizeIdx: profile.idx,
            sizeLabel: profile.label,
            dims: `${profile.rows}x${profile.cols}`,
            rows: profile.rows,
            cols: profile.cols,
            borderConfig: profile.borderConfig ? profile.borderConfig : deleteField(),
            ws2811Config: profile.isWs2811,
            pixels,
            defaultMode: input.defaultMode,
            status: input.status,
            updatedAt: serverTimestamp(),
          };
          if (input.screenshotUrl) {
            updatePayload.screenshotUrl = input.screenshotUrl.slice(0, 1000);
          }
          await updateDoc(docRef, updatePayload);
        } else {
          const createPayload: Record<string, unknown> = {
            name: cleanName,
            description: cleanDesc,
            sizeIdx: profile.idx,
            sizeLabel: profile.label,
            dims: `${profile.rows}x${profile.cols}`,
            rows: profile.rows,
            cols: profile.cols,
            ws2811Config: profile.isWs2811,
            pixels,
            defaultMode: input.defaultMode,
            status: input.status,
            ownerUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (profile.borderConfig) {
            createPayload.borderConfig = profile.borderConfig;
          }
          if (input.screenshotUrl) {
            createPayload.screenshotUrl = input.screenshotUrl.slice(0, 1000);
          }
          await setDoc(docRef, createPayload);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `patterns/${targetId}`);
      }

      setSizeGrid(profile.idx, clonedGrid);
      setEditingPatternId(targetId);

      return {
        id: targetId,
        name: cleanName,
        description: cleanDesc,
        sizeIdx: profile.idx,
        sizeLabel: profile.label,
        dims: `${profile.rows}x${profile.cols}`,
        rows: profile.rows,
        cols: profile.cols,
        borderConfig: profile.borderConfig,
        ws2811Config: profile.isWs2811,
        defaultMode: input.defaultMode,
        status: input.status,
        grid: clonedGrid,
        screenshotUrl: input.screenshotUrl,
        ownerUid: user.uid,
        createdAt: existing?.createdAt || nowDate,
        updatedAt: nowDate,
      };
    },
    [isAdmin, user, patterns, setSizeGrid]
  );

  const togglePublishPattern = useCallback(
    async (id: string) => {
      if (!isAdmin || !user) return;
      const target = patterns.find((p) => p.id === id);
      if (!target) return;
      const nextStatus = target.status === 'Published' ? 'Draft' : 'Published';
      const docRef = doc(db, 'patterns', id);
      try {
        if (target.isSeedFallback) {
          const profile = LED_SIZES[target.sizeIdx] || LED_SIZES[8];
          const createPayload: Record<string, unknown> = {
            name: target.name,
            description: target.description,
            sizeIdx: profile.idx,
            sizeLabel: profile.label,
            dims: target.dims,
            rows: target.rows,
            cols: target.cols,
            ws2811Config: profile.isWs2811,
            pixels: flattenGrid(target.grid),
            defaultMode: target.defaultMode,
            status: nextStatus,
            ownerUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (profile.borderConfig) {
            createPayload.borderConfig = profile.borderConfig;
          }
          await setDoc(docRef, createPayload);
        } else {
          await updateDoc(docRef, {
            status: nextStatus,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `patterns/${id}`);
      }
    },
    [isAdmin, user, patterns]
  );

  const deletePattern = useCallback(
    async (id: string) => {
      if (!isAdmin || !user) return;
      try {
        await deleteDoc(doc(db, 'patterns', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `patterns/${id}`);
      }
    },
    [isAdmin, user]
  );

  const saveVideo = useCallback(
    async (input: SaveVideoInput): Promise<HardwareVideo> => {
      if (!isAdmin || !user) {
        throw new Error('Administrator authentication is required to manage videos.');
      }
      const existing = input.id ? videos.find((v) => v.id === input.id) : undefined;
      const targetId = existing ? existing.id : `vid-${Date.now().toString(36)}`;
      const cleanTitle = input.title.trim().slice(0, 160) || 'Hardware Demo Run';
      const cleanDesc = input.description.trim().slice(0, 800);
      const cleanDuration = normalizeDuration(input.duration);
      const cleanSize = input.sizeLabel.trim().slice(0, 80) || '2 FEET (12x31)';
      const docRef = doc(db, 'videos', targetId);

      try {
        if (existing && !existing.isSeedFallback) {
          const updatePayload: Record<string, unknown> = {
            title: cleanTitle,
            description: cleanDesc,
            category: input.category,
            duration: cleanDuration,
            sizeLabel: cleanSize,
            variant: input.variant,
            status: input.status,
            updatedAt: serverTimestamp(),
          };
          if (input.videoUrl) updatePayload.videoUrl = input.videoUrl.slice(0, 1000);
          if (input.thumbnailUrl) updatePayload.thumbnailUrl = input.thumbnailUrl.slice(0, 1000);
          await updateDoc(docRef, updatePayload);
        } else {
          const createPayload: Record<string, unknown> = {
            title: cleanTitle,
            description: cleanDesc,
            category: input.category,
            duration: cleanDuration,
            sizeLabel: cleanSize,
            variant: input.variant,
            status: input.status,
            ownerUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (input.videoUrl) createPayload.videoUrl = input.videoUrl.slice(0, 1000);
          if (input.thumbnailUrl) createPayload.thumbnailUrl = input.thumbnailUrl.slice(0, 1000);
          await setDoc(docRef, createPayload);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `videos/${targetId}`);
      }

      const nowDate = new Date().toISOString().slice(0, 10);
      return {
        id: targetId,
        title: cleanTitle,
        description: cleanDesc,
        category: input.category,
        duration: cleanDuration,
        sizeLabel: cleanSize,
        variant: input.variant,
        status: input.status,
        videoUrl: input.videoUrl,
        thumbnailUrl: input.thumbnailUrl,
        ownerUid: user.uid,
        createdAt: existing?.createdAt || nowDate,
        updatedAt: nowDate,
      };
    },
    [isAdmin, user, videos]
  );

  const togglePublishVideo = useCallback(
    async (id: string) => {
      if (!isAdmin || !user) return;
      const target = videos.find((v) => v.id === id);
      if (!target) return;
      const nextStatus = target.status === 'Published' ? 'Draft' : 'Published';
      const docRef = doc(db, 'videos', id);
      try {
        if (target.isSeedFallback) {
          const createPayload: Record<string, unknown> = {
            title: target.title,
            description: target.description,
            category: target.category,
            duration: normalizeDuration(target.duration),
            sizeLabel: target.sizeLabel,
            variant: target.variant,
            status: nextStatus,
            ownerUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (target.videoUrl) createPayload.videoUrl = target.videoUrl.slice(0, 1000);
          if (target.thumbnailUrl) createPayload.thumbnailUrl = target.thumbnailUrl.slice(0, 1000);
          await setDoc(docRef, createPayload);
        } else {
          await updateDoc(docRef, {
            status: nextStatus,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `videos/${id}`);
      }
    },
    [isAdmin, user, videos]
  );

  const deleteVideo = useCallback(
    async (id: string) => {
      if (!isAdmin || !user) return;
      try {
        await deleteDoc(doc(db, 'videos', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `videos/${id}`);
      }
    },
    [isAdmin, user]
  );

  const uploadFileToStorage = useCallback(
    (
      folder: 'screenshots' | 'videos' | 'thumbnails' | 'patterns',
      file: File,
      onProgress?: (pct: number) => void
    ): Promise<string> => {
      if (!isAdmin || !user) {
        return Promise.reject(new Error('Administrator sign-in required for Storage uploads.'));
      }
      const validationError = validateStorageFile(folder, file);
      if (validationError) {
        return Promise.reject(new Error(validationError));
      }

      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const storageRef = ref(storage, `${folder}/${user.uid}/${Date.now()}-${safeName}`);
      const task = uploadBytesResumable(storageRef, file, {
        contentType: file.type || undefined,
      });

      return new Promise((resolve, reject) => {
        task.on(
          'state_changed',
          (snapshot) => {
            if (onProgress && snapshot.totalBytes > 0) {
              onProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
            }
          },
          (error) => {
            reject(new Error(formatStorageError(error)));
          },
          async () => {
            try {
              const url = await getDownloadURL(task.snapshot.ref);
              resolve(url);
            } catch (err) {
              reject(new Error(formatStorageError(err)));
            }
          }
        );
      });
    },
    [isAdmin, user]
  );

  const createScreenshotImport = useCallback(
    async (input: {
      fileName: string;
      storageUrl?: string;
      sizeIdx: number;
      grid: LedGrid;
      status: 'PendingReview' | 'Approved' | 'SavedDraft';
    }): Promise<ScreenshotImportRecord> => {
      if (!isAdmin || !user) {
        throw new Error('Administrator authentication required.');
      }
      const profile = LED_SIZES[input.sizeIdx] || LED_SIZES[8];
      const importId = `imp-${Date.now().toString(36)}`;
      const pixels = flattenGrid(input.grid);
      const payload: Record<string, unknown> = {
        fileName: input.fileName.slice(0, 200) || 'screenshot.png',
        sizeIdx: profile.idx,
        sizeLabel: profile.label,
        rows: profile.rows,
        cols: profile.cols,
        pixels,
        status: input.status,
        ownerUid: user.uid,
        createdAt: serverTimestamp(),
      };
      if (input.storageUrl) {
        payload.storageUrl = input.storageUrl.slice(0, 1000);
      }

      try {
        await setDoc(doc(db, 'screenshotImports', importId), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `screenshotImports/${importId}`);
      }

      return {
        id: importId,
        fileName: input.fileName,
        storageUrl: input.storageUrl,
        sizeIdx: profile.idx,
        sizeLabel: profile.label,
        rows: profile.rows,
        cols: profile.cols,
        pixels,
        status: input.status,
        ownerUid: user.uid,
        createdAt: new Date().toISOString().slice(0, 10),
      };
    },
    [isAdmin, user]
  );

  const updateScreenshotImportStatus = useCallback(
    async (id: string, status: 'PendingReview' | 'Approved' | 'SavedDraft') => {
      if (!isAdmin || !user) return;
      try {
        await updateDoc(doc(db, 'screenshotImports', id), { status });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `screenshotImports/${id}`);
      }
    },
    [isAdmin, user]
  );

  return (
    <StudioContext.Provider
      value={{
        route,
        selectedPatternId,
        selectedVideoId,
        patterns,
        videos,
        screenshotImports,
        activeSizeIdx,
        editingPatternId,
        importedGrid,
        screenshotImportCount: screenshotImports.length,
        user,
        authReady,
        isAdmin,
        authLoading,
        authError,
        popupBlocked,
        dbLoading,
        syncError,
        signInAdmin,
        signInAdminWithRedirect,
        signOutAdmin,
        navigate,
        setActiveSizeIdx,
        getSizeGrid,
        setSizeGrid,
        setImportedGrid,
        savePattern,
        togglePublishPattern,
        deletePattern,
        saveVideo,
        togglePublishVideo,
        deleteVideo,
        uploadFileToStorage,
        createScreenshotImport,
        updateScreenshotImportStatus,
      }}
    >
      {children}
    </StudioContext.Provider>
  );
}

export function useStudio(): StudioContextValue {
  const ctx = useContext(StudioContext);
  if (!ctx) {
    throw new Error('useStudio must be used inside StudioProvider');
  }
  return ctx;
}
