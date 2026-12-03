import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useT } from '../i18n/index.ts';
import { Button } from './Button.tsx';
import { Icon } from './Icon.tsx';

/**
 * Error page shown when a screen fails to render (DOC-010 §21 "Staff system": plain words, what
 * still works). No stack traces or internal details are shown to staff.
 */
export function ErrorPage({
  reference,
  onRetry,
}: {
  reference?: string | undefined;
  onRetry?: (() => void) | undefined;
}) {
  const t = useT();
  return (
    <div className="bkl-system-page" role="alert">
      <Icon name="alert-circle" size={40} className="bkl-system-page__icon" />
      <h1>{t('page.error_title')}</h1>
      <p>{t('page.error_body')}</p>
      {reference ? (
        <p className="bkl-system-page__reference">{t('page.error_reference', { id: reference })}</p>
      ) : null}
      <div className="bkl-system-page__actions">
        <Button variant="primary" onClick={onRetry ?? (() => window.location.reload())}>
          {t('page.error_reload')}
        </Button>
      </div>
    </div>
  );
}

interface ErrorBoundaryProps {
  children: ReactNode;
  /** Changing this value resets the boundary (e.g. the route path). */
  resetKey?: string;
  fallback?: (error: Error, reset: () => void) => ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    // Logged for diagnostics without personal data (component stack only).
    console.error('Screen render failed', error.name, error.message, info.componentStack);
  }

  override componentDidUpdate(prev: ErrorBoundaryProps): void {
    if (this.state.error && prev.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  reset = (): void => {
    this.setState({ error: null });
  };

  override render(): ReactNode {
    const { error } = this.state;
    if (error) {
      return this.props.fallback ? (
        this.props.fallback(error, this.reset)
      ) : (
        <ErrorPage onRetry={this.reset} />
      );
    }
    return this.props.children;
  }
}
