import { describe, expect, it } from "vitest";
import type { RecipeStep } from "../schema";
import {
  cleanRecipeParentheses,
  groupByRecipeSection,
  splitRecipeNote,
  splitRecipeNoteRefs,
} from "../format-text";

describe("splitRecipeNoteRefs", () => {
  it("extracts note references like (Note 1b) as noteRef segments while keeping surrounding text", () => {
    const segments = splitRecipeNoteRefs(
      "small onion, finely chopped (Note 1b)",
    );

    expect(segments).toEqual([
      { kind: "text", value: "small onion, finely chopped " },
      { kind: "noteRef", value: "Note 1b", raw: "(Note 1b)" },
    ]);
  });

  it("keeps other parenthetical clarifications merged into plain text", () => {
    const input =
      "Simmer gently (tiny bubbles breaking slowly) for 15 minutes (2 tbsp left) (Note 2).";
    const segments = splitRecipeNoteRefs(input);

    expect(segments).toEqual([
      {
        kind: "text",
        value:
          "Simmer gently (tiny bubbles breaking slowly) for 15 minutes (2 tbsp left) ",
      },
      { kind: "noteRef", value: "Note 2", raw: "(Note 2)" },
      { kind: "text", value: "." },
    ]);
    expect(
      segments.map((s) => ("raw" in s ? s.raw : s.value)).join(""),
    ).toBe(input);
  });

  it("returns a single text segment when there are no note references", () => {
    expect(splitRecipeNoteRefs("garlic, minced (or crushed)")).toEqual([
      { kind: "text", value: "garlic, minced (or crushed)" },
    ]);
  });

  it("highlights trailing parentheses that contain the word Note even with extra context", () => {
    expect(splitRecipeNoteRefs("beef chuck (Sub beef Note 1B).")).toEqual([
      { kind: "text", value: "beef chuck " },
      { kind: "noteRef", value: "Sub beef Note 1B", raw: "(Sub beef Note 1B)" },
      { kind: "text", value: "." },
    ]);

    expect(
      splitRecipeNoteRefs("1 tbsp soy sauce (note in middle) plus water"),
    ).toEqual([
      {
        kind: "text",
        value: "1 tbsp soy sauce (note in middle) plus water",
      },
    ]);
  });

  it("cleans malformed plugin parentheses before highlighting note references", () => {
    expect(splitRecipeNoteRefs("firm white fish fillets ((Note 1))")).toEqual([
      { kind: "text", value: "firm white fish fillets " },
      { kind: "noteRef", value: "Note 1", raw: "(Note 1)" },
    ]);

    expect(
      splitRecipeNoteRefs("sriracha (, adjust to taste (Note 3))"),
    ).toEqual([
      { kind: "text", value: "sriracha, adjust to taste " },
      { kind: "noteRef", value: "Note 3", raw: "(Note 3)" },
    ]);
  });
});

describe("cleanRecipeParentheses", () => {
  it("normalizes comma-prefixed and redundant double parentheses from recipe plugins", () => {
    expect(cleanRecipeParentheses("red cabbage (, finely shredded)")).toBe(
      "red cabbage, finely shredded",
    );
    expect(
      cleanRecipeParentheses(
        "green onion stems (, finely sliced on the diagonal)",
      ),
    ).toBe("green onion stems, finely sliced on the diagonal");
    expect(cleanRecipeParentheses("sour cream ((or yogurt))")).toBe(
      "sour cream (or yogurt)",
    );
    expect(cleanRecipeParentheses("firm white fish fillets ((Note 1))")).toBe(
      "firm white fish fillets (Note 1)",
    );
    expect(
      cleanRecipeParentheses("small tortillas ((corn or flour), warmed)"),
    ).toBe("small tortillas (corn or flour), warmed");
    expect(
      cleanRecipeParentheses("sriracha (, adjust to taste (Note 3))"),
    ).toBe("sriracha, adjust to taste (Note 3)");
  });

  it("leaves normal parentheses unchanged", () => {
    expect(cleanRecipeParentheses("garlic, minced (or crushed)")).toBe(
      "garlic, minced (or crushed)",
    );
    expect(cleanRecipeParentheses("1 can tomatoes (14 oz / 400g)")).toBe(
      "1 can tomatoes (14 oz / 400g)",
    );
  });
});

describe("splitRecipeNote", () => {
  it("extracts explicit Note labels with optional sub-titles", () => {
    expect(
      splitRecipeNote(
        "Note 1b - Onions: Use yellow or brown onions for sweetness.",
      ),
    ).toEqual({
      prefix: "Note 1b - Onions:",
      body: "Use yellow or brown onions for sweetness.",
    });

    expect(
      splitRecipeNote("Note 3 (Coconut): Desiccated works best."),
    ).toEqual({
      prefix: "Note 3 (Coconut):",
      body: "Desiccated works best.",
    });
  });

  it("extracts short labeled headings and numbered prefixes", () => {
    expect(
      splitRecipeNote("Storage: Keeps in the fridge for 4 days."),
    ).toEqual({
      prefix: "Storage:",
      body: "Keeps in the fridge for 4 days.",
    });

    expect(
      splitRecipeNote("2. Toast the coconut gently until golden."),
    ).toEqual({
      prefix: "2.",
      body: "Toast the coconut gently until golden.",
    });
  });

  it("returns null prefix for unlabeled plain sentences", () => {
    const plain =
      "If the curry sticks slightly, turn down the heat and stir well.";
    expect(splitRecipeNote(plain)).toEqual({
      prefix: null,
      body: plain,
    });
  });
});

describe("groupByRecipeSection", () => {
  it("returns a single un-sectioned group with sequential indices for single-part recipes", () => {
    const steps: RecipeStep[] = [
      { text: "Boil water." },
      { text: "Add pasta." },
      { text: "Drain and serve." },
    ];

    expect(groupByRecipeSection(steps)).toEqual([
      {
        section: null,
        items: [
          { item: { text: "Boil water." }, globalIndex: 0 },
          { item: { text: "Add pasta." }, globalIndex: 1 },
          { item: { text: "Drain and serve." }, globalIndex: 2 },
        ],
      },
    ]);
  });

  it("groups consecutive items by trimmed section while keeping global indices continuous", () => {
    const steps = [
      { text: "Mix flour and yeast.", section: "For the Dough" },
      { text: "Knead 8 minutes.", section: "  For the Dough  " },
      { text: "Simmer tomatoes.", section: "For the Sauce" },
      { text: "Assemble and bake.", section: "Assembly" },
    ];

    expect(groupByRecipeSection(steps)).toEqual([
      {
        section: "For the Dough",
        items: [
          {
            item: { text: "Mix flour and yeast.", section: "For the Dough" },
            globalIndex: 0,
          },
          {
            item: { text: "Knead 8 minutes.", section: "  For the Dough  " },
            globalIndex: 1,
          },
        ],
      },
      {
        section: "For the Sauce",
        items: [
          {
            item: { text: "Simmer tomatoes.", section: "For the Sauce" },
            globalIndex: 2,
          },
        ],
      },
      {
        section: "Assembly",
        items: [
          {
            item: { text: "Assemble and bake.", section: "Assembly" },
            globalIndex: 3,
          },
        ],
      },
    ]);
  });
});
