/** Text-only marker for an alert that has been cleared. Deliberately neutral (no tier
 *  colour): red means CRITICAL and nothing else. */
export function ClearedLabel({ clearedAt }: { clearedAt?: string | null }) {
  const when = clearedAt ? new Date(clearedAt) : null;
  const valid = when && !Number.isNaN(when.getTime());
  return (
    <span className="text-xs font-semibold text-muted-foreground">
      {valid ? `Cleared on ${when.toLocaleString()}` : "Cleared"}
    </span>
  );
}
