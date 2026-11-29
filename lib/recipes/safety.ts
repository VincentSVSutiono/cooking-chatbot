import type { StructuredRecipe } from "./schema";

export interface SafetyTemperatureEntry {
  category: string;
  fahrenheit: number;
  celsius: number;
  restTime: string | null;
  notes: string;
}

export interface SafetyHandlingRule {
  title: string;
  guidance: string;
}

interface ProteinSafetyRule {
  id: string;
  matchesRecipe: (
    recipe: Pick<StructuredRecipe, "title" | "ingredients">,
  ) => boolean;
  tempPattern: RegExp;
  safetyNote: string;
}

export const POULTRY_THERMOMETER_SAFETY_NOTE =
  "Use a food thermometer to confirm poultry reaches a safe minimum internal temperature of 165°F (74°C) in the thickest part (USDA FSIS).";

const NON_RAW_POULTRY_MODIFIER_PATTERN =
  /\b(stock|broth|bouillon|powder|granules|base|seasoning|flavor|flavored|flavoring|flavour|flavoured|flavouring|essence|fat|drippings|schmaltz|rotisserie|cooked|precooked|pre-cooked|canned|deli)\b/i;

const NON_RAW_MEAT_MODIFIER_PATTERN =
  /\b(stock|broth|bouillon|powder|granules|base|seasoning|flavor|flavored|flavoring|flavour|flavoured|flavouring|essence|fat|drippings|tallow|lard|suet|gelatin|cooked|precooked|pre-cooked|canned|deli|cured|smoked|bacon|pancetta|guanciale|prosciutto|pepperoni|salami)\b/i;

const NON_RAW_SEAFOOD_MODIFIER_PATTERN =
  /\b(sauce|paste|oil|stock|broth|bouillon|powder|seasoning|flavor|flavored|flavoring|flavour|flavoured|flavouring|canned|tinned|smoked|cured|pickled|dried|imitation)\b/i;

const POULTRY_MEAT_PATTERN =
  /\b(chicken|turkey|duck|goose|quail|pheasant|poultry|cornish (?:game )?hen)\b/i;

const GROUND_MEAT_PATTERN =
  /\b(?:ground\s+(?:beef|pork|lamb|veal|meat)|minced\s+(?:beef|pork|lamb|veal|meat)|beef\s+mince|pork\s+mince|lamb\s+mince|hamburger\s+meat|meatloaf\s+mix|raw\s+sausage|pork\s+sausage|italian\s+sausage|breakfast\s+sausage|chorizo)\b/i;

const WHOLE_CUT_MEAT_PATTERN =
  /\b(beef|steak|steaks|sirloin|ribeye|tenderloin|brisket|chuck|flank|skirt|short\s+ribs?|pork|pork\s+chops?|pork\s+loin|pork\s+shoulder|pork\s+belly|fresh\s+ham|lamb|lamb\s+chops?|rack\s+of\s+lamb|leg\s+of\s+lamb|veal|mutton)\b/i;

const SEAFOOD_PATTERN =
  /\b(salmon|tuna|cod|halibut|tilapia|trout|mackerel|haddock|sea\s+bass|bass|snapper|flounder|sole|catfish|mahi|swordfish|sardines?|anchovies?|anchovy|fish|shrimp|prawns?|scallops?|lobster|crab|mussels?|clams?|oysters?|squid|calamari)\b/i;

const EGG_DISH_TITLE_PATTERN =
  /\b(quiche|frittata|omelette|omelet|scrambled\s+eggs?|poached\s+eggs?|soft[- ]boiled\s+eggs?|egg\s+casserole|strata|shakshuka|custard|zabaglione|sabayon|hollandaise|bearnaise|carbonara|egg\s+nog|eggnog)\b/i;

const EGG_INGREDIENT_PATTERN = /\b(?:eggs?|egg\s+yolks?|egg\s+whites?)\b/i;

const POULTRY_TEMP_CHECK_PATTERN =
  /\b(?:165\s*°?\s*f|165\s*degrees?\s*(?:f|fahrenheit)|74\s*°?\s*c|73\.9\s*°?\s*c|74\s*degrees?\s*(?:c|celsius))\b/i;

const TEMP_160F_PATTERN =
  /\b(?:160\s*°?\s*f|160\s*degrees?\s*(?:f|fahrenheit)|71\s*°?\s*c|71\.1\s*°?\s*c|71\s*degrees?\s*(?:c|celsius))\b/i;

const TEMP_145F_PATTERN =
  /\b(?:145\s*°?\s*f|145\s*degrees?\s*(?:f|fahrenheit)|63\s*°?\s*c|62\.8\s*°?\s*c|63\s*degrees?\s*(?:c|celsius))\b/i;

function hasMatchingRawIngredient(
  ingredients: StructuredRecipe["ingredients"],
  includePattern: RegExp,
  excludePattern: RegExp,
): boolean {
  return ingredients.some(
    (ing) => includePattern.test(ing.item) && !excludePattern.test(ing.item),
  );
}

function hasRecipeTemperatureMatch(
  recipe: Pick<StructuredRecipe, "steps" | "safetyNote">,
  pattern: RegExp,
): boolean {
  if (recipe.safetyNote && pattern.test(recipe.safetyNote)) {
    return true;
  }
  return recipe.steps.some((step) => pattern.test(step.text));
}

const PROTEIN_SAFETY_RULES: readonly ProteinSafetyRule[] = [
  {
    id: "poultry",
    matchesRecipe: (recipe) =>
      hasMatchingRawIngredient(
        recipe.ingredients,
        POULTRY_MEAT_PATTERN,
        NON_RAW_POULTRY_MODIFIER_PATTERN,
      ),
    tempPattern: POULTRY_TEMP_CHECK_PATTERN,
    safetyNote: POULTRY_THERMOMETER_SAFETY_NOTE,
  },
  {
    id: "ground-meat",
    matchesRecipe: (recipe) =>
      hasMatchingRawIngredient(
        recipe.ingredients,
        GROUND_MEAT_PATTERN,
        NON_RAW_MEAT_MODIFIER_PATTERN,
      ),
    tempPattern: TEMP_160F_PATTERN,
    safetyNote:
      "Use a food thermometer to confirm ground meat reaches a safe minimum internal temperature of 160°F (71°C) (USDA FSIS).",
  },
  {
    id: "whole-cuts",
    matchesRecipe: (recipe) =>
      recipe.ingredients.some(
        (ing) =>
          WHOLE_CUT_MEAT_PATTERN.test(ing.item) &&
          !GROUND_MEAT_PATTERN.test(ing.item) &&
          !/\b(ground|minced|mince|sausage)\b/i.test(ing.item) &&
          !NON_RAW_MEAT_MODIFIER_PATTERN.test(ing.item),
      ),
    tempPattern: TEMP_145F_PATTERN,
    safetyNote:
      "Use a food thermometer to confirm whole cuts of beef, pork, lamb, or veal reach 145°F (63°C) and rest for 3 minutes before carving (USDA FSIS).",
  },
  {
    id: "seafood",
    matchesRecipe: (recipe) =>
      hasMatchingRawIngredient(
        recipe.ingredients,
        SEAFOOD_PATTERN,
        NON_RAW_SEAFOOD_MODIFIER_PATTERN,
      ),
    tempPattern: TEMP_145F_PATTERN,
    safetyNote:
      "Cook fish to 145°F (63°C) or until opaque and easily flaked with a fork, and shellfish until pearly/opaque or shells open (USDA FSIS).",
  },
  {
    id: "egg-dishes",
    matchesRecipe: (recipe) =>
      EGG_DISH_TITLE_PATTERN.test(recipe.title) &&
      recipe.ingredients.some(
        (ing) =>
          EGG_INGREDIENT_PATTERN.test(ing.item) &&
          !/\b(noodles?|pasta)\b/i.test(ing.item),
      ),
    tempPattern: TEMP_160F_PATTERN,
    safetyNote:
      "Cook egg dishes to 160°F (71°C), or cook plain eggs until both yolk and white are firm (USDA FSIS).",
  },
];

/**
 * Official public food-safety sources cited for all safety temperatures and handling rules.
 */
export const SAFETY_SOURCE_CITATION = {
  organization:
    "USDA Food Safety and Inspection Service (FSIS) & FoodSafety.gov",
  urls: [
    "https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/food-safety-basics/safe-temperature-chart",
    "https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures",
    "https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/food-safety-basics",
  ],
} as const;

/**
 * Fixed USDA FSIS safe minimum internal temperatures (both °F and °C).
 * Keep these values strictly in code—never rely on LLM memory.
 */
export const SAFETY_TEMPERATURES: readonly SafetyTemperatureEntry[] = [
  {
    category: "Poultry",
    fahrenheit: 165,
    celsius: 74,
    restTime: null,
    notes:
      "All poultry: whole bird, breasts, thighs, legs, wings, ground poultry, giblets, and stuffing inside poultry.",
  },
  {
    category: "Ground meat & meat mixtures",
    fahrenheit: 160,
    celsius: 71,
    restTime: null,
    notes: "Ground beef, pork, veal, and lamb.",
  },
  {
    category: "Whole cuts of beef, pork, veal, lamb & fresh ham",
    fahrenheit: 145,
    celsius: 63,
    restTime: "3 minutes",
    notes:
      "Steaks, roasts, and chops; allow meat to rest for 3 minutes after removing from heat.",
  },
  {
    category: "Fin fish & shellfish",
    fahrenheit: 145,
    celsius: 63,
    restTime: null,
    notes:
      "Or cook fin fish until flesh is opaque and separates easily with a fork; cook shellfish until pearly/opaque or shells open.",
  },
  {
    category: "Egg dishes",
    fahrenheit: 160,
    celsius: 71,
    restTime: null,
    notes:
      "Quiche, frittata, and casseroles with eggs (cook plain whole eggs until yolk and white are firm).",
  },
  {
    category: "Leftovers & casseroles",
    fahrenheit: 165,
    celsius: 74,
    restTime: null,
    notes: "Applies only to food safely refrigerated within the 2-hour rule.",
  },
] as const;

/**
 * Core USDA FSIS beginner handling and storage rules.
 */
export const SAFETY_HANDLING_RULES: readonly SafetyHandlingRule[] = [
  {
    title: "Do not wash raw poultry or meat",
    guidance:
      "Splashing water spreads bacteria like Salmonella onto hands, sinks, counters, and ready-to-eat foods; cooking to the safe internal temperature destroys bacteria.",
  },
  {
    title: "Separate raw ingredients & boil raw marinades",
    guidance:
      "Use separate cutting boards and utensils for raw meat, poultry, and seafood. Never reuse marinade that touched raw meat as a sauce unless you bring it to a rolling boil first.",
  },
  {
    title: "2-hour Danger Zone chill rule",
    guidance:
      "Refrigerate perishable foods within 2 hours of cooking or serving (or within 1 hour above 90°F / 32°C); bacteria multiply rapidly between 40°F and 140°F (4°C–60°C).",
  },
  {
    title: "Safe thawing",
    guidance:
      "Thaw frozen meat or poultry in the refrigerator, in cold tap water (leak-proof bag, changed every 30 minutes, cook immediately), or in the microwave (cook immediately)—never on the counter or in hot water.",
  },
] as const;

/**
 * Deterministically checks raw protein recipes (poultry, ground meat, whole meat cuts,
 * fish/shellfish, and egg-forward dishes) against the USDA temperature table and
 * appends missing temperature checks to `safetyNote` without overwriting existing cautions.
 */
export function applyRecipeSafetyChecks(
  recipe: StructuredRecipe,
): StructuredRecipe {
  const missingNotes: string[] = [];

  for (const rule of PROTEIN_SAFETY_RULES) {
    if (!rule.matchesRecipe(recipe)) {
      continue;
    }
    if (hasRecipeTemperatureMatch(recipe, rule.tempPattern)) {
      continue;
    }
    missingNotes.push(rule.safetyNote);
  }

  if (missingNotes.length === 0) {
    return recipe;
  }

  const combinedAdditions = missingNotes.join("\n");
  const existingNote = recipe.safetyNote?.trim();
  if (!existingNote) {
    return {
      ...recipe,
      safetyNote: combinedAdditions,
    };
  }

  return {
    ...recipe,
    safetyNote: `${existingNote}\n${combinedAdditions}`,
  };
}

/**
 * Formats the verified USDA FSIS temperature chart and beginner handling rules
 * as plain text for injection into the system prompt.
 */
export function formatSafetyTableForPrompt(): string {
  const tempLines = SAFETY_TEMPERATURES.map((entry) => {
    const restText = entry.restTime ? ` + ${entry.restTime} rest` : "";
    return `- ${entry.category}: ${entry.fahrenheit}°F (${entry.celsius}°C)${restText} — ${entry.notes}`;
  });

  const ruleLines = SAFETY_HANDLING_RULES.map(
    (rule) => `- ${rule.title}: ${rule.guidance}`,
  );

  return [
    `Verified Food Safety Reference (${SAFETY_SOURCE_CITATION.organization}):`,
    "Safe Minimum Internal Temperatures (check thickest part with a food thermometer; color is not reliable):",
    ...tempLines,
    "Core Beginner Handling & Storage Rules:",
    ...ruleLines,
  ].join("\n");
}
