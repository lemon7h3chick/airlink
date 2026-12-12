# AirLink

AirLink is a domestic flight booking system for the Philippines: a Nuxt frontend, a
NestJS REST API, and a PostgreSQL database. Passengers search flights, choose seats,
book, and complete a simulated payment; administrators manage flights, airports,
airlines, aircraft, bookings, and users.

This is a monorepo with both applications and one Git history.

## Repository layout

```text
airlink/
├── backend/   # NestJS 12 + Prisma 7 + PostgreSQL REST API
├── frontend/  # Nuxt 4 + Vue 3 + Pinia frontend
└── README.md
```

## Requirements

- Node.js 22.12 or newer (the NestJS 12 packages are ESM-only)
- PostgreSQL 16 or newer for the backend
- npm

## Quick start

### 1. Backend

```bash
cd backend
cp .env.example .env      # set DATABASE_URL and JWT_SECRET
npm install               # generates the Prisma Client
npm run db:setup          # migrate and seed the demo data
npm run start:dev         # http://localhost:3000/api
```

Swagger UI is at <http://localhost:3000/api/docs>. See [backend/README.md](backend/README.md)
for environment variables, scripts, API routes, testing, and deployment.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev               # http://localhost:3001
```

Nuxt proxies `/api` to the backend in development, so both apps run side by side on
ports 3001 and 3000. See [frontend/README.md](frontend/README.md) for frontend details.

## Tests

```bash
cd backend
npm test          # 116 unit and route tests, no database needed
npm run test:e2e  # 5 end-to-end tests against a migrated, seeded database
```

## Status

The backend implements the full midterm API scope: JWT authentication and role guards,
profiles, airports, airlines, aircraft, flights, flight seats, transactional bookings,
simulated payments, cancellations, and admin management, with Swagger documentation,
Prisma migrations, and a seed of 45 Philippine airports and 248 January 2027 flights.
Frontend integration is still in progress; its README tracks what is connected and what
still uses local demo data.
