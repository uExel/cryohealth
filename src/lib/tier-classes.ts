export type Tier = "NORMAL" | "WATCH" | "HIGH" | "CRITICAL";

// Solid is for a bar, a badge fill, or an icon — never body copy on the page
// background. Soft is for badge fills and card washes. hex is a static
// light-mode value for contexts that need a raw string (recharts strokes,
// Leaflet markers) rather than a CSS var.
export const tierClasses: Record<
  Tier,
  { bg: string; text: string; ring: string; hex: string; label: string }
> = {
  NORMAL: {
    bg: "bg-[var(--color-normal)]",
    text: "text-[var(--color-on-tier)]",
    ring: "ring-[var(--color-normal)]",
    hex: "#1f7a4d",
    label: "Normal",
  },
  WATCH: {
    bg: "bg-[var(--color-watch)]",
    text: "text-[var(--color-on-watch)]",
    ring: "ring-[var(--color-watch)]",
    hex: "#a37700",
    label: "Watch",
  },
  HIGH: {
    bg: "bg-[var(--color-high)]",
    text: "text-[var(--color-on-tier)]",
    ring: "ring-[var(--color-high)]",
    hex: "#d2600f",
    label: "High",
  },
  CRITICAL: {
    bg: "bg-[var(--color-critical)]",
    text: "text-[var(--color-on-tier)]",
    ring: "ring-[var(--color-critical)]",
    hex: "#c6231a",
    label: "Critical",
  },
};
