import React, { useMemo, useState } from 'react';
import { useStudio } from '../context/StudioContext';
import { LED_SIZES } from '../data/ledProfiles';
import { HardwareVideo, LedPattern, VideoCategory } from '../types/studio';

type ConfirmAction =
  | { kind: 'delete-pattern'; item: LedPattern }
  | { kind: 'toggle-pattern'; item: LedPattern }
  | { kind: 'delete-video'; item: HardwareVideo }
  | { kind: 'toggle-video'; item: HardwareVideo };

export function AdminDashboardPage() {
  const {
    user,
    patterns,
    videos,
    screenshotImportCount,
    navigate,
    togglePublishPattern,
    deletePattern,
    saveVideo,
    togglePublishVideo,
    deleteVideo,
    uploadFileToStorage,
    signOutAdmin,
  } = useStudio();

  const [showVideoModal, setShowVideoModal] = useState(false);
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [videoTitle, setVideoTitle] = useState('');
  const [videoCat, setVideoCat] = useState<VideoCategory>('WS2811');
  const [videoDuration, setVideoDuration] = useState('03:30');
  const [videoSize, setVideoSize] = useState('2 FEET (12x31)');
  const [videoDesc, setVideoDesc] = useState('');
  const [videoStatus, setVideoStatus] = useState<'Published' | 'Draft'>('Published');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [thumbFile, setThumbFile] = useState<File | null>(null);
  const [existingVideoUrl, setExistingVideoUrl] = useState<string | undefined>(undefined);
  const [existingThumbUrl, setExistingThumbUrl] = useState<string | undefined>(undefined);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [isSubmittingVideo, setIsSubmittingVideo] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);

  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [adminMessage, setAdminMessage] = useState<string | null>(null);

  const publishedCount = useMemo(
    () => patterns.filter((p) => p.status === 'Published').length,
    [patterns]
  );

  const publishedVideosCount = useMemo(
    () => videos.filter((v) => v.status === 'Published').length,
    [videos]
  );

  const displayName = user?.displayName || 'Studio Administrator';
  const displayEmail = user?.email || 'Verified Admin';
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || '')
    .join('') || 'AD';

  const openNewVideoModal = () => {
    setEditingVideoId(null);
    setVideoTitle('');
    setVideoCat('WS2811');
    setVideoDuration('03:30');
    setVideoSize('2 FEET (12x31)');
    setVideoDesc('');
    setVideoStatus('Published');
    setVideoFile(null);
    setThumbFile(null);
    setExistingVideoUrl(undefined);
    setExistingThumbUrl(undefined);
    setUploadProgress(0);
    setVideoError(null);
    setShowVideoModal(true);
  };

  const openEditVideoModal = (v: HardwareVideo) => {
    setEditingVideoId(v.id);
    setVideoTitle(v.title);
    setVideoCat(v.category);
    setVideoDuration(v.duration);
    setVideoSize(v.sizeLabel);
    setVideoDesc(v.description);
    setVideoStatus(v.status);
    setVideoFile(null);
    setThumbFile(null);
    setExistingVideoUrl(v.videoUrl);
    setExistingThumbUrl(v.thumbnailUrl);
    setUploadProgress(0);
    setVideoError(null);
    setShowVideoModal(true);
  };

  const handleSaveVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingVideo(true);
    setVideoError(null);

    try {
      let videoUrl = existingVideoUrl;
      let thumbnailUrl = existingThumbUrl;

      if (videoFile) {
        videoUrl = await uploadFileToStorage('videos', videoFile, setUploadProgress);
      }
      if (thumbFile) {
        thumbnailUrl = await uploadFileToStorage('thumbnails', thumbFile);
      }

      const saved = await saveVideo({
        id: editingVideoId,
        title: videoTitle.trim() || 'WS2811 Bench Calibration Run',
        category: videoCat,
        duration: videoDuration.trim() || '03:30',
        sizeLabel: videoSize.trim() || '2 FEET (12x31)',
        description:
          videoDesc.trim() ||
          'Hardware controller output capture verified across calibrated matrix.',
        variant: videoCat === 'RADIAL' ? 'radial' : videoCat === 'BORDER' ? 'border' : 'ws2811',
        status: videoStatus,
        videoUrl,
        thumbnailUrl,
      });

      setShowVideoModal(false);
      setAdminMessage(
        `${editingVideoId ? 'Updated' : 'Published'} video "${saved.title}" (${saved.status})`
      );
    } catch (err) {
      setVideoError(
        err instanceof Error
          ? err.message
          : 'Upload failed. Ensure Firebase Storage rules are deployed in Firebase Console.'
      );
    } finally {
      setIsSubmittingVideo(false);
    }
  };

  const handleRunConfirmedAction = async () => {
    if (!confirmAction) return;
    setIsConfirming(true);
    try {
      if (confirmAction.kind === 'delete-pattern') {
        await deletePattern(confirmAction.item.id);
        setAdminMessage(`Deleted pattern "${confirmAction.item.name}"`);
      } else if (confirmAction.kind === 'toggle-pattern') {
        const wasPublished = confirmAction.item.status === 'Published';
        await togglePublishPattern(confirmAction.item.id);
        setAdminMessage(
          `"${confirmAction.item.name}" ${wasPublished ? 'moved to Draft' : 'published to Public Gallery'}`
        );
      } else if (confirmAction.kind === 'delete-video') {
        await deleteVideo(confirmAction.item.id);
        setAdminMessage(`Deleted video "${confirmAction.item.title}"`);
      } else if (confirmAction.kind === 'toggle-video') {
        const wasPublished = confirmAction.item.status === 'Published';
        await togglePublishVideo(confirmAction.item.id);
        setAdminMessage(
          `"${confirmAction.item.title}" ${wasPublished ? 'moved to Draft' : 'published to Video Gallery'}`
        );
      }
      setConfirmAction(null);
    } finally {
      setIsConfirming(false);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Admin Header & Authenticated Profile */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md border-b border-dark-outline-variant pb-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center gap-gutter-sm">
            <span className="px-gutter-sm py-0.5 rounded-full bg-dark-surface-container-high border border-led-green/40 font-mono text-label-sm text-led-green">
              VERIFIED ADMIN SESSION
            </span>
            <h1 className="font-headline text-headline-lg text-dark-on-surface">
              Admin Studio Dashboard
            </h1>
          </div>
          <p className="text-body-md text-dark-on-surface-variant">
            Create, edit, publish, or delete patterns, screenshot imports, and MP4 hardware demo videos.
          </p>
        </div>

        <div className="flex items-center gap-gutter-md bg-dark-surface-container-low border border-dark-outline-variant rounded-md px-gutter-md py-gutter-sm w-fit">
          <div className="w-9 h-9 rounded-full bg-dark-primary text-dark-on-primary flex items-center justify-center font-headline text-title-md shrink-0">
            {initials}
          </div>
          <div className="flex flex-col">
            <span className="font-headline text-title-md text-dark-on-surface">{displayName}</span>
            <span className="font-mono text-label-sm text-led-green">{displayEmail}</span>
          </div>
          <button
            type="button"
            onClick={() => signOutAdmin()}
            className="ml-gutter-xs px-gutter-sm py-1 rounded-sm bg-dark-surface-container border border-dark-outline-variant font-label text-label-sm text-dark-on-surface-variant hover:text-dark-error hover:border-dark-error cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </section>

      {/* Overview Metric Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
        <article className="bg-dark-surface-container-low border border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-dark-on-surface-variant">
            Published Patterns
          </span>
          <span className="font-headline text-headline-lg text-dark-on-surface tabular-nums">
            {publishedCount}
          </span>
          <span className="font-mono text-label-sm text-led-green tabular-nums">
            {patterns.length} total in Firestore
          </span>
        </article>

        <article className="bg-dark-surface-container-low border border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-dark-on-surface-variant">
            Hardware Videos
          </span>
          <span className="font-headline text-headline-lg text-dark-on-surface tabular-nums">
            {videos.length}
          </span>
          <span className="font-mono text-label-sm text-dark-secondary tabular-nums">
            {publishedVideosCount} published
          </span>
        </article>

        <article className="bg-dark-surface-container-low border border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-dark-on-surface-variant">
            Screenshot Imports
          </span>
          <span className="font-headline text-headline-lg text-dark-on-surface tabular-nums">
            {screenshotImportCount}
          </span>
          <button
            type="button"
            onClick={() => navigate('screenshot-upload')}
            className="text-left font-mono text-label-sm text-dark-secondary hover:underline cursor-pointer"
          >
            Upload Screenshot
          </button>
        </article>

        <article className="bg-dark-surface-container-low border border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-dark-on-surface-variant">
            LED Size Profiles
          </span>
          <span className="font-headline text-headline-lg text-dark-on-surface tabular-nums">
            {LED_SIZES.length}
          </span>
          <button
            type="button"
            onClick={() => navigate('sizes')}
            className="text-left font-mono text-label-sm text-dark-secondary hover:underline cursor-pointer"
          >
            Inspect All 19 Sizes
          </button>
        </article>
      </section>

      {/* Quick Admin Actions */}
      <section className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => navigate('designer', { sizeIdx: 8, editPatternId: null })}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-dark-primary text-dark-on-primary font-label text-label-lg hover:bg-dark-secondary whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              add
            </span>
            <span>New Pixel Pattern</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('screenshot-upload')}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-dark-surface-container-low text-dark-on-surface border border-dark-outline-variant font-label text-label-lg hover:border-dark-secondary whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              upload_file
            </span>
            <span>Upload Screenshot</span>
          </button>
          <button
            type="button"
            onClick={openNewVideoModal}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-dark-surface-container-low text-dark-on-surface border border-dark-outline-variant font-label text-label-lg hover:border-dark-secondary whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              video_call
            </span>
            <span>Upload Video</span>
          </button>
        </div>

        {adminMessage && (
          <span className="font-mono text-label-sm text-led-green">{adminMessage}</span>
        )}
      </section>

      {/* Pattern Management Table */}
      <section className="flex flex-col gap-gutter-sm">
        <h2 className="font-headline text-headline-md text-dark-on-surface">
          Pattern Management
        </h2>
        <div className="w-full rounded-md border border-dark-outline-variant bg-dark-surface-container-low overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-dark-surface-container border-b border-dark-outline-variant">
              <tr>
                <th scope="col" className="px-gutter-md py-gutter-sm">
                  <span className="font-label text-label-md text-dark-on-surface-variant">
                    Pattern Name
                  </span>
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm">
                  <span className="font-label text-label-md text-dark-on-surface-variant">
                    LED Size
                  </span>
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm">
                  <span className="font-label text-label-md text-dark-on-surface-variant">
                    Status
                  </span>
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm text-right">
                  <span className="font-label text-label-md text-dark-on-surface-variant">
                    Controls
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-outline-variant">
              {patterns.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-gutter-md py-gutter-lg text-center text-body-md text-dark-on-surface-variant">
                    No patterns in studio library. Create a new pixel pattern or upload a screenshot.
                  </td>
                </tr>
              ) : (
                patterns.map((p) => {
                  const isPublished = p.status === 'Published';
                  return (
                    <tr key={p.id} className="hover:bg-dark-surface-container">
                      <td className="px-gutter-md py-gutter-sm font-headline text-title-md text-dark-on-surface">
                        {p.name}
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-mono text-mono-md text-dark-on-surface-variant tabular-nums">
                        {p.sizeLabel}
                      </td>
                      <td className="px-gutter-md py-gutter-sm">
                        <span
                          className={`px-gutter-sm py-0.5 rounded-full bg-dark-surface-container-high font-mono text-label-sm ${
                            isPublished ? 'text-led-green' : 'text-led-orange'
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            navigate('designer', {
                              sizeIdx: p.sizeIdx,
                              editPatternId: p.id,
                            })
                          }
                          className="px-gutter-sm py-1 rounded-sm bg-dark-surface-container border border-dark-outline-variant font-label text-label-sm text-dark-on-surface hover:border-dark-secondary cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmAction({ kind: 'toggle-pattern', item: p })}
                          className={`px-gutter-sm py-1 rounded-sm bg-dark-surface-container border border-dark-outline-variant font-label text-label-sm cursor-pointer ${
                            isPublished ? 'text-led-orange' : 'text-led-green'
                          }`}
                        >
                          {isPublished ? 'Unpublish' : 'Publish'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmAction({ kind: 'delete-pattern', item: p })}
                          className="px-gutter-sm py-1 rounded-sm bg-dark-surface-container border border-dark-outline-variant font-label text-label-sm text-dark-error hover:border-dark-error cursor-pointer"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Video Management Table */}
      <section className="flex flex-col gap-gutter-sm">
        <h2 className="font-headline text-headline-md text-dark-on-surface">
          Video Management
        </h2>
        <div className="w-full rounded-md border border-dark-outline-variant bg-dark-surface-container-low overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-dark-surface-container border-b border-dark-outline-variant">
              <tr>
                <th scope="col" className="px-gutter-md py-gutter-sm">
                  <span className="font-label text-label-md text-dark-on-surface-variant">
                    Video Title
                  </span>
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm">
                  <span className="font-label text-label-md text-dark-on-surface-variant">
                    Category &amp; Size
                  </span>
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm">
                  <span className="font-label text-label-md text-dark-on-surface-variant">
                    Status
                  </span>
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm text-right">
                  <span className="font-label text-label-md text-dark-on-surface-variant">
                    Controls
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-outline-variant">
              {videos.map((v) => {
                const isPublished = v.status === 'Published';
                return (
                  <tr key={v.id} className="hover:bg-dark-surface-container">
                    <td className="px-gutter-md py-gutter-sm">
                      <div className="font-headline text-title-md text-dark-on-surface">{v.title}</div>
                      <div className="font-mono text-label-sm text-dark-on-surface-variant">
                        {v.videoUrl ? 'MP4 Storage Stream' : 'Interactive Matrix Demo'} · {v.duration}
                      </div>
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-md text-dark-on-surface-variant">
                      {v.category} · {v.sizeLabel}
                    </td>
                    <td className="px-gutter-md py-gutter-sm">
                      <span
                        className={`px-gutter-sm py-0.5 rounded-full bg-dark-surface-container-high font-mono text-label-sm ${
                          isPublished ? 'text-led-green' : 'text-led-orange'
                        }`}
                      >
                        {v.status}
                      </span>
                    </td>
                    <td className="px-gutter-md py-gutter-sm text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditVideoModal(v)}
                        className="px-gutter-sm py-1 rounded-sm bg-dark-surface-container border border-dark-outline-variant font-label text-label-sm text-dark-on-surface hover:border-dark-secondary cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction({ kind: 'toggle-video', item: v })}
                        className={`px-gutter-sm py-1 rounded-sm bg-dark-surface-container border border-dark-outline-variant font-label text-label-sm cursor-pointer ${
                          isPublished ? 'text-led-orange' : 'text-led-green'
                        }`}
                      >
                        {isPublished ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction({ kind: 'delete-video', item: v })}
                        className="px-gutter-sm py-1 rounded-sm bg-dark-surface-container border border-dark-outline-variant font-label text-label-sm text-dark-error hover:border-dark-error cursor-pointer"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* In-App Confirmation Dialog for Delete / Publish / Unpublish */}
      {confirmAction && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-gutter-md"
        >
          <div className="w-full max-w-md bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
            <h2 id="confirm-dialog-title" className="font-headline text-title-lg text-dark-on-surface">
              {confirmAction.kind.startsWith('delete') ? 'Confirm Deletion' : 'Confirm Publication Change'}
            </h2>
            <p className="text-body-md text-dark-on-surface-variant">
              {confirmAction.kind === 'delete-pattern' &&
                `Are you sure you want to permanently delete "${confirmAction.item.name}"? This removes it from Firestore and public views.`}
              {confirmAction.kind === 'toggle-pattern' &&
                `Change "${confirmAction.item.name}" from ${confirmAction.item.status} to ${
                  confirmAction.item.status === 'Published' ? 'Draft (hidden from public)' : 'Published (visible in Public Gallery)'
                }?`}
              {confirmAction.kind === 'delete-video' &&
                `Are you sure you want to permanently delete video "${confirmAction.item.title}"?`}
              {confirmAction.kind === 'toggle-video' &&
                `Change video "${confirmAction.item.title}" from ${confirmAction.item.status} to ${
                  confirmAction.item.status === 'Published' ? 'Draft (hidden from public)' : 'Published (visible in Video Gallery)'
                }?`}
            </p>
            <div className="flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                disabled={isConfirming}
                className="px-gutter-md py-gutter-xs rounded bg-dark-surface-container border border-dark-outline-variant font-label text-label-md text-dark-on-surface cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRunConfirmedAction}
                disabled={isConfirming}
                className={`px-gutter-md py-gutter-xs rounded font-label text-label-md cursor-pointer ${
                  confirmAction.kind.startsWith('delete')
                    ? 'bg-dark-error text-dark-on-error'
                    : 'bg-dark-primary text-dark-on-primary hover:bg-dark-secondary'
                }`}
              >
                {isConfirming ? 'Applying...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upload / Edit Video Modal */}
      {showVideoModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="video-modal-title"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-gutter-md overflow-y-auto"
        >
          <form
            onSubmit={handleSaveVideo}
            className="w-full max-w-lg bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between border-b border-dark-outline-variant pb-gutter-xs">
              <h2 id="video-modal-title" className="font-headline text-title-lg text-dark-on-surface">
                {editingVideoId ? 'Edit Hardware Demo Video' : 'Upload Hardware Demo Video'}
              </h2>
              <button
                type="button"
                onClick={() => setShowVideoModal(false)}
                className="text-dark-on-surface-variant hover:text-dark-on-surface cursor-pointer"
                aria-label="Close video upload modal"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-dark-on-surface">Video Title</span>
              <input
                type="text"
                required
                value={videoTitle}
                onChange={(e) => setVideoTitle(e.target.value)}
                placeholder="e.g. 4 Feet 24x41 Radial Calibration"
                className="w-full rounded bg-dark-surface-container border border-dark-outline-variant px-gutter-md py-gutter-sm text-body-md text-dark-on-surface focus:border-dark-secondary focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-dark-on-surface">Category</span>
                <select
                  value={videoCat}
                  onChange={(e) => setVideoCat(e.target.value as VideoCategory)}
                  className="w-full rounded bg-dark-surface-container border border-dark-outline-variant px-gutter-sm py-gutter-sm text-body-md text-dark-on-surface focus:border-dark-secondary focus:outline-none"
                >
                  <option value="WS2811">WS2811</option>
                  <option value="RADIAL">Radial / Arc</option>
                  <option value="BORDER">Border Panels</option>
                </select>
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-dark-on-surface">Duration (MM:SS)</span>
                <input
                  type="text"
                  value={videoDuration}
                  onChange={(e) => setVideoDuration(e.target.value)}
                  placeholder="03:45"
                  className="w-full rounded bg-dark-surface-container border border-dark-outline-variant px-gutter-sm py-gutter-sm font-mono text-body-md text-dark-on-surface focus:border-dark-secondary focus:outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-dark-on-surface">LED Hardware Size</span>
                <input
                  type="text"
                  value={videoSize}
                  onChange={(e) => setVideoSize(e.target.value)}
                  placeholder="2 FEET (12x31)"
                  className="w-full rounded bg-dark-surface-container border border-dark-outline-variant px-gutter-md py-gutter-sm font-mono text-body-md text-dark-on-surface focus:border-dark-secondary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-dark-on-surface">Visibility</span>
                <select
                  value={videoStatus}
                  onChange={(e) => setVideoStatus(e.target.value as 'Published' | 'Draft')}
                  className="w-full rounded bg-dark-surface-container border border-dark-outline-variant px-gutter-sm py-gutter-sm text-body-md text-dark-on-surface focus:border-dark-secondary focus:outline-none"
                >
                  <option value="Published">Published</option>
                  <option value="Draft">Draft (Admin Only)</option>
                </select>
              </label>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-dark-on-surface">MP4 Video File (Firebase Storage)</span>
              <input
                type="file"
                accept="video/mp4,video/webm,.mp4,.webm"
                onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
                className="w-full rounded bg-dark-surface-container border border-dark-outline-variant px-gutter-sm py-gutter-xs text-body-sm text-dark-on-surface-variant"
              />
              {existingVideoUrl && !videoFile && (
                <span className="font-mono text-label-sm text-led-green">Existing MP4 stream linked</span>
              )}
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-dark-on-surface">Thumbnail Image (Optional)</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => setThumbFile(e.target.files?.[0] || null)}
                className="w-full rounded bg-dark-surface-container border border-dark-outline-variant px-gutter-sm py-gutter-xs text-body-sm text-dark-on-surface-variant"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-dark-on-surface">Description</span>
              <textarea
                rows={2}
                value={videoDesc}
                onChange={(e) => setVideoDesc(e.target.value)}
                placeholder="Hardware test details and controller configuration..."
                className="w-full rounded bg-dark-surface-container border border-dark-outline-variant px-gutter-md py-gutter-sm text-body-md text-dark-on-surface focus:border-dark-secondary focus:outline-none"
              />
            </label>

            {uploadProgress > 0 && uploadProgress < 100 && (
              <div className="w-full bg-dark-surface-container rounded-full h-2 overflow-hidden">
                <div
                  className="bg-dark-secondary h-full transition-all"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            )}

            {videoError && (
              <p className="font-mono text-label-sm text-dark-error">{videoError}</p>
            )}

            <div className="flex items-center justify-end gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                onClick={() => setShowVideoModal(false)}
                className="px-gutter-md py-gutter-xs rounded bg-dark-surface-container border border-dark-outline-variant font-label text-label-md text-dark-on-surface cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmittingVideo}
                className="px-gutter-md py-gutter-xs rounded bg-dark-primary text-dark-on-primary font-label text-label-md hover:bg-dark-secondary disabled:opacity-50 cursor-pointer"
              >
                {isSubmittingVideo ? 'Saving...' : editingVideoId ? 'Save Changes' : 'Save Video'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
