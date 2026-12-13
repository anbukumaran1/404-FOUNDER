# 404 STUDIOZ — Web + Vercel + Firebase Backend

Full-stack integration for **404 STUDIOZ**, connecting the 3D Three.js site (`public/index.html`) to a **Vercel Serverless Node.js Backend** (`api/*.js`) backed by **Firebase Firestore** (`studioz-e07d0`).

## Architecture

- `public/index.html` — The full 404 STUDIOZ 3D experience, wired to `/api/enquiries` (contact form) and `/api/ideas` (3D lake "Name your idea" sparks), with graceful WhatsApp/Email fallbacks.
- `public/admin.html` (`/admin`) — Studio Desk dashboard to view enquiries, filter by status, update statuses (`new`, `contacted`, `quoted`, `in_progress`, `completed`, `archived`), save internal notes, and view recent lit ideas.
- `api/health.js` (`GET /api/health`) — Verifies live Firestore connectivity.
- `api/enquiries.js` (`POST`, `GET`, `PATCH /api/enquiries`) — Saves validated, rate-limited, honeypot-protected enquiries to Firestore (`enquiries` collection) with `404-XXXXXX` reference IDs. `GET` and `PATCH` are protected by `ADMIN_API_KEY`.
- `api/ideas.js` (`POST`, `GET /api/ideas`) — Logs and lists lit hero words in Firestore (`ideas` collection).
- `api/config.js` (`GET /api/config`) — Public studio configuration.

## Deploy to Vercel

1. Install dependencies locally (optional for local dev):
   ```bash
   npm install
   ```
2. Push this project to GitHub (note: `.gitignore` automatically excludes `*-firebase-adminsdk-*.json` and `.env*` so your Firebase private key is never committed) **OR** deploy directly with `vercel --prod`.
3. In **Vercel Project Settings -> Environment Variables**, add:
   - `FIREBASE_PROJECT_ID` = `studioz-e07d0`
   - `FIREBASE_CLIENT_EMAIL` = `firebase-adminsdk-fbsvc@studioz-e07d0.iam.gserviceaccount.com`
   - `FIREBASE_PRIVATE_KEY` = *(paste `private_key` from your Firebase Admin SDK JSON)*
   - `ADMIN_API_KEY` = *(a strong random secret of your choice for `/admin`)*
   - *(Optional)* `DISCORD_WEBHOOK_URL` or `RESEND_API_KEY` for instant notifications on new enquiries.
4. Deploy:
   ```bash
   vercel --prod
   ```
5. Verify:
   - Visit `https://<your-domain>/api/health` -> should return `{"ok":true,"firestore":"connected",...}`
   - Visit `https://<your-domain>/admin` -> unlock with your `ADMIN_API_KEY`.
