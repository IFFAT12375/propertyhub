# PropertyHub

PropertyHub is a Lahore-focused real estate marketplace for discovering, listing, moderating, and inquiring about residential and commercial properties.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-propertyhub-blush.vercel.app-174A3A)](https://propertyhub-blush.vercel.app/)
[![React](https://img.shields.io/badge/React-19-61DAFB)](https://react.dev/)
[![Express](https://img.shields.io/badge/Express-5-000000)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248)](https://mongoosejs.com/)
[![Node.js](https://img.shields.io/badge/Node.js-20.19+-339933)](https://nodejs.org/)

**Quick links:** [Live Demo](https://propertyhub-blush.vercel.app/) | [Documentation](./docs/DEPLOYMENT.md) | [Report Bug](https://github.com/IFFAT12375/propertyhub/issues/new) | [Request Feature](https://github.com/IFFAT12375/propertyhub/issues/new)

## 2. Screenshots / Demo
[![Live Demo](https://img.shields.io/badge/Live%20Demo-propertyhub-blush.vercel.app-174A3A)](https://propertyhub-blush.vercel.app/)

## 3. The Problem and the Solution

**Problem:** Property seekers in Lahore often need to compare fragmented listings without knowing whether a property is available or has passed moderation. Property owners and agents also need one place to publish listings, manage availability, and respond to interested buyers or tenants.

**Solution:** PropertyHub provides public search and detail pages, role-based seller and administrator dashboards, favorites, verified inquiries, seller applications, listing moderation, and account management. It separates browsing from publishing while keeping listing status and contact visibility visible.

**Motivation:** PropertyHub was built as a practical software engineering project rather than a feature exercise. It brought product discovery, system design, full-stack implementation, testing, deployment, and product ownership together in one real estate marketplace, with an emphasis on dependable workflows and maintainable architecture.

## 4. Key Features

- Browse approved, available properties for sale or rent across predefined Lahore areas.
- Filter listings by area, category, type, purpose, price, and bedrooms, sort by newest or price, and switch between a list and a **map view** with price pins.
- See every listing's location on an **interactive OpenStreetMap street map** (Leaflet), with nearby schools, hospitals, markets, transport, mosques, and parks and their walking distances.
- Sellers can drop an exact map pin on their listing; listings without one appear near their area's centre.
- Register and log in with a short-lived access token and HttpOnly refresh-token cookie.
- Verify email before accessing protected account features; public property browsing remains open.
- Reset a forgotten password through a single-use emailed link that signs the account out of every device.
- Reject duplicate registrations: each email address and phone number can belong to only one account.
- Ask the **AI Property Assistant** real estate questions by typing or speaking, with answers grounded in real listings.
- Get **AI property matches** ranked by budget, location, type, requirements, search history, and saved properties.
- Receive **smart notifications** for new matching properties, price drops, saved-listing changes, and inquiry updates.
- Save and remove favorite properties for authenticated accounts.
- Choose a user or seller signup path; seller applications are reviewed before listing tools are granted.
- Create, edit, archive, and update the availability of seller-owned listings.
- Upload 1-10 JPG, PNG, or WebP property images, with file signature and size validation.
- Moderate seller applications and property listings through administrator-only workflows.
- Suspend or reactivate seller accounts and review listing/users as an administrator.
- Submit guest or authenticated inquiries, verify guest email links, and manage seller follow-up statuses.

### Account Security and Recovery

**Email verification**

1. After registration, PropertyHub emails a verification link to the new account.
2. Until the link is opened, login and protected routes respond with `403 EMAIL_NOT_VERIFIED`. Public browsing still works.
3. If an unverified user logs in with the correct password, a fresh link is sent automatically, at most once per minute, and the login page tells them to check their inbox. A **Resend verification email** button is also available.
4. Opening the link and confirming on `/verify-email` verifies the account and redirects to login with the email prefilled.
5. Administrator accounts are exempt. Accounts created before verification was introduced are treated as verified.

**Forgot password**

1. The login page links to `/forgot-password`, where the user enters their account email.
2. The API always returns the same message, *"If an account exists for that email, a password reset link has been sent."*, so the form cannot be used to discover registered emails. Suspended accounts receive no link, and a new link can be requested at most once per minute.
3. The emailed link opens `/reset-password?token=…`. It expires after `PASSWORD_RESET_TTL_MINUTES` (default 30) and works only once.
4. After the user chooses a new password (8–72 characters, entered twice), every existing session is revoked, an unverified email becomes verified, and the user is redirected to login.

**Unique email and phone**

- Registration is rejected with `409 EMAIL_ALREADY_REGISTERED` or `409 PHONE_ALREADY_REGISTERED` when either value already belongs to an account. Profile phone changes are checked the same way.
- Phone numbers are stored without spaces, dashes, dots, or brackets, so `+92 300-000 0000` and `+923000000000` count as the same number. Phone stays optional for buyers.
- MongoDB unique indexes on `email` and on non-empty `phone` values back up the checks if two registrations arrive at the same moment.

**Authentication endpoints** (base path `/api/v1/auth`, all rate limited)

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/register` | Create an account and send a verification email |
| `POST` | `/login` | Start a session; sends a new verification link to unverified accounts |
| `POST` | `/email/verify` | Verify an account with `{ token }` |
| `POST` | `/email/resend` | Request a new verification link with `{ email }` |
| `POST` | `/password/forgot` | Request a password reset link with `{ email }` |
| `POST` | `/password/reset` | Set a new password with `{ token, password }` |
| `POST` | `/refresh` | Rotate the refresh token and issue a new access token |
| `POST` | `/logout` | Revoke the current session |

All verification and reset tokens are 256-bit random values. Only their SHA-256 hashes are stored, and expired records are removed automatically by MongoDB TTL indexes.

### Interactive Maps

- **Map search** (`/properties?view=map`): every listing that matches the filters is shown as a price tag on a Leaflet street map next to the results. Hovering a card highlights its pin, and clicking a pin opens a preview card. Up to 300 listings are pinned at once.
- **Nearby places** on each property page: schools, hospitals and clinics, supermarkets and markets, bus stops and stations, mosques, and parks within 2 km, with straight-line distance and an estimated walking time. Clicking a place flies the map to it. A **Get directions** link opens Google Maps.
- **Location pins**: sellers can click the map, drag the pin, or use their device location when adding or editing a listing. Pins must be inside Lahore. Listings without a pin are placed near their area's centre and labelled as approximate.
- Map tiles and place data come from [OpenStreetMap](https://www.openstreetmap.org/copyright). Nearby places are fetched from public Overpass servers through the API and cached in MongoDB for 7 days, with older results kept for 90 days as a fallback. If the API cannot reach Overpass, the browser queries it directly.

| Method | Path | Access | Purpose |
|---|---|---|---|
| `GET` | `/properties/map` | Public | Light map pins for every listing matching the filters (no pagination) |
| `GET` | `/properties/stats` | Public | Listing counts by area, type, and purpose for the home page |
| `GET` | `/places/nearby?lat=&lng=` | Public, rate limited | Nearby places around a point in Lahore |

`GET /properties` also accepts `sort` (`newest`, `price_asc`, `price_desc`) and `minBedrooms`. Property create and update accept optional `latitude` and `longitude` (send both empty to remove a pin).

### Sample Listings

A fresh database has no public listings. To fill a development database with 18 approved sample listings across Lahore, with photos and map pins:

```sh
npm --prefix server run seed:demo            # create or refresh the sample listings
npm --prefix server run seed:demo -- --remove   # delete them and the sample seller
```

The listings belong to a seller named *PropertyHub Sample Listings* that nobody can sign in to. The script refuses to run against production unless `--allow-production` is passed. Photos in `server/src/scripts/seed-images` are from [Unsplash](https://unsplash.com/license).

### AI Assistant, Property Matching, and Notifications

**AI Property Assistant**

- A floating **Ask AI** button on every page opens a chat assistant for real estate questions: buying, renting, and selling in Lahore, comparing areas and budgets, property issues (tenant disputes, maintenance, possession delays, fraud warning signs), and general guidance on documents such as fard, registry, intiqal, NOC, and LDA approval.
- When a question mentions an area, property type, rent or sale, or a budget (for example *"apartment for rent in Gulberg under 80k"* or *"house in Bahria for 2.5 crore"*), the API looks up up to five matching approved listings and gives them to the model. The assistant may recommend only those real listings and shows them as clickable cards. It never invents listings.
- **Voice:** the microphone button dictates questions with the browser's built-in speech recognition (Chrome, Edge, and Safari; English or Urdu). The speaker button reads replies aloud. Audio stays in the browser and is never sent to PropertyHub.
- Replies follow the user's language: English, Urdu script, or Roman Urdu.
- Powered by the [Groq](https://console.groq.com) free tier. The default model is `openai/gpt-oss-20b` with low reasoning effort and capped reply length. Conversations are limited to the last 10 messages, and each visitor can send `AI_RATE_LIMIT_MAX` messages per rate-limit window (default 20 per 15 minutes). The API key stays on the server.
- If `GROQ_API_KEY` is empty, the assistant returns `503 AI_ASSISTANT_UNAVAILABLE` and every other feature keeps working.

**AI Property Matching** (`/recommendations`, shown as **For you** in the navigation)

- Signed-in users can save preferences: buy or rent, preferred areas, property types, budget range, minimum bedrooms, and free-text requirements such as *"corner, solar, near park"*.
- PropertyHub also learns from behaviour. Searches made while signed in are stored (the last 20 per user, removed after 180 days), and saved favorites count as signals too.
- Each available listing is scored from 0 to 100: area (30), type (20), budget fit (25, partial credit within 15%), buy/rent match (15), bedrooms (10), and requirement keywords (up to 10). Results show the match percentage and the reasons, for example *"In your preferred area, Gulberg"* or *"PKR 3.5 crore fits your budget"*.
- New users without any signals see the newest listings until they save preferences, search, or favorite something.

**Smart Notifications** (bell icon in the navigation)

| Alert | When it is sent | Who receives it |
|---|---|---|
| New matching property | An administrator approves a listing that fits saved preferences (sent once per listing) | Users with alerts turned on |
| Price drop | A seller lowers the price and the edited listing is approved again | Everyone who saved the listing |
| Saved listing update | A saved listing is sold, rented, deactivated, or available again | Everyone who saved the listing |
| Inquiry update | A seller marks an inquiry as contacted, closed, or reopened | The signed-in user who sent it |
| New inquiry | A verified inquiry arrives on a listing | The listing's seller |

- The bell shows an unread count, refreshes every minute while the tab is active, and opens the related page when a notification is clicked. Users can mark one or all notifications as read.
- Users can also turn on **email alerts** in their preferences to receive new-match and price-drop alerts by email (up to 50 emails per event).
- Notifications are deleted automatically after 90 days. Sending a notification never blocks or fails the action that triggered it; failures are only logged.

**AI and notification endpoints** (base path `/api/v1`)

| Method | Path | Access | Purpose |
|---|---|---|---|
| `POST` | `/ai/chat` | Public, rate limited | Ask the assistant with `{ messages: [{ role, content }] }` |
| `GET` | `/recommendations` | Signed in | Ranked matches with `matchScore` and `reasons` |
| `GET` | `/recommendations/preferences` | Signed in | Read saved preferences |
| `PATCH` | `/recommendations/preferences` | Signed in | Update preferences and alert settings |
| `GET` | `/notifications` | Signed in | List notifications with `unreadCount` (`?unreadOnly=true` supported) |
| `PATCH` | `/notifications/:id/read` | Signed in | Mark one notification as read |
| `PATCH` | `/notifications/read-all` | Signed in | Mark all notifications as read |

## 5. Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 8, Redux Toolkit, RTK Query, React Router 7, Leaflet and React Leaflet |
| Maps | OpenStreetMap tiles, Overpass API for nearby places |
| Backend | Node.js, Express 5 |
| Database | MongoDB, Mongoose 9 |
| Authentication | bcryptjs, JSON Web Tokens, HttpOnly refresh cookie |
| Email and verification | Resend, local/preview mock email, optional SMTP |
| AI | Groq API (`openai/gpt-oss-20b`), browser Web Speech API for voice |
| Validation and Security | Zod, Helmet, CORS allowlist, express-rate-limit |
| DevOps/Hosting | Vercel for separate frontend and backend projects |
| Testing/Tooling | Node.js test runner, Supertest, ESLint |

## 6. Requirements

### Functional Requirements

- **FR-1:** Visitors can browse, search, filter, and open public property details.
- **FR-2:** Users can register, log in, refresh an authenticated session, log out, and update a profile.
- **FR-3:** Registered users can save and remove favorite properties.
- **FR-4:** Guests and registered users can submit inquiries; guest inquiries require verification.
- **FR-5:** Applicants can choose Seller during registration and track administrator review.
- **FR-6:** Approved sellers can create, edit, archive, or update the availability of their listings.
- **FR-7:** Sellers can control whether their account phone number appears publicly.
- **FR-8:** Administrators can approve or reject seller applications and property listings.
- **FR-9:** Administrators can list users and suspend or reactivate accounts.
- **FR-10:** Sellers can view and update the follow-up status of verified inquiries.
- **FR-11:** New password accounts must verify email before accessing protected account features; public browsing remains available. Administrators are exempt.
- **FR-12:** Users who forget their password can request an emailed reset link and choose a new password.
- **FR-13:** Each email address and phone number can be registered to only one account.

### Non-Functional Requirements

- **NFR-1:** Passwords are hashed with bcrypt before storage.
- **NFR-2:** Protected endpoints enforce JWT authentication and role authorization.
- **NFR-3:** Request bodies and route parameters use Zod validation with structured API errors.
- **NFR-4:** Authentication and inquiry routes use configurable rate limits.
- **NFR-5:** Property search supports pagination and server-side filters.
- **NFR-6:** The interface uses responsive CSS for desktop and mobile layouts.
- **NFR-7:** Uploaded image type, signature, count, and size are validated.
- **NFR-8:** API health and database readiness endpoints support monitoring.
- **NFR-9:** Accessibility beyond semantic markup is `(planned)`.
- **NFR-10:** Automated browser end-to-end coverage is `(planned)`.
- **NFR-11:** Durable object storage and a shared serverless rate-limit store are `(planned)`.
- **NFR-12:** Dynamic listing metadata and server-rendered SEO content are `(planned)`.
- **NFR-13:** Email verification links expire, are single-use, and are stored as token hashes.
- **NFR-14:** Password reset links expire, are single-use, are stored as token hashes, and revoke all sessions when used.
- **NFR-15:** Password reset requests return the same response for registered and unknown emails to prevent account enumeration.

## 7. Architecture / Project Structure

The React client communicates with the Express API through RTK Query. MongoDB stores users, authentication sessions, properties, favorites, applications, and inquiries. Express middleware handles validation, authentication, authorization, uploads, CORS, rate limiting, logging, and structured errors.

```text
.
├── client/
│   ├── src/
│   │   ├── components/     # Shared layout and property UI
│   │   ├── features/       # Authentication Redux state
│   │   ├── pages/          # Public, seller, and administrator pages
│   │   ├── routes/         # React Router and protected routes
│   │   └── services/api/   # RTK Query API endpoints
│   ├── public/             # robots.txt and sitemap.xml
│   └── vercel.json         # SPA route rewrites
├── server/
│   ├── src/
│   │   ├── controllers/    # HTTP request handlers
│   │   ├── middlewares/    # Auth, validation, uploads, errors
│   │   ├── models/         # Mongoose schemas
│   │   ├── routes/         # Versioned Express routes
│   │   ├── services/       # Database and business logic
│   │   ├── tests/          # Node test runner and Supertest tests
│   │   └── validators/     # Zod request schemas
│   └── uploads/            # Local development image storage
└── docs/                   # Product, testing, and deployment notes
```

```mermaid
flowchart LR
  Browser["React browser app"] -->|HTTP + JWT cookie| API["Express API"]
  API --> MongoDB[(MongoDB)]
  API --> Email["Resend, SMTP, or mock email"]
  API --> Groq["Groq AI API"]
  API --> Uploads["Local uploads or future object storage"]
```

## 8. Getting Started

### Prerequisites

- Node.js 20.19 or newer
- npm
- MongoDB local instance or MongoDB Atlas

### Clone & install

```sh
git clone https://github.com/IFFAT12375/propertyhub.git
cd propertyhub
npm --prefix server install
npm --prefix client install
```

### Configuration

Copy both example files before starting:

```sh
test -e server/.env || cp server/.env.example server/.env
test -e client/.env || cp client/.env.example client/.env
```

Frontend environment variables:

| Variable | Local example | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | `http://localhost:5000/api/v1` | Base URL used by RTK Query |

Server environment variables:

| Variable | Purpose |
|---|---|
| `NODE_ENV` | Runtime mode: development, test, or production |
| `APP_ENV` | Deployment context: `local`, `preview`, or `production`; must match Vercel's `VERCEL_ENV` |
| `PORT` | Local HTTP port |
| `MONGO_URI` | MongoDB connection URI |
| `CORS_ORIGINS` | Comma-separated exact browser origins |
| `LOG_LEVEL` | Winston log level |
| `RATE_LIMIT_WINDOW_MS` | Shared rate-limit window in milliseconds |
| `RATE_LIMIT_MAX` | General request limit |
| `AUTH_RATE_LIMIT_MAX` | Login and registration request limit |
| `INQUIRY_RATE_LIMIT_MAX` | Inquiry request limit |
| `JSON_BODY_LIMIT` | Maximum JSON body size |
| `JWT_ACCESS_SECRET` | At least 32-character access-token signing secret |
| `ACCESS_TOKEN_TTL` | Access-token lifetime, such as `15m` |
| `REFRESH_TOKEN_TTL_DAYS` | Refresh-session lifetime in days |
| `PUBLIC_API_URL` | Public API origin used to build image URLs |
| `PUBLIC_WEB_URL` | Public frontend origin |
| `INQUIRY_VERIFICATION_TTL_MINUTES` | Guest inquiry verification lifetime |
| `EMAIL_VERIFICATION_TTL_MINUTES` | Account email verification link lifetime |
| `PASSWORD_RESET_TTL_MINUTES` | Password reset link lifetime (default 30) |
| `EMAIL_PROVIDER` | `mock` for local/preview or `resend`/`smtp` for delivery |
| `EMAIL_FROM` | Verified sender name and address for Resend or SMTP |
| `RESEND_API_KEY` | Server-only Resend API key when `EMAIL_PROVIDER=resend` |
| `SMTP_HOST` | SMTP server host |
| `SMTP_PORT` | SMTP server port |
| `SMTP_SECURE` | Use implicit TLS |
| `SMTP_USER` | SMTP username |
| `SMTP_PASSWORD` | SMTP password |
| `UPLOAD_DIR` | Published local upload directory |
| `GROQ_API_KEY` | Server-only Groq API key for the AI assistant; leave empty to disable it |
| `GROQ_MODEL` | Groq model ID (default `openai/gpt-oss-20b`) |
| `AI_RATE_LIMIT_MAX` | AI messages allowed per visitor per rate-limit window (default 20) |
| `OVERPASS_URLS` | Optional comma-separated Overpass endpoints for nearby places, tried in order (public servers by default) |

For local development, the example uses `EMAIL_PROVIDER=mock`, which prints account verification, password reset, and inquiry verification links to the API log instead of sending email. To send real email, use either:

- **Gmail SMTP** (no domain required): `EMAIL_PROVIDER=smtp`, `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_SECURE=false`, `SMTP_USER` set to your Gmail address, `SMTP_PASSWORD` set to a Google [app password](https://myaccount.google.com/apppasswords), and `EMAIL_FROM` using the same Gmail address.
- **Resend** (requires a domain you own, verified in Resend): `EMAIL_PROVIDER=resend`, `EMAIL_FROM` on that domain, and the server-only `RESEND_API_KEY`.

Verification and reset links are built from `PUBLIC_WEB_URL`, so it must be the frontend origin users open. Production requires Resend or SMTP; mock email is rejected. Configure separate credentials for Local, Preview, and Production in their respective environment settings.

The optional admin bootstrap also reads `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PHONE`, and `ADMIN_PASSWORD`. It is blocked in test and production modes.

Never commit real values from `.env` files. Never place SMTP passwords, JWT secrets, database credentials, or admin credentials in `VITE_*` variables.

### Run

Start MongoDB, then run the API and client in separate terminals:

```sh
npm --prefix server run dev
npm --prefix client run dev
```

The default client is `http://localhost:5173` and the default API is `http://localhost:5000`.

Production-style local API start:

```sh
npm --prefix server start
npm --prefix client run build
npm --prefix client run preview
```

The Vite preview command is only a local preview of the built frontend; use the deployment configuration for the production environment.

### Test

```sh
npm --prefix server test
npm --prefix server audit --omit=dev
npm --prefix client run lint
npm --prefix client test
npm --prefix client run build
```

See [docs/TESTING_PLAN.md](./docs/TESTING_PLAN.md) for manual account setup and workflows.

### Docker

Docker instructions are `(not applicable)`: no Dockerfile or docker-compose configuration is currently present.

## 9. Usage

1. Open the [live frontend](https://propertyhub-blush.vercel.app/) or `http://localhost:5173`.
2. Run `npm --prefix server run seed:demo` for sample listings, then browse `/properties`, filter the listings, switch to **Map**, and open a property to see what is nearby.
3. Register as a user or seller. Verify the email using the link printed by the server before logging in.
4. Configure a local administrator using the development-only bootstrap command:

   ```sh
   npm --prefix server run create-admin
   ```

5. Log in as the admin and approve a seller application. Administrators do not need email verification.
6. Sign in as the approved seller and create listings or manage availability and inquiries.
7. To test password recovery, choose **Forgot password?** on the login page, open the emailed (or logged) link, and set a new password.
8. Click **Ask AI** at the bottom right to chat with the assistant. Use the microphone button to dictate a question.
9. As a buyer, open **For you**, save your preferences, and review your ranked matches. Turn on alerts, then approve a matching listing as the admin to see the notification appear under the bell.

Check the API:

```sh
curl http://localhost:5000/api/v1/health
curl http://localhost:5000/api/v1/health/ready
```

Public properties request:

```sh
curl "http://localhost:5000/api/v1/properties?page=1&limit=10"
```

User registration request:

```sh
curl -X POST http://localhost:5000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Example User","email":"user@example.test","phone":"+92 300 0000000","password":"example-password"}'
```

Password reset requests:

```sh
curl -X POST http://localhost:5000/api/v1/auth/password/forgot \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.test"}'

curl -X POST http://localhost:5000/api/v1/auth/password/reset \
  -H "Content-Type: application/json" \
  -d '{"token":"<token from the emailed link>","password":"new-example-password"}'
```

## 10. Roadmap

- [x] Public property search and detail pages
- [x] User registration, login, refresh sessions, logout, and profile updates
- [x] Favorites and verified inquiry workflows
- [x] Account email verification, password reset, and unique email/phone registration
- [x] AI property assistant with voice dictation
- [x] Personalised property matching and in-app/email notifications
- [x] Map search, seller location pins, and nearby places
- [ ] Real-time notifications over WebSockets instead of polling
- [ ] Booking and viewing appointments
- [x] Seller applications and administrator approvals
- [x] Seller listing management and property moderation
- [x] Vercel-ready SPA rewrites and basic crawler files
- [ ] Durable property-image storage for Vercel deployments
- [ ] Shared serverless rate-limit storage
- [ ] Server-rendered or prerendered listing metadata
- [ ] Dynamic public sitemap entries for every approved listing
- [ ] Canonical custom domain configuration
- [ ] Automated frontend end-to-end tests
- [ ] CI workflow for lint, tests, build, and dependency audit
- [ ] Docker development configuration

## 11. Contributing

1. Fork the repository.
2. Create a branch:

   ```sh
   git checkout -b feature/short-description
   ```

3. Keep changes focused and follow Conventional Commit prefixes: `feat:`, `fix:`, `docs:`, `refactor:`, `test:`, or `chore:`.
4. Run the relevant frontend lint/build and backend test commands before pushing.
5. Push the branch and open a Pull Request explaining what changed and why.

See [CONTRIBUTING.md](./CONTRIBUTING.md) for repository workflow details.

## 12. License

PropertyHub is licensed under the [MIT License](./LICENSE).

## 13. Author & Acknowledgements

- **Author:** [IFFAT12375](https://github.com/IFFAT12375)
- **LinkedIn:** [Iffat Sattar](https://www.linkedin.com/in/iffat-sattar-134b62182/)

Built with React, Express, MongoDB, Mongoose, Redux Toolkit, RTK Query, Zod, Nodemailer, and Vite.
