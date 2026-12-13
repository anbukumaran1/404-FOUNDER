const { getDb, getFirebaseApp } = require("./_lib/firebase");
const { applyCors, sendJson } = require("./_lib/security");

module.exports = async function handler(req, res) {
  applyCors(req, res, "GET,OPTIONS");
  if (req.method === "OPTIONS") {
    return sendJson(res, 204, {});
  }
  if (req.method !== "GET") {
    return sendJson(res, 405, { ok: false, error: "Method not allowed" });
  }

  try {
    const app = getFirebaseApp();
    const db = getDb();
    // Lightweight read check against Firestore to verify live credentials
    await db.collection("_health").limit(1).get();

    return sendJson(res, 200, {
      ok: true,
      service: "404-studioz-api",
      projectId: app.options.projectId || "studioz-e07d0",
      firestore: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return sendJson(res, 500, {
      ok: false,
      service: "404-studioz-api",
      firestore: "error",
      error: err.message || "Failed to connect to Firebase",
    });
  }
};
