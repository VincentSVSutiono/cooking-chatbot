import { connection } from "next/server";
import { isValidCronAuthHeader, pingDatabase } from "@/lib/db/keep-alive";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
};

export async function GET(request: Request) {
  await connection();

  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) {
    console.error("[Cron keep-alive] CRON_SECRET is not configured.");
    return Response.json(
      { ok: false, error: "Cron secret is not configured." },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  const authHeader = request.headers.get("authorization");
  if (!isValidCronAuthHeader(authHeader, cronSecret)) {
    return Response.json(
      { ok: false, error: "Unauthorized" },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  const result = await pingDatabase();
  const checkedAt = new Date().toISOString();

  if (!result.ok) {
    console.error("[Cron keep-alive] Database ping failed:", result.error);
    return Response.json(
      { ok: false, checkedAt, error: "Database keep-alive check failed." },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  console.log(
    `[Cron keep-alive] Database ping OK at ${checkedAt} (recipes: ${result.recipeCount ?? "unknown"})`,
  );
  return Response.json(
    { ok: true, checkedAt },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
