import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RotateCcw, TriangleAlert } from 'lucide-react';
import i18n from '@/features/i18n';
import { Button } from '@/components/ui/button';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Last-resort boundary. Keeps a recoverable UI instead of a blank page and
 * never renders the error message itself (avoids leaking internals).
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[QuePlan] Unhandled UI error', error, info.componentStack);
  }

  private reload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="flex min-h-dvh items-center justify-center bg-background px-4">
        <div
          role="alert"
          className="w-full max-w-md space-y-4 rounded-card border border-destructive/25 bg-card p-6 text-center shadow-card"
        >
          <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-destructive/15 text-destructive">
            <TriangleAlert className="size-6" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <h1 className="text-lg font-semibold">{i18n.t('errors.boundaryTitle')}</h1>
            <p className="text-sm text-muted-foreground">{i18n.t('errors.boundaryBody')}</p>
          </div>
          <Button onClick={this.reload}>
            <RotateCcw className="size-4" aria-hidden="true" />
            {i18n.t('errors.reload')}
          </Button>
        </div>
      </div>
    );
  }
}
