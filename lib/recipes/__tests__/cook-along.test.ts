import { describe, expect, it } from "vitest";
import type { StructuredRecipe } from "../schema";
import {
  CookAlongRequestContextSchema,
  buildCookAlongRequestContext,
  clampCookAlongStepIndex,
  formatCookAlongPromptContext,
} from "../cook-along";

function createTestRecipe(
  overrides: Partial<StructuredRecipe> = {},
): StructuredRecipe {
  return {
    id: "52982",
    title: "Spaghetti Alla Carbonara",
    ingredients: [
      { item: "Spaghetti", amount: "400g" },
      { item: "Egg Yolks", amount: "6" },
    ],
    steps: [
      { text: "Boil salted water." },
      { text: "Crisp the guanciale." },
      { text: "Toss pasta and egg mixture off the heat." },
    ],
    times: { prep: "10 minutes", cook: "15 minutes", total: "25 minutes" },
    safetyNote: null,
    source: {
      name: "TheMealDB",
      url: "https://www.themealdb.com/meal/52982",
      creditText: "Recipe data and imagery: TheMealDB (https://www.themealdb.com/)",
      thumbnailUrl: null,
      youtubeUrl: null,
      category: "Pasta",
      area: "Italian",
    },
    ...overrides,
  };
}

describe("clampCookAlongStepIndex", () => {
  it("clamps negative and out-of-range step indices into [0, totalSteps - 1]", () => {
    expect(clampCookAlongStepIndex(-2, 4)).toBe(0);
    expect(clampCookAlongStepIndex(2, 4)).toBe(2);
    expect(clampCookAlongStepIndex(9, 4)).toBe(3);
  });

  it("returns 0 when totalSteps is 0 or negative", () => {
    expect(clampCookAlongStepIndex(3, 0)).toBe(0);
    expect(clampCookAlongStepIndex(1, -1)).toBe(0);
  });
});

describe("buildCookAlongRequestContext", () => {
  it("builds bounded 1-based step context with optional section", () => {
    const recipe = createTestRecipe({
      steps: [
        { text: "Mix sauce.", section: "For the Sauce" },
        { text: "Cook pasta." },
      ],
    });

    expect(buildCookAlongRequestContext(recipe, 0)).toEqual({
      title: "Spaghetti Alla Carbonara",
      stepNumber: 1,
      totalSteps: 2,
      stepText: "Mix sauce.",
      section: "For the Sauce",
    });

    expect(buildCookAlongRequestContext(recipe, 9)).toEqual({
      title: "Spaghetti Alla Carbonara",
      stepNumber: 2,
      totalSteps: 2,
      stepText: "Cook pasta.",
    });
  });
});

describe("CookAlongRequestContextSchema", () => {
  it("accepts valid active step context with or without a section", () => {
    const withSection = CookAlongRequestContextSchema.safeParse({
      title: "Garlic Butter Chicken",
      stepNumber: 3,
      totalSteps: 6,
      stepText: "Simmer the sauce for 4 minutes until slightly thickened.",
      section: "For the Sauce",
    });
    expect(withSection.success).toBe(true);

    const withoutSection = CookAlongRequestContextSchema.safeParse({
      title: "Pancakes",
      stepNumber: 1,
      totalSteps: 4,
      stepText: "Whisk flour, baking powder, and salt in a bowl.",
    });
    expect(withoutSection.success).toBe(true);
  });

  it("rejects out-of-range stepNumber, empty stepText, or oversized text", () => {
    expect(
      CookAlongRequestContextSchema.safeParse({
        title: "Pancakes",
        stepNumber: 5,
        totalSteps: 4,
        stepText: "Flip when bubbles appear.",
      }).success,
    ).toBe(false);

    expect(
      CookAlongRequestContextSchema.safeParse({
        title: "Pancakes",
        stepNumber: 1,
        totalSteps: 4,
        stepText: "   ",
      }).success,
    ).toBe(false);

    expect(
      CookAlongRequestContextSchema.safeParse({
        title: "Pancakes",
        stepNumber: 1,
        totalSteps: 4,
        stepText: "a".repeat(2001),
      }).success,
    ).toBe(false);
  });
});

describe("formatCookAlongPromptContext", () => {
  it("formats step number, title, optional section, and step text clearly", () => {
    const formatted = formatCookAlongPromptContext({
      title: "Beef Tacos",
      stepNumber: 2,
      totalSteps: 5,
      stepText: "Cook ground beef until browned.",
      section: "For the Filling",
    });

    expect(formatted).toContain("Active Cook-Along Context");
    expect(formatted).toContain("Beef Tacos");
    expect(formatted).toContain("Step 2 of 5");
    expect(formatted).toContain("Section: For the Filling");
    expect(formatted).toContain("Cook ground beef until browned.");
  });

  it("omits the Section line when section is not provided", () => {
    const formatted = formatCookAlongPromptContext({
      title: "Pancakes",
      stepNumber: 1,
      totalSteps: 3,
      stepText: "Mix dry ingredients.",
    });

    expect(formatted).not.toContain("Section:");
    expect(formatted).toContain("Step 1 of 3");
  });
});
