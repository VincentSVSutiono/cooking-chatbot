"use client";

import { ArrowUp, ChefHat, X } from "lucide-react";

interface RecipeCookAlongBannerProps {
  title: string;
  stepNumber: number;
  totalSteps: number;
  onViewCard: () => void;
  onReturn: () => void;
  onClose: () => void;
}

/**
 * Slim sticky bar displayed above the chat stream when Cook-Along is minimized,
 * letting the user jump to the recipe card, return to their step, or close.
 */
export default function RecipeCookAlongBanner({
  title,
  stepNumber,
  totalSteps,
  onViewCard,
  onReturn,
  onClose,
}: RecipeCookAlongBannerProps) {
  return (
    <aside
      aria-label={`Minimized cook-along for ${title}`}
      className="shrink-0 border-b border-border bg-surface px-3 py-2 sm:px-5 landscape:py-1.5"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-accent-strong">
            Cooking · Step {stepNumber} of {totalSteps}
          </p>
          <p className="truncate font-serif text-sm font-semibold text-text sm:text-base">
            {title}
          </p>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={onViewCard}
            aria-label={`Scroll to recipe card for ${title}`}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1 rounded-xl border border-border bg-background px-2.5 py-2 text-xs font-medium text-text transition-colors hover:bg-user-message focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-strong sm:px-3 sm:text-sm"
          >
            <ArrowUp
              className="h-3.5 w-3.5 shrink-0 text-accent-strong"
              aria-hidden="true"
            />
            <span>View card</span>
          </button>

          <button
            type="button"
            onClick={onReturn}
            aria-label={`Return to cook-along step ${stepNumber}`}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-accent px-3 py-2 text-xs font-semibold text-text transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-strong sm:px-3.5 sm:text-sm"
          >
            <ChefHat className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Return</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close cook-along"
            className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl border border-border bg-background text-text-muted transition-colors hover:bg-user-message hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-strong"
          >
            <X className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
}
