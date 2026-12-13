/**
 * Smoke-tests the Vercel serverless handlers directly against Firebase Firestore
 * (loads local *-firebase-adminsdk-*.json automatically via api/_lib/firebase.js).
 */
const healthHandler = require("../api/health");
const ideasHandler = require("../api/ideas");
const enquiriesHandler = require("../api/enquiries");
const configHandler = require("../api/config");

function mockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) {
      this.headers[k] = v;
    },
    end(chunk) {
      this.body = chunk ? JSON.parse(chunk) : null;
    },
  };
}

async function run() {
  process.env.ADMIN_API_KEY = process.env.ADMIN_API_KEY || "smoke-test-admin-key";

  // 1. Health check
  const hRes = mockRes();
  await healthHandler({ method: "GET", headers: {} }, hRes);
  console.log("GET /api/health ->", hRes.statusCode, hRes.body);
  if (hRes.statusCode !== 200 || !hRes.body?.ok) {
    throw new Error("Health check failed");
  }

  // 2. Config check
  const cRes = mockRes();
  await configHandler({ method: "GET", headers: {} }, cRes);
  console.log("GET /api/config ->", cRes.statusCode, cRes.body);
  if (cRes.statusCode !== 200 || !cRes.body?.ok) {
    throw new Error("Config check failed");
  }

  // 3. Ideas check (GET)
  const iRes = mockRes();
  await ideasHandler({ method: "GET", headers: {} }, iRes);
  console.log("GET /api/ideas ->", iRes.statusCode, "recent count:", iRes.body?.recent?.length);
  if (iRes.statusCode !== 200 || !iRes.body?.ok) {
    throw new Error("Ideas GET failed");
  }

  // 4. Enquiries validation check (POST invalid -> 400)
  const badRes = mockRes();
  await enquiriesHandler(
    { method: "POST", headers: {}, body: { name: "A" } },
    badRes
  );
  console.log("POST /api/enquiries (invalid) ->", badRes.statusCode, badRes.body?.error);
  if (badRes.statusCode !== 400) {
    throw new Error("Expected 400 for invalid enquiry");
  }

  // 5. Enquiries admin auth check (GET without key -> 401)
  const unauthRes = mockRes();
  await enquiriesHandler({ method: "GET", headers: {}, url: "/api/enquiries" }, unauthRes);
  console.log("GET /api/enquiries (no auth) ->", unauthRes.statusCode);
  if (unauthRes.statusCode !== 401) {
    throw new Error("Expected 401 for unauthenticated admin GET");
  }

  // 6. Enquiries admin list check (GET with key -> 200)
  const authRes = mockRes();
  await enquiriesHandler(
    {
      method: "GET",
      headers: { "x-admin-key": process.env.ADMIN_API_KEY },
      url: "/api/enquiries?limit=5",
    },
    authRes
  );
  console.log("GET /api/enquiries (admin) ->", authRes.statusCode, "count:", authRes.body?.count);
  if (authRes.statusCode !== 200 || !authRes.body?.ok) {
    throw new Error("Admin GET /api/enquiries failed");
  }

  console.log("ALL SMOKE TESTS PASSED!");
}

run().catch((err) => {
  console.error("Smoke test failed:", err);
  process.exit(1);
});
