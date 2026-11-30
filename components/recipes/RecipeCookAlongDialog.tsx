"use client";

import { useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useDialogFocusTrap } from "@/hooks/useDialogFocusTrap";
import { groupByRecipeSection } from "@/lib/recipes/format-text";
import type { StructuredRecipe } from "@/lib/recipes/schema";
import {
  FormattedRecipeIngredient,
  FormattedRecipeNote,
} from "./RecipeFormattedText";

export type CookAlongDialogKind = "ingredients" | "notes";

interface RecipeCookAlongDialogProps {
  kind: CookAlongDialogKind | null;
  recipe: StructuredRecipe;
  onClose: () => void;
}

/**
 * Accessible mobile-friendly dialog for peeking at all ingredients (grouped by
 * section when present) or all recipe notes without leaving Cook-Along mode.
 */
export default function RecipeCookAlongDialog({
  kind,
  recipe,
  onClose,
}: RecipeCookAlongDialogProps) {
  const topCloseRef = useRef<HTMLButtonElement>(null);
  const bottomCloseRef = useRef<HTMLButtonElement>(null);

  useDialogFocusTrap({
    isOpen: Boolean(kind),
    firstFocusRef: topCloseRef,
    lastFocusRef: bottomCloseRef,
    onEscape: onClose,
  });

  if (!kind || typeof document === "undefined") {
    return null;
  }

  const notes = recipe.notes ?? [];
  const isIngredients = kind === "ingredients";
  const dialogTitle = isIngredients
    ? `Ingredients (${recipe.ingredients.length})`
    : `Recipe notes (${notes.length})`;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cook-along-dialog-title"
      onClick={onClose}
      className="fixed inset-0 z-[60] flex items-end justify-center bg-text/40 p-2 sm:items-center sm:p-4"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-surface text-text"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h2
              id="cook-along-dialog-title"
              className="truncate font-serif text-lg font-semibold text-text sm:text-xl"
            >
              {dialogTitle}
            </h2>
            <p className="truncate text-xs text-text-muted">{recipe.title}</p>
          </div>

          <button
            ref={topCloseRef}
            type="button"
            onClick={onClose}
            aria-label={`Close ${isIngredients ? "ingredients" : "recipe notes"}`}
            className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-background text-text-muted transition-colors hover:bg-user-message hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-strong"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          {isIngredients ? (
            <div className="space-y-5">
              {groupByRecipeSection(recipe.ingredients).map(
                (group, groupIndex) => (
                  <div
                    key={`${group.section ?? "general"}-${groupIndex}`}
                    className="space-y-2"
                  >
                    {group.section && (
                      <h3 className="border-b border-border/60 pb-1 text-xs font-semibold tracking-wide text-accent-strong uppercase break-words sm:text-sm">
                        {group.section}
                      </h3>
                    )}
                    <ul className="space-y-2">
                      {group.items.map(({ item: ing, globalIndex }) => (
                        <li
                          key={`${ing.item}-${globalIndex}`}
                          className="flex items-start justify-between gap-2.5 rounded-xl border border-border/80 bg-background px-3.5 py-2.5 text-base text-text"
                        >
                          <span className="min-w-0 flex-1 leading-relaxed break-words">
                            <FormattedRecipeIngredient text={ing.item} />
                          </span>
                          {ing.amount && (
                            <span className="mt-0.5 max-w-[45%] shrink-0 rounded-md border border-border bg-surface px-2 py-0.5 text-right text-xs font-semibold leading-snug text-accent-strong break-words">
                              {ing.amount}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ),
              )}
            </div>
          ) : notes.length === 0 ? (
            <p className="text-sm text-text-muted">
              No extra notes for this recipe.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {notes.map((note, index) => (
                <li
                  key={`cook-along-note-${index}`}
                  className="rounded-xl border border-border/80 bg-background px-3.5 py-3 text-base leading-relaxed text-text break-words"
                >
                  <FormattedRecipeNote text={note} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="shrink-0 border-t border-border bg-background/50 px-4 py-3 sm:px-5">
          <button
            ref={bottomCloseRef}
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-xl border border-border bg-surface px-4 py-2 text-sm font-medium text-text transition-colors hover:bg-user-message focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-strong"
          >
            Back to step
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
