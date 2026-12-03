import { lazy, Suspense } from 'react';
import { AdminLoginGate } from './components/AdminLoginGate';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { StudioProvider, useStudio } from './context/StudioContext';
import { HomePage } from './pages/HomePage';

const PixelDesignerPage = lazy(() =>
  import('./pages/PixelDesignerPage').then((m) => ({ default: m.PixelDesignerPage }))
);
const LedSizesPage = lazy(() =>
  import('./pages/LedSizesPage').then((m) => ({ default: m.LedSizesPage }))
);
const PatternGalleryPage = lazy(() =>
  import('./pages/PatternGalleryPage').then((m) => ({ default: m.PatternGalleryPage }))
);
const PublicPatternViewerPage = lazy(() =>
  import('./pages/PublicPatternViewerPage').then((m) => ({ default: m.PublicPatternViewerPage }))
);
const VideoGalleryPage = lazy(() =>
  import('./pages/VideoGalleryPage').then((m) => ({ default: m.VideoGalleryPage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const ScreenshotUploadPage = lazy(() =>
  import('./pages/ScreenshotUploadPage').then((m) => ({ default: m.ScreenshotUploadPage }))
);

function RouteLoadingFallback() {
  return (
    <div className="bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-gutter-xl text-center font-mono text-label-md text-dark-secondary">
      Loading studio workspace...
    </div>
  );
}

function ActiveScreen() {
  const { route, isAdmin } = useStudio();

  const renderPage = () => {
    switch (route) {
      case 'home':
        return <HomePage />;
      case 'designer':
        return <PixelDesignerPage />;
      case 'sizes':
        return <LedSizesPage />;
      case 'gallery':
        return <PatternGalleryPage />;
      case 'viewer':
        return <PublicPatternViewerPage />;
      case 'videos':
        return <VideoGalleryPage />;
      case 'admin':
        return isAdmin ? <AdminDashboardPage /> : <AdminLoginGate />;
      case 'screenshot-upload':
        return isAdmin ? <ScreenshotUploadPage /> : <AdminLoginGate />;
      default:
        return <HomePage />;
    }
  };

  return <Suspense fallback={<RouteLoadingFallback />}>{renderPage()}</Suspense>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <StudioProvider>
        <Layout>
          <ActiveScreen />
        </Layout>
      </StudioProvider>
    </ErrorBoundary>
  );
}
