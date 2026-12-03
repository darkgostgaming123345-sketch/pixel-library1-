import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-dark-surface text-dark-on-surface flex items-center justify-center p-gutter-lg">
          <div className="max-w-lg w-full bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-gutter-xl flex flex-col gap-gutter-md">
            <div className="flex items-center gap-gutter-sm text-dark-error">
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                error
              </span>
              <h1 className="font-headline text-title-lg">Studio Error Recovered</h1>
            </div>
            <p className="text-body-md text-dark-on-surface-variant break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.hash = '#/home';
              }}
              className="w-fit px-gutter-md py-gutter-xs rounded bg-dark-primary text-dark-on-primary font-label text-label-md hover:bg-dark-secondary cursor-pointer"
            >
              Return to Home
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
