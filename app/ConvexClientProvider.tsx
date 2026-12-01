"use client";

import React, { Component, ErrorInfo, ReactNode } from "react";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import { classifyError } from "@/lib/error-utils";

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
const convex = convexUrl ? new ConvexReactClient(convexUrl) : null;

interface ErrorBoundaryState {
  error: Error | null;
}

class AppErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    const classified = classifyError(error, "App Runtime");
    console.error(classified.formatted, error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      const classified = classifyError(this.state.error);
      return (
        <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 dark:bg-zinc-950">
          <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 shadow-xl dark:border-rose-900/50 dark:bg-zinc-900">
            <span className="inline-flex items-center rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
              {classified.category}
            </span>
            <h2 className="mt-3 text-base font-bold text-zinc-900 dark:text-zinc-100">
              Something went wrong
            </h2>
            <p className="mt-1.5 text-xs text-zinc-600 dark:text-zinc-400 break-words">
              {classified.message}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ error: null });
                window.location.reload();
              }}
              className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors cursor-pointer"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export function ConvexClientProvider({ children }: { children: ReactNode }) {
  if (!convex) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 dark:bg-zinc-950">
        <div className="w-full max-w-md rounded-2xl border border-amber-200 bg-white p-6 shadow-xl dark:border-amber-900/50 dark:bg-zinc-900">
          <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            Configuration Error
          </span>
          <h2 className="mt-3 text-base font-bold text-zinc-900 dark:text-zinc-100">
            Convex Backend Not Configured
          </h2>
          <p className="mt-1.5 text-xs text-zinc-600 dark:text-zinc-400">
            Missing environment variable <code>NEXT_PUBLIC_CONVEX_URL</code>. Please check your <code>.env.local</code> or Vercel environment settings.
          </p>
        </div>
      </div>
    );
  }

  return (
    <AppErrorBoundary>
      <ConvexProvider client={convex}>{children}</ConvexProvider>
    </AppErrorBoundary>
  );
}
