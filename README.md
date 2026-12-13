<div align="center">

# PropertyHub

**Search, compare, and contact sellers for property in Lahore, with map search, nearby amenities, an AI assistant, personalised matches, and price-drop alerts.**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-propertyhub--blush.vercel.app-0B6E4F)](https://propertyhub-blush.vercel.app/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%209-47A248?logo=mongodb&logoColor=white)](https://mongoosejs.com/)
[![Leaflet](https://img.shields.io/badge/Maps-Leaflet%20%2B%20OpenStreetMap-199900?logo=leaflet&logoColor=white)](https://leafletjs.com/)
[![Groq](https://img.shields.io/badge/AI-Groq-F55036)](https://groq.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue)](./LICENSE)

[Live Demo](https://propertyhub-blush.vercel.app/) · [Frontend Guide](./client/README.md) · [API Guide](./server/README.md) · [Deployment](./docs/DEPLOYMENT.md) · [Report a Bug](https://github.com/IFFAT12375/propertyhub/issues/new)

![PropertyHub home page](./docs/screenshots/home.jpg)

</div>

## Table of Contents

1. [Overview](#overview)
2. [Highlights](#highlights)
3. [Screenshots](#screenshots)
4. [Features](#features)
5. [Tech Stack](#tech-stack)
6. [Architecture](#architecture)
7. [Getting Started](#getting-started)
8. [Usage Walkthrough](#usage-walkthrough)
9. [Testing](#testing)
10. [Deployment](#deployment)
11. [Requirements](#requirements)
12. [Roadmap](#roadmap)
13. [Contributing](#contributing)
14. [License](#license)
15. [Author](#author)

## Overview

**The problem.** People looking for property in Lahore compare scattered listings with no way of knowing whether a listing is genuine, still available, or anywhere near a school, hospital, or bus route. Owners and agents, meanwhile, need one place to publish listings, keep them current, and respond to serious buyers.

**The solution.** PropertyHub is a full-stack MERN marketplace where every listing is reviewed by an administrator before it goes live. Buyers search on a list or a street map, see what is around each property, ask an AI assistant about prices and paperwork, and get alerts when a saved listing drops in price. Sellers apply for an account, manage their listings and inquiries from a dashboard, and pin each property on the map.

**Why it was built.** PropertyHub is a practical software engineering project that brings product discovery, system design, full-stack implementation, testing, deployment, and product ownership together, with an emphasis on dependable workflows and maintainable architecture.

## Highlights

| | |
|---|---|
| **Map search** | Price-tag pins on an OpenStreetMap street map, linked to the result list |
| **Nearby amenities** | Schools, hospitals, markets, transport, mosques, and parks within 2 km, with walking times |
| **AI property assistant** | Ask by typing or speaking, in English or Urdu; answers use real listings |
| **Personalised matching** | Every listing scored 0–100 against your budget, areas, type, and must-haves |
| **Smart notifications** | New matches, price drops, saved-listing changes, and inquiry updates |
| **Moderated marketplace** | Seller applications and every listing are approved by an administrator |
| **Secure accounts** | Email verification, password reset, rotating refresh sessions, unique email and phone |
| **Tested API** | 100 automated backend tests with the Node.js test runner and Supertest |

## Screenshots

| Map search | Property page |
|---|---|
| ![Map search with price pins next to the result list](./docs/screenshots/map-search.jpg) | ![Property page with gallery, key facts, and contact card](./docs/screenshots/property-details.jpg) |

| Search results | |
|---|---|
| ![Search results with the sticky filter bar](./docs/screenshots/search-list.jpg) | |

## Features

### For buyers and tenants

- **Search** approved, available listings across 11 Lahore areas, with a sticky filter bar for buy or rent, area, type, price range, and bedrooms. Filters apply instantly and are kept in the URL, so every search can be shared or bookmarked.
- **Sort** by newest or price, page through results, or switch to the **map view**.
- **Property pages** with a photo gallery, key facts, an overview table, a location and nearby section, and a contact card that stays on screen while scrolling.
- **Inquiries** from guests (confirmed by an emailed link) or signed-in users, with the inquiry status visible under **My inquiries**.
- **Favorites**, a personalised **For you** page, and a notification bell.

### Interactive maps

- **Map search** (`/properties?view=map`) pins every matching listing as a price tag. Hovering a card highlights its pin, and clicking a pin opens a preview card. Up to 300 listings are pinned at once.
- **Nearby places** on every property page: schools, hospitals and clinics, supermarkets and markets, bus stops and stations, mosques, and parks within 2 km, with distance and estimated walking time. A **Get directions** link opens Google Maps.
- **Seller pins**: sellers click the map, drag the pin, or use their device's location. Pins must be inside Lahore. Listings without a pin appear near their area's centre and are labelled as approximate.
- Tiles and place data come from [OpenStreetMap](https://www.openstreetmap.org/copyright). Nearby places are fetched through the API and cached in MongoDB for 7 days, with older results kept for 90 days as a fallback. If the API cannot reach Overpass, the browser queries it directly.

### AI property assistant

- A floating **Ask AI** chat answers questions about buying, renting, and selling in Lahore: prices, transfer fees, fard and intiqal, NOCs, rent agreements, tenant problems, and warning signs of fraud.
- When a question mentions an area, a property type, buying or renting, or a budget, the API finds up to five matching listings and gives only those to the model. They appear as clickable cards, and the assistant never invents listings.
- **Voice**: dictate questions with the microphone (English or Urdu) and have replies read aloud. This uses the browser's built-in speech features (Chrome, Edge, and Safari); audio never reaches PropertyHub.
- Built for a free API tier: low reasoning effort, short replies, the last 10 messages of context, and 20 messages per visitor per window. Without `GROQ_API_KEY` the assistant is unavailable and everything else keeps working.

### Personalised matching

- Buyers save preferences on **For you**: buy or rent, areas, property types, budget, minimum bedrooms, and requirements such as *"corner, solar, near park"*.
- Searches made while signed in (the last 20, kept for 180 days) and saved favorites also count.
- Each listing is scored out of 100: area 30, budget 25 (partial credit within 15%), type 20, buy or rent 15, bedrooms 10, and requirement keywords up to 10. Results show the score and the reasons behind it.

### Smart notifications

| Alert | Sent when | Received by |
|---|---|---|
| New matching property | An administrator approves a listing that fits saved preferences (once per listing) | Users with alerts on |
| Price drop | A seller lowers the price and the edit is approved | Everyone who saved the listing |
| Saved listing update | A saved listing is sold, rented, deactivated, or available again | Everyone who saved the listing |
| Inquiry update | A seller marks an inquiry as contacted, closed, or reopened | The signed-in user who sent it |
| New inquiry | A verified inquiry arrives | The listing's seller |

The bell refreshes every minute. Users can opt in to email alerts for new matches and price drops. Notifications are deleted after 90 days, and a failed notification never blocks the action that triggered it.

### For sellers

- Choose **Seller** at sign-up and track the application until an administrator approves it.
- Create, edit, archive, and change the availability of listings, with 1–10 JPG, PNG, or WebP photos (checked by file signature and size) and an optional exact map pin.
- Decide whether the account phone number is shown publicly.
- Read verified inquiries and track follow-up as new, contacted, or closed.

### For administrators

- Approve or reject seller applications and listings, with a reason for each rejection.
- Suspend or reactivate accounts. Suspended sellers' listings disappear from public search.

### Accounts and security

- **Email verification** is required for every account except administrators. An unverified user who logs in with the correct password is sent a fresh link automatically (at most once a minute).
- **Forgot password**: a single-use emailed link that expires after 30 minutes by default. Using it signs the account out of every device. The request form gives the same reply for unknown emails, so it cannot be used to find accounts.
- **One account per email and phone number**, enforced by checks and MongoDB unique indexes. Phone numbers are normalised, so `+92 300-000 0000` and `+923000000000` count as the same.
- Short-lived JWT access tokens, rotating HttpOnly refresh cookies, bcrypt password hashes, SHA-256-hashed one-time tokens, Zod validation, Helmet, a CORS allowlist, and rate limits on authentication, inquiries, AI, and map lookups.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 8, Redux Toolkit, RTK Query, React Router 7, Lucide icons |
| Maps | Leaflet, React Leaflet, OpenStreetMap tiles, Overpass API |
| Backend | Node.js 20.19+, Express 5 |
| Database | MongoDB with Mongoose 9 (TTL indexes for tokens, caches, and notifications) |
| AI | Groq API (`openai/gpt-oss-20b`), browser Web Speech API for voice |
| Authentication | JSON Web Tokens, HttpOnly refresh cookies, bcryptjs |
| Email | Nodemailer over SMTP (for example Gmail), Resend, or a mock logger for development |
| Validation and security | Zod, Helmet, CORS allowlist, express-rate-limit |
| Testing and tooling | Node.js test runner, Supertest, ESLint |
| Hosting | Vercel (separate frontend and API projects), MongoDB Atlas |

## Architecture

```mermaid
flowchart LR
  Browser["React app<br/>(RTK Query, Leaflet)"] -->|REST + HttpOnly cookie| API["Express API"]
  Browser -->|map tiles| OSM["OpenStreetMap tiles"]
  Browser -.->|fallback| Overpass
  API --> MongoDB[(MongoDB)]
  API --> Email["SMTP / Resend / mock"]
  API --> Groq["Groq AI"]
  API --> Overpass["Overpass API<br/>(nearby places)"]
  API --> Uploads["Image storage"]
```

```text
.
├── client/                 # React + Vite frontend (see client/README.md)
│   └── src/
│       ├── components/     # Layout, property cards, maps, AI chat
│       ├── pages/          # Public, buyer, seller, and admin pages
│       ├── services/api/   # RTK Query endpoints
│       ├── styles/         # Design tokens and page styles
│       └── utils/          # Formatting, geo, navigation helpers
├── server/                 # Express + MongoDB API (see server/README.md)
│   └── src/
│       ├── routes/         # Versioned routes under /api/v1
│       ├── controllers/    # HTTP handlers
│       ├── services/       # Business logic
│       ├── models/         # Mongoose schemas
│       ├── validators/     # Zod request schemas
│       ├── middlewares/    # Auth, validation, uploads, errors
│       ├── scripts/        # Admin bootstrap and sample listings
│       └── tests/          # Node test runner + Supertest
└── docs/                   # PRD, use cases, testing plan, deployment, screenshots
```

## Getting Started

### Prerequisites

- Node.js 20.19 or newer, and npm
- MongoDB running locally, or a MongoDB Atlas connection string

### Install

```sh
git clone https://github.com/IFFAT12375/propertyhub.git
cd propertyhub
npm --prefix server install
npm --prefix client install
```

### Configure

```sh
test -e server/.env || cp server/.env.example server/.env
test -e client/.env || cp client/.env.example client/.env
```

The examples work locally as they are. Email links are printed to the API log, and the AI assistant stays off until you add a key. The settings you are most likely to change:

| Variable | Where | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | client | API root, for example `http://localhost:5000/api/v1` |
| `MONGO_URI` | server | MongoDB connection string |
| `CORS_ORIGINS` | server | Exact frontend origins, for example `http://localhost:5173` |
| `JWT_ACCESS_SECRET` | server | At least 32 random characters |
| `EMAIL_PROVIDER` | server | `mock` locally; `smtp` or `resend` to send real email |
| `GROQ_API_KEY` | server | Turns on the AI assistant ([free key](https://console.groq.com/keys)) |

Every variable is described in the [API guide](./server/README.md#environment-variables) and the [frontend guide](./client/README.md#environment). Never commit `.env` files, and never put secrets in `VITE_*` variables.

### Run

```sh
npm --prefix server run dev      # API on http://localhost:5000
npm --prefix client run dev      # App on http://localhost:5173
```

### Add sample data and an administrator

```sh
npm --prefix server run seed:demo       # 18 approved listings with photos and map pins
npm --prefix server run create-admin    # development only; reads ADMIN_* variables
```

Remove the sample listings any time with `npm --prefix server run seed:demo -- --remove`.

## Usage Walkthrough

1. Open `http://localhost:5173` (or the [live demo](https://propertyhub-blush.vercel.app/)) and search from the home page.
2. On the results page, change filters and sorting, then switch to **Map** to browse by location.
3. Open a property to see its gallery, details, and what is nearby, then send an inquiry.
4. Click **Ask AI** and ask something like *"Is 2 crore enough for a 10 marla house in Johar Town?"*, or use the microphone.
5. Register as a buyer, verify your email from the link in the API log, and set your preferences on **For you**.
6. Register a second account as a seller. As the administrator, approve the application, then add a listing with a map pin as the seller.
7. Approve the listing as the administrator and watch the buyer's bell show a new-match alert. Lower the price as the seller to trigger a price-drop alert.
8. Try **Forgot password?** on the login page to test account recovery.

## Testing

```sh
npm --prefix server test                 # 100 API tests
npm --prefix client test                 # navigation unit tests
npm --prefix client run lint
npm --prefix client run build
npm --prefix server audit --omit=dev
```

See [docs/TESTING_PLAN.md](./docs/TESTING_PLAN.md) for manual account and workflow checks.

## Deployment

The frontend and API deploy as two Vercel projects (`client` and `server` roots) that share one MongoDB Atlas database. Production requires real email delivery (SMTP or Resend) and rejects the mock provider. Add `GROQ_API_KEY` to enable the assistant. The [deployment guide](./docs/DEPLOYMENT.md) covers environment variables, cookies, CORS, and domains step by step.

## Requirements

<details>
<summary><strong>Functional requirements</strong></summary>

- **FR-1:** Visitors can browse, search, filter, sort, and open public property details.
- **FR-2:** Users can register, log in, refresh a session, log out, and update a profile.
- **FR-3:** Registered users can save and remove favorite properties.
- **FR-4:** Guests and registered users can submit inquiries; guest inquiries require email confirmation.
- **FR-5:** Applicants can choose Seller during registration and track administrator review.
- **FR-6:** Approved sellers can create, edit, archive, or change the availability of their listings.
- **FR-7:** Sellers control whether their phone number appears publicly.
- **FR-8:** Administrators can approve or reject seller applications and listings.
- **FR-9:** Administrators can list users and suspend or reactivate accounts.
- **FR-10:** Sellers can view verified inquiries and update their follow-up status.
- **FR-11:** Password accounts must verify their email before using protected features; administrators are exempt.
- **FR-12:** Users can reset a forgotten password through an emailed link.
- **FR-13:** Each email address and phone number can belong to only one account.
- **FR-14:** Visitors can ask an AI assistant real estate questions by text or voice.
- **FR-15:** Signed-in users receive listing recommendations ranked against their preferences and activity.
- **FR-16:** Users receive in-app (and optional email) alerts for matches, price drops, saved listings, and inquiries.
- **FR-17:** Visitors can search on a map and see amenities near each property; sellers can pin a listing's exact location.

</details>

<details>
<summary><strong>Non-functional requirements</strong></summary>

- **NFR-1:** Passwords are hashed with bcrypt.
- **NFR-2:** Protected endpoints enforce JWT authentication and role authorization.
- **NFR-3:** Requests are validated with Zod and errors use a consistent structured format.
- **NFR-4:** Authentication, inquiry, AI, and map lookup routes are rate limited.
- **NFR-5:** Property search is paginated and filtered on the server.
- **NFR-6:** The interface is responsive from phones to wide desktops.
- **NFR-7:** Uploaded image type, signature, count, and size are validated.
- **NFR-8:** Health and database readiness endpoints support monitoring.
- **NFR-9:** Verification and reset tokens expire, are single-use, and are stored only as hashes.
- **NFR-10:** Password reset responses do not reveal whether an email is registered.
- **NFR-11:** Third-party failures (email, AI, maps, notifications) never break core workflows.
- **NFR-12:** External map data is cached to respect public service limits.
- **NFR-13:** Durable image storage, a shared rate-limit store, and server-rendered SEO metadata are planned.

</details>

## Roadmap

- [x] Public search, property pages, favorites, and verified inquiries
- [x] Seller applications, listing management, and administrator moderation
- [x] Email verification, password reset, and unique email and phone
- [x] AI property assistant with voice dictation
- [x] Personalised matching with in-app and email notifications
- [x] Map search, seller location pins, and nearby amenities
- [x] Redesigned home, search, and property pages
- [ ] Viewing appointments and booking
- [ ] Real-time notifications over WebSockets
- [ ] Durable image storage for Vercel deployments
- [ ] Shared serverless rate-limit store
- [ ] Prerendered listing metadata and a dynamic sitemap
- [ ] End-to-end browser tests and a CI pipeline
- [ ] Docker development setup

## Contributing

1. Fork the repository and create a branch: `git checkout -b feature/short-description`.
2. Keep changes focused and use Conventional Commit prefixes (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`).
3. Run the tests, lint, and build before pushing.
4. Open a pull request explaining what changed and why.

See [CONTRIBUTING.md](./CONTRIBUTING.md) for details.

## License

PropertyHub is released under the [MIT License](./LICENSE). Sample listing photos are from [Unsplash](https://unsplash.com/license). Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.

## Author

**Iffat Sattar** · [GitHub](https://github.com/IFFAT12375) · [LinkedIn](https://www.linkedin.com/in/iffat-sattar-134b62182/)

If PropertyHub is useful to you, consider giving the repository a star.
