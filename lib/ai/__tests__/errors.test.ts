import { describe, it, expect } from "vitest";
import { APICallError, RetryError } from "ai";
import {
  classifyChatError,
  isHighDemandError,
  isQuotaError,
  OVERLOADED_ERROR_MESSAGE,
  QUOTA_ERROR_MESSAGE,
  TOOL_OVERLOADED_ERROR_MESSAGE,
  TOOL_QUOTA_ERROR_MESSAGE,
} from "../errors";

function makeApiCallError(overrides: {
  statusCode?: number;
  message?: string;
  responseBody?: string;
  cause?: unknown;
}) {
  return new APICallError({
    message: overrides.message ?? "Provider call failed",
    url: "https://generativelanguage.googleapis.com/v1beta/models/gemini",
    requestBodyValues: {},
    statusCode: overrides.statusCode,
    responseBody: overrides.responseBody,
    cause: overrides.cause,
    isRetryable: overrides.statusCode === 429 || overrides.statusCode === 503,
  });
}

describe("lib/ai/errors", () => {
  describe("isQuotaError / classifyChatError for 429 rate limits", () => {
    it("classifies an APICallError with statusCode 429 as quota", () => {
      const error = makeApiCallError({
        statusCode: 429,
        message: "Request failed",
      });

      expect(isQuotaError(error)).toBe(true);
      expect(classifyChatError(error)).toEqual({
        kind: "quota",
        status: 429,
        clientMessage: QUOTA_ERROR_MESSAGE,
        toolMessage: TOOL_QUOTA_ERROR_MESSAGE,
      });
    });

    it("unwraps a RetryError whose lastError is a 429 APICallError", () => {
      const inner = makeApiCallError({
        statusCode: 429,
        message: "Resource exhausted",
        responseBody: '{"error":{"status":"RESOURCE_EXHAUSTED"}}',
      });
      const retryError = new RetryError({
        message: "Failed after 3 attempts.",
        reason: "maxRetriesExceeded",
        errors: [inner],
      });

      expect(isQuotaError(retryError)).toBe(true);
      expect(classifyChatError(retryError).status).toBe(429);
      expect(classifyChatError(retryError).clientMessage).toBe(
        QUOTA_ERROR_MESSAGE,
      );
    });

    it("detects quota errors from nested cause chains and text markers", () => {
      const rootCause = new Error("Too Many Requests from upstream");
      const wrapped = new Error("Stream failed", { cause: rootCause });

      expect(isQuotaError(wrapped)).toBe(true);
      expect(isQuotaError(new Error("RESOURCE_EXHAUSTED"))).toBe(true);
      expect(isQuotaError(new Error("Rate limit exceeded"))).toBe(true);
    });
  });

  describe("isHighDemandError / classifyChatError for 503 overload", () => {
    it("classifies an APICallError with statusCode 503 as overloaded", () => {
      const error = makeApiCallError({
        statusCode: 503,
        message: "Service unavailable",
      });

      expect(isHighDemandError(error)).toBe(true);
      expect(classifyChatError(error)).toEqual({
        kind: "overloaded",
        status: 503,
        clientMessage: OVERLOADED_ERROR_MESSAGE,
        toolMessage: TOOL_OVERLOADED_ERROR_MESSAGE,
      });
    });

    it("unwraps a RetryError wrapping a 503 APICallError", () => {
      const inner = makeApiCallError({
        statusCode: 503,
        message: "The model is overloaded. Please try again later.",
      });
      const retryError = new RetryError({
        message: "Failed after 3 attempts.",
        reason: "maxRetriesExceeded",
        errors: [inner],
      });

      expect(isHighDemandError(retryError)).toBe(true);
      expect(classifyChatError(retryError).status).toBe(503);
      expect(classifyChatError(retryError).toolMessage).toBe(
        TOOL_OVERLOADED_ERROR_MESSAGE,
      );
    });

    it("detects UNAVAILABLE and high demand error messages", () => {
      expect(isHighDemandError(new Error("UNAVAILABLE: backend busy"))).toBe(
        true,
      );
      expect(
        isHighDemandError(new Error("Experiencing high demand right now")),
      ).toBe(true);
    });
  });

  describe("unknown and edge-case errors", () => {
    it("returns unknown (500) with null messages for unrelated errors", () => {
      const error = new Error("Unexpected JSON syntax error");

      expect(isQuotaError(error)).toBe(false);
      expect(isHighDemandError(error)).toBe(false);
      expect(classifyChatError(error)).toEqual({
        kind: "unknown",
        status: 500,
        clientMessage: null,
        toolMessage: null,
      });
    });

    it("handles null, primitives, and cyclic cause objects without throwing", () => {
      const cyclic: Record<string, unknown> = { message: "boom" };
      cyclic.cause = cyclic;

      expect(classifyChatError(null).kind).toBe("unknown");
      expect(classifyChatError("plain string error").kind).toBe("unknown");
      expect(classifyChatError(cyclic).kind).toBe("unknown");
    });
  });
});
