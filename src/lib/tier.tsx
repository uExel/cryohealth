import { Check, CircleAlert, TriangleAlert } from "lucide-react";

import { tierClasses, type Tier } from "@/lib/tier-classes";

export type { Tier };

const TIER_SOFT_VAR: Record<Tier, string> = {
  NORMAL: "var(--color-normal-soft)",
  WATCH: "var(--color-watch-soft)",
  HIGH: "var(--color-high-soft)",
  CRITICAL: "var(--color-critical-soft)",
};

const TIER_SOLID_VAR: Record<Tier, string> = {
  NORMAL: "var(--color-normal)",
  WATCH: "var(--color-watch)",
  HIGH: "var(--color-high)",
  CRITICAL: "var(--color-critical)",
};

const TIER_ON_SOLID_VAR: Record<Tier, string> = {
  NORMAL: "var(--color-on-tier)",
  WATCH: "var(--color-on-watch)",
  HIGH: "var(--color-on-tier)",
  CRITICAL: "var(--color-on-tier)",
};

// Fixed meanings — tier icons are not interchangeable.
const TIER_ICON: Record<Tier, typeof Check> = {
  NORMAL: Check,
  WATCH: CircleAlert,
  HIGH: TriangleAlert,
  CRITICAL: TriangleAlert,
};

/**
 * Soft fill + solid-colour text + fixed icon + uppercase word. Colour is
 * never the only signal for a hazard tier. `solid` forces the solid-bg /
 * on-tier-text treatment — reserve that for a hero/header context (e.g. an
 * uncleared CRITICAL alert), not a dense list row.
 */
export function TierBadge({
  tier,
  solid = false,
  className = "",
}: {
  tier?: Tier;
  solid?: boolean;
  className?: string;
}) {
  const effectiveTier = (tier ?? "NORMAL").toUpperCase() as Tier;
  const Icon = TIER_ICON[effectiveTier] ?? Check;
  const background = solid ? TIER_SOLID_VAR[effectiveTier] : TIER_SOFT_VAR[effectiveTier];
  const color = solid ? TIER_ON_SOLID_VAR[effectiveTier] : TIER_SOLID_VAR[effectiveTier];
  const label = tierClasses[effectiveTier]?.label ?? "Unknown";
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] ${className}`}
      style={{ background, color }}
    >
      <Icon className="h-[13px] w-[13px]" strokeWidth={2.6} />
      {label.toUpperCase()}
    </span>
  );
}
