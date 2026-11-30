import { describe, it, expect, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("server-only", () => ({}));

import { isValidCronAuthHeader, pingDatabase } from "../keep-alive";

function createFakeSupabase(result: {
  count?: number | null;
  error?: { message: string } | null;
  throws?: Error;
}): SupabaseClient {
  const select = vi.fn(async () => {
    if (result.throws) {
      throw result.throws;
    }
    return {
      count: result.count ?? null,
      error: result.error ?? null,
    };
  });

  const from = vi.fn(() => ({ select }));
  return { from } as unknown as SupabaseClient;
}

describe("lib/db/keep-alive", () => {
  describe("isValidCronAuthHeader", () => {
    it("accepts an exact Bearer token match", () => {
      expect(
        isValidCronAuthHeader("Bearer super-secret-token-1234", "super-secret-token-1234"),
      ).toBe(true);
    });

    it("rejects missing, empty, or whitespace-only CRON_SECRET", () => {
      expect(isValidCronAuthHeader("Bearer anything", undefined)).toBe(false);
      expect(isValidCronAuthHeader("Bearer ", "")).toBe(false);
      expect(isValidCronAuthHeader("Bearer    ", "   ")).toBe(false);
    });

    it("rejects missing or malformed Authorization headers", () => {
      expect(isValidCronAuthHeader(null, "secret-1234567890")).toBe(false);
      expect(isValidCronAuthHeader("", "secret-1234567890")).toBe(false);
      expect(
        isValidCronAuthHeader("Basic secret-1234567890", "secret-1234567890"),
      ).toBe(false);
      expect(
        isValidCronAuthHeader("secret-1234567890", "secret-1234567890"),
      ).toBe(false);
    });

    it("rejects mismatched tokens including prefix or length mismatches", () => {
      expect(
        isValidCronAuthHeader("Bearer secret-123456789", "secret-1234567890"),
      ).toBe(false);
      expect(
        isValidCronAuthHeader("Bearer secret-12345678901", "secret-1234567890"),
      ).toBe(false);
      expect(
        isValidCronAuthHeader("Bearer wrong-secret-token", "secret-1234567890"),
      ).toBe(false);
    });
  });

  describe("pingDatabase", () => {
    it("returns ok with recipeCount when Supabase query succeeds", async () => {
      const supabase = createFakeSupabase({ count: 790, error: null });

      const result = await pingDatabase({ supabase });

      expect(result).toEqual({ ok: true, recipeCount: 790 });
    });

    it("returns ok: false when Supabase returns a query error", async () => {
      const supabase = createFakeSupabase({
        error: { message: "connection refused" },
      });

      const result = await pingDatabase({ supabase });

      expect(result).toEqual({ ok: false, error: "connection refused" });
    });

    it("catches thrown exceptions without crashing", async () => {
      const supabase = createFakeSupabase({
        throws: new Error("network timeout"),
      });

      const result = await pingDatabase({ supabase });

      expect(result).toEqual({ ok: false, error: "network timeout" });
    });
  });
});
