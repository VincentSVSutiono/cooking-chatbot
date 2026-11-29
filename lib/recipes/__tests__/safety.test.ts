import { describe, it, expect } from "vitest";
import {
  SAFETY_HANDLING_RULES,
  SAFETY_SOURCE_CITATION,
  SAFETY_TEMPERATURES,
  applyRecipeSafetyChecks,
  formatSafetyTableForPrompt,
} from "@/lib/recipes/safety";
import type { StructuredRecipe } from "@/lib/recipes/schema";

function createRecipeFixture(
  overrides: Partial<StructuredRecipe> = {},
): StructuredRecipe {
  return {
    id: "52772",
    title: "Teriyaki Chicken Casserole",
    ingredients: [
      { item: "chicken thighs", amount: "500g" },
      { item: "soy sauce", amount: "3 tbsp" },
    ],
    steps: [
      { text: "Sear the chicken thighs until browned on both sides." },
      { text: "Simmer in sauce until cooked through and juices run clear." },
    ],
    times: { prep: "10 minutes", cook: "20 minutes", total: "30 minutes" },
    safetyNote: null,
    source: {
      name: "TheMealDB",
      url: "https://www.themealdb.com/meal/52772",
      creditText: "Recipe data and imagery: TheMealDB (https://www.themealdb.com/)",
      thumbnailUrl: null,
      youtubeUrl: null,
      category: "Chicken",
      area: "Japanese",
    },
    ...overrides,
  };
}

describe("USDA food safety table constants", () => {
  it("encodes all 6 USDA FSIS temperature categories with Fahrenheit and Celsius", () => {
    expect(SAFETY_TEMPERATURES).toHaveLength(6);
    expect(SAFETY_SOURCE_CITATION.urls.length).toBeGreaterThanOrEqual(2);

    const formatted = formatSafetyTableForPrompt();
    expect(formatted).toContain("165°F (74°C)");
    expect(formatted).toContain("160°F (71°C)");
    expect(formatted).toContain("145°F (63°C)");
    expect(formatted).toContain("3 minutes");
    expect(formatted).toContain("Poultry");
    expect(formatted).toContain("Ground meat");
    expect(formatted).toContain("Whole cuts");
    expect(formatted).toContain("Fin fish");
    expect(formatted).toContain("Egg dishes");
    expect(formatted).toContain("Leftovers");
  });

  it("encodes all 4 beginner handling and storage rules in the formatted prompt block", () => {
    expect(SAFETY_HANDLING_RULES).toHaveLength(4);

    const formatted = formatSafetyTableForPrompt();
    expect(formatted).toMatch(/do not wash raw poultry/i);
    expect(formatted).toMatch(/marinade/i);
    expect(formatted).toMatch(/2 hours/i);
    expect(formatted).toMatch(/90°F|32°C/);
    expect(formatted).toMatch(/thaw/i);
  });
});

describe("applyRecipeSafetyChecks", () => {
  it("flags raw chicken, turkey, and duck recipes missing an explicit 165°F / 74°C check", () => {
    const chicken = createRecipeFixture({ safetyNote: null });
    const duck = createRecipeFixture({
      title: "Pan-Seared Duck",
      ingredients: [{ item: "duck breast", amount: "2" }],
      steps: [{ text: "Sear duck breast skin-side down until crispy." }],
    });
    const chickenWithStock = createRecipeFixture({
      title: "Belgian Waterzooi Chicken",
      ingredients: [
        { item: "chicken stock", amount: "3 cups" },
        { item: "chicken breasts", amount: "4" },
      ],
    });

    const checkedChicken = applyRecipeSafetyChecks(chicken);
    expect(checkedChicken.safetyNote).toContain("165°F (74°C)");
    expect(checkedChicken.safetyNote).toContain("thermometer");
    expect(checkedChicken.steps).toEqual(chicken.steps);
    expect(checkedChicken.notes).toEqual(chicken.notes);

    expect(applyRecipeSafetyChecks(duck).safetyNote).toContain("165°F (74°C)");
    expect(applyRecipeSafetyChecks(chickenWithStock).safetyNote).toContain(
      "165°F (74°C)",
    );
  });

  it("still flags poultry when only an oven temperature like 165°C or 325°F is given", () => {
    const ovenChicken = createRecipeFixture({
      steps: [
        { text: "Bake the chicken at 165°C (325°F) for 40 minutes until golden." },
      ],
    });

    expect(applyRecipeSafetyChecks(ovenChicken).safetyNote).toContain(
      "165°F (74°C)",
    );
  });

  it("does not add a poultry banner when 165°F or 74°C is already stated in steps or safetyNote", () => {
    const stepHasTemp = createRecipeFixture({
      steps: [{ text: "Roast until an instant-read thermometer reaches 165°F." }],
      safetyNote: null,
    });
    const noteHasTemp = createRecipeFixture({
      safetyNote: "Check internal temperature reaches 74 °C before serving.",
    });

    expect(applyRecipeSafetyChecks(stepHasTemp)).toEqual(stepHasTemp);
    expect(applyRecipeSafetyChecks(noteHasTemp)).toEqual(noteHasTemp);
  });

  it("flags ground beef/pork with 160°F (71°C) without misclassifying ground turkey as 160°F", () => {
    const burgers = createRecipeFixture({
      title: "Classic Beef Burgers",
      ingredients: [{ item: "ground beef", amount: "500g" }],
      steps: [{ text: "Grill patties for 4 minutes per side." }],
      safetyNote: null,
      source: { ...createRecipeFixture().source, category: "Beef" },
    });

    const turkeyBurgers = createRecipeFixture({
      title: "Turkey Burgers",
      ingredients: [{ item: "ground turkey", amount: "500g" }],
      steps: [{ text: "Pan-sear patties until cooked through." }],
      safetyNote: null,
      source: { ...createRecipeFixture().source, category: "Chicken" },
    });

    const checkedBeef = applyRecipeSafetyChecks(burgers);
    expect(checkedBeef.safetyNote).toContain("160°F (71°C)");
    expect(checkedBeef.safetyNote).not.toContain("145°F");

    const checkedTurkey = applyRecipeSafetyChecks(turkeyBurgers);
    expect(checkedTurkey.safetyNote).toContain("165°F (74°C)");
    expect(checkedTurkey.safetyNote).not.toContain("160°F");
  });

  it("flags whole cuts of beef, pork, or lamb with 145°F (63°C) and a 3-minute rest", () => {
    const porkChops = createRecipeFixture({
      title: "Pan-Seared Pork Chops",
      ingredients: [{ item: "pork chops", amount: "2" }],
      steps: [{ text: "Sear pork chops until browned." }],
      safetyNote: null,
      source: { ...createRecipeFixture().source, category: "Pork" },
    });

    const checked = applyRecipeSafetyChecks(porkChops);
    expect(checked.safetyNote).toContain("145°F (63°C)");
    expect(checked.safetyNote).toContain("3 minutes");
  });

  it("flags raw fish/shellfish with 145°F (63°C) while ignoring fish sauce, oyster sauce, and canned/smoked fish", () => {
    const salmon = createRecipeFixture({
      title: "Baked Salmon",
      ingredients: [{ item: "salmon fillets", amount: "2" }],
      steps: [{ text: "Bake for 12 minutes." }],
      safetyNote: null,
      source: { ...createRecipeFixture().source, category: "Seafood" },
    });

    const padThaiVeggie = createRecipeFixture({
      title: "Veggie Pad Thai",
      ingredients: [
        { item: "rice noodles", amount: "200g" },
        { item: "fish sauce", amount: "2 tbsp" },
        { item: "oyster sauce", amount: "1 tbsp" },
      ],
      steps: [{ text: "Toss noodles in sauce until hot." }],
      safetyNote: null,
      source: { ...createRecipeFixture().source, category: "Vegetarian" },
    });

    const tunaSalad = createRecipeFixture({
      title: "Tuna Melt",
      ingredients: [{ item: "canned tuna", amount: "1 can" }],
      steps: [{ text: "Mix tuna with mayo and toast." }],
      safetyNote: null,
      source: { ...createRecipeFixture().source, category: "Seafood" },
    });

    expect(applyRecipeSafetyChecks(salmon).safetyNote).toContain("145°F (63°C)");
    expect(applyRecipeSafetyChecks(padThaiVeggie).safetyNote).toBeNull();
    expect(applyRecipeSafetyChecks(tunaSalad).safetyNote).toBeNull();
  });

  it("flags egg-forward dishes like quiche with 160°F (71°C) while leaving pancake/cake batter untouched", () => {
    const quiche = createRecipeFixture({
      title: "Spinach Quiche",
      ingredients: [
        { item: "eggs", amount: "4" },
        { item: "spinach", amount: "2 cups" },
      ],
      steps: [{ text: "Bake until set in the center." }],
      safetyNote: null,
      source: { ...createRecipeFixture().source, category: "Breakfast" },
    });

    const pancakes = createRecipeFixture({
      title: "Fluffy Pancakes",
      ingredients: [
        { item: "all-purpose flour", amount: "1 cup" },
        { item: "egg", amount: "1" },
      ],
      steps: [{ text: "Cook on skillet until bubbles form and edges set." }],
      safetyNote: null,
      source: { ...createRecipeFixture().source, category: "Breakfast" },
    });

    expect(applyRecipeSafetyChecks(quiche).safetyNote).toContain("160°F (71°C)");
    expect(applyRecipeSafetyChecks(pancakes).safetyNote).toBeNull();
  });

  it("combines distinct protein checks for multi-protein dishes like chicken & shrimp jambalaya", () => {
    const jambalaya = createRecipeFixture({
      title: "Chicken and Shrimp Jambalaya",
      ingredients: [
        { item: "chicken thighs", amount: "400g" },
        { item: "shrimp", amount: "300g" },
      ],
      steps: [{ text: "Simmer chicken and shrimp with rice." }],
      safetyNote: null,
      source: { ...createRecipeFixture().source, category: "Seafood" },
    });

    const checked = applyRecipeSafetyChecks(jambalaya);
    const lines = checked.safetyNote?.split("\n") ?? [];
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain("165°F (74°C)");
    expect(lines[1]).toContain("145°F (63°C)");
  });

  it("appends on a new line without overwriting when a recipe already has another safetyNote", () => {
    const recipe = createRecipeFixture({
      safetyNote: "Be careful with hot oil when shallow frying.",
    });

    const checked = applyRecipeSafetyChecks(recipe);

    const lines = checked.safetyNote?.split("\n") ?? [];
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe("Be careful with hot oil when shallow frying.");
    expect(lines[1]).toContain("165°F (74°C)");
  });

  it("is idempotent when called multiple times", () => {
    const recipe = createRecipeFixture({ safetyNote: null });
    const once = applyRecipeSafetyChecks(recipe);
    const twice = applyRecipeSafetyChecks(once);

    expect(twice).toEqual(once);
    expect(twice.safetyNote?.match(/165°F/g)).toHaveLength(1);
  });

  it("leaves cured-only, stock/broth/fat-only, and plant-based recipes untouched", () => {
    const stockSoup = createRecipeFixture({
      title: "French Onion Soup",
      ingredients: [
        { item: "yellow onions", amount: "4" },
        { item: "beef stock", amount: "4 cups" },
        { item: "chicken broth", amount: "2 cups" },
        { item: "chicken bouillon cube", amount: "1" },
        { item: "chicken seasoning", amount: "1 tsp" },
        { item: "duck fat", amount: "1 tbsp" },
      ],
      steps: [{ text: "Simmer onions in broth for 30 minutes." }],
      safetyNote: null,
      source: { ...createRecipeFixture().source, category: "Starter" },
    });

    const curedBaconPasta = createRecipeFixture({
      title: "Crispy Bacon Pasta",
      ingredients: [
        { item: "spaghetti", amount: "400g" },
        { item: "bacon", amount: "150g" },
        { item: "guanciale", amount: "100g" },
      ],
      steps: [{ text: "Crisp the bacon and toss with hot pasta." }],
      safetyNote: null,
      source: { ...createRecipeFixture().source, category: "Pasta" },
    });

    expect(applyRecipeSafetyChecks(stockSoup)).toEqual(stockSoup);
    expect(applyRecipeSafetyChecks(curedBaconPasta)).toEqual(curedBaconPasta);
  });
});
