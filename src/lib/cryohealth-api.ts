import type { Tier } from "@/lib/tier";

const API_TIER: Record<string, Tier> = {
  normal: "NORMAL",
  watch: "WATCH",
  high: "HIGH",
  critical: "CRITICAL",
};

type ApiGeomPoint = { type: "Point"; coordinates: [number, number] };

type ApiLake = {
  id: string;
  name: string;
  district: string;
  currentTier: string;
  stale: boolean;
  elevationM: number | null;
  geom: ApiGeomPoint;
  updatedAt: string;
  currentRiskScore?: number | string | null;
  downstreamPopulation?: number | null;
  // Newest HazardScore / Observation for the lake (null until geo has produced one).
  currentScore?: { computedAt: string } | null;
  currentArea?: { capturedAt: string } | null;
};

export type Lake = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  current_tier: Tier;
  stale: boolean;
  district_id: string;
  district_name?: string;
  elevation_m: number | null;
  /** When the lake's data last changed: its newest hazard score, or a tier change /
   *  admin edit if that is newer. */
  last_updated: string;
  /** Capture date of the newest satellite scene used for the lake; null if none yet. */
  last_observed: string | null;
  current_risk_score?: number | null;
  downstream_population?: number | null;
};

/** An API failure that keeps the HTTP status, so the UI (and React Query's
 *  retry policy) can tell "the server said this lake does not exist" apart from
 *  "the network is down". Plain Error hid that and made every failure look
 *  like a missing record. */
export class ApiError extends Error {
  readonly status: number;
  readonly path: string;

  constructor(message: string, status: number, path: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.path = path;
  }
}

export function apiBaseUrl(): string {
  const url = import.meta.env.VITE_CRYOHEALTH_API_URL || process.env.CRYOHEALTH_API_URL;
  if (!url) return "https://api.cryohealth.io";
  return url.replace(/\/+$/, "");
}

/** The newest of several ISO timestamps, ignoring missing or unparseable ones. */
export function latestTimestamp(...values: (string | null | undefined)[]): string | null {
  let best: string | null = null;
  let bestMs = -Infinity;
  for (const v of values) {
    if (!v) continue;
    const ms = new Date(v).getTime();
    if (Number.isFinite(ms) && ms > bestMs) {
      best = v;
      bestMs = ms;
    }
  }
  return best;
}

function toLake(l: ApiLake): Lake {
  const [lng, lat] = l.geom.coordinates;
  return {
    id: l.id,
    name: l.name,
    lat,
    lng,
    current_tier: API_TIER[l.currentTier] ?? "NORMAL",
    stale: l.stale,
    district_id: l.district,
    district_name: l.district,
    elevation_m: l.elevationM,
    // updatedAt alone only moves on a tier change or an admin edit, so it read as months
    // old even while geo scored the lake every day.
    last_updated: latestTimestamp(l.currentScore?.computedAt, l.updatedAt) ?? l.updatedAt,
    last_observed: l.currentArea?.capturedAt ?? null,
    // The API sends the numeric risk score as a string. A lake with no score or no known
    // population stays null (shown as "—" by lake-format.ts), never a fake 0.
    current_risk_score: l.currentRiskScore == null ? null : Number(l.currentRiskScore),
    downstream_population: l.downstreamPopulation ?? null,
  };
}

/** Server-side only: Pulls every page of lakes from backend API */
export async function fetchLakesFromApi(): Promise<Lake[]> {
  const base = apiBaseUrl();
  const pageSize = 100;
  let page = 1;
  const items: ApiLake[] = [];

  while (true) {
    const res = await fetch(`${base}/lakes?page=${page}&pageSize=${pageSize}`);
    if (!res.ok)
      throw new ApiError(`CryoHealth-api /lakes returned ${res.status}`, res.status, "/lakes");
    const body: { items: ApiLake[]; total: number } = await res.json();
    items.push(...body.items);
    if (items.length >= body.total || body.items.length === 0) break;
    page += 1;
  }

  return items.map(toLake);
}

/** Client-side: calls backend directly */
export async function fetchLakes(): Promise<Lake[]> {
  const body: { items: ApiLake[]; total: number } = await apiFetch("/lakes", { method: "GET" });
  return body.items.map(toLake);
}

export type ApiHealth = {
  status: string;
  database: string;
  email?: { status: "configured" | "disabled"; reasons: string[] };
};

export async function fetchApiHealth(): Promise<ApiHealth> {
  const res = await fetch(`${apiBaseUrl()}/health`);
  if (!res.ok)
    throw new ApiError(`CryoHealth-api /health returned ${res.status}`, res.status, "/health");
  return (await res.json()) as ApiHealth;
}

/** Generic fetch helper for backend API calls */
export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {},
  token?: string,
): Promise<T> {
  const base = apiBaseUrl();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${base}${path.startsWith("/") ? path : "/" + path}`, {
    ...options,
    headers,
  });

  const contentType = res.headers.get("content-type") || "";
  if (!res.ok) {
    let errorMsg = `HTTP ${res.status} ${res.statusText}`;
    try {
      if (contentType.includes("application/json")) {
        const body = await res.json();
        errorMsg = body.error || body.message || errorMsg;
      } else {
        errorMsg = await res.text();
      }
    } catch {
      /* fallback */
    }
    throw new ApiError(errorMsg, res.status, path);
  }

  if (contentType.includes("application/json")) {
    return res.json() as Promise<T>;
  }
  return res.text() as unknown as Promise<T>;
}
