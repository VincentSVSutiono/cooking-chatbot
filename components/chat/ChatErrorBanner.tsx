import { AlertCircle } from "lucide-react";

interface ChatErrorBannerProps {
  error: Error;
  onRetry: () => void;
}

/**
 * Displays actionable quota, overload, or generic chat request errors with
 * a >=44px retry trigger.
 */
export default function ChatErrorBanner({
  error,
  onRetry,
}: ChatErrorBannerProps) {
  const isQuotaError = error.message?.includes("QUOTA_EXCEEDED") ?? false;
  const isOverloadedError =
    error.message?.includes("MODEL_OVERLOADED") ?? false;

  const title = isQuotaError
    ? "Model rate limit or quota reached"
    : isOverloadedError
      ? "Model is temporarily busy"
      : "Something went wrong in the kitchen";

  const description = isQuotaError
    ? "This model has reached its rate limit or daily quota. Please switch to another model using the selector in the input bar below, then click Try again."
    : isOverloadedError
      ? "This model is currently experiencing high demand. Please switch to another model using the selector in the input bar below, or click Try again in a moment."
      : "We couldn't reach the cooking assistant right now. Please check your connection or switch models and try again.";

  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-warning bg-surface p-4 text-text sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <AlertCircle
          className="mt-0.5 h-5 w-5 shrink-0 text-warning"
          aria-hidden="true"
        />
        <div className="space-y-1">
          <p className="font-medium text-warning">{title}</p>
          <p className="text-sm leading-relaxed text-text-muted">
            {description}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onRetry}
        className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-warning px-4 py-2 text-sm font-medium text-warning transition-colors hover:bg-user-message focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warning disabled:cursor-not-allowed"
      >
        Try again
      </button>
    </div>
  );
}
