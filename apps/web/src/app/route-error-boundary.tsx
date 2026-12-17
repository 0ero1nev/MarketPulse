import { Component, type ReactNode } from "react";
import { ErrorState } from "../components/feedback";

export class RouteErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="panel">
          <ErrorState
            title="This page couldn't open"
            onRetry={() => window.location.reload()}
            retryLabel="Reload page"
          />
        </div>
      );
    }
    return this.props.children;
  }
}
