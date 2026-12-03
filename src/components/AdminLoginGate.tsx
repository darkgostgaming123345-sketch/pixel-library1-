import { useStudio } from '../context/StudioContext';

export function AdminLoginGate() {
  const {
    user,
    authReady,
    isAdmin,
    authLoading,
    authError,
    popupBlocked,
    signInAdmin,
    signInAdminWithRedirect,
    signOutAdmin,
    navigate,
  } = useStudio();

  if (!authReady) {
    return (
      <section className="max-w-lg mx-auto w-full bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-gutter-xl flex flex-col items-center text-center gap-gutter-md">
        <span className="material-symbols-outlined text-display-lg text-dark-secondary" aria-hidden="true">
          hourglass_top
        </span>
        <h1 className="font-headline text-headline-md text-dark-on-surface">
          Verifying Studio Session
        </h1>
        <p className="text-body-md text-dark-on-surface-variant">
          Checking administrator credentials with Firebase Authentication...
        </p>
      </section>
    );
  }

  if (user && !isAdmin) {
    return (
      <section className="max-w-lg mx-auto w-full bg-dark-surface-container-low border border-dark-error/40 rounded-lg p-gutter-xl flex flex-col items-center text-center gap-gutter-md">
        <span className="material-symbols-outlined text-display-lg text-dark-error" aria-hidden="true">
          gpp_bad
        </span>
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-md text-dark-on-surface">
            Administrator Access Required
          </h1>
          <p className="text-body-md text-dark-on-surface-variant">
            Signed in as <span className="font-mono text-dark-on-surface">{user.email}</span>. Public accounts are strictly read-only and cannot access admin publishing, editing, or upload tools.
          </p>
          {authError && (
            <p className="font-mono text-label-sm text-dark-error pt-gutter-xs">{authError}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-gutter-sm pt-gutter-xs">
          <button
            type="button"
            disabled={authLoading}
            onClick={signOutAdmin}
            className="px-gutter-md py-gutter-sm rounded bg-dark-surface-container-high border border-dark-outline-variant font-label text-label-lg text-dark-on-surface hover:border-dark-secondary cursor-pointer"
          >
            Sign Out &amp; Switch Account
          </button>
          <button
            type="button"
            onClick={() => navigate('gallery')}
            className="px-gutter-md py-gutter-sm rounded bg-dark-primary text-dark-on-primary font-label text-label-lg hover:bg-dark-secondary cursor-pointer"
          >
            Browse Public Gallery
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-xl mx-auto w-full bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-gutter-xl flex flex-col gap-gutter-lg">
      <div className="flex items-start gap-gutter-md border-b border-dark-outline-variant pb-gutter-md">
        <div className="w-12 h-12 rounded-md bg-dark-surface-container border border-dark-outline-variant flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-headline-lg text-dark-secondary" aria-hidden="true">
            admin_panel_settings
          </span>
        </div>
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-mono text-label-sm text-led-purple">RESTRICTED STUDIO ACCESS</span>
          <h1 className="font-headline text-headline-md text-dark-on-surface">
            Administrator Sign-In
          </h1>
          <p className="text-body-md text-dark-on-surface-variant">
            Sign in with your verified Google administrator account to create patterns, upload LED screenshots, publish to the public gallery, and manage hardware demo videos.
          </p>
        </div>
      </div>

      {authError && (
        <div className="p-gutter-sm rounded bg-dark-error-container/40 border border-dark-error text-body-sm text-dark-error font-mono">
          {authError}
        </div>
      )}

      <div className="flex flex-col gap-gutter-sm">
        <button
          type="button"
          disabled={authLoading}
          onClick={signInAdmin}
          className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded bg-dark-primary text-dark-on-primary font-label text-label-lg hover:bg-dark-secondary transition-colors duration-state-change disabled:opacity-50 cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            login
          </span>
          <span>{authLoading ? 'Signing in...' : 'Sign In with Google (Admin)'}</span>
        </button>

        {popupBlocked && (
          <button
            type="button"
            disabled={authLoading}
            onClick={signInAdminWithRedirect}
            className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-dark-surface-container-high border border-dark-secondary text-dark-secondary font-label text-label-md hover:bg-dark-surface-container cursor-pointer"
          >
            <span>Use Full-Page Redirect Sign-In</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => navigate('gallery')}
          className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-dark-surface-container border border-dark-outline-variant font-label text-label-md text-dark-on-surface-variant hover:text-dark-on-surface cursor-pointer"
        >
          <span>Continue as Read-Only Public Visitor</span>
        </button>
      </div>

      <div className="bg-dark-surface-container-lowest border border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs">
        <span className="font-label text-label-md text-dark-on-surface">
          Security &amp; Public Read-Only Enforcement
        </span>
        <p className="text-body-sm text-dark-on-surface-variant">
          Public visitors can inspect all 19 LED configurations, switch Square / Radial / 3/4 Arc projections, and watch published hardware demos without signing in. Only verified administrators can mutate database records or upload assets.
        </p>
      </div>
    </section>
  );
}
