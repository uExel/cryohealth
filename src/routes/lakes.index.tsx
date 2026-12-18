import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { fetchLakes, fetchFacilities } from "@/lib/cryohealth-client";
import { HazardMap } from "@/components/cryohealth/HazardMap";
import { QueryError } from "@/components/cryohealth/QueryError";
import { TierBadge, type Tier } from "@/lib/tier";
import { FreshnessStamp } from "@/components/cryohealth/FreshnessStamp";
import { useState } from "react";

export const Route = createFileRoute("/lakes/")({
  head: () => ({
    meta: [
      { title: "Hazard Map — CryoHealth" },
      {
        name: "description",
        content: "Live risk map for monitored glacial lakes across Gilgit Baltistan.",
      },
      { property: "og:title", content: "Hazard Map — CryoHealth" },
      {
        property: "og:description",
        content:
          "Interactive map of glacial lakes with current hazard tiers and downstream populations.",
      },
      { property: "og:url", content: "https://cryohealth.io/lakes" },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: "https://cryohealth.io/lakes" }],
  }),
  component: LakesPage,
});

function LakesPage() {
  const [tier, setTier] = useState<"ALL" | Tier>("ALL");
  const {
    data: lakes,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["lakes"],
    queryFn: async () => {
      const { lakes } = await fetchLakes();
      return lakes;
    },
  });
  const {
    data: facilities,
    isError: facilitiesError,
    error: facilitiesErrorObj,
    refetch: refetchFacilities,
  } = useQuery({
    queryKey: ["facilities"],
    queryFn: async () => {
      const { facilities } = await fetchFacilities();
      return facilities;
    },
  });

  const filtered = (lakes ?? []).filter((l) => tier === "ALL" || l.current_tier === tier);

  const latestUpdate = (lakes ?? []).reduce<string | null>(
    (latest, l) => (!latest || l.last_updated > latest ? l.last_updated : latest),
    null,
  );

  return (
    <main className="mx-auto max-w-7xl px-4 py-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Glacial lake hazard map</h1>
          <p className="text-sm text-muted-foreground">
            Every monitored glacial lake, with its current risk level and the communities and health
            facilities downstream. {lakes?.length ?? 0} lakes tracked.
          </p>
          <FreshnessStamp lastUpdated={latestUpdate} className="mt-1 text-muted-foreground" />
        </div>
        <div className="flex flex-wrap gap-1 rounded-md border border-border bg-card p-1">
          {(["ALL", "CRITICAL", "HIGH", "WATCH", "NORMAL"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTier(t)}
              className={`rounded px-2.5 py-1 text-xs ${
                tier === t
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {isError && (
        <QueryError
          className="mb-4"
          title="Couldn't load lakes from CryoHealth-api"
          error={error}
          onRetry={() => refetch()}
        />
      )}

      {facilitiesError && (
        <QueryError
          className="mb-4"
          title="Couldn't load health facilities"
          error={facilitiesErrorObj}
          onRetry={() => refetchFacilities()}
        />
      )}

      {isLoading ? (
        <div className="flex h-[480px] items-center justify-center rounded-xl border border-border bg-secondary/40 text-sm text-muted-foreground">
          Loading lakes…
        </div>
      ) : (
        <HazardMap lakes={filtered} facilities={facilities ?? []} />
      )}

      <div className="mt-6 overflow-hidden rounded-xl border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-secondary/50 text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-2">Lake</th>
              <th className="px-4 py-2">Tier</th>
              <th className="px-4 py-2">Last update</th>
              <th className="px-4 py-2">Last observed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.map((l) => (
              <tr key={l.id} className="hover:bg-secondary/40">
                <td className="px-4 py-2">
                  <Link
                    to="/lakes/$lakeId"
                    params={{ lakeId: l.id }}
                    className="font-semibold text-foreground hover:underline"
                  >
                    {l.name}
                  </Link>
                </td>
                <td className="px-4 py-2">
                  <TierBadge tier={l.current_tier} />
                  {l.stale && (
                    <span className="ml-1.5 bg-secondary px-1.5 py-0.5 text-[10px] uppercase text-muted-foreground">
                      Stale
                    </span>
                  )}
                </td>
                <td className="px-4 py-2 text-muted-foreground">
                  {new Date(l.last_updated).toLocaleString()}
                </td>
                <td className="px-4 py-2 text-muted-foreground">
                  {/* Scene capture date (stored at midnight UTC), so a date, not a time. */}
                  {l.last_observed
                    ? new Date(l.last_observed).toLocaleDateString(undefined, { timeZone: "UTC" })
                    : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
