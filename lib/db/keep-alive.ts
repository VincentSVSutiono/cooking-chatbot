import "server-only";
import { timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdminClient } from "./client";

export type DatabasePingResult =
  | { ok: true; recipeCount: number | null }
  | { ok: false; error: string };

/**
 * Constant-time check for Vercel Cron's `Authorization: Bearer <CRON_SECRET>` header.
 */
export function isValidCronAuthHeader(
  authHeader: string | null,
  expectedSecret: string | undefined,
): boolean {
  const secret = expectedSecret?.trim();
  if (!secret || !authHeader) {
    return false;
  }

  const expectedHeader = `Bearer ${secret}`;
  const providedBuf = Buffer.from(authHeader, "utf8");
  const expectedBuf = Buffer.from(expectedHeader, "utf8");

  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }

  return timingSafeEqual(providedBuf, expectedBuf);
}

/**
 * Executes a lightweight read query (`GET` + `limit(1)` + exact count) against
 * `public.recipes` so Supabase registers real Postgres row-read activity and
 * does not auto-pause the free-tier project.
 */
export async function pingDatabase(deps?: {
  supabase?: SupabaseClient;
}): Promise<DatabasePingResult> {
  try {
    const supabase = deps?.supabase ?? getSupabaseAdminClient();
    const { count, error } = await supabase
      .from("recipes")
      .select("id", { count: "exact" })
      .limit(1);

    if (error) {
      return { ok: false, error: error.message };
    }

    return { ok: true, recipeCount: count ?? null };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Unexpected database keep-alive error.",
    };
  }
}
