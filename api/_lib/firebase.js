const fs = require("fs");
const path = require("path");
const admin = require("firebase-admin");

/**
 * Loads Firebase service account credentials from environment variables
 * or, in local non-Vercel development, from a local adminsdk JSON file.
 */
function resolveCredential() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    const parsed = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
    if (parsed.private_key) {
      parsed.private_key = parsed.private_key.replace(/\\n/g, "\n");
    }
    return {
      credential: admin.credential.cert(parsed),
      projectId: parsed.project_id,
    };
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (projectId && clientEmail && privateKey) {
    return {
      credential: admin.credential.cert({
        projectId,
        clientEmail,
        privateKey: privateKey.replace(/\\n/g, "\n"),
      }),
      projectId,
    };
  }

  // Local development fallback: locate *-firebase-adminsdk-*.json in workspace root
  if (!process.env.VERCEL) {
    const cwd = process.cwd();
    const match = fs
      .readdirSync(cwd)
      .find((name) => name.endsWith(".json") && name.includes("firebase-adminsdk"));
    if (match) {
      const fullPath = path.join(cwd, match);
      const parsed = JSON.parse(fs.readFileSync(fullPath, "utf8"));
      return {
        credential: admin.credential.cert(parsed),
        projectId: parsed.project_id,
      };
    }
  }

  throw new Error(
    "Missing Firebase credentials. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY (or FIREBASE_SERVICE_ACCOUNT_JSON)."
  );
}

function getFirebaseApp() {
  if (admin.apps.length > 0) {
    return admin.app();
  }
  const { credential, projectId } = resolveCredential();
  return admin.initializeApp({ credential, projectId });
}

function getDb() {
  const app = getFirebaseApp();
  return admin.firestore(app);
}

module.exports = { admin, getFirebaseApp, getDb };
