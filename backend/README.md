# AirLink Backend (NestJS)

REST API for **AirLink**, a domestic Philippine flight booking system. It serves the Nuxt
frontend with flight search, seat inventory, JWT authentication, bookings, simulated
payments, and admin management, backed by PostgreSQL through Prisma 7.

- API base: `http://localhost:3000/api`
- Swagger UI: `http://localhost:3000/api/docs` (development, or `SWAGGER_ENABLED=true`)
- OpenAPI JSON: `http://localhost:3000/api/docs-json`

## Requirements

- Node.js 22.12 or newer (the NestJS 12 packages are ESM-only)
- PostgreSQL 16 or newer
- npm

## Quick start

```bash
cd backend
cp .env.example .env          # then set DATABASE_URL and JWT_SECRET
npm install                   # postinstall generates the Prisma Client
npm run db:setup              # apply migrations and load the demo seed
npm run start:dev             # watch mode on http://localhost:3000
```

`db:setup` seeds 45 Philippine airports, two fictional airlines, two aircraft, and
248 daily flights across four route pairs for January 2027 (4,464 seats). The seed is
idempotent, so it can be rerun without duplicating records or resetting booked seats.

The Nuxt frontend runs on `http://localhost:3001` and proxies `/api` to this API in
development, so no CORS configuration is needed for the normal local setup.

## Environment variables

Copy `.env.example` to `.env`. Never commit `.env`.

| Variable         | Required | Description                                                                 |
| ---------------- | -------- | --------------------------------------------------------------------------- |
| `DATABASE_URL`   | yes      | PostgreSQL connection string.                                               |
| `JWT_SECRET`     | yes      | Secret used to sign tokens. Must be at least 32 characters in production.   |
| `PORT`           | no       | Listen port. Defaults to `3000`.                                            |
| `NODE_ENV`       | no       | `development` by default; set `production` when deployed.                   |
| `CORS_ORIGINS`   | prod     | Comma-separated browser origins allowed to call the API, e.g. the frontend. |
| `SWAGGER_ENABLED`| no       | `true` exposes Swagger in production. It is always on outside production.   |

The process refuses to start when `DATABASE_URL` or `JWT_SECRET` is missing. In
production it also requires a 32+ character `JWT_SECRET` and an explicit
`CORS_ORIGINS` value. Generate a secret with `openssl rand -base64 32`.

## Scripts

| Script                   | Purpose                                                        |
| ------------------------ | -------------------------------------------------------------- |
| `npm run start:dev`      | Watch-mode development server.                                 |
| `npm run build`          | Compile to `dist/`.                                            |
| `npm run start:prod`     | Run the compiled server (`node dist/main`).                    |
| `npm run prisma:generate`| Regenerate the Prisma Client (also runs after `npm install`).  |
| `npm run prisma:migrate` | Create/apply development migrations.                           |
| `npm run prisma:deploy`  | Apply existing migrations in production.                       |
| `npm run prisma:seed`    | Run `prisma/seed.ts`.                                          |
| `npm run db:setup`       | Generate, migrate, and seed a local database.                  |
| `npm test`               | Unit and route tests (Jest, no database required).             |
| `npm run test:e2e`       | End-to-end tests against a migrated, seeded database.          |
| `npm run test:cov`       | Unit tests with coverage.                                      |
| `npm run lint`           | oxlint, type-aware.                                            |
| `npm run format`         | Prettier for `src/` and `test/`.                               |

## API overview

All routes are under `/api` and return the resource or array directly, without a
`success`/`data` wrapper. Errors use NestJS's default body
(`statusCode`, `message`, and usually `error`).

**Public**

| Method | Route                         | Description                                              |
| ------ | ----------------------------- | -------------------------------------------------------- |
| POST   | `/auth/register`              | Create a passenger account (no token returned).          |
| POST   | `/auth/login`                 | Return a one-hour JWT and user details.                  |
| GET    | `/airports`                   | List airports.                                           |
| GET    | `/airlines`                   | List airlines.                                           |
| GET    | `/aircrafts`                  | List aircraft.                                           |
| GET    | `/flights`                    | Search by `origin`, `destination`, `date`, `passengers`. |
| GET    | `/flights/:id`                | Flight detail with airline, aircraft, airports, seats.   |
| GET    | `/flights/:flightId/seats`    | Seat inventory; releases expired holds first.            |

**Signed in (passenger or admin)**

| Method   | Route                    | Description                                                   |
| -------- | ------------------------ | ------------------------------------------------------------- |
| GET/PATCH| `/users/me`              | Read or update `fullName` and `phone`.                        |
| GET      | `/bookings`, `/bookings/me` | The signed-in user's bookings.                             |
| POST     | `/bookings`              | Create a booking; prices fares and claims seats atomically.   |
| GET      | `/bookings/:id`          | Booking detail; owner only (another user gets 404).           |
| PATCH    | `/bookings/:id/cancel`   | Cancel; a paid booking's payment becomes `REFUNDED`.          |
| POST     | `/payments`              | Record a simulated payment for the owner's pending booking.   |

**Admin only**

| Method            | Route                          |
| ----------------- | ------------------------------ |
| GET               | `/admin/dashboard`             |
| POST/PATCH/DELETE | `/admin/flights` (`/:id`)      |
| POST/PATCH/DELETE | `/admin/airports` (`/:code`)   |
| POST/PATCH/DELETE | `/admin/airlines` (`/:code`)   |
| POST/PATCH/DELETE | `/admin/aircrafts` (`/:registration`) |
| POST/PATCH/DELETE | `/admin/flight-seats` (`/:id`) |
| GET               | `/admin/bookings?status=`      |
| PATCH             | `/admin/bookings/:id/cancel`   |
| GET/PATCH         | `/admin/users` (`/:id`)        |

Swagger documents every route, DTO, query filter, and the bearer token scheme. Add a
token with **Authorize** before calling a protected route.

### Booking rules

- A booking is created as `PENDING` and holds its seats for 15 minutes.
- Seats are claimed in a serializable transaction, and only if every requested seat is
  still available, so a seat cannot be sold twice. A failed claim rolls back the booking.
- Economy is the only configured fare: `basePrice` per seat, `0` for a lap infant.
- Expired holds are released when the flight's seats are listed, a booking is created on
  that flight, or payment is attempted.
- Payments are simulated. The request sends only `bookingId` and `method`; the amount
  comes from the booking, no money moves, and no card data is collected or stored.
- Cancelling frees the seats, sets the booking to `CANCELLED`, and marks a completed
  payment `REFUNDED`. Cancelling a flight cancels its affected bookings the same way.

## Database

The Prisma schema and migrations live in `prisma/`. The client is generated into
`src/generated/prisma/` (gitignored, regenerated by `postinstall`).

```bash
npx prisma studio --config prisma7.config.ts  # inspect local data
```

Use `npm run prisma:deploy` to apply committed migrations in production. The seed is
safe to rerun; it upserts reference records and skips existing flights and seats.

## Testing

```bash
npm test          # 20 suites, 116 unit/route tests; no database needed
npm run test:e2e  # 5 end-to-end tests; needs DATABASE_URL with migrations + seed
npm run lint
```

The e2e suite boots the real `AppModule` and exercises health, registration/login,
profile updates, flight search, seat listing, booking, double-booking rejection, payment,
cancellation/refund, admin authorization, and booking ownership. It creates records with
an `e2e-` email prefix and removes them afterwards.

## Deployment

The planned stack is Render (API) with managed PostgreSQL (Railway), behind HTTPS.

1. Create the PostgreSQL database and set `DATABASE_URL`.
2. On Render, use build command `npm ci && npm run build` and start command
   `npm run prisma:deploy && npm run start:prod`.
3. Set `NODE_ENV=production`, a 32+ character `JWT_SECRET`, and `CORS_ORIGINS` to the
   exact frontend origin (for example `https://airlink.example.com`).
4. Seed once against the production database with `npm run prisma:seed`.
5. Terminate TLS at the proxy and enable HSTS there. Keep Swagger closed in production
   unless `SWAGGER_ENABLED=true` is intended.

Production installs must include dev dependencies during the build, because the build
uses `@nestjs/cli`, and migrations/seed use `prisma` and `tsx`.

## Project structure

```text
backend/
├── prisma/            # schema, migrations, seed data
├── src/
│   ├── auth/          # register, login, guards, roles decorator
│   ├── users/         # profile and admin user routes
│   ├── airports/
│   ├── airlines/
│   ├── aircrafts/
│   ├── flights/
│   ├── flight-seats/
│   ├── bookings/      # bookings, payments, admin dashboard
│   ├── prisma/        # PrismaService
│   ├── generated/     # generated Prisma Client (gitignored)
│   ├── app.module.ts
│   └── main.ts
├── test/              # e2e tests
└── package.json
```

## Further reading

- [NestJS documentation](https://docs.nestjs.com)
- [Prisma 7 documentation](https://www.prisma.io/docs)
- [Swagger/OpenAPI in NestJS](https://docs.nestjs.com/openapi/introduction)
