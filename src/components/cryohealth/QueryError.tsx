import { ApiError } from "@/lib/cryohealth-api";

/** Turns an unknown query error into one short, non-alarming sentence. */
function describeQueryError(error: unknown): string {
  if (error instanceof ApiError) {
    return error.status >= 500
      ? `CryoHealth-api is unavailable (HTTP ${error.status}).`
      : `The request failed (HTTP ${error.status}).`;
  }
  if (error instanceof Error) {
    return error.message === "Failed to fetch"
      ? "Couldn't reach CryoHealth-api. It may be temporarily down, or your connection may be offline."
      : error.message;
  }
  return "An unexpected error occurred.";
}

type QueryErrorProps = {
  error?: unknown;
  title?: string;
  onRetry?: () => void;
  className?: string;
};

/** Shared inline error with an optional retry, using the WATCH palette (not
 *  CRITICAL red, which is reserved for hazard tiers). */
export function QueryError({
  error,
  title = "Couldn't load data",
  onRetry,
  className,
}: QueryErrorProps) {
  return (
    <div
      role="alert"
      className={`border-2 px-3 py-3 text-sm ${className ?? ""}`}
      style={{
        borderColor: "var(--color-watch)",
        background: "var(--color-watch-soft)",
        color: "var(--color-on-watch)",
      }}
    >
      <p className="font-semibold">{title}</p>
      <p className="mt-1 opacity-90">{describeQueryError(error)}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 rounded border border-current px-2.5 py-1 text-xs font-semibold hover:bg-black/5"
        >
          Try again
        </button>
      )}
    </div>
  );
}
