import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { ApiError, apiFetch, fetchApiHealth, fetchLakesFromApi } from "./cryohealth-api.ts";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const apiLake = (over: Record<string, unknown>) => ({
  id: "l1",
  name: "L",
  district: "D",
  currentTier: "high",
  stale: false,
  elevationM: null,
  geom: { type: "Point", coordinates: [74.9, 36.3] },
  updatedAt: "2026-08-17T00:00:00Z",
  ...over,
});

async function mapLakes(items: unknown[]) {
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ items, total: items.length }), {
      status: 200,
    })) as unknown as typeof fetch;
  return fetchLakesFromApi();
}

test("a lake with no population or score keeps null, not 0", async () => {
  const [lake] = await mapLakes([apiLake({ currentRiskScore: null, downstreamPopulation: null })]);
  assert.equal(lake.current_risk_score, null);
  assert.equal(lake.downstream_population, null);
});

test("a lake with the field missing entirely also stays null", async () => {
  const [lake] = await mapLakes([apiLake({})]);
  assert.equal(lake.current_risk_score, null);
  assert.equal(lake.downstream_population, null);
});

test("real values are kept: a string score becomes a number, and a genuine 0 stays 0", async () => {
  const [a, b] = await mapLakes([
    apiLake({ currentRiskScore: "0.7925", downstreamPopulation: 12000 }),
    apiLake({ id: "l2", currentRiskScore: 0, downstreamPopulation: 0 }),
  ]);
  assert.equal(a.current_risk_score, 0.7925);
  assert.equal(a.downstream_population, 12000);
  assert.equal(b.current_risk_score, 0);
  assert.equal(b.downstream_population, 0);
});

test("a failed lake page throws ApiError with the HTTP status, not a bare Error", async () => {
  globalThis.fetch = (async () =>
    new Response("", { status: 502, statusText: "Bad Gateway" })) as unknown as typeof fetch;

  await assert.rejects(fetchLakesFromApi(), (error: unknown) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 502);
    assert.equal(error.path, "/lakes");
    return true;
  });
});

test("apiFetch keeps the server message and the status for a 4xx", async () => {
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ message: "Lake not found" }), {
      status: 404,
      headers: { "content-type": "application/json" },
    })) as unknown as typeof fetch;

  await assert.rejects(apiFetch("/lakes/missing"), (error: unknown) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 404);
    assert.equal(error.message, "Lake not found");
    return true;
  });
});

test("fetchApiHealth exposes the email configuration status", async () => {
  globalThis.fetch = (async () =>
    new Response(
      JSON.stringify({
        status: "ok",
        database: "up",
        email: { status: "disabled", reasons: ["SMTP_HOST is missing"] },
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    )) as unknown as typeof fetch;

  const health = await fetchApiHealth();
  assert.equal(health.status, "ok");
  assert.equal(health.email?.status, "disabled");
  assert.deepEqual(health.email?.reasons, ["SMTP_HOST is missing"]);
});
