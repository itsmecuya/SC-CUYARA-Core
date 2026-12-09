import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  title?: string;
  description?: string;
  retryLabel?: string;
  resetKey?: string | number;
  fullScreen?: boolean;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const raw =
      error instanceof Error && typeof error.message === 'string' && error.message.trim()
        ? error.message.trim()
        : 'Terjadi kesalahan saat menampilkan halaman.';
    return {
      hasError: true,
      errorMessage: raw.slice(0, 220),
    };
  }

  componentDidCatch(error: unknown): void {
    if (typeof console !== 'undefined' && typeof console.error === 'function') {
      console.error('[CUYARA ErrorBoundary]', error instanceof Error ? error.message : String(error));
    }
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  handleRetry = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onReset?.();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const title = this.props.title ?? 'Tampilan gagal dimuat';
    const description =
      this.props.description ??
      'Terjadi kendala saat merender komponen. Data WhatsApp dan sesi Anda tetap aman.';
    const retryLabel = this.props.retryLabel ?? 'Muat Ulang';

    const card = (
      <div
        role="alert"
        className="w-full max-w-lg rounded-xl border border-[#302833] bg-[#141217] p-6 text-left shadow-lg"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E92E9A]/40 bg-[#E92E9A]/15 text-[#F44BAA]">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <h2 className="font-display text-base font-semibold text-[#F6F2F6]">{title}</h2>
            <p className="text-xs leading-relaxed text-[#AAA1AC]">{description}</p>
            {this.state.errorMessage && (
              <p className="mt-2 truncate rounded-md border border-[#302833] bg-[#09090B] px-2.5 py-1.5 font-mono text-[11px] text-[#AAA1AC]">
                {this.state.errorMessage}
              </p>
            )}
          </div>
        </div>
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={this.handleRetry}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#E92E9A] px-4 py-2 text-xs font-semibold text-[#F6F2F6] transition-colors hover:bg-[#F44BAA]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{retryLabel}</span>
          </button>
        </div>
      </div>
    );

    if (this.props.fullScreen) {
      return (
        <div className="flex min-h-screen w-full items-center justify-center bg-[#09090B] p-6 text-[#F6F2F6]">
          {card}
        </div>
      );
    }

    return <div className="flex min-h-[260px] w-full items-center justify-center p-4">{card}</div>;
  }
}
