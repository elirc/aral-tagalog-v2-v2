"use client";

import { useProgressOptional } from "@/lib/progress";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  // Never throw from the error boundary: read the provider if it is there.
  const progress = useProgressOptional();
  const memoryOnly = !progress || progress.storageError;
  return (
    <main id="main-content" tabIndex={-1} className="container">
      <div className="center-card">
        <p className="big-emoji" aria-hidden>😵</p>
        <h2>Something went wrong</h2>
        <p>
          {memoryOnly
            ? "Try again below. This browser is not saving progress, so keep this tab open until it syncs."
            : "Your progress is saved on this device — nothing is lost."}
        </p>
        <button type="button" className="btn btn-primary" onClick={reset}>
          Try again
        </button>
      </div>
    </main>
  );
}
