import { Component, type ReactNode } from 'react';

/** Model load failure (network, corrupt file) → message + retry. PLAN §6.4. */
export class ModelErrorBoundary extends Component<
  { onRetry: () => void; copy: { loadFailed: string; retry: string }; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: unknown) {
    console.error('[configurator] model failed to load', error);
  }

  private retry = () => {
    this.props.onRetry();
    this.setState({ failed: false });
  };

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div
        role="alert"
        className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center"
      >
        <p className="text-sm text-neutral-300">{this.props.copy.loadFailed}</p>
        <button
          type="button"
          onClick={this.retry}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {this.props.copy.retry}
        </button>
      </div>
    );
  }
}
