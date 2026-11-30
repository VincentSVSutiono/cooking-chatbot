# Beginner Cooking Companion

A personal, mobile-friendly cooking-only AI assistant built with Next.js (App Router), TypeScript, Vercel AI SDK, Google Gemini, and Supabase (`pgvector`).

The app is designed for beginner cooks: instead of letting an LLM invent recipes from memory, it retrieves real recipes from a seeded database or user-provided sources, validates outputs against a strict schema, attaches fixed food-safety checks from code, and provides a one-step-at-a-time cook-along view for use on a phone in the kitchen.

## Key Features

- **Four ways to start:**
  - **Search by dish name, ingredients, or vibe:** Semantic vector search (`pgvector` cosine similarity + exact-title boost) across 790 seeded recipes.
  - **Paste a recipe URL:** SSRF-guarded server fetch with Schema.org JSON-LD and HTML recipe-notes extraction, plus a Tavily `/extract` fallback for slow or timed-out pages.
  - **Upload images or files:** Resize and attach ingredient photos, cookbook snapshots, or recipe text/PDF files directly in chat.
  - **Live web search:** Optional Tavily search tool for seasonal ideas, substitutions, or dishes not yet in the database.
- **Schema-validated Recipe Cards:** Uses AI SDK structured output (`Output.object`) and Zod v4 validation (`lib/recipes/schema.ts`), preserving multi-part sections (such as `For the Sauce` and `Assembly`) when present, collapsible steps and source notes, a photo modal, and one-click saving of web-imported recipes to Supabase.
- **Code-driven food safety:** Minimum safe internal temperatures and handling rules from USDA FSIS / FoodSafety.gov live in a fixed TypeScript table (`lib/recipes/safety.ts`) and are deterministically checked against recipe ingredients. Conversational swaps are explicitly labeled separately from the source recipe.
- **Kitchen Cook-Along mode:** Displays one large-text step at a time with 44px+ tap targets, separate Ingredients and Notes dialogs, and sends the active step context with follow-up chat messages.
- **Saved chat history & model switching:** Stores full conversation parts (including tool outputs and recipe cards) in Supabase Postgres with background title summarization, alongside a UI selector across `gemini-3.5-flash-lite` (default), `gemini-3.6-flash`, and `gemini-3.1-flash-lite` and `429`/`503` retry banners.

## Tech Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, `cacheComponents`), React 19, TypeScript |
| Styling & UI | Tailwind CSS v4, `lucide-react`, `react-markdown`, Inter + Fraunces fonts |
| AI & Embeddings | Vercel AI SDK 7 (`ai`, `@ai-sdk/react`, `@ai-sdk/google`), Google Gemini chat & `gemini-embedding-2` (768-dim MRL) |
| Database & Search | Supabase Postgres + `pgvector` (HNSW cosine index) |
| Web Search / Fallback | Tavily Search & Extract API |
| Testing & CI | Vitest, ESLint, `tsc --noEmit`, GitHub Actions (`.github/workflows/ci.yml`) |
| Hosting & Cron | Vercel Hobby + daily keep-alive cron (`vercel.json`) |

## Project Structure

```text
app/            App Router pages, layouts, error boundaries, and API routes (/api/chat, /api/cron/keep-alive)
config/         Client-safe model list (config/models.ts) and server-only AI wiring & prompts (config/ai.ts)
components/     UI components grouped by domain (components/chat/, components/recipes/)
lib/            Domain modules: lib/ai/, lib/db/, lib/recipes/, lib/files/
hooks/          Reusable client DOM hooks (textarea autogrow, visual viewport, dialog focus trap)
scripts/        CLI database seeding (seed-mealdb.ts) and search benchmark (compare-search.ts)
supabase/       Postgres tables, pgvector extension, HNSW index, and match_recipes RPC (schema.sql)
```

## Local Setup

### Prerequisites

- Node.js `>= 20.9` (Node 22 recommended; see `.github/workflows/ci.yml`)
- A [Supabase](https://supabase.com/) project
- A [Google AI Studio](https://aistudio.google.com/) API key
- A [Tavily](https://app.tavily.com/) API key (for `webSearch` and `/extract` fallback)

### 1. Install dependencies & configure environment

```bash
npm install
cp .env.example .env
```

Fill in `.env` (keep all variables server-only; never expose them with `NEXT_PUBLIC_`):

| Variable | Required | Purpose |
| --- | --- | --- |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Yes | Google Gemini chat, recipe structuring, title summaries, and embeddings |
| `TAVILY_API_KEY` | Yes | Live cooking web search and fallback URL extraction |
| `SUPABASE_URL` | Yes | Supabase project URL |
| `SUPABASE_SECRET_KEY` | Yes | Server-only Supabase secret key (RLS stays enabled with no public policies) |
| `CRON_SECRET` | Prod / Optional locally | Random bearer secret (`>= 16` chars) protecting `/api/cron/keep-alive` |

### 2. Initialize the database

Run [`supabase/schema.sql`](supabase/schema.sql) in your Supabase SQL Editor to create `chats`, `messages`, `recipes`, the `pgvector` HNSW index, and the `match_recipes` RPC function.

### 3. Seed recipes (development only)

```bash
npm run db:seed
```

This resumable script imports 790 recipes from TheMealDB's development test endpoint into `public.recipes` and generates their 768-dimensional embeddings. Once seeded, the running web app queries only your Supabase database and never calls TheMealDB at runtime.

### 4. Start the dev server

```bash
npm run dev
```

Open `http://localhost:3000`.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Build for production (`next build`) |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm test` | Run the Vitest unit test suite (`144` tests across `13` files) |
| `npm run db:seed` | Seed/update TheMealDB recipes and embeddings in Supabase |
| `npm run db:compare` | Benchmark keyword search vs. `pgvector` semantic search across sample queries |

## Deployment & Access Control

- **Personal-only access:** Intended for deployment on Vercel Hobby with **Vercel Authentication ("All Deployments")** enabled in Project Settings -> Deployment Protection so both preview and production URLs require an authorized Vercel account.
- **Database keep-alive:** `vercel.json` schedules a once-daily `GET /api/cron/keep-alive` request (`0 3 * * *` UTC) verified with `CRON_SECRET` (`crypto.timingSafeEqual`) that performs a lightweight query against `public.recipes` so the Supabase free-tier database remains active.
- **CI:** `.github/workflows/ci.yml` runs `lint`, `typecheck`, `test`, and a secretless `build` on pushes and pull requests targeting `main`.

## Data Attribution & License

- **Code:** Licensed under the [MIT License](LICENSE).
- **Recipe data & imagery:** Recipe data and imagery: [TheMealDB](https://www.themealdb.com/). The deployed app makes zero live requests to TheMealDB, preserves source attribution on recipe cards, and is locked down for personal educational use only. Opening the app to public users would require a TheMealDB supporter key and a review of site-specific recipe permissions.
