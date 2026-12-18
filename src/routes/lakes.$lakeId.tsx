import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { TierBadge, tierClasses, type Tier } from "@/lib/tier";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import { haversineKm, glacierLakeAssocScore, glacierStatusWeight } from "@/lib/geo";
import { BreakdownDetails, DriverBadge, DriverLegend } from "./glaciers.$glacierId";
import { StatCard } from "@/components/cryohealth/StatCard";
import { ClearedLabel, isClearedAlert } from "@/components/cryohealth/ClearedLabel";
import { fetchLakeDetail } from "@/lib/cryohealth-client";
import { ApiError, latestTimestamp } from "@/lib/cryohealth-api";
import { QueryError } from "@/components/cryohealth/QueryError";
import { formatPopulation, formatRiskScore } from "@/lib/lake-format";

export const Route = createFileRoute("/lakes/$lakeId")({
  head: ({ params }) => ({
    meta: [
      { title: `Lake ${params.lakeId.slice(0, 6)} — CryoHealth` },
      {
        name: "description",
        content: "Glacial lake risk score history, confidence and downstream population.",
      },
    ],
  }),
  component: LakeDetail,
});

function LakeDetail() {
  const { lakeId } = Route.useParams();
  const {
    data: lakeBundle,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["lake", lakeId],
    queryFn: async () => {
      const data = await fetchLakeDetail(lakeId);
      if (!data) return null;
      return data as {
        lake: {
          name: string;
          district_name?: string | null;
          elevation_m?: number | null;
          area_km2?: number | null;
          current_tier: string;
          current_risk_score: string | number | null;
          current_confidence?: number | null;
          downstream_population: number | null;
          // The API sends the camelCase columns (updatedAt, district) next to the snake_case
          // aliases; last_updated and district_name are not always present.
          last_updated?: string;
          updatedAt?: string;
          // When geo last scored / observed the lake (null until it has).
          last_scored_at?: string | null;
          last_observed_at?: string | null;
          district?: string | null;
          stale?: boolean;
          lat: number;
          lng: number;
        };
        history: { score: number; confidence?: number | null; observed_at: string }[];
        alerts: {
          id: string;
          title: string;
          tier: string;
          status?: string;
          cleared_at?: string | null;
          created_at: string;
          estimated_window: string | null;
        }[];
        glaciers: {
          id: string;
          name: string;
          status: string;
          lat: number;
          lng: number;
          area_km2: number | null;
          elevation_max_m: number | null;
          district_name: string | null;
        }[];
      };
    },
  });

  const lake = lakeBundle?.lake;

  const history = (lakeBundle?.history ?? []).map((r) => ({
    ts: new Date(r.observed_at).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
    score: Number(r.score),
  }));
  const alerts = lakeBundle?.alerts ?? [];

  // Show "—" instead of a made-up value when the API has no data for a field.
  // updatedAt alone only moves on a tier change or an admin edit; the newest hazard
  // score is what shows the lake is still being monitored.
  const updatedRaw = latestTimestamp(lake?.last_scored_at, lake?.last_updated, lake?.updatedAt);
  const updatedLabel = updatedRaw ? new Date(updatedRaw).toLocaleDateString() : "—";
  // Scene capture date, stored at midnight UTC: format in UTC so it isn't shifted a day.
  const observedLabel = lake?.last_observed_at
    ? new Date(lake.last_observed_at).toLocaleDateString(undefined, { timeZone: "UTC" })
    : "—";
  const confidenceRaw =
    lake?.current_confidence ?? lakeBundle?.history[lakeBundle.history.length - 1]?.confidence;
  const confidenceLabel =
    confidenceRaw != null && Number.isFinite(Number(confidenceRaw))
      ? `${Math.round(Number(confidenceRaw) * 100)}%`
      : "—";

  const associatedGlaciers = (() => {
    if (!lake?.lat || !lake?.lng) return undefined;
    return (lakeBundle?.glaciers ?? [])
      .map((g) => {
        const distanceKm = haversineKm(
          { lat: lake.lat, lng: lake.lng },
          { lat: g.lat, lng: g.lng },
        );
        const proximity = 1 / (1 + distanceKm / 25);
        const hazard = glacierStatusWeight[g.status ?? "unknown"] ?? 0.4;
        const contributions = { distance: proximity * 0.6, status: hazard * 0.4 };
        const driver = (contributions.distance >= contributions.status ? "distance" : "status") as
          | "distance"
          | "status";
        return {
          ...g,
          distanceKm,
          assoc: glacierLakeAssocScore(distanceKm, g.status),
          proximity,
          hazard,
          driver,
        };
      })
      .sort((a, b) => b.assoc - a.assoc)
      .slice(0, 6);
  })();

  if (isLoading) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-10 text-sm text-muted-foreground">
        Loading lake…
      </main>
    );
  }

  if (isError) {
    const notFound = error instanceof ApiError && error.status === 404;
    return (
      <main className="mx-auto max-w-5xl px-4 py-10">
        <Link to="/lakes" className="text-xs text-primary hover:underline">
          ← All lakes
        </Link>
        {notFound ? (
          <p className="mt-3 text-sm text-muted-foreground">Lake not found.</p>
        ) : (
          <QueryError
            className="mt-3"
            title="Couldn't load this lake"
            error={error}
            onRetry={() => refetch()}
          />
        )}
      </main>
    );
  }

  if (!lake) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-10 text-sm text-muted-foreground">
        Lake not found.
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-6">
      <Link to="/lakes" className="text-xs text-primary hover:underline">
        ← All lakes
      </Link>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">{lake.name}</h1>
          <p className="text-sm text-muted-foreground">
            {lake.district_name ?? lake.district ?? "—"} · {lake.elevation_m ?? "—"} m ·{" "}
            {lake.area_km2 != null ? Number(lake.area_km2).toFixed(2) : "—"} km²
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <TierBadge tier={lake.current_tier as Tier} solid={lake.current_tier === "CRITICAL"} />
          {lake.stale && (
            <span className="bg-secondary px-1.5 py-0.5 text-[10px] uppercase text-muted-foreground">
              Stale
            </span>
          )}
        </div>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-5">
        <StatCard label="Risk score" value={formatRiskScore(lake.current_risk_score)} />
        <StatCard label="Confidence" value={confidenceLabel} />
        <StatCard label="Downstream" value={formatPopulation(lake.downstream_population)} />
        <StatCard label="Updated" value={updatedLabel} />
        <StatCard label="Last observed" value={observedLabel} />
      </div>

      <section className="mt-6 rounded-xl border border-border bg-card p-5">
        <h2 className="text-sm font-semibold text-foreground">Risk score · last 90 days</h2>
        <div className="mt-4 h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={history ?? []}>
              <XAxis
                dataKey="ts"
                fontSize={11}
                stroke="currentColor"
                className="text-muted-foreground"
              />
              <YAxis
                domain={[0, 1]}
                fontSize={11}
                stroke="currentColor"
                className="text-muted-foreground"
              />
              <Tooltip />
              <ReferenceLine
                y={0.65}
                stroke={tierClasses.CRITICAL.hex}
                strokeDasharray="3 3"
                label={{ value: "CRITICAL", fontSize: 10, fill: tierClasses.CRITICAL.hex }}
              />
              <ReferenceLine y={0.45} stroke={tierClasses.HIGH.hex} strokeDasharray="3 3" />
              <ReferenceLine y={0.25} stroke={tierClasses.WATCH.hex} strokeDasharray="3 3" />
              <Line
                type="monotone"
                dataKey="score"
                stroke="var(--color-accent-ink)"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="mt-6 rounded-xl border border-border bg-card p-5">
        <h2 className="text-sm font-semibold text-foreground">Alerts for this lake</h2>
        <ul className="mt-3 divide-y divide-border text-sm">
          {(alerts ?? []).map((a) => (
            <li
              key={a.id}
              className={`flex items-center justify-between py-2 ${isClearedAlert(a.status) ? "opacity-70" : ""}`}
            >
              <div>
                <div className="text-foreground">{a.title}</div>
                {isClearedAlert(a.status) && <ClearedLabel clearedAt={a.cleared_at} />}
                <div className="text-xs text-muted-foreground">
                  {new Date(a.created_at).toLocaleString()}
                </div>
              </div>
              <TierBadge tier={a.tier as Tier} />
            </li>
          ))}
          {alerts && alerts.length === 0 && (
            <li className="py-3 text-muted-foreground">No alerts yet.</li>
          )}
        </ul>
      </section>

      <section className="mt-6 rounded-xl border border-border bg-card">
        <div className="border-b border-border px-5 py-3">
          <h2 className="text-sm font-semibold text-foreground">
            Associated glaciers{" "}
            <span className="text-xs font-normal text-muted-foreground">
              · nearest + highest hazard
            </span>
          </h2>
          <p className="text-xs text-muted-foreground">
            Ranked by proximity to this lake and glacier status (surging / retreating weigh higher).
          </p>
          <div className="mt-2">
            <DriverLegend include={["distance", "status"]} formula="lake" />
          </div>
        </div>
        <ul className="divide-y divide-border text-sm">
          {(associatedGlaciers ?? []).map((g, idx) => (
            <li key={g.id} className="flex items-center justify-between px-5 py-3">
              <div>
                <div className="flex items-center gap-2">
                  <Link
                    to="/glaciers/$glacierId"
                    params={{ glacierId: g.id }}
                    className="font-semibold text-foreground hover:underline"
                  >
                    {g.name}
                  </Link>
                  <DriverBadge driver={g.driver} />
                </div>
                <div className="text-xs text-muted-foreground">
                  {g.distanceKm.toFixed(1)} km away · {g.district_name ?? "—"} ·{" "}
                  {g.area_km2 ? `${Number(g.area_km2).toFixed(1)} km²` : "—"}
                </div>
                <BreakdownDetails defaultOpen={idx === 0} rank={g.assoc}>
                  <span className={g.driver === "distance" ? "font-semibold text-foreground" : ""}>
                    distance {(g.proximity * 100).toFixed(0)}
                  </span>{" "}
                  +{" "}
                  <span className={g.driver === "status" ? "font-semibold text-foreground" : ""}>
                    status {g.status} ({(g.hazard * 100).toFixed(0)})
                  </span>
                </BreakdownDetails>
              </div>
              <span className="rounded-full bg-secondary px-2 py-0.5 text-xs text-foreground">
                {g.status}
              </span>
            </li>
          ))}
          {associatedGlaciers && associatedGlaciers.length === 0 && (
            <li className="px-5 py-6 text-center text-muted-foreground">No glaciers indexed.</li>
          )}
        </ul>
      </section>
    </main>
  );
}
