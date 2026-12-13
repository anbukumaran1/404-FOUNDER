const { applyCors, sendJson } = require("./_lib/security");

module.exports = async function handler(req, res) {
  applyCors(req, res, "GET,OPTIONS");
  if (req.method === "OPTIONS") {
    return sendJson(res, 204, {});
  }
  if (req.method !== "GET") {
    return sendJson(res, 405, { ok: false, error: "Method not allowed" });
  }

  return sendJson(res, 200, {
    ok: true,
    studio: "404 STUDIOZ",
    email: process.env.NOTIFY_EMAIL || "404studiozofficial@gmail.com",
    waCountryCode: "91",
    whatsapp: ["9003088553", "7200867448", "9384912463"],
    instagram: process.env.STUDIO_INSTAGRAM || "",
    linkedin: process.env.STUDIO_LINKEDIN || "",
  });
};
