const crypto = require("crypto");
const { admin, getDb } = require("./_lib/firebase");
const { notifyNewEnquiry } = require("./_lib/notify");
const {
  applyCors,
  checkRateLimit,
  cleanString,
  parseJsonBody,
  requireAdmin,
  sendJson,
} = require("./_lib/security");

const ALLOWED_STATUSES = new Set([
  "new",
  "contacted",
  "quoted",
  "in_progress",
  "completed",
  "archived",
]);

function generateRefId() {
  const token = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `404-${token}`;
}

function serializeDoc(doc) {
  const data = doc.data();
  return {
    id: doc.id,
    ...data,
    createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : data.createdAt || null,
    updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate().toISOString() : data.updatedAt || null,
  };
}

async function handleCreate(req, res) {
  const limit = checkRateLimit(req, "enquiries:post", 10, 60_000);
  if (!limit.allowed) {
    res.setHeader("Retry-After", String(limit.retryAfterSec));
    return sendJson(res, 429, {
      ok: false,
      error: "Too many enquiries sent. Please wait a minute and try again.",
    });
  }

  let body;
  try {
    body = parseJsonBody(req);
  } catch {
    return sendJson(res, 400, { ok: false, error: "Invalid JSON payload." });
  }

  // Silent honeypot check for spam bots
  if (cleanString(body.website, 100)) {
    return sendJson(res, 200, {
      ok: true,
      refId: "404-000000",
      message: "Enquiry received.",
    });
  }

  const name = cleanString(body.name, 120);
  const email = cleanString(body.email, 160).toLowerCase();
  const phone = cleanString(body.phone, 32);
  const service = cleanString(body.service, 100);
  const budget = cleanString(body.budget, 80) || "Not sure yet";
  const customBudget = cleanString(body.custom || body.customBudget, 80);
  const deadline = cleanString(body.deadline, 20);
  const refs = cleanString(body.refs, 500);
  const desc = cleanString(body.desc, 4000);
  const litIdea = cleanString(body.litIdea, 32);

  const errors = {};
  if (name.length < 2) errors.name = "Enter your name.";
  if (!/^\S+@\S+\.\S+$/.test(email)) errors.email = "Enter a valid email address.";
  if (phone.length < 6) errors.phone = "Enter a phone or WhatsApp number.";
  if (!service) errors.service = "Choose a service.";
  if (desc.length < 5) errors.desc = "Describe your project.";

  if (Object.keys(errors).length > 0) {
    return sendJson(res, 400, {
      ok: false,
      error: "Please check the highlighted fields.",
      errors,
    });
  }

  const db = getDb();
  const refId = generateRefId();
  const now = admin.firestore.FieldValue.serverTimestamp();

  const record = {
    refId,
    name,
    email,
    phone,
    service,
    budget,
    customBudget,
    deadline,
    refs,
    desc,
    litIdea,
    status: "new",
    notes: "",
    source: "web",
    userAgent: cleanString(req.headers["user-agent"], 240),
    createdAt: now,
    updatedAt: now,
  };

  const docRef = await db.collection("enquiries").add(record);
  await notifyNewEnquiry(record);

  return sendJson(res, 201, {
    ok: true,
    id: docRef.id,
    refId,
    message: `Enquiry saved! Reference: ${refId}`,
  });
}

async function handleList(req, res) {
  const auth = requireAdmin(req);
  if (!auth.ok) {
    return sendJson(res, auth.status, { ok: false, error: auth.error });
  }

  const db = getDb();
  const url = new URL(req.url, "http://localhost");
  const status = cleanString(url.searchParams.get("status") || "", 30);
  const rawLimit = Number(url.searchParams.get("limit") || 50);
  const limitCount = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 200) : 50;

  let query = db.collection("enquiries").orderBy("createdAt", "desc");
  if (status && ALLOWED_STATUSES.has(status)) {
    query = db
      .collection("enquiries")
      .where("status", "==", status)
      .orderBy("createdAt", "desc");
  }

  const snap = await query.limit(limitCount).get();
  const enquiries = snap.docs.map(serializeDoc);

  return sendJson(res, 200, {
    ok: true,
    count: enquiries.length,
    enquiries,
  });
}

async function handleUpdate(req, res) {
  const auth = requireAdmin(req);
  if (!auth.ok) {
    return sendJson(res, auth.status, { ok: false, error: auth.error });
  }

  let body;
  try {
    body = parseJsonBody(req);
  } catch {
    return sendJson(res, 400, { ok: false, error: "Invalid JSON payload." });
  }

  const id = cleanString(body.id, 120);
  if (!id) {
    return sendJson(res, 400, { ok: false, error: "Enquiry id is required." });
  }

  const updates = {
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  };

  if (body.status !== undefined) {
    const status = cleanString(body.status, 30);
    if (!ALLOWED_STATUSES.has(status)) {
      return sendJson(res, 400, { ok: false, error: "Invalid status value." });
    }
    updates.status = status;
  }

  if (body.notes !== undefined) {
    updates.notes = cleanString(body.notes, 2000);
  }

  const db = getDb();
  const docRef = db.collection("enquiries").doc(id);
  const existing = await docRef.get();
  if (!existing.exists) {
    return sendJson(res, 404, { ok: false, error: "Enquiry not found." });
  }

  await docRef.update(updates);
  const updated = await docRef.get();

  return sendJson(res, 200, {
    ok: true,
    enquiry: serializeDoc(updated),
  });
}

module.exports = async function handler(req, res) {
  applyCors(req, res, "GET,POST,PATCH,OPTIONS");
  if (req.method === "OPTIONS") {
    return sendJson(res, 204, {});
  }

  try {
    if (req.method === "POST") return await handleCreate(req, res);
    if (req.method === "GET") return await handleList(req, res);
    if (req.method === "PATCH") return await handleUpdate(req, res);
    return sendJson(res, 405, { ok: false, error: "Method not allowed" });
  } catch (err) {
    return sendJson(res, 500, {
      ok: false,
      error: err.message || "Internal server error",
    });
  }
};
