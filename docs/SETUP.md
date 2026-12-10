# Setup: Google Cloud, OAuth, keys and deployment

This covers everything needed to run the app for real. Do it once. Steps marked **(later)** are only needed from the milestone named.

Google renames console pages often. These steps use the names in the Google Cloud console as of December 2026 ("Google Auth Platform" with Branding, Audience, Data access and Clients pages). If a page has moved, search the console for the page name.

Who does what:
- **Google Cloud project and OAuth client:** whoever administers the app (Wayne). Any Google account can own the project.
- **Connecting the mailbox:** signed in to the app as an allowed user, then choosing **AEnewjob@gmail.com** on Google's consent screen. Anyone who knows the AEnewjob password can do this step.

---

## 1. Create the Google Cloud project

1. Go to https://console.cloud.google.com/ and create a project, e.g. `abram-engineering-jobs`.
2. Note the **project number** (Dashboard → Project info). It goes in `GOOGLE_APP_ID` (used by Google Picker).
3. Enable these APIs (APIs & Services → Library):
   - Gmail API
   - Google Drive API
   - Google Picker API
   - **(M3)** Maps JavaScript API, Geocoding API, Routes API (Maps needs a billing account on the project)

## 2. Configure the OAuth consent screen (Google Auth Platform)

1. **Branding:** app name `Abram Engineering Jobs`, user support email, developer contact email. Add an app home page URL and privacy policy URL (the app's own URL is fine for both, e.g. `https://<your-app>/`). Google may refuse to publish without them.
2. **Audience:** user type **External**.
3. **Data access → Add or remove scopes.** Add exactly these, and nothing else:
   - `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`
   - `https://www.googleapis.com/auth/gmail.modify` (read emails and apply labels; the app never deletes or trashes)
   - `https://www.googleapis.com/auth/gmail.send` (sends only when Dean presses Send)
   - `https://www.googleapis.com/auth/drive.file` (only files and folders the app creates or that are picked in Google Picker)
4. **Audience → Test users:** add `AEnewjob@gmail.com` and every address that will sign in to the app (Dean's, and Wayne's during the build).

### Important: Testing vs In production

While the app is in **Testing**, Google expires the stored Gmail/Drive grant **every 7 days**, so the inbox poll stops weekly until someone reconnects. To avoid that:

1. **Audience → Publish app → In production.** Because Gmail scopes are "restricted", Google will say the app needs verification. For a private app used by fewer than 100 accounts you can stay **unverified**: users see a "Google hasn't verified this app" warning on the consent screen and click *Advanced → Go to Abram Engineering Jobs (unsafe)*. The grant then does not expire weekly.
2. If **Publish app** is greyed out, the Branding page is incomplete (home page, privacy policy or authorised domain). Fill those in and try again.
3. If you prefer to stay in Testing, the app shows a "Reconnect AEnewjob@gmail.com" banner when the grant expires. Press it and sign in again.

## 3. Create the OAuth client

1. **Clients → Create client → Web application.** Name: `Abram Engineering Jobs web`.
2. **Authorised JavaScript origins:** your app URL, e.g. `https://jobs.example.com`, and `http://localhost:8080` for local development.
3. **Authorised redirect URIs** (both are needed):
   - `https://<your-app>/auth/callback` (app sign-in)
   - `https://<your-app>/google/callback` (connecting the AEnewjob mailbox)
   - and the same two with `http://localhost:8080` for local development
4. Copy the **Client ID** and **Client secret** into `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

## 4. Browser API key (Picker and Maps)

1. APIs & Services → Credentials → Create credentials → API key.
2. Restrict it: **Application restrictions → Websites**, add your app URL and `http://localhost:8080/*`. **API restrictions:** Google Picker API (and from M3: Maps JavaScript, Geocoding, Routes).
3. Put it in `GOOGLE_BROWSER_API_KEY`.

## 5. Database (Neon Postgres)

1. Create a free project at https://neon.tech, region **AWS Asia Pacific (Sydney)**.
2. Copy the connection string (with `?sslmode=require`) into `DATABASE_URL`.
3. Migrations run automatically when the server starts. To run them by hand: `npm run db:migrate`.

## 6. Secrets and settings (`.env`)

Copy `.env.example` to `.env` and fill it in. **Never commit `.env`** (it is in `.gitignore`).

| Variable | What it is |
|---|---|
| `APP_URL` | Public URL of the app, no trailing slash |
| `DATABASE_URL` | Postgres connection string |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | From step 3 |
| `GOOGLE_BROWSER_API_KEY`, `GOOGLE_APP_ID` | From steps 4 and 1 |
| `ALLOWED_EMAILS` | Comma-separated Google accounts allowed to sign in (Dean's; add Wayne's during the build) |
| `MAILBOX_ADDRESS` | `AEnewjob@gmail.com` |
| `TOKEN_ENC_KEY` | 32 random bytes, base64. Encrypts the stored Google grant. Generate: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` |
| `SESSION_SECRET` | Any long random string |
| `ANTHROPIC_API_KEY` | **(M2)** From https://console.anthropic.com → API keys |
| `DEV_LOGIN_EMAIL` | Local development only. The server refuses to start in production if this is set. |

Business settings that aren't secret (home base, 60 km radius, Drive folder names, Gmail labels) are in `config/settings.json`.

## 7. Run locally

```bash
npm install
cp .env.example .env        # then fill it in
npm run db:migrate
npm run seed:demo           # optional: four demo jobs built from the sample rating letters
npm run build               # builds the web app
npm run dev:server          # http://localhost:8080
# or, for live reload of the web app: npm run dev:web (http://localhost:5173) alongside dev:server
```

Without `DATABASE_URL` the server uses an in-memory database (handy for a quick look; data is lost on restart).

Tests: `npm test`. Type check: `npm run typecheck`. Safety check (no Gmail/Drive delete calls): `npm run check:safety`.

## 8. Connect the AEnewjob mailbox (once)

1. Sign in to the app as an allowed user.
2. The yellow banner says Gmail and Drive aren't connected. Press **Connect AEnewjob@gmail.com**.
3. On Google's screen choose **AEnewjob@gmail.com** (not your own account). Leave every permission box ticked.
4. The app checks that the account is AEnewjob@gmail.com and that all three permissions were granted, then stores the grant encrypted. The banner disappears.
5. **(M2)** The app will then ask you to pick the existing empty `Jobs` folder once in Google Picker, so it can create job folders inside it.

To remove the app's access at any time: sign in to AEnewjob@gmail.com → https://myaccount.google.com/permissions → Abram Engineering Jobs → Remove access.

## 9. Deploy to Google Cloud Run

1. Install the gcloud CLI and run `gcloud auth login` and `gcloud config set project <project-id>`.
2. Store each secret in Secret Manager, e.g. `printf '%s' "$VALUE" | gcloud secrets create DATABASE_URL --data-file=-` (repeat for `GOOGLE_CLIENT_SECRET`, `TOKEN_ENC_KEY`, `SESSION_SECRET`, and from M2 `ANTHROPIC_API_KEY`).
3. Deploy from the repository root:

```bash
gcloud run deploy abram-jobs --source . --region australia-southeast1 --allow-unauthenticated \
  --set-env-vars NODE_ENV=production,APP_URL=https://<your-app>,MAILBOX_ADDRESS=AEnewjob@gmail.com,ALLOWED_EMAILS=<dean's address>,GOOGLE_CLIENT_ID=<id>,GOOGLE_APP_ID=<project number>,GOOGLE_BROWSER_API_KEY=<key> \
  --set-secrets DATABASE_URL=DATABASE_URL:latest,GOOGLE_CLIENT_SECRET=GOOGLE_CLIENT_SECRET:latest,TOKEN_ENC_KEY=TOKEN_ENC_KEY:latest,SESSION_SECRET=SESSION_SECRET:latest
```

`--allow-unauthenticated` lets the browser reach the app; the app itself only lets allowed Google accounts in.

4. Put the Cloud Run URL (or your custom domain) into `APP_URL`, the OAuth client's origins and redirect URIs (step 3) and the API key restriction (step 4).
5. **(M2)** Cloud Scheduler job to poll the inbox every 5 minutes (instructions added in M2).
