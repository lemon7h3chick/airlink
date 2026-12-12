# AirLink Frontend V2

The current AirLink passenger and admin web app, built with Nuxt 4, Vue 3, and Pinia.
It sits beside the original partner frontend in `frontend/`; this directory contains
the app currently deployed with the backend.

## Requirements

- Node.js 20.19 or newer
- npm
- The AirLink backend for live search, registration, bookings, and admin data

## Run locally

Start the backend first on port `3000` (see [backend/README.md](../backend/README.md)),
then run:

```bash
cd frontend-v2
cp .env.example .env
npm install
npm run dev
```

Open <http://localhost:3002>. The example `NUXT_PUBLIC_API_BASE` points directly to
`http://localhost:3000/api`, so add `http://localhost:3002` to the backend's local
`CORS_ORIGINS` value. Alternatively, set `NUXT_PUBLIC_API_BASE=/api` to use the Nuxt
development proxy configured in `nuxt.config.ts`.

## API configuration

`NUXT_PUBLIC_API_BASE` is the API base URL, including the backend `/api` prefix. For
example:

```dotenv
NUXT_PUBLIC_API_BASE=https://your-backend.onrender.com/api
```

This value is public and must not contain credentials. In production, the backend's
`CORS_ORIGINS` must include the exact frontend origin, such as
`https://your-frontend.onrender.com`.

## Features

- Public flight search by route, Manila departure date, and passenger count, with
  morning, afternoon, and evening departure-time filters.
- Registration and login that return travelers to a flight they selected before
  signing in.
- Passenger details with age-aware traveler and guardian handling.
- A numbered 120-seat cabin map with an aisle, available/occupied states, travel classes,
  promo indicators, and fare information.
- Booking review, simulated payment, confirmation, trip history, and profile editing.
- Admin dashboard and management pages for flights, airports, airlines, aircraft,
  flight seats, bookings, and users.

The backend remains the source of truth for seat availability and fares. The interface
does not choose the price; the API calculates it from a seat's class and promo status.
Payment is simulated and no card or bank details are collected.

## Production deployment on Render

Deploy this app as a **Node Web Service** so Nuxt's server output runs in production.

| Setting | Value |
| --- | --- |
| Repository | `lemon7h3chick/airlink` |
| Root Directory | `frontend-v2` |
| Runtime | Node |
| Build Command | `npm ci && npm run build` |
| Start Command | `node .output/server/index.mjs` |
| `HOST` | `0.0.0.0` |
| `NUXT_PUBLIC_API_BASE` | `https://<backend-host>/api` |

After the frontend service has a URL, add that URL's origin to `CORS_ORIGINS` on the
backend service and redeploy the backend. Do not put backend secrets in frontend
variables or this repository.

## Build locally

```bash
npm run build
npm run preview
```
