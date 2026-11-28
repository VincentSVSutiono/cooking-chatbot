"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { groupByRecipeSection } from "@/lib/recipes/format-text";
import type { RecipeStep } from "@/lib/recipes/schema";
import { FormattedRecipeStep } from "./RecipeFormattedText";
import RecipeExpandButton from "./RecipeExpandButton";

interface RecipeStepsCollapsibleProps {
  steps: RecipeStep[];
  initialVisibleCount?: number;
}

function getFallbackSectionHeading(
  groupIndex: number,
  totalGroups: number,
): string {
  if (groupIndex === 0) return "Getting started";
  if (groupIndex === totalGroups - 1) return "Finishing & serving";
  return "Additional steps";
}

function StepListItem({
  stepNumber,
  text,
}: {
  stepNumber: number;
  text: string;
}) {
  return (
    <li className="flex items-start gap-3 rounded-xl border border-border/80 bg-background/70 p-3.5 sm:p-4 text-[15px] sm:text-base text-text">
      <span
        aria-hidden="true"
        className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-xs sm:text-sm font-bold text-accent-strong"
      >
        {stepNumber}
      </span>
      <span className="min-w-0 flex-1 leading-relaxed break-words">
        <FormattedRecipeStep text={text} />
      </span>
    </li>
  );
}

export default function RecipeStepsCollapsible({
  steps,
  initialVisibleCount = 3,
}: RecipeStepsCollapsibleProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [openSections, setOpenSections] = useState<Record<number, boolean>>(
    () => ({ 0: true }),
  );

  if (steps.length === 0) {
    return (
      <p className="text-sm italic text-text-muted">
        No specific steps provided.
      </p>
    );
  }

  const hasSections = steps.some((step) => Boolean(step.section?.trim()));

  if (!hasSections) {
    const shouldCollapse = steps.length > initialVisibleCount;
    const visibleSteps =
      shouldCollapse && !isExpanded
        ? steps.slice(0, initialVisibleCount)
        : steps;

    return (
      <div className="space-y-3">
        <ol className="space-y-3">
          {visibleSteps.map((step, index) => (
            <StepListItem
              key={index}
              stepNumber={index + 1}
              text={step.text}
            />
          ))}
        </ol>

        {shouldCollapse && (
          <RecipeExpandButton
            isExpanded={isExpanded}
            onToggle={() => setIsExpanded((prev) => !prev)}
            expandedLabel="Show fewer steps"
            collapsedLabel={`Show all ${steps.length} steps (${steps.length - initialVisibleCount} more)`}
          />
        )}
      </div>
    );
  }

  const sectionGroups = groupByRecipeSection(steps);

  function handleToggleSection(groupIndex: number) {
    setOpenSections((prev) => ({
      ...prev,
      [groupIndex]: !prev[groupIndex],
    }));
  }

  return (
    <div className="space-y-3">
      {sectionGroups.map((group, groupIndex) => {
        const isOpen = Boolean(openSections[groupIndex]);
        const firstStepNumber = group.items[0].globalIndex + 1;
        const lastStepNumber =
          group.items[group.items.length - 1].globalIndex + 1;
        const stepRangeLabel =
          firstStepNumber === lastStepNumber
            ? `Step ${firstStepNumber}`
            : `Steps ${firstStepNumber}–${lastStepNumber}`;
        const headingLabel =
          group.section ??
          getFallbackSectionHeading(groupIndex, sectionGroups.length);
        const ChevronIcon = isOpen ? ChevronUp : ChevronDown;

        return (
          <div
            key={`${group.section ?? "steps"}-${groupIndex}`}
            className="rounded-xl border border-border/80 bg-background/40 p-2.5 sm:p-3"
          >
            <button
              type="button"
              onClick={() => handleToggleSection(groupIndex)}
              aria-expanded={isOpen}
              className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-user-message/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-strong"
            >
              <span className="min-w-0 font-serif text-sm sm:text-base font-semibold text-accent-strong break-words">
                {headingLabel}
              </span>
              <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-text-muted">
                <span>{stepRangeLabel}</span>
                <ChevronIcon
                  className="h-4 w-4 text-accent-strong"
                  aria-hidden="true"
                />
              </span>
            </button>

            {isOpen && (
              <ol start={firstStepNumber} className="mt-2.5 space-y-2.5">
                {group.items.map(({ item: step, globalIndex }) => (
                  <StepListItem
                    key={globalIndex}
                    stepNumber={globalIndex + 1}
                    text={step.text}
                  />
                ))}
              </ol>
            )}
          </div>
        );
      })}
    </div>
  );
}
