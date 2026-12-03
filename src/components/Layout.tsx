import React, { useState } from 'react';
import { useStudio } from '../context/StudioContext';
import { PageRoute } from '../types/studio';

const NAV_ITEMS: Array<{ route: PageRoute; label: string }> = [
  { route: 'home', label: 'HOME' },
  { route: 'designer', label: 'PIXEL DESIGNER' },
  { route: 'sizes', label: 'LED SIZES' },
  { route: 'gallery', label: 'PATTERN GALLERY' },
  { route: 'videos', label: 'VIDEO GALLERY' },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const { route, navigate, isAdmin, user, signOutAdmin, syncError } = useStudio();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isNavActive = (itemRoute: PageRoute) => {
    if (itemRoute === 'gallery' && route === 'viewer') return true;
    return route === itemRoute;
  };

  const isAdminActive = route === 'admin' || route === 'screenshot-upload';

  const handleNav = (next: PageRoute) => {
    setMobileMenuOpen(false);
    navigate(next);
  };

  return (
    <div className="bg-dark-surface text-dark-on-surface font-body min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 bg-dark-surface-container-lowest border-b border-dark-outline-variant">
        <div className="max-w-7xl mx-auto px-gutter-md lg:px-page-margin py-gutter-sm flex items-center justify-between gap-gutter-md">
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="flex items-center gap-gutter-sm shrink-0 text-left cursor-pointer"
          >
            <div
              className="grid grid-cols-2 gap-0.5 p-1 rounded-sm bg-dark-surface-container border border-dark-outline-variant"
              aria-hidden="true"
            >
              <span className="w-2 h-2 rounded-full bg-led-blue" />
              <span className="w-2 h-2 rounded-full bg-led-red" />
              <span className="w-2 h-2 rounded-full bg-led-green" />
              <span className="w-2 h-2 rounded-full bg-led-white" />
            </div>
            <span className="font-headline text-title-md text-dark-on-surface tracking-tight whitespace-nowrap shrink-0">
              LED PIXEL STUDIO
            </span>
          </button>

          <nav aria-label="Primary" className="hidden lg:flex items-center gap-gutter-xs">
            {NAV_ITEMS.map((item) => {
              const active = isNavActive(item.route);
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleNav(item.route)}
                  aria-current={active ? 'page' : undefined}
                  className={
                    active
                      ? 'px-gutter-sm py-gutter-xs rounded text-label-lg font-label bg-dark-surface-container-high text-dark-secondary border border-dark-secondary whitespace-nowrap shrink-0 cursor-pointer'
                      : 'px-gutter-sm py-gutter-xs rounded text-label-lg font-label text-dark-on-surface-variant hover:text-dark-on-surface hover:bg-dark-surface-container transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer'
                  }
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-gutter-sm shrink-0">
            <button
              type="button"
              onClick={() => handleNav('admin')}
              aria-current={isAdminActive ? 'page' : undefined}
              className={
                isAdminActive
                  ? 'inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-dark-surface-container-high text-dark-secondary border border-dark-secondary font-label text-label-md whitespace-nowrap shrink-0 cursor-pointer'
                  : 'inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-dark-surface-container-low text-dark-on-surface border border-dark-outline-variant font-label text-label-md hover:border-dark-secondary hover:text-dark-secondary transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer'
              }
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                {isAdmin ? 'verified_user' : 'admin_panel_settings'}
              </span>
              <span>{isAdmin ? 'ADMIN STUDIO' : user ? 'ACCOUNT' : 'ADMIN LOGIN'}</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => signOutAdmin()}
                title="Sign out of Admin Studio"
                aria-label="Sign out of Admin Studio"
                className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface-variant hover:text-dark-error hover:border-dark-error transition-colors duration-state-change cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  logout
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded bg-dark-surface-container text-dark-on-surface border border-dark-outline-variant cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                {mobileMenuOpen ? 'close' : 'menu'}
              </span>
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-dark-outline-variant bg-dark-surface-container-low px-gutter-md py-gutter-sm">
            <nav aria-label="Mobile" className="flex flex-col gap-gutter-xs">
              {NAV_ITEMS.map((item) => {
                const active = isNavActive(item.route);
                return (
                  <button
                    key={item.route}
                    type="button"
                    onClick={() => handleNav(item.route)}
                    className={
                      active
                        ? 'text-left px-gutter-sm py-gutter-xs rounded text-label-md font-label text-dark-secondary bg-dark-surface-container-high cursor-pointer'
                        : 'text-left px-gutter-sm py-gutter-xs rounded text-label-md font-label text-dark-on-surface-variant hover:text-dark-on-surface cursor-pointer'
                    }
                  >
                    {item.label}
                  </button>
                );
              })}
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => handleNav('screenshot-upload')}
                    className="text-left px-gutter-sm py-gutter-xs rounded text-label-md font-label text-led-purple hover:bg-dark-surface-container cursor-pointer"
                  >
                    SCREENSHOT UPLOAD
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      signOutAdmin();
                    }}
                    className="text-left px-gutter-sm py-gutter-xs rounded text-label-md font-label text-dark-error hover:bg-dark-surface-container cursor-pointer"
                  >
                    SIGN OUT
                  </button>
                </>
              )}
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md lg:px-page-margin py-gutter-xl flex flex-col gap-section">
        {syncError && (
          <div className="rounded-md bg-dark-error-container/30 border border-dark-error px-gutter-md py-gutter-sm text-body-sm text-dark-error">
            {syncError}
          </div>
        )}
        {children}
      </main>

      <footer className="border-t border-dark-outline-variant bg-dark-surface-container-lowest mt-auto">
        <div className="max-w-7xl mx-auto px-gutter-md lg:px-page-margin py-gutter-lg flex flex-col md:flex-row items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <span className="font-headline text-title-md text-dark-on-surface">
              LED PIXEL STUDIO
            </span>
            <span className="text-body-sm text-dark-on-surface-variant">
              19 calibrated LED hardware profiles
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-md text-body-sm text-dark-on-surface-variant">
            <button type="button" onClick={() => handleNav('home')} className="hover:text-dark-on-surface cursor-pointer">
              Home
            </button>
            <button type="button" onClick={() => handleNav('designer')} className="hover:text-dark-on-surface cursor-pointer">
              Pixel Designer
            </button>
            <button type="button" onClick={() => handleNav('sizes')} className="hover:text-dark-on-surface cursor-pointer">
              LED Sizes
            </button>
            <button type="button" onClick={() => handleNav('gallery')} className="hover:text-dark-on-surface cursor-pointer">
              Pattern Gallery
            </button>
            <button type="button" onClick={() => handleNav('videos')} className="hover:text-dark-on-surface cursor-pointer">
              Video Gallery
            </button>
          </div>
          <span className="font-mono text-label-sm text-dark-on-surface-variant">
            © 2026 LED PIXEL PATTERN STUDIO
          </span>
        </div>
      </footer>
    </div>
  );
}
