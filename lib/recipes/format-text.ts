export type RecipeTextSegment =
  | { kind: "text"; value: string }
  | { kind: "noteRef"; value: string; raw: string };

const NOTE_REFERENCE_PATTERN =
  /^(?:see\s+)?notes?\s+\d+[a-z]?(?:\s*(?:,|&|and)\s*\d+[a-z]?)*$/i;

const NOTE_WORD_PATTERN = /\bnotes?\b/i;

const NOTE_PREFIX_PATTERN =
  /^(Notes?\s+\d+[a-z]?(?:\s*\([^)]+\)|\s*[-–—]\s*[^:]{1,35})?\s*[:.]|\d+[a-z]?[.):])\s+([\s\S]+)$/i;

const SHORT_HEADING_PREFIX_PATTERN = /^([A-Z][A-Za-z0-9\s/-]{1,28}:)\s+([\s\S]+)$/;

function pushMergedText(
  segments: RecipeTextSegment[],
  text: string,
): void {
  if (!text) return;
  const last = segments[segments.length - 1];
  if (last && last.kind === "text") {
    last.value += text;
    return;
  }
  segments.push({ kind: "text", value: text });
}

function findMatchingCloseParen(text: string, openIndex: number): number {
  let depth = 0;
  for (let i = openIndex; i < text.length; i++) {
    if (text[i] === "(") {
      depth++;
    } else if (text[i] === ")") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/**
 * Cleans malformed comma-prefixed or redundant nested parentheses emitted by
 * recipe plugins (e.g. `(, finely shredded)`, `((Note 1))`, `((corn or flour), warmed)`).
 */
export function cleanRecipeParentheses(input: string): string {
  if (!input.includes("(")) return input;

  let result = "";
  let i = 0;

  while (i < input.length) {
    if (input[i] !== "(") {
      result += input[i];
      i++;
      continue;
    }

    const closeIndex = findMatchingCloseParen(input, i);
    if (closeIndex === -1) {
      result += input[i];
      i++;
      continue;
    }

    const inner = cleanRecipeParentheses(input.slice(i + 1, closeIndex));
    const trimmedInner = inner.trim();

    if (trimmedInner.startsWith(",")) {
      result = result.replace(/[ \t]+$/, "");
      result += trimmedInner.replace(/^,\s*/, ", ");
      i = closeIndex + 1;
      continue;
    }

    if (trimmedInner.startsWith("(")) {
      const innerClose = findMatchingCloseParen(trimmedInner, 0);
      if (innerClose !== -1) {
        const afterInner = trimmedInner.slice(innerClose + 1).trim();
        if (afterInner.length === 0 || afterInner.startsWith(",")) {
          result += trimmedInner;
          i = closeIndex + 1;
          continue;
        }
      }
    }

    result += `(${inner})`;
    i = closeIndex + 1;
  }

  return result;
}

/**
 * Splits recipe text into plain text and `(Note ...)` references so UI can
 * highlight note links without altering surrounding parenthetical text.
 */
export function splitRecipeNoteRefs(input: string): RecipeTextSegment[] {
  const cleaned = cleanRecipeParentheses(input);
  if (!cleaned) return [{ kind: "text", value: "" }];

  const segments: RecipeTextSegment[] = [];
  const parenRegex = /\(([^()]+)\)/g;
  let lastIndex = 0;

  for (const match of cleaned.matchAll(parenRegex)) {
    const matchIndex = match.index ?? 0;
    const raw = match[0];
    const inner = match[1].trim();

    if (matchIndex > lastIndex) {
      pushMergedText(segments, cleaned.slice(lastIndex, matchIndex));
    }

    const afterParen = cleaned.slice(matchIndex + raw.length).trim();
    const isTrailingParen =
      afterParen.length === 0 || /^[.!?]+$/.test(afterParen);

    if (
      NOTE_REFERENCE_PATTERN.test(inner) ||
      (isTrailingParen && NOTE_WORD_PATTERN.test(inner))
    ) {
      segments.push({ kind: "noteRef", value: inner, raw });
    } else {
      pushMergedText(segments, raw);
    }

    lastIndex = matchIndex + raw.length;
  }

  if (lastIndex < cleaned.length) {
    pushMergedText(segments, cleaned.slice(lastIndex));
  }

  return segments.length > 0 ? segments : [{ kind: "text", value: cleaned }];
}

/**
 * Splits a recipe note into an optional leading label (e.g. `Note 1b - Onions:`,
 * `Storage:`, or `2.`) and its explanation body for clearer scannability.
 */
export function splitRecipeNote(note: string): {
  prefix: string | null;
  body: string;
} {
  const trimmed = note.trim();
  const explicitMatch = NOTE_PREFIX_PATTERN.exec(trimmed);
  if (explicitMatch) {
    return {
      prefix: explicitMatch[1].trim(),
      body: explicitMatch[2].trim(),
    };
  }

  const headingMatch = SHORT_HEADING_PREFIX_PATTERN.exec(trimmed);
  if (headingMatch && !/[.,!?]/.test(headingMatch[1])) {
    return {
      prefix: headingMatch[1].trim(),
      body: headingMatch[2].trim(),
    };
  }

  return {
    prefix: null,
    body: trimmed,
  };
}

export interface RecipeSectionGroup<T> {
  section: string | null;
  items: Array<{ item: T; globalIndex: number }>;
}

/**
 * Groups consecutive recipe items (ingredients or steps) sharing an optional
 * `section` heading while preserving each item's 0-based `globalIndex`.
 */
export function groupByRecipeSection<T extends { section?: string }>(
  items: readonly T[],
): RecipeSectionGroup<T>[] {
  const groups: RecipeSectionGroup<T>[] = [];

  for (let i = 0; i < items.length; i++) {
    const current = items[i];
    const section = current.section?.trim() || null;
    const lastGroup = groups[groups.length - 1];

    if (lastGroup && lastGroup.section === section) {
      lastGroup.items.push({ item: current, globalIndex: i });
    } else {
      groups.push({
        section,
        items: [{ item: current, globalIndex: i }],
      });
    }
  }

  return groups;
}
