# PropertyHub Frontend

The React app for [PropertyHub](../README.md): a fast, responsive property marketplace for Lahore with map search, nearby amenities, an AI chat assistant with voice input, personalised matches, and live notifications.

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Redux Toolkit](https://img.shields.io/badge/RTK%20Query-2-764ABC?logo=redux&logoColor=white)](https://redux-toolkit.js.org/rtk-query/overview)
[![Leaflet](https://img.shields.io/badge/Leaflet-1.9-199900?logo=leaflet&logoColor=white)](https://leafletjs.com/)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-propertyhub--blush.vercel.app-0B6E4F)](https://propertyhub-blush.vercel.app/)

![Map search with price pins](../docs/screenshots/map-search.jpg)

## Contents

- [What's Inside](#whats-inside)
- [Quick Start](#quick-start)
- [Environment](#environment)
- [Scripts](#scripts)
- [Pages and Access](#pages-and-access)
- [Project Structure](#project-structure)
- [Data Layer](#data-layer)
- [Maps](#maps)
- [AI Assistant and Voice](#ai-assistant-and-voice)
- [Design System](#design-system)
- [Accessibility and Performance](#accessibility-and-performance)
- [Deployment](#deployment)

## What's Inside

| Experience | Details |
|---|---|
| **Home** | Photo hero with a Buy/Rent search, live listing counts, browsing by type, area, and budget, recent listings, a live map preview, popular areas, and shortcuts to the assistant, matching, and alerts |
| **Search** | Sticky filter bar that applies instantly, sorting, numbered pages, and a list or split map view with linked hover. Every filter lives in the URL |
| **Property page** | Gallery with thumbnails and keyboard navigation, key facts, overview table, nearby amenities map, an "is this price fair?" prompt for the assistant, and a sticky contact card with the inquiry form |
| **Ask AI** | Floating chat on every page with suggested questions, listing cards, voice input in English or Urdu, read-aloud replies, and a conversation that survives page changes |
| **For you** | Preference form with ranked matches, match scores, and reasons |
| **Notifications** | Bell with an unread count that refreshes every minute while the tab is active |
| **Accounts** | Sign up as a buyer or seller, email verification, forgot and reset password, and profile |
| **Seller workspace** | Dashboard, listing form with photo uploads and a map pin picker, availability controls, and inquiry follow-up |
| **Admin workspace** | Review seller applications and listings, and manage users |

## Quick Start

```sh
npm install
test -e .env || cp .env.example .env
npm run dev          # http://localhost:5173
```

The API must be running (see the [API guide](../server/README.md)), and its `CORS_ORIGINS` must include `http://localhost:5173`. For a full catalogue to browse, run `npm --prefix ../server run seed:demo`.

## Environment

| Variable | Example | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | `http://localhost:5000/api/v1` | API root used by RTK Query |

Vite embeds `VITE_*` values into the built JavaScript, so anyone can read them. Never put secrets here. AI, email, and database credentials belong only to the API.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the Vite dev server with hot reload |
| `npm run build` | Build for production into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Run ESLint, including React Hooks and purity rules |
| `npm test` | Run unit tests with the Node.js test runner |

## Pages and Access

| Route | Page | Access |
|---|---|---|
| `/` | Home | Everyone |
| `/properties` | Search (`?view=map` for the map) | Everyone |
| `/properties/:propertyId` | Property page | Everyone |
| `/login`, `/register` | Log in, sign up | Everyone |
| `/verify-email`, `/forgot-password`, `/reset-password` | Account email and password flows | Everyone |
| `/inquiries/verify` | Guest inquiry confirmation | Everyone |
| `/profile`, `/favorites`, `/inquiries`, `/recommendations` | Profile, saved listings, my inquiries, For you | Signed in |
| `/seller/application`, `/seller/apply` | Seller application | Buyers and sellers |
| `/seller`, `/seller/properties`, `/seller/properties/new`, `/seller/properties/:propertyId/edit`, `/seller/inquiries` | Seller workspace | Approved sellers |
| `/admin`, `/admin/seller-applications`, `/admin/properties`, `/admin/users` | Admin workspace | Administrators |

Protected routes are wrapped in [`ProtectedRoute`](./src/routes/ProtectedRoute.jsx). The navigation links change with the role ([`utils/navigation.js`](./src/utils/navigation.js), covered by unit tests).

## Project Structure

```text
src/
├── app/store.js              # Redux store
├── features/auth/            # Auth slice and session bootstrap
├── routes/                   # App routes and ProtectedRoute
├── services/api/             # RTK Query endpoints, one file per resource
├── pages/                    # One component per route
├── components/
│   ├── layout/               # Navbar, Footer, NotificationBell, DashboardLayout
│   ├── common/               # Button, FormField, Badge, EmptyState, SearchBar
│   ├── property/             # PropertyCard (grid and list), PropertyGrid, PropertyForm
│   ├── map/                  # PropertyMap, NearbyPlaces, LocationPicker, mapSetup
│   └── ai/                   # ChatAssistant, FormattedReply
├── hooks/                    # useFavoriteActions, useSpeechRecognition
├── utils/                    # Prices (lakh/crore), geo, Overpass fallback, navigation, errors
└── styles/                   # tokens.css plus layout, home, search, details, maps, …
```

## Data Layer

- **RTK Query** handles every request through one `baseApi` with `credentials: 'include'`. When a request returns `401`, the client refreshes the session once (concurrent requests share the refresh) and retries.
- **Cache tags** (`Properties`, `Favorites`, `Notifications`, `Preferences`, `Recommendations`, and others) keep lists in sync after changes without manual refetching.
- **URL as state**: search filters, sort, page, and view are read from and written to the query string, so the back button, refresh, and shared links all work.
- **Normalizers** convert API documents into a consistent shape (`id`, `image`, `seller`) for the UI.

## Maps

Built with [Leaflet](https://leafletjs.com/) and [React Leaflet](https://react-leaflet.js.org/) on OpenStreetMap tiles. All map code is **lazy-loaded**, so pages without a map never download it.

| Component | Used on | What it does |
|---|---|---|
| `PropertyMap` | Home, map search | Price-tag markers, preview popups, fit-to-results, and hover syncing with the result list |
| `NearbyPlaces` | Property page | Property marker and radius, category tabs with counts, nearest places with distance and walking time, fly-to on click, and a directions link |
| `LocationPicker` | Listing form | Click or drag to pin, "I'm at the property" geolocation, and remove pin. Pins are limited to Lahore |

Listings without an exact pin get a stable position near their area's centre and are marked as approximate. Nearby places come from the API, which caches them. If the API can't reach OpenStreetMap, the browser queries Overpass directly and caches the result for the session.

## AI Assistant and Voice

- `ChatAssistant` is mounted once in `App` and can be opened from anywhere with `openAssistant(question)` from [`utils/assistant.js`](./src/utils/assistant.js), for example by the property page's "Ask the assistant" button.
- Replies are rendered by `FormattedReply`, a minimal and safe Markdown renderer (no raw HTML).
- `useSpeechRecognition` wraps the browser's Web Speech API for dictation in English (`en-US`) or Urdu (`ur-PK`). Read-aloud uses `speechSynthesis`. The microphone button is hidden in browsers without speech support, such as Firefox.

## Design System

The design is defined by CSS custom properties in [`styles/tokens.css`](./src/styles/tokens.css):

| Token | Value | Use |
|---|---|---|
| `--color-primary` | `#0B6E4F` emerald | Brand, primary actions, active states |
| `--color-accent` | `#F0A23B` saffron | "New" tags, active map pins |
| `--color-background` / `--color-surface` | `#F4F5F3` / `#FFFFFF` | Page and card backgrounds |
| `--font-sans` | Lato | All text |
| `--radius-sm` / `md` / `lg` | 6 / 10 / 14 px | Controls, cards, panels |

Prices are formatted the way they are spoken in Pakistan (`PKR 2.5 Crore`, `85 Lakh`, `1.45 Lakh / month`) by [`utils/properties.js`](./src/utils/properties.js).

## Accessibility and Performance

- Semantic landmarks, labelled controls, `aria-pressed` and `aria-selected` on toggles and tabs, `aria-current` on navigation and pagination, visible focus rings, and reduced-motion support.
- Responsive layouts from 320 px phones to wide desktops. The filter bar scrolls horizontally on small screens, and the map moves above the results.
- Lazy-loaded map code, lazy-loaded images, skeleton placeholders while loading, and RTK Query caching to avoid repeat requests.

## Deployment

Deploy this folder as a Vercel project with the Vite preset (build `npm run build`, output `dist`). Set `VITE_API_BASE_URL` to the deployed API root ending in `/api/v1`. It is embedded at build time, so redeploy after changing it. [`vercel.json`](./vercel.json) rewrites every path to `index.html` for client-side routing. See the [deployment guide](../docs/DEPLOYMENT.md) for API, domain, and cookie setup.
