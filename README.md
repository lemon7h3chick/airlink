# AirLink

**Live demo:** [https://airlink-frontend-n4tg.onrender.com/](https://airlink-frontend-n4tg.onrender.com/)

AirLink is a Philippine domestic flight-booking application. Passengers can search
flights, choose seats, enter traveler details, and complete a simulated payment.
Administrators manage flights, airports, airlines, aircraft, seats, bookings, and users.

This monorepo contains a NestJS API and two Nuxt frontends. `frontend-v2/` is the
current passenger and admin interface; `frontend/` is the original partner frontend
and remains in the repository.

## Repository layout

```text
airlink/
├── backend/       # NestJS 12, Prisma 7, PostgreSQL API
├── frontend/      # Original Nuxt frontend
├── frontend-v2/   # Current Nuxt 4 frontend
└── README.md
```

## Requirements

- Node.js 22.12 or newer and npm
- PostgreSQL 16 or newer for local backend development

## Run locally

### 1. Start the backend

```bash
cd backend
cp .env.example .env
# Set DATABASE_URL and replace JWT_SECRET with a private random value.
npm install
npm run db:setup
npm run start:dev
```

The API runs at `http://localhost:3000/api`. `db:setup` applies local development
migrations and loads the demo seed. Swagger is available at
`http://localhost:3000/api/docs` in development.

### 2. Start the current frontend

In another terminal:

```bash
cd frontend-v2
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:3002`. The example API base points to the local backend. Add
`http://localhost:3002` to `CORS_ORIGINS` in `backend/.env` when using that direct API
URL. See [frontend-v2/README.md](frontend-v2/README.md) for local and production
configuration.

The original `frontend/` app runs separately on port `3001`; its setup and status are
documented in [frontend/README.md](frontend/README.md).

## Deployment overview

The backend is a Render Node web service connected to PostgreSQL on Railway. The current
`frontend-v2/` app is deployed separately as a Render Node web service.

- Backend build: `npm ci --include=dev && npm run build`
- Backend start: `npm run prisma:deploy && npm run start:prod`
- Frontend root directory: `frontend-v2`
- Frontend build: `npm ci && npm run build`
- Frontend start: `node .output/server/index.mjs`
- Frontend environment: `HOST=0.0.0.0` and
  `NUXT_PUBLIC_API_BASE=https://<backend-host>/api`
- Backend `CORS_ORIGINS` must include the exact deployed frontend origin.

See [backend/README.md](backend/README.md) and
[frontend-v2/README.md](frontend-v2/README.md) for environment, seeding, and admin
bootstrap instructions. Never commit `.env` files or paste database URLs, JWT secrets,
or passwords into the repository.

## Tests

```bash
cd backend
npm test          # unit and route tests
npm run test:e2e  # requires a migrated, seeded database
npm run lint
```

## Project status

The backend, database seed, and current `frontend-v2/` passenger and admin flows are
deployed and connected. Payment is simulated; the application does not collect or store
real payment credentials.
