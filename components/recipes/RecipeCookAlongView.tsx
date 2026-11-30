"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  MessageSquare,
  Utensils,
  X,
} from "lucide-react";
import { clampCookAlongStepIndex } from "@/lib/recipes/cook-along";
import type { StructuredRecipe } from "@/lib/recipes/schema";
import { FormattedRecipeStep } from "./RecipeFormattedText";
import RecipeSafetyBanner from "./RecipeSafetyBanner";
import RecipeCookAlongDialog, {
  type CookAlongDialogKind,
} from "./RecipeCookAlongDialog";

interface RecipeCookAlongViewProps {
  recipe: StructuredRecipe;
  stepIndex: number;
  onStepChange: (nextIndex: number) => void;
  onMinimize: () => void;
  onClose: () => void;
}

/**
 * Kitchen-friendly, single-step Cook-Along view with separate Ingredients and
 * Notes dialogs, Minimize-to-chat, Close, and thumb-reach step navigation.
 */
export default function RecipeCookAlongView({
  recipe,
  stepIndex,
  onStepChange,
  onMinimize,
  onClose,
}: RecipeCookAlongViewProps) {
  const [openDialog, setOpenDialog] = useState<CookAlongDialogKind | null>(
    null,
  );
  const containerRef = useRef<HTMLElement>(null);

  const totalSteps = recipe.steps.length;
  const safeStepIndex = clampCookAlongStepIndex(stepIndex, totalSteps);
  const currentStep = recipe.steps[safeStepIndex];
  const stepNumber = safeStepIndex + 1;
  const hasPrevious = safeStepIndex > 0;
  const hasNext = safeStepIndex < totalSteps - 1;
  const notesCount = recipe.notes?.length ?? 0;

  useCookAlongKeyboardNav({
    containerRef,
    isDisabled: openDialog !== null,
    hasPrevious,
    hasNext,
    stepIndex: safeStepIndex,
    onStepChange,
  });

  if (!currentStep) {
    return null;
  }

  return (
    <section
      ref={containerRef}
      aria-label={`Cook-along mode for ${recipe.title}`}
      className="flex min-h-0 flex-1 flex-col bg-background text-text"
    >
      <div className="shrink-0 border-b border-border bg-surface px-3 py-2.5 sm:px-5 sm:py-3 landscape:py-1.5">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-2.5 landscape:gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-accent-strong">
                Step {stepNumber} of {totalSteps}
              </p>
              <h2 className="truncate font-serif text-base font-bold text-text sm:text-xl">
                {recipe.title}
              </h2>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={onMinimize}
                aria-label="Minimize cook-along to ask in chat"
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-text transition-colors hover:bg-user-message focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-strong sm:text-sm"
              >
                <MessageSquare
                  className="h-4 w-4 shrink-0 text-accent-strong"
                  aria-hidden="true"
                />
                <span>Minimize</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close cook-along"
                className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1 rounded-xl border border-border bg-background px-2.5 py-2 text-xs font-medium text-text-muted transition-colors hover:bg-user-message hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-strong sm:px-3 sm:text-sm"
              >
                <X className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Close</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOpenDialog("ingredients")}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-text transition-colors hover:border-accent-strong hover:bg-user-message focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-strong sm:text-sm"
            >
              <Utensils
                className="h-4 w-4 shrink-0 text-accent-strong"
                aria-hidden="true"
              />
              <span>Ingredients ({recipe.ingredients.length})</span>
            </button>

            {notesCount > 0 && (
              <button
                type="button"
                onClick={() => setOpenDialog("notes")}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-text transition-colors hover:border-accent-strong hover:bg-user-message focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-strong sm:text-sm"
              >
                <FileText
                  className="h-4 w-4 shrink-0 text-accent-strong"
                  aria-hidden="true"
                />
                <span>Notes ({notesCount})</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-6 landscape:py-2.5">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
          {currentStep.section && (
            <div className="flex">
              <span className="inline-flex items-center rounded-lg border border-border bg-surface px-3 py-1 font-serif text-xs font-semibold tracking-wide text-accent-strong uppercase sm:text-sm">
                {currentStep.section}
              </span>
            </div>
          )}

          {safeStepIndex === 0 && (
            <RecipeSafetyBanner safetyNote={recipe.safetyNote} variant="card" />
          )}

          <div className="rounded-2xl border border-border bg-surface p-5 sm:p-7">
            <p className="text-lg leading-relaxed text-text break-words sm:text-xl">
              <FormattedRecipeStep text={currentStep.text} />
            </p>
          </div>
        </div>
      </div>

      {(hasPrevious || hasNext) && (
        <div className="shrink-0 border-t border-border bg-surface px-3 py-2.5 sm:px-5 sm:py-3 landscape:py-1.5">
          <div className="mx-auto flex w-full max-w-2xl items-center gap-2.5 sm:gap-3">
            {hasPrevious && (
              <button
                type="button"
                onClick={() => onStepChange(safeStepIndex - 1)}
                className="inline-flex min-h-12 flex-1 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-semibold text-text transition-colors hover:bg-user-message focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-strong sm:gap-1.5 sm:px-4 sm:text-base"
              >
                <ChevronLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Previous step</span>
              </button>
            )}

            {hasNext && (
              <button
                type="button"
                onClick={() => onStepChange(safeStepIndex + 1)}
                className="inline-flex min-h-12 flex-1 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-accent px-3 py-2.5 text-sm font-semibold text-text transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-strong sm:gap-1.5 sm:px-4 sm:text-base"
              >
                <span>Next step</span>
                <ChevronRight className="h-5 w-5 shrink-0" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}

      <RecipeCookAlongDialog
        kind={openDialog}
        recipe={recipe}
        onClose={() => setOpenDialog(null)}
      />
    </section>
  );
}

interface UseCookAlongKeyboardNavOptions {
  containerRef: RefObject<HTMLElement | null>;
  isDisabled: boolean;
  hasPrevious: boolean;
  hasNext: boolean;
  stepIndex: number;
  onStepChange: (nextIndex: number) => void;
}

function useCookAlongKeyboardNav({
  containerRef,
  isDisabled,
  hasPrevious,
  hasNext,
  stepIndex,
  onStepChange,
}: UseCookAlongKeyboardNavOptions) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (
        isDisabled ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      ) {
        return;
      }

      const container = containerRef.current;
      // Ignore keys when this view is hidden inside Next.js <Activity>
      if (!container || container.offsetParent === null) {
        return;
      }

      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.key === "ArrowLeft" && hasPrevious) {
        event.preventDefault();
        onStepChange(stepIndex - 1);
      } else if (event.key === "ArrowRight" && hasNext) {
        event.preventDefault();
        onStepChange(stepIndex + 1);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [containerRef, isDisabled, hasPrevious, hasNext, stepIndex, onStepChange]);
}
