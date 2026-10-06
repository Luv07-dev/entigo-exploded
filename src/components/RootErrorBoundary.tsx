import * as React from "react";
import type { ReactNode } from "react";

export class RootErrorBoundary extends React.Component<
  { children: ReactNode },
  { hasError: boolean; message: string; stack: string }
> {
  state = { hasError: false, message: "", stack: "" };

  static getDerivedStateFromError(error: Error) {
    return {
      hasError: true,
      message: error.message || "Unknown runtime error",
      stack: error.stack || "",
    };
  }

  componentDidCatch(error: Error) {
    console.error("[Entigo] Root crash:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-screen flex items-center justify-center bg-background text-foreground px-6"
          style={{ fontFamily: "var(--font-body)" }}
        >
          <div className="max-w-lg text-center">
            <p className="text-sm font-medium uppercase tracking-widest text-muted-foreground">
              Preview runtime error
            </p>
            <p className="mt-2 text-sm text-foreground/80 break-words">
              {this.state.message}
            </p>
            {this.state.stack && (
              <pre
                className="mt-3 text-left text-[10px] leading-4 text-muted-foreground/80 max-h-40 overflow-auto rounded border border-border/60 p-2 mono"
                style={{ whiteSpace: "pre-wrap" }}
              >
                {this.state.stack}
              </pre>
            )}
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
