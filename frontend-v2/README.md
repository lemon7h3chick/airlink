# AirLink frontend v2

A standalone Nuxt 4 app for the AirLink passenger and admin flows. It lives beside the partner frontend in `frontend/`; it does not replace or modify that app.

## Run locally

Requirements: Node.js 20.19+ and npm. Start the NestJS API from `backend/` on port 3000, then run:

```sh
cd frontend-v2
npm install
npm run dev
```

Open [http://localhost:3002](http://localhost:3002). In development, requests to `/api` are proxied to `http://localhost:3000`. To point the app at another API, set `NUXT_PUBLIC_API_BASE` (see `.env.example`).

## Included flows

- Public flight search by route, Manila departure date, and passenger count.
- Departure-time filters for morning, afternoon, and evening.
- Registration and login that resume the selected flight at passenger details.
- Passenger details, a numbered cabin map with a center aisle, class and promo seat fares, review, and simulated payment.
- Passenger trip history and profile.
- Admin dashboard and CRUD screens for flights, airports, airlines, aircraft cabin layouts, seat inventory, bookings, and users.

The backend calculates seat fares from the selected seat's cabin class and promo status. The frontend does not send or determine the fare. Payments are simulated; the app does not collect real card or bank details.

## Build

```sh
npm run build
```
