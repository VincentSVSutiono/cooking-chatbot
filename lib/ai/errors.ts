import { APICallError, RetryError } from "ai";

export const QUOTA_ERROR_MESSAGE =
  "QUOTA_EXCEEDED: This model has reached its rate limit or daily quota. Please switch to another model using the selector below, then click Try again.";

export const OVERLOADED_ERROR_MESSAGE =
  "MODEL_OVERLOADED: This model is currently experiencing high demand. Please switch to another model using the selector below or click Try again in a moment.";

export const TOOL_QUOTA_ERROR_MESSAGE =
  "This model reached its rate limit or daily quota while formatting the recipe. Please switch to another model in the selector below and try again.";

export const TOOL_OVERLOADED_ERROR_MESSAGE =
  "This model is currently experiencing high demand while formatting the recipe. Please switch to another model in the selector below or try again in a moment.";

export type ChatErrorKind = "quota" | "overloaded" | "unknown";

export interface ClassifiedChatError {
  kind: ChatErrorKind;
  status: 429 | 503 | 500;
  clientMessage: string | null;
  toolMessage: string | null;
}

const MAX_TRAVERSAL_NODES = 16;

function collectErrorNodes(root: unknown): unknown[] {
  const nodes: unknown[] = [];
  const queue: unknown[] = [root];
  const seen = new WeakSet<object>();

  while (queue.length > 0 && nodes.length < MAX_TRAVERSAL_NODES) {
    const current = queue.shift();
    if (current === null || current === undefined) {
      continue;
    }

    if (typeof current === "object") {
      if (seen.has(current)) {
        continue;
      }
      seen.add(current);
    }

    nodes.push(current);

    if (RetryError.isInstance(current)) {
      if (current.lastError !== undefined) {
        queue.push(current.lastError);
      }
      if (Array.isArray(current.errors)) {
        for (const inner of current.errors) {
          queue.push(inner);
        }
      }
    }

    if (typeof current === "object") {
      const record = current as Record<string, unknown>;
      if (record.cause !== undefined) {
        queue.push(record.cause);
      }
      if (record.lastError !== undefined) {
        queue.push(record.lastError);
      }
      if (Array.isArray(record.errors)) {
        for (const inner of record.errors) {
          queue.push(inner);
        }
      }
    }
  }

  return nodes;
}

function getStatusCode(node: unknown): number | undefined {
  if (APICallError.isInstance(node) && typeof node.statusCode === "number") {
    return node.statusCode;
  }
  if (typeof node === "object" && node !== null) {
    const record = node as Record<string, unknown>;
    if (typeof record.statusCode === "number") {
      return record.statusCode;
    }
    if (typeof record.status === "number") {
      return record.status;
    }
  }
  return undefined;
}

function getInspectableText(node: unknown): string {
  const parts: string[] = [];

  if (typeof node === "string") {
    parts.push(node);
  } else if (node instanceof Error) {
    parts.push(node.message);
  }

  if (APICallError.isInstance(node) && typeof node.responseBody === "string") {
    parts.push(node.responseBody);
  } else if (typeof node === "object" && node !== null) {
    const record = node as Record<string, unknown>;
    if (!(node instanceof Error) && typeof record.message === "string") {
      parts.push(record.message);
    }
    if (typeof record.responseBody === "string") {
      parts.push(record.responseBody);
    }
  }

  return parts.join(" ");
}

export function isQuotaError(error: unknown): boolean {
  for (const node of collectErrorNodes(error)) {
    if (getStatusCode(node) === 429) {
      return true;
    }

    const text = getInspectableText(node);
    const lower = text.toLowerCase();
    if (
      text.includes("429") ||
      text.includes("RESOURCE_EXHAUSTED") ||
      lower.includes("quota") ||
      lower.includes("rate limit") ||
      lower.includes("too many requests")
    ) {
      return true;
    }
  }
  return false;
}

export function isHighDemandError(error: unknown): boolean {
  for (const node of collectErrorNodes(error)) {
    if (getStatusCode(node) === 503) {
      return true;
    }

    const text = getInspectableText(node);
    const lower = text.toLowerCase();
    if (
      text.includes("503") ||
      text.includes("UNAVAILABLE") ||
      lower.includes("high demand") ||
      lower.includes("overloaded")
    ) {
      return true;
    }
  }
  return false;
}

export function classifyChatError(error: unknown): ClassifiedChatError {
  if (isQuotaError(error)) {
    return {
      kind: "quota",
      status: 429,
      clientMessage: QUOTA_ERROR_MESSAGE,
      toolMessage: TOOL_QUOTA_ERROR_MESSAGE,
    };
  }
  if (isHighDemandError(error)) {
    return {
      kind: "overloaded",
      status: 503,
      clientMessage: OVERLOADED_ERROR_MESSAGE,
      toolMessage: TOOL_OVERLOADED_ERROR_MESSAGE,
    };
  }
  return {
    kind: "unknown",
    status: 500,
    clientMessage: null,
    toolMessage: null,
  };
}
