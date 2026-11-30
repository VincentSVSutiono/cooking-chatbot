import { ShieldAlert } from "lucide-react";

interface RecipeSafetyBannerProps {
  safetyNote: string | null | undefined;
  variant?: "flush" | "card";
}

/**
 * Renders single- or multi-line food safety cautions using the warning token,
 * shared between `<RecipeCard />` (`flush`) and `<RecipeCookAlongView />` (`card`).
 */
export default function RecipeSafetyBanner({
  safetyNote,
  variant = "card",
}: RecipeSafetyBannerProps) {
  const safetyLines = safetyNote
    ? safetyNote
        .split(/\n+/)
        .map((line) => line.trim())
        .filter(Boolean)
    : [];

  if (safetyLines.length === 0) {
    return null;
  }

  const containerClass =
    variant === "flush"
      ? "flex items-start gap-2.5 border-b border-border bg-warning/10 px-4 py-3 text-sm text-text"
      : "flex items-start gap-2.5 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-text";

  return (
    <div role="note" aria-label="Food safety note" className={containerClass}>
      <ShieldAlert
        className="mt-0.5 h-4 w-4 shrink-0 text-warning"
        aria-hidden="true"
      />
      {safetyLines.length === 1 ? (
        <div>
          <strong className="font-semibold text-warning">Safety note: </strong>
          <span className="leading-relaxed">{safetyLines[0]}</span>
        </div>
      ) : (
        <div className="space-y-1">
          <strong className="block font-semibold text-warning">
            Safety notes:
          </strong>
          <ul className="list-disc space-y-1 pl-4 leading-relaxed">
            {safetyLines.map((line, index) => (
              <li key={index}>{line}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
