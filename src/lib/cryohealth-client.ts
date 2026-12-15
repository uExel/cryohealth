/* eslint-disable @typescript-eslint/no-explicit-any -- these helpers return the API's untyped JSON; each route types the rows it reads. */
import { apiBaseUrl, apiFetch, fetchLakesFromApi } from "./cryohealth-api";
import { getToken } from "./auth-client";

type Json = Record<string, any>;

function token(): string | undefined {
  return getToken() ?? undefined;
}

function asArray(value: unknown): any[] {
  if (Array.isArray(value)) return value;
  if (value && typeof value === "object") {
    const obj = value as Json;
    if (Array.isArray(obj.rows)) return obj.rows;
    if (Array.isArray(obj.items)) return obj.items;
    if (Array.isArray(obj.alerts)) return obj.alerts;
    if (Array.isArray(obj.facilities)) return obj.facilities;
  }
  return [];
}

function getProp<T>(obj: unknown, key: string): T | undefined {
  if (obj && typeof obj === "object") {
    const record = obj as Record<string, unknown>;
    if (key in record) {
      return record[key] as T;
    }
  }
  return undefined;
}

/* ------------------------------------------------------------------ *
 * Public GET endpoints — return the same shape the old /api proxy    *
 * handlers returned, but call the CryoHealth-api backend directly    *
 * on apiBaseUrl() (localhost:3000) instead of going through the      *
 * dashboard dev server on 8080.                                       *
 * ------------------------------------------------------------------ */

export async function fetchKpis(): Promise<Json> {
  return (await apiFetch("/kpis", { method: "GET" }, token())) as Json;
}

export async function fetchHotLakes(): Promise<{ lakes: any[] }> {
  return { lakes: asArray(await apiFetch("/hot-lakes", { method: "GET" }, token())) };
}

export async function fetchOpenAlerts(): Promise<{ alerts: any[] }> {
  const res = await apiFetch("/alerts?pageSize=50", { method: "GET" }, token());
  const alerts = getProp<any[]>(res, "items") || getProp<any[]>(res, "alerts") || asArray(res);
  // Only active HIGH/CRITICAL alerts count as "open" for CHWs; the API tier is lowercase.
  return {
    alerts: alerts.filter((a) => {
      const status = getProp<string>(a, "status");
      const tier = String(getProp<string>(a, "tier") ?? "").toLowerCase();
      return status === "active" && (tier === "high" || tier === "critical");
    }),
  };
}

export async function fetchGlaciers(): Promise<{ glaciers: any[] }> {
  return { glaciers: asArray(await apiFetch("/glaciers", { method: "GET" }, token())) };
}

export async function fetchProtocols(): Promise<{ protocols: any[] }> {
  return { protocols: asArray(await apiFetch("/protocols", { method: "GET" }, token())) };
}

/** CryoHealth-api sends alerts in camelCase (createdAt, bodyEn, estimatedWindow, ...), but
 *  the public alert feed reads snake_case (created_at, body_en, ...). Add the snake_case keys
 *  and keep the originals, so admin.alerts.tsx, which reads camelCase, is unaffected. */
export function withFeedFieldNames(alert: unknown): any {
  const a = alert as Record<string, unknown>;
  return {
    ...a,
    created_at: a.created_at ?? a.createdAt,
    body_en: a.body_en ?? a.bodyEn ?? a.body,
    body_ur: a.body_ur ?? a.bodyUr ?? null,
    estimated_window: a.estimated_window ?? a.estimatedWindow ?? null,
    affected_population: a.affected_population ?? a.affectedPopulation ?? null,
  };
}

export async function fetchAlerts(): Promise<{
  alerts: any[];
  total: number;
  hasMore: boolean;
}> {
  const res = await apiFetch("/alerts?includeCleared=true", { method: "GET" }, token());
  const alerts = (
    getProp<any[]>(res, "items") ||
    getProp<any[]>(res, "alerts") ||
    asArray(res)
  ).map(withFeedFieldNames);
  const total = getProp<number>(res, "total") ?? alerts.length;
  return { alerts, total, hasMore: alerts.length < total };
}

export async function fetchAlertAcks(): Promise<{ acks: any[] }> {
  return { acks: asArray(await apiFetch("/alert-acks", { method: "GET" }, token())) };
}

export async function fetchDistricts(): Promise<{ districts: any[] }> {
  return { districts: asArray(await apiFetch("/districts", { method: "GET" }, token())) };
}

export async function fetchChwProfiles(): Promise<{
  profiles: any[];
  total?: number;
  hasMore?: boolean;
}> {
  const res = await apiFetch("/chw-profiles", { method: "GET" }, token());
  return {
    profiles: asArray(res),
    total: getProp<number>(res, "total"),
    hasMore: getProp<boolean>(res, "hasMore"),
  };
}

export async function fetchLakes(): Promise<{ lakes: any[] }> {
  return { lakes: (await fetchLakesFromApi()) as any[] };
}

export async function fetchLakesAdmin(): Promise<{ lakes: any[] }> {
  const res = await apiFetch("/lakes-admin", { method: "GET" }, token());
  return { lakes: asArray(res) };
}

export async function fetchLakeDetail(lakeId: string): Promise<any> {
  // Let failures propagate so the page can show an error and offer a retry.
  // Swallowing them here made every outage look like a lake that does not exist.
  return apiFetch(`/lakes/${lakeId}/detail`, { method: "GET" }, token());
}

export async function fetchFacilities(): Promise<{ facilities: any[] }> {
  return { facilities: asArray(await apiFetch("/facilities", { method: "GET" }, token())) };
}

export async function fetchFacilitiesAdmin(): Promise<{
  facilities: any[];
  total: number;
  hasMore: boolean;
}> {
  const res = await apiFetch("/admin/facilities", { method: "GET" }, token());
  const facilities = asArray(res);
  const total = getProp<number>(res, "total") ?? facilities.length;
  return { facilities, total, hasMore: getProp<boolean>(res, "hasMore") ?? false };
}

export async function fetchGlacierDetail(glacierId: string): Promise<any> {
  // Failures propagate to the page; a 404 is rendered as "not found" by the
  // caller, anything else as a retryable error.
  const glacier = await apiFetch(`/glaciers/${glacierId}`, { method: "GET" }, token());
  const observations = await apiFetch(
    `/glaciers/${glacierId}/observations`,
    { method: "GET" },
    token(),
  );
  // fetchLakesFromApi() maps the API's camelCase + GeoJSON lakes to the lat/lng and
  // snake_case fields the glacier page reads (raw /lakes has neither).
  const lakes = await fetchLakesFromApi();
  return { glacier, observations, lakes, cases: [] };
}

export async function fetchHazardScores(lakeId: string): Promise<any> {
  return apiFetch(`/lakes/${lakeId}/hazard-scores`, { method: "GET" }, token());
}

export async function fetchCases(): Promise<{ cases: any[]; total: number; hasMore: boolean }> {
  const res = await apiFetch("/admin/cases", { method: "GET" }, token());
  const cases = getProp<any[]>(res, "cases") || getProp<any[]>(res, "rows") || [];
  const total = getProp<number>(res, "total") ?? cases.length;
  const hasMore = getProp<boolean>(res, "hasMore") ?? false;
  return { cases: asArray(cases), total, hasMore };
}

export async function fetchAdminUsers(): Promise<{ users: any[] }> {
  const res = await apiFetch("/users", { method: "GET" }, token());
  return { users: asArray(res) };
}

export async function fetchSync(): Promise<any> {
  return apiFetch("/admin/sync", { method: "GET" }, token());
}

export async function fetchSystemHealth(): Promise<any> {
  return apiFetch("/admin/health", { method: "GET" }, token());
}

export async function fetchAudit(): Promise<any> {
  return apiFetch("/admin/audit", { method: "GET" }, token());
}

/* ------------------------------------------------------------------ *
 * Admin / write endpoints — call the backend directly with the       *
 * stored bearer token. Returns { ok, status, body } so components     *
 * can keep their existing res.ok / body.error handling.              *
 * ------------------------------------------------------------------ */

export type ApiResult = { ok: boolean; status: number; body: any };

export async function adminRequest(path: string, init: RequestInit = {}): Promise<ApiResult> {
  const base = apiBaseUrl();
  const url = `${base}${path.startsWith("/") ? path : "/" + path}`;
  const headers = new Headers(init.headers);
  if (!headers.has("content-type") && init.body) headers.set("content-type", "application/json");
  const t = token();
  if (t) headers.set("authorization", `Bearer ${t}`);
  const res = await fetch(url, { ...init, headers });
  const contentType = res.headers.get("content-type") || "";
  const body = contentType.includes("application/json") ? await res.json() : await res.text();
  return { ok: res.ok, status: res.status, body };
}

/** DELETE with the audit reason in the JSON body. CryoHealth-api reads it from the body
 *  (DeleteReasonDto) for districts, glaciers, protocols, facilities, CHW profiles and
 *  cases; a ?reason= query string is ignored there and the API answers 400. */
export function adminDelete(path: string, reason: string): Promise<ApiResult> {
  return adminRequest(path, { method: "DELETE", body: JSON.stringify({ reason }) });
}
