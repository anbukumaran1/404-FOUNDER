const { admin, getDb } = require("./_lib/firebase");
const {
  applyCors,
  checkRateLimit,
  cleanString,
  parseJsonBody,
  sendJson,
} = require("./_lib/security");

module.exports = async function handler(req, res) {
  applyCors(req, res, "GET,POST,OPTIONS");
  if (req.method === "OPTIONS") {
    return sendJson(res, 204, {});
  }

  try {
    const db = getDb();

    if (req.method === "POST") {
      const limit = checkRateLimit(req, "ideas:post", 30, 60_000);
      if (!limit.allowed) {
        return sendJson(res, 429, { ok: false, error: "Rate limit exceeded." });
      }

      let body;
      try {
        body = parseJsonBody(req);
      } catch {
        return sendJson(res, 400, { ok: false, error: "Invalid JSON payload." });
      }

      const word = cleanString(body.word, 24);
      if (!word) {
        return sendJson(res, 400, { ok: false, error: "Word is required." });
      }

      await db.collection("ideas").add({
        word,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      return sendJson(res, 201, { ok: true, word });
    }

    if (req.method === "GET") {
      const snap = await db
        .collection("ideas")
        .orderBy("createdAt", "desc")
        .limit(12)
        .get();

      const recent = snap.docs.map((doc) => {
        const d = doc.data();
        return {
          id: doc.id,
          word: d.word,
          createdAt: d.createdAt?.toDate ? d.createdAt.toDate().toISOString() : null,
        };
      });

      return sendJson(res, 200, {
        ok: true,
        recent,
      });
    }

    return sendJson(res, 405, { ok: false, error: "Method not allowed" });
  } catch (err) {
    return sendJson(res, 500, {
      ok: false,
      error: err.message || "Internal server error",
    });
  }
};
