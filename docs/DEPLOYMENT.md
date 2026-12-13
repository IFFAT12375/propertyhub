# Production deployment

PropertyHub uses two Vercel projects connected to the same repository: one for the client and one for the API. Local `.env` files are ignored by Git and are not a substitute for Vercel Project Environment Variables.

## Client project

- Root Directory: `client`
- Framework Preset: Vite
- Build Command: `npm run build`
- Output Directory: `dist`
- Install Command: leave the Vercel default

Set `VITE_API_BASE_URL` to the API base URL ending in `/api/v1`, for example `https://api.example.com/api/v1`. This value is embedded at build time, so redeploy after changing it. Configure Preview and Production values separately.

## API project

- Root Directory: `server`
- Framework Preset: Express
- Build Command and Output Directory: leave unset/default
- Install Command: leave the Vercel default

Vercel runs the exported Express app in `src/app.js`. Database-backed routes establish and reuse a MongoDB connection; the local `src/server.js` listener is for local development.

The client project includes a Vercel rewrite for React Router deep links. This makes routes load directly but does not provide server-rendered SEO metadata.

The current `robots.txt` and `sitemap.xml` use the `propertyhub-blush.vercel.app` origin and include only the homepage and property search route. Update them to the canonical custom domain and generate public listing URLs before relying on them for full indexing.

Configure these variables in the API project's Vercel settings:

| Variable | Purpose |
|---|---|
| `APP_ENV` | Must match the Vercel context: `preview` or `production` |
| `MONGO_URI` | Environment-specific MongoDB URI reachable from Vercel; never use localhost |
| `JWT_ACCESS_SECRET` | Unique, randomly generated server-only signing secret for each environment |
| `CORS_ORIGINS` | Comma-separated exact client origins, without paths or trailing slashes |
| `PUBLIC_API_URL`, `PUBLIC_WEB_URL` | Public API and client origins for the same deployment environment |
| `EMAIL_PROVIDER`, `EMAIL_FROM` | `mock` in Preview; `resend` or `smtp` in Production with a verified sender |
| `GROQ_API_KEY` | Server-only Groq key for the AI assistant; leave unset to disable the assistant |
| `GROQ_MODEL`, `AI_RATE_LIMIT_MAX` | Optional; default `openai/gpt-oss-20b` and 20 messages per window |
| `OVERPASS_URLS` | Optional; comma-separated Overpass endpoints for nearby places. Leave unset to use the public defaults |
| `RESEND_API_KEY` | Server-only Resend key when `EMAIL_PROVIDER=resend` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD` | Optional server-only SMTP settings when `EMAIL_PROVIDER=smtp` |

When `SMTP_SECURE=false`, the server requires STARTTLS. Use `SMTP_SECURE=true` for an SMTP server using implicit TLS. Vercel sets `NODE_ENV=production` in both Preview and Production; the explicit `APP_ENV` variable distinguishes them. The API validates `APP_ENV` against Vercel's platform-provided `VERCEL_ENV` and rejects deployment mismatches.

### Environment-specific provider settings

Use the **Environment** selector in Vercel to set independent API and client variables for Preview and Production. Do not copy secret values between environments.

| Setting | Local | Vercel Preview | Production |
|---|---|---|---|
| `APP_ENV` | `local` | `preview` | `production` |
| Email | `EMAIL_PROVIDER=mock`; verification links appear in local server logs | `EMAIL_PROVIDER=mock`; links appear in restricted Preview function logs | `EMAIL_PROVIDER=resend` with `RESEND_API_KEY` and a verified `EMAIL_FROM`, or configured SMTP |
| JWT | Local-only development value | Separate private Preview JWT signing secret | Separate private Production JWT signing secret |
| Database and URLs | Local MongoDB and localhost URLs | Preview-only database and Preview client/API URLs | Production database and canonical client/API URLs |

The client contains only public values such as `VITE_API_BASE_URL`. Never add `RESEND_API_KEY`, SMTP credentials, JWT signing secrets, or other server credentials to client variables or any `VITE_*` setting.

In Vercel's Environment Variables UI, enter each variable name and value separately. Do not include `.env` comment markers (`#`) or commit real credentials. Set the correct Preview or Production scope, then redeploy after changes.

## Domains, cookies, and CORS

`CORS_ORIGINS` must contain the browser's exact client origin. Add each production or preview origin explicitly; Vercel preview URLs can change. Do not use a broad wildcard with credentialed requests.

The refresh cookie uses `SameSite=Strict`. Use client and API custom domains under the same registrable domain (for example, `www.example.com` and `api.example.com`) so they are same-site. Separate default `*.vercel.app` project domains are cross-site and may prevent refresh cookies from being sent. Do not weaken the cookie policy without adding and reviewing CSRF protections.

Check `GET /api/v1/health` for process health and `GET /api/v1/health/ready` for MongoDB readiness. Readiness returns 503 when the database cannot be reached.

The public `/uploads` route allows cross-origin image embedding for the separate client project; other API routes retain the default same-origin resource policy. This does not make Vercel's local filesystem persistent.

## Production blockers to resolve

- Property images are currently written to local disk under `server/uploads`. Vercel function storage is not durable across deployments/instances, and local uploads are not a persistent image service. The app also permits up to 10 images of 5 MB each, which can exceed function request-body limits. Configure durable object storage and direct-to-storage uploads, then migrate existing images before accepting production listings.
- The default Express rate-limit store is process-local. It does not provide a shared limit across serverless instances; configure a shared store before relying on rate limits for production abuse prevention.
- Verify Atlas network access, Resend/SMTP delivery, cross-domain login refresh, image upload/retrieval, and account recovery with the actual production domains and services.

Do not run the admin bootstrap command against production. The repository does not provide a production administrator provisioning workflow.
