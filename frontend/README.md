# AirLink Frontend (Nuxt 4)

Responsive AirLink passenger and admin interface built to match the supplied ITE 18 midterm documentation and the existing NestJS API.

## Requirements
- Node.js 20.19+ (Node 22 LTS recommended)
- npm
- AirLink backend running separately (optional for viewing the interface; required for real login and live records)

## Run locally (Windows PowerShell)
```powershell
cd airlink\frontend
npm install
Copy-Item .env.example .env -ErrorAction SilentlyContinue
npm run dev
```
Open http://localhost:3001.

## API configuration

Start the NestJS backend on port 3000. In development, Nuxt proxies `/api` to NestJS so browser requests use the frontend origin. For production, route `/api` to the backend through your hosting proxy, or set `NUXT_PUBLIC_API_BASE` to a deployed API that allows requests from the frontend origin.

## Implemented frontend
- Responsive public flight search with airport, date, and local departure-time filters. International routes appear when the API has matching airport and flight records.
- Flight results with sorting and API-backed records; sample fallback results are explicitly labelled when the API is unavailable.
- Registration and login connected to `POST /api/auth/register` and `POST /api/auth/login`.
- Passenger details, demo seat selection, review and simulated payment confirmation.
- Browser-local demo booking history and profile view.
- Admin dashboard and flight listing/create/delete connected to currently available endpoints.
- Admin placeholder pages for airports, airlines, aircraft, bookings and users.
- Pinia store for session and booking flow state.

## Backend integration status / important limitations
The current backend exposes auth, airports, airlines, aircraft, public flights and protected admin flight create/update/delete routes. It does **not** yet expose booking, passenger, ticket, seat inventory, payment, profile update, admin dashboard statistics, or admin list/CRUD routes for all reference entities. Consequently:
- The booking and payment journey is a frontend-only demonstration saved in browser local storage. It does not create a database booking or payment.
- The seat map is demonstration data and is not live inventory; do not treat it as reservable seats.
- Booking history is browser-local and is not shared between devices.
- The other admin pages are clearly marked as pending backend endpoints.
- The backend's login response currently returns user fields without a `role`, so admin navigation/authorization needs the backend response to include the role (or a `/me` endpoint) before role-aware UI can be fully enabled. Backend guards remain the actual security boundary.

## Production build
```powershell
npm run build
```

Never commit `.env` or real credentials. Payments are simulated only; no payment credentials are collected.
