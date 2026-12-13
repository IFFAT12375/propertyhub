# PropertyHub API

The REST API behind [PropertyHub](../README.md): accounts and sessions, moderated listings, inquiries, an AI assistant, personalised matching, notifications, map pins, and nearby amenities. It is built with **Express 5**, **MongoDB and Mongoose 9**, and **Zod**, and covered by **100 automated tests**.

[![Node.js](https://img.shields.io/badge/Node.js-20.19+-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/Mongoose-9-47A248?logo=mongodb&logoColor=white)](https://mongoosejs.com/)
[![Zod](https://img.shields.io/badge/Validation-Zod%204-3E67B1)](https://zod.dev/)
[![Tests](https://img.shields.io/badge/tests-100%20passing-0B6E4F)](#testing)

## Contents

- [At a Glance](#at-a-glance)
- [Quick Start](#quick-start)
- [Scripts](#scripts)
- [Environment Variables](#environment-variables)
- [API Reference](#api-reference)
- [Data Model](#data-model)
- [How Key Features Work](#how-key-features-work)
- [Security](#security)
- [Testing](#testing)
- [Deployment](#deployment)

## At a Glance

| | |
|---|---|
| Base path | `/api/v1` |
| Auth | Short-lived JWT access token (`Authorization: Bearer`) and a rotating HttpOnly refresh cookie |
| Roles | `user` (buyer), `seller` (approved by an admin), `admin` |
| Response shape | `{ success: true, data }` or `{ success: false, error: { code, message, details?, requestId } }` |
| External services | SMTP or Resend (email), Groq (AI), Overpass / OpenStreetMap (nearby places) |
| Resilience | Email, AI, maps, and notification failures are logged and never break core requests |

```text
src/
├── app.js, server.js   # Express app and local entry point
├── config/             # Validated environment, database, logger, Lahore areas and map bounds
├── routes/             # One router per resource, mounted under /api/v1
├── controllers/        # Thin HTTP handlers
├── services/           # Business logic (auth, properties, AI, matching, notifications, places…)
├── models/             # Mongoose schemas and indexes
├── validators/         # Zod schemas for body, params, and query
├── middlewares/        # authenticate, softAuthenticate, authorize, validate, uploads, errors
├── scripts/            # create-admin and seed:demo (with seed-images/)
└── tests/              # Node.js test runner + Supertest
```

## Quick Start

```sh
npm install
test -e .env || cp .env.example .env    # local defaults work as they are
npm run dev                             # http://localhost:5000
npm run seed:demo                       # optional: 18 sample listings with photos and map pins
```

When run locally, the API connects to MongoDB before it starts listening. If the database is unreachable, startup logs the error and exits. On Vercel, database-backed routes connect on demand and reuse a cached connection.

```sh
curl http://localhost:5000/api/v1/health          # process health
curl http://localhost:5000/api/v1/health/ready    # database readiness
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start with nodemon and reload on changes |
| `npm start` | Start with Node |
| `npm test` | Run all tests (`NODE_ENV=test`, so no `.env` is loaded and no email or AI calls are made) |
| `npm run create-admin` | Create an administrator from `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PHONE`, and `ADMIN_PASSWORD`. Development only; refuses test and production |
| `npm run seed:demo` | Create or refresh 18 approved sample listings under a seller nobody can sign in to. Add `-- --remove` to delete them. Refuses production unless `-- --allow-production` is passed |
| `npm audit --omit=dev` | Check production dependencies for known vulnerabilities |

## Environment Variables

All variables are validated at startup by [`src/config/env.js`](./src/config/env.js), and invalid configuration stops the server with a clear message. [`.env.example`](./.env.example) lists local defaults.

**Core**

| Variable | Purpose |
|---|---|
| `NODE_ENV` | `development`, `test`, or `production` |
| `APP_ENV` | `local`, `preview`, or `production`; must match Vercel's `VERCEL_ENV` |
| `PORT` | Local HTTP port (default `5000`) |
| `MONGO_URI` | MongoDB connection string |
| `CORS_ORIGINS` | Comma-separated exact frontend origins |
| `PUBLIC_API_URL` | Public API origin, used to build image URLs |
| `PUBLIC_WEB_URL` | Public frontend origin, used in emailed links |
| `LOG_LEVEL` | Winston log level |
| `JSON_BODY_LIMIT` | Maximum JSON body size |
| `UPLOAD_DIR` | Directory for published property images |

**Authentication and links**

| Variable | Purpose |
|---|---|
| `JWT_ACCESS_SECRET` | Access token signing secret, at least 32 characters |
| `ACCESS_TOKEN_TTL` | Access token lifetime, for example `15m` |
| `REFRESH_TOKEN_TTL_DAYS` | Refresh session lifetime in days |
| `EMAIL_VERIFICATION_TTL_MINUTES` | Account verification link lifetime |
| `PASSWORD_RESET_TTL_MINUTES` | Password reset link lifetime (default 30) |
| `INQUIRY_VERIFICATION_TTL_MINUTES` | Guest inquiry confirmation link lifetime |

**Rate limits**

| Variable | Purpose |
|---|---|
| `RATE_LIMIT_WINDOW_MS` | Window shared by all limits |
| `RATE_LIMIT_MAX` | General API requests per window |
| `AUTH_RATE_LIMIT_MAX` | Authentication requests per window |
| `INQUIRY_RATE_LIMIT_MAX` | Inquiry submissions per window |
| `AI_RATE_LIMIT_MAX` | AI chat messages per visitor per window (default 20) |

**Email**

| Variable | Purpose |
|---|---|
| `EMAIL_PROVIDER` | `mock` (links are logged), `smtp`, or `resend`. Production rejects `mock` |
| `EMAIL_FROM` | Sender name and address |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD` | SMTP settings. For Gmail use `smtp.gmail.com`, port `587`, `SMTP_SECURE=false`, and an [app password](https://myaccount.google.com/apppasswords) |
| `RESEND_API_KEY` | Resend key; requires a sender on a domain verified in Resend |

**AI and maps**

| Variable | Purpose |
|---|---|
| `GROQ_API_KEY` | Enables the AI assistant. Leave empty to disable it (`503 AI_ASSISTANT_UNAVAILABLE`) |
| `GROQ_MODEL` | Groq model ID (default `openai/gpt-oss-20b`) |
| `OVERPASS_URLS` | Optional comma-separated Overpass endpoints for nearby places, tried in order |

Keep separate credentials for Local, Preview, and Production, and never commit `.env`.

## API Reference

All paths are relative to `/api/v1`. **Public** routes need no account; **Signed in** routes need a verified account (administrators are exempt from verification).

### Auth (`/auth`, rate limited)

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/auth/register` | Create an account (optionally as a seller applicant) and send a verification email |
| `POST` | `/auth/login` | Start a session. Unverified accounts get `403 EMAIL_NOT_VERIFIED` and a fresh link |
| `POST` | `/auth/email/verify` | Verify an account with `{ token }` |
| `POST` | `/auth/email/resend` | Send a new verification link with `{ email }` |
| `POST` | `/auth/password/forgot` | Request a reset link with `{ email }`; the reply is the same whether or not the email is registered |
| `POST` | `/auth/password/reset` | Set a new password with `{ token, password }` and revoke every session |
| `POST` | `/auth/refresh` | Rotate the refresh cookie and issue a new access token |
| `POST` | `/auth/logout` | Revoke the current session |

### Properties (`/properties`)

| Method | Path | Access | Purpose |
|---|---|---|---|
| `GET` | `/properties` | Public | Search with `area`, `purpose`, `category`, `type`, `minPrice`, `maxPrice`, `minBedrooms`, `sort` (`newest`, `price_asc`, `price_desc`), `page`, `limit` |
| `GET` | `/properties/map` | Public | Light pins for every listing matching the same filters (up to 300) |
| `GET` | `/properties/stats` | Public | Counts by area, type, and purpose (cached for 5 minutes) |
| `GET` | `/properties/:id` | Public | One approved, available listing |
| `GET` | `/properties/mine` | Seller | The seller's own listings |
| `GET` | `/properties/mine/:id` | Seller | One of the seller's listings |
| `POST` | `/properties` | Seller | Create a listing (multipart, 1–10 images, optional `latitude` and `longitude`) |
| `PATCH` | `/properties/:id` | Seller | Edit a listing; it returns to moderation. Send empty `latitude` and `longitude` to remove the pin |
| `PATCH` | `/properties/:id/availability` | Seller | Mark as available, sold, rented, or inactive |
| `DELETE` | `/properties/:id/images/:filename` | Seller | Remove an image (at least one must remain) |
| `DELETE` | `/properties/:id` | Seller | Archive a listing |

### Places (`/places`)

| Method | Path | Access | Purpose |
|---|---|---|---|
| `GET` | `/places/nearby?lat=&lng=` | Public, 60 per window | Schools, hospitals, markets, transport, mosques, and parks within 2 km of a point in Lahore |

### AI, matching, and notifications

| Method | Path | Access | Purpose |
|---|---|---|---|
| `POST` | `/ai/chat` | Public, rate limited | `{ messages: [{ role, content }] }` returns `{ reply, listings }` |
| `GET` | `/recommendations` | Signed in | Ranked listings with `matchScore` and `reasons` |
| `GET` | `/recommendations/preferences` | Signed in | Read saved preferences |
| `PATCH` | `/recommendations/preferences` | Signed in | Update preferences and alert settings |
| `GET` | `/notifications` | Signed in | List notifications with `unreadCount` (`?unreadOnly=true` supported) |
| `PATCH` | `/notifications/:id/read` | Signed in | Mark one as read |
| `PATCH` | `/notifications/read-all` | Signed in | Mark all as read |

### Accounts, favorites, inquiries, and applications

| Method | Path | Access | Purpose |
|---|---|---|---|
| `GET` | `/users/me` | Signed in | Current profile |
| `PATCH` | `/users/me` | Signed in | Update name and phone (phone must be unique) |
| `GET` | `/favorites` | Signed in | Saved listings |
| `POST` | `/favorites` | Signed in | Save a listing |
| `DELETE` | `/favorites/:propertyId` | Signed in | Remove a saved listing |
| `POST` | `/inquiries` | Public or signed in, rate limited | Send an inquiry; guests confirm by email |
| `GET` | `/inquiries/verify` | Public | Confirm a guest inquiry from the emailed link |
| `GET` | `/inquiries/mine` | Signed in | Inquiries the user has sent |
| `GET` | `/inquiries` | Seller | Verified inquiries on the seller's listings |
| `PATCH` | `/inquiries/:id/follow-up` | Seller | Mark as new, contacted, or closed |
| `GET` | `/seller-applications/mine` | Signed in | The user's seller application status |

### Administration (`/admin`, admin only)

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/admin/seller-applications` | List applications |
| `PATCH` | `/admin/seller-applications/:id/review` | Approve, or reject with a reason |
| `GET` | `/admin/properties` | List listings by moderation status |
| `PATCH` | `/admin/properties/:id/review` | Approve, or reject with a reason; approval triggers match and price-drop alerts |
| `GET` | `/admin/users` | List users by role and status |
| `PATCH` | `/admin/users/:id/status` | Suspend or reactivate an account |

Health checks live outside the versioned router: `GET /api/health`, `GET /api/v1/health`, and `GET /api/v1/health/ready`. Uploaded images are served from `/uploads`.

## Data Model

| Model | Holds | Notable indexes |
|---|---|---|
| `User` | Name, email, normalised phone, role, signup type, status, verification time | Unique email; partial unique phone |
| `AuthSession` | Hashed refresh tokens per device | Unique token hash; user, revocation, and expiry |
| `EmailVerificationToken`, `PasswordResetToken` | SHA-256 token hashes | TTL (deleted on expiry) |
| `SellerApplication` | Applicant details and review outcome | Applicant |
| `Property` | Listing details, images, Lahore area, optional pin, moderation and availability, price-drop bookkeeping | Search compound index |
| `Favorite` | User and property pairs | Unique pair |
| `Inquiry` | Message, sender, verification, follow-up status | Seller and property |
| `PropertyPreference` | Buyer preferences and alert settings | Unique per user |
| `SearchHistory` | Filters from signed-in searches | TTL 180 days |
| `Notification` | Type, message, link, read state | TTL 90 days |
| `NearbyPlacesCache` | Overpass results per ~100 m grid cell | Unique key; TTL 90 days |

## How Key Features Work

**AI assistant** ([`ai.service.js`](./src/services/ai.service.js))
1. The question is scanned for an area (including aliases such as "bahria" and "DHA 6"), a type, buying or renting (including Urdu words such as *kiraya*), and a budget in K, lakh, or crore.
2. Up to five matching approved listings are loaded and added to the prompt as the only listings the model may mention.
3. Groq is called with the last 10 messages and low reasoning effort. A `429` becomes `AI_ASSISTANT_BUSY`, and other failures return `502`.

**Matching** ([`recommendation.service.js`](./src/services/recommendation.service.js)): a profile is built from saved preferences, the last 20 searches, and favorites, then each available listing is scored out of 100 (area 30, budget 25, type 20, purpose 15, bedrooms 10, keywords up to 10). The user's own listings and saved listings are excluded.

**Notifications** ([`notification.service.js`](./src/services/notification.service.js)): triggers run after the main action succeeds and are wrapped so failures are only logged. Each event reaches at most 500 recipients and sends at most 50 emails. New-match alerts are sent once per listing, tracked with `matchNotifiedAt`.

**Nearby places** ([`places.service.js`](./src/services/places.service.js)): a point is rounded to about 100 m and one Overpass query covers all six categories. Configured endpoints are tried in order with a 12-second timeout each. Results are fresh for 7 days and kept for 90 days, so stale data is served if every endpoint is down.

**Map pins**: coordinates are optional, must fall inside Lahore's bounds, and must be sent as a pair (enforced in both Zod and Mongoose). Listings without a pin are placed near their area's centre by the client.

## Security

- Passwords hashed with bcrypt. Access tokens are short-lived, and refresh tokens are rotated, stored hashed, and revocable per session.
- One-time tokens are 256-bit random values stored only as SHA-256 hashes, consumed atomically, and removed by TTL indexes.
- Zod validates every body, parameter, and query with strict schemas. Mongoose validation backs up business rules.
- Helmet headers, an exact-origin CORS allowlist, and rate limits on the API, authentication, inquiries, AI, and places.
- Image uploads are checked by MIME type, file signature, size (5 MB), and count (1–10).
- Production refuses mock email, and `APP_ENV` must match the Vercel environment.
- Secrets live only in server environment variables and are never sent to the client.

## Testing

```sh
npm test
```

Tests use the Node.js test runner and Supertest and cover validation, authentication flows, verification and password reset, uniqueness rules, properties and moderation, favorites, inquiries, seller applications, the AI assistant (without calling Groq), recommendations, notifications, map pins, and nearby place parsing. See the [testing plan](../docs/TESTING_PLAN.md) for manual checks.

## Deployment

Deploy this folder as its own Vercel project and point it at MongoDB Atlas. Set `APP_ENV`, `CORS_ORIGINS`, `PUBLIC_API_URL`, `PUBLIC_WEB_URL`, a strong `JWT_ACCESS_SECRET`, real email settings, and optionally `GROQ_API_KEY`. Vercel's filesystem is temporary, so uploaded images need durable storage before production use (on the [roadmap](../README.md#roadmap)). Full steps are in the [deployment guide](../docs/DEPLOYMENT.md).
