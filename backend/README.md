# AirLink Backend

NestJS REST API for the AirLink Philippine domestic flight-booking system. It uses
Prisma 7 with PostgreSQL and provides JWT authentication, flight search, seat inventory,
bookings, simulated payments, passenger profiles, and admin routes.

- Local API: `http://localhost:3000/api`
- Swagger UI: `http://localhost:3000/api/docs` in development
- OpenAPI JSON: `http://localhost:3000/api/docs-json` in development

## Requirements

- Node.js 22.12 or newer
- PostgreSQL 16 or newer
- npm

## Local setup

```bash
cd backend
cp .env.example .env
# Set DATABASE_URL and replace JWT_SECRET with a private random value.
npm install
npm run db:setup
npm run start:dev
```

The API listens on port `3000`. To use `frontend-v2` locally, set its
`NUXT_PUBLIC_API_BASE` to `http://localhost:3000/api` and allow `http://localhost:3002`
in `CORS_ORIGINS`. The original frontend uses port `3001`.

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string. |
| `JWT_SECRET` | Yes | JWT signing secret; at least 32 characters in production. |
| `PORT` | No | HTTP port; defaults to `3000`. |
| `NODE_ENV` | No | Set to `production` when deployed. |
| `CORS_ORIGINS` | Production | Comma-separated exact browser origins allowed to call the API. |
| `SWAGGER_ENABLED` | No | Set to `true` to expose Swagger in production; disabled by default there. |

Generate a private JWT secret with `openssl rand -base64 32`. Never commit `.env` or
share secret values. In production, the application requires `DATABASE_URL`, a
32-character `JWT_SECRET`, and `CORS_ORIGINS`.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run start:dev` | Run the API in watch mode. |
| `npm run build` | Compile the API to `dist/`. |
| `npm run start:prod` | Start the compiled API. |
| `npm run prisma:generate` | Generate the Prisma Client. |
| `npm run prisma:migrate` | Create/apply migrations for local development. |
| `npm run prisma:deploy` | Apply committed migrations; use for deployment. |
| `npm run prisma:seed` | Load or refresh demo data from `prisma/seed.ts`. |
| `npm run db:setup` | Generate, migrate, and seed a local development database. |
| `npm test` | Run unit and route tests. |
| `npm run test:e2e` | Run end-to-end tests against a migrated, seeded database. |
| `npm run lint` | Run oxlint. |

Do not run `npm run db:setup`, `prisma migrate reset`, or a schema drop against a
production database. Production startup uses `prisma migrate deploy`, which applies
pending committed migrations without resetting existing data.

## Demo seed

On an empty database, the seed creates 45 Philippine airports, two fictional airlines,
three 120-seat aircraft, and eight daily flight schedules from **December 12, 2026
through January 31, 2027** (408 flights and 48,960 seats on a fresh database). The
aircraft cover economy-only, economy/business, and all three cabin classes. Some flights
include promo seats. The date range is fixed in `prisma/seed.ts`; update it when creating
a new test-data window.

The seed upserts reference airports, airlines, and aircraft. It updates existing seeded
flight details and promo/class assignments, skips duplicate seat inserts, and does not
reset bookings or seat availability. It is not run automatically by the production start
command. After migrations have succeeded, run it once for a fresh production database.

With the Railway CLI linked to the production project and the `Postgres` service, you
can run the local seed against Railway's public URL from this directory:

```bash
railway run --service Postgres bash -c 'DATABASE_URL="$DATABASE_PUBLIC_URL" npm run prisma:seed'
```

Alternatively, run `npm run prisma:seed` with `DATABASE_URL` set to the intended
database. Verify the target before running any production data command; never paste a
database URL into source control or chat.

## First admin account

Public registration always creates a passenger account. Create the intended account
through `POST /api/auth/register`, then promote that account in PostgreSQL as a trusted
operator. From a SQL prompt, replace the email with the account you just registered:

```sql
UPDATE users
SET role = 'admin'::"UserRole"
WHERE email = lower('admin@example.com')
RETURNING id, email, role;
```

Confirm the returned role is `admin`, then log out and back in so the account receives a
new JWT with its admin role. Do not put admin passwords or password hashes in the seed
file or repository.

## API overview

All paths below are prefixed with `/api`. Flight search accepts `origin`, `destination`,
`date` (`YYYY-MM-DD`, interpreted in Manila time), and `passengers`. Departure-time
filters are applied by the frontend.

**Public**

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/auth/register` | Register a passenger and return a JWT. |
| `POST` | `/auth/login` | Authenticate and return a JWT. |
| `GET` | `/airports`, `/airlines`, `/aircrafts` | List reference data. |
| `GET` | `/flights` | Search upcoming flights and show availability and lowest fare. |
| `GET` | `/flights/:id` | Get flight details and its seats. |
| `GET` | `/flights/:flightId/seats` | Get seat inventory and release expired holds. |

**Passenger or admin with a JWT**

| Method | Path | Purpose |
| --- | --- | --- |
| `GET`, `PATCH` | `/users/me` | Read or update the signed-in profile. |
| `GET` | `/bookings`, `/bookings/me` | List the signed-in user's bookings. |
| `POST` | `/bookings` | Create a booking and claim selected seats transactionally. |
| `GET` | `/bookings/:id` | Get an owned booking. |
| `PATCH` | `/bookings/:id/cancel` | Cancel an owned booking. |
| `POST` | `/payments` | Record a simulated payment for a pending booking. |

**Admin with a JWT**

| Method | Path |
| --- | --- |
| `GET` | `/admin/dashboard` |
| `POST`, `PATCH`, `DELETE` | `/admin/flights`, `/admin/flights/:id` |
| `POST`, `PATCH`, `DELETE` | `/admin/airports`, `/admin/airports/:code` |
| `POST`, `PATCH`, `DELETE` | `/admin/airlines`, `/admin/airlines/:code` |
| `POST`, `PATCH`, `DELETE` | `/admin/aircrafts`, `/admin/aircrafts/:registration` |
| `POST`, `PATCH`, `DELETE` | `/admin/flight-seats`, `/admin/flight-seats/:id` |
| `GET`, `PATCH` | `/admin/bookings`, `/admin/bookings/:id/cancel` |
| `GET`, `PATCH` | `/admin/users`, `/admin/users/:id` |

## Booking and fare rules

- Aircraft layouts determine which seat classes exist on a flight: economy, business,
  and optionally first class.
- The backend calculates the fare from the selected seat: economy uses the base fare,
  business is 2×, first is 3×, and a promo seat receives a 10% discount.
- A pending booking holds its seats for 15 minutes. Seat claims use a serializable
  transaction so concurrent bookings cannot claim the same seat.
- Passenger age and guardian rules are validated by the backend. Lap infants have no
  seat fare and must be associated with a guardian traveler.
- Payments are simulated. The API accepts a booking and payment method; it does not
  move money or collect card credentials.
- Cancelling releases seats; completed simulated payments are marked refunded.

## Deployment

The deployed setup is a Render Node web service for the API and PostgreSQL on Railway.

1. Set the backend service root directory to `backend/`.
2. Use build command `npm ci --include=dev && npm run build`.
3. Use start command `npm run prisma:deploy && npm run start:prod`.
4. Set `DATABASE_URL`, `NODE_ENV=production`, a private 32+ character `JWT_SECRET`,
   and `CORS_ORIGINS` to the exact deployed frontend origin.
5. After the first migration succeeds on an empty database, run the demo seed
   separately if the deployed app needs sample data.

The current frontend deployment and its environment variables are documented in
[`../frontend-v2/README.md`](../frontend-v2/README.md). Keep Swagger disabled in
production unless you intentionally want the public API documentation available.

## Project structure

```text
backend/
├── prisma/            # schema, migrations, seed data
├── src/
│   ├── auth/           # registration, login, JWT and role guards
│   ├── users/          # profiles and admin user routes
│   ├── airports/
│   ├── airlines/
│   ├── aircrafts/
│   ├── flights/        # search, seat layout, fare calculation
│   ├── flight-seats/
│   ├── bookings/       # bookings, payments, admin dashboard
│   └── prisma/         # Prisma service and PostgreSQL adapter
├── test/               # end-to-end tests
└── package.json
```
