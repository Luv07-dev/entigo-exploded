import * as React from "react";
import type { ReactNode } from "react";

export class ToolbarErrorBoundary extends React.Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.warn("[Entigo] Toolbar disabled:", error.message);
  }

  render() {
    return this.state.hasError ? null : this.props.children;
  }
}
