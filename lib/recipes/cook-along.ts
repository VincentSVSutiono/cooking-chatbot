import { z } from "zod";
import type { StructuredRecipe } from "./schema";

export const COOK_ALONG_TITLE_MAX_LENGTH = 200;
export const COOK_ALONG_STEP_TEXT_MAX_LENGTH = 2000;
export const COOK_ALONG_SECTION_MAX_LENGTH = 120;

const NonEmptyString = z.string().trim().min(1);

export const CookAlongRequestContextSchema = z
  .object({
    title: NonEmptyString.max(COOK_ALONG_TITLE_MAX_LENGTH),
    stepNumber: z.number().int().min(1),
    totalSteps: z.number().int().min(1),
    stepText: NonEmptyString.max(COOK_ALONG_STEP_TEXT_MAX_LENGTH),
    section: NonEmptyString.max(COOK_ALONG_SECTION_MAX_LENGTH).optional(),
  })
  .refine((data) => data.stepNumber <= data.totalSteps, {
    message: "stepNumber must not exceed totalSteps",
  });

export type CookAlongRequestContext = z.infer<
  typeof CookAlongRequestContextSchema
>;

/**
 * Clamps a 0-based step index safely inside `[0, totalSteps - 1]`.
 */
export function clampCookAlongStepIndex(
  stepIndex: number,
  totalSteps: number,
): number {
  if (totalSteps <= 0) {
    return 0;
  }
  return Math.min(Math.max(0, Math.trunc(stepIndex)), totalSteps - 1);
}

/**
 * Builds a bounded `CookAlongRequestContext` payload for the active step
 * so `/api/chat` can focus the assistant on what the user is currently cooking.
 */
export function buildCookAlongRequestContext(
  recipe: StructuredRecipe,
  stepIndex: number,
): CookAlongRequestContext | null {
  const totalSteps = recipe.steps.length;
  if (totalSteps === 0) {
    return null;
  }

  const clampedIndex = clampCookAlongStepIndex(stepIndex, totalSteps);
  const currentStep = recipe.steps[clampedIndex];
  const title = recipe.title.trim().slice(0, COOK_ALONG_TITLE_MAX_LENGTH);
  const stepText = currentStep.text
    .trim()
    .slice(0, COOK_ALONG_STEP_TEXT_MAX_LENGTH);
  const section = currentStep.section
    ?.trim()
    .slice(0, COOK_ALONG_SECTION_MAX_LENGTH);

  if (!title || !stepText) {
    return null;
  }

  return {
    title,
    stepNumber: clampedIndex + 1,
    totalSteps,
    stepText,
    ...(section ? { section } : {}),
  };
}

/**
 * Formats a validated `CookAlongRequestContext` into a concise instruction
 * block appended to `COOKING_SYSTEM_PROMPT` for a single chat turn.
 */
export function formatCookAlongPromptContext(
  ctx: CookAlongRequestContext,
): string {
  const sectionLine = ctx.section ? `Section: ${ctx.section}\n` : "";
  return [
    "Active Cook-Along Context (for this turn only):",
    `The user is currently cooking "${ctx.title}" and viewing Step ${ctx.stepNumber} of ${ctx.totalSteps}.`,
    `${sectionLine}Current step text: ${ctx.stepText}`,
    "Answer their question with this exact step in mind unless they ask about a different dish.",
  ].join("\n");
}
