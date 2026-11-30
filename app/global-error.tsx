"use client";

import { useEffect } from "react";
import { AlertCircle, Home, RotateCcw } from "lucide-react";
import "./globals.css";

interface GlobalErrorProps {
  error: unknown;
  retry?: () => void;
  reset?: () => void;
}

export default function GlobalError({ error, retry, reset }: GlobalErrorProps) {
  useEffect(() => {
    console.error("Unhandled root layout error:", error);
  }, [error]);

  function handleRetry() {
    if (retry) {
      retry();
      return;
    }
    if (reset) {
      reset();
      return;
    }
    window.location.reload();
  }

  return (
    <html lang="en" className="h-full font-sans antialiased">
      <body className="flex min-h-dvh w-full items-center justify-center bg-background px-4 py-8 text-text sm:px-6">
        <title>Something went wrong — Cooking Chatbot Companion</title>
        <main className="w-full max-w-lg">
          <section
            role="alert"
            aria-labelledby="global-error-heading"
            className="flex w-full flex-col gap-5 rounded-xl border border-warning bg-surface p-5 sm:p-7"
          >
            <div className="flex items-start gap-3">
              <AlertCircle
                className="mt-0.5 h-6 w-6 shrink-0 text-warning"
                aria-hidden="true"
              />
              <div className="space-y-1.5">
                <h1
                  id="global-error-heading"
                  className="font-serif text-xl font-semibold text-text sm:text-2xl"
                >
                  Something went wrong in the kitchen
                </h1>
                <p className="max-w-[65ch] text-sm leading-relaxed text-text-muted sm:text-base">
                  The app ran into an unexpected error while loading. Your saved
                  chats and recipes are safe — try reloading or return to the
                  home page.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-warning bg-background px-4 py-2.5 text-sm font-medium text-warning transition-colors hover:bg-user-message focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warning"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Try again</span>
              </button>

              {/* Plain anchor ensures a full-document recovery when the root layout has crashed */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a
                href="/"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-background px-4 py-2.5 text-sm font-medium text-text transition-colors hover:bg-user-message focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-strong"
              >
                <Home
                  className="h-4 w-4 text-accent-strong"
                  aria-hidden="true"
                />
                <span>Reload home</span>
              </a>
            </div>
          </section>
        </main>
      </body>
    </html>
  );
}
