<script setup lang="ts">
import { useAirlinkStore } from "~/stores/airlink";

type Airport = { id: number; code: string; city: string; timezone: string };
type Airline = { id: number; name: string };
type ApiFlight = {
  id: number;
  originId: number;
  destId: number;
  airlineId: number;
  flightNumber: string;
  departureAt: string;
  arrivalAt: string;
  basePrice: string | number;
  lowestFare?: string | number | null;
  status: string;
};
type Flight = Omit<ApiFlight, "originId" | "destId" | "airlineId"> & {
  origin: Airport;
  destination: Airport;
  airline: { name: string };
};
type Leg = {
  origin: string;
  destination: string;
  date: string;
  passengers: number;
};
type TimeBand = "morning" | "afternoon" | "evening";
type Search = Leg;

const store = useAirlinkStore();
const route = useRoute();
const api = useAirlinkApi();
const demoAirports: Airport[] = [
  { id: 1, code: "MNL", city: "Manila", timezone: "Asia/Manila" },
  { id: 2, code: "CEB", city: "Cebu", timezone: "Asia/Manila" },
  { id: 3, code: "DVO", city: "Davao", timezone: "Asia/Manila" },
  { id: 4, code: "ILO", city: "Iloilo", timezone: "Asia/Manila" },
  { id: 5, code: "PPS", city: "Puerto Princesa", timezone: "Asia/Manila" },
];
const today = dateAt(new Date(), "Asia/Manila");
const tomorrow = dateAt(new Date(Date.now() + 86_400_000), "Asia/Manila");
const queryDate = typeof route.query.date === "string" ? route.query.date : "";
const initialDate =
  /^\d{4}-\d{2}-\d{2}$/.test(queryDate) &&
  queryDate >= today &&
  Number.isFinite(Date.parse(queryDate))
    ? queryDate
    : tomorrow;
const form = reactive<Search>({
  origin: "MNL",
  destination: "CEB",
  date: initialDate,
  passengers: 1,
});
const committed = ref<Search>({ ...form });
const airports = ref<Airport[]>(demoAirports);
const flights = ref<Flight[]>([]);
const state = ref<"loading" | "live" | "sample">("loading");
const searching = ref(false);
const pending = computed(() => state.value === "loading" || searching.value);
const refreshError = ref("");
const sort = ref("price");
const selectedTimeBands = ref<TimeBand[]>([]);
const timeBands: {
  id: TimeBand;
  label: string;
  range: string;
  start: number;
  end: number;
}[] = [
  { id: "morning", label: "Morning", range: "00:00–11:59", start: 0, end: 12 },
  {
    id: "afternoon",
    label: "Afternoon",
    range: "12:00–17:59",
    start: 12,
    end: 18,
  },
  { id: "evening", label: "Evening", range: "18:00–23:59", start: 18, end: 24 },
];
const error = ref("");
const gate = ref<HTMLDialogElement>();
const selected = ref<Flight>();
const bookingPath = "/booking/passengers";

function dateAt(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  return ["year", "month", "day"]
    .map((type) => parts.find((part) => part.type === type)?.value)
    .join("-");
}

function sampleFlights(search: Leg): Flight[] {
  const origin = demoAirports.find((airport) => airport.code === search.origin);
  const destination = demoAirports.find(
    (airport) => airport.code === search.destination,
  );
  if (
    !origin ||
    !destination ||
    ![origin.code, destination.code].includes("MNL")
  )
    return [];
  const durations: Record<string, number> = {
    CEB: 90,
    DVO: 120,
    ILO: 75,
    PPS: 90,
  };
  const other = origin.code === "MNL" ? destination.code : origin.code;
  return [
    { number: "SB101", airline: "SkyBridge Air", time: "08:00", price: 2499 },
    { number: "IW204", airline: "Isla Wings", time: "13:15", price: 2899 },
    { number: "SB315", airline: "SkyBridge Air", time: "18:30", price: 2199 },
  ].map((sample, index) => {
    const departure = new Date(`${search.date}T${sample.time}:00+08:00`);
    return {
      id: index + 1,
      origin,
      destination,
      airline: { name: sample.airline },
      flightNumber: sample.number,
      departureAt: departure.toISOString(),
      arrivalAt: new Date(
        +departure + durations[other]! * 60_000,
      ).toISOString(),
      basePrice: sample.price,
      status: "SCHEDULED",
    };
  });
}

let airlineById = new Map<number, Airline>();
let airportById = new Map<number, Airport>();

onMounted(async () => {
  store.hydrate();
  try {
    const [airportRows, airlineRows] = await Promise.all([
      api.request<Airport[]>("/airports", { timeout: 4500 }),
      api.request<Airline[]>("/airlines", { timeout: 4500 }),
    ]);
    if (![airportRows, airlineRows].every(Array.isArray))
      throw new Error("Invalid search data");
    airportById = new Map(airportRows.map((airport) => [airport.id, airport]));
    airlineById = new Map(airlineRows.map((airline) => [airline.id, airline]));
    airports.value = airportRows;
    form.origin =
      airportRows.find((airport) => airport.code === form.origin)?.code ??
      airportRows[0]?.code ??
      "";
    form.destination =
      airportRows.find(
        (airport) =>
          airport.code === form.destination && airport.code !== form.origin,
      )?.code ??
      airportRows.find((airport) => airport.code !== form.origin)?.code ??
      "";
    committed.value = { ...form };
    await loadFlights(committed.value);
  } catch {
    state.value = "sample";
  }
});

async function loadFlights(search: Search) {
  try {
    const legs = [search];
    const rows = await Promise.all(
      legs
        .filter((leg) => leg.origin && leg.destination)
        .map((leg) => {
          const origin = airports.value.find(
            (airport) => airport.code === leg.origin,
          );
          return api.request<ApiFlight[]>("/flights", {
            timeout: 4500,
            query: {
              origin: leg.origin,
              destination: leg.destination,
              passengers: leg.passengers,
              // The backend interprets flight dates as Asia/Manila calendar dates.
              date: leg.date,
            },
          });
        }),
    );
    if (!rows.every(Array.isArray)) throw new Error("Invalid flight data");
    const unique = new Map(rows.flat().map((row) => [row.id, row]));
    flights.value = [...unique.values()].flatMap((row) => {
      const origin = airportById.get(row.originId);
      const destination = airportById.get(row.destId);
      const airline = airlineById.get(row.airlineId);
      return origin && destination && airline
        ? [{ ...row, origin, destination, airline }]
        : [];
    });
    state.value = "live";
  } catch {
    flights.value = [];
    if (state.value === "live") {
      refreshError.value =
        "Could not refresh schedules. Search again to retry.";
    } else {
      state.value = "sample";
    }
  }
}

function findFlights(search: Leg) {
  const candidates =
    state.value === "sample" ? sampleFlights(search) : flights.value;
  return candidates
    .filter((flight) => {
      if (
        flight.origin.code !== search.origin ||
        flight.destination.code !== search.destination ||
        !["SCHEDULED", "BOARDING"].includes(flight.status.toUpperCase())
      )
        return false;
      const departure = new Date(flight.departureAt);
      if (
        +departure < Date.now() ||
        dateAt(departure, flight.origin.timezone) !== search.date
      )
        return false;
      if (!selectedTimeBands.value.length) return true;
      const hour = Number(
        new Intl.DateTimeFormat("en-GB", {
          timeZone: flight.origin.timezone,
          hour: "2-digit",
          hourCycle: "h23",
        }).format(departure),
      );
      return timeBands.some(
        (band) =>
          selectedTimeBands.value.includes(band.id) &&
          hour >= band.start &&
          hour < band.end,
      );
    })
    .sort((a, b) =>
      sort.value === "price"
        ? Number(a.lowestFare ?? a.basePrice) -
          Number(b.lowestFare ?? b.basePrice)
        : Date.parse(a.departureAt) - Date.parse(b.departureAt),
    );
}

const resultLegs = computed(() => [
  {
    key: "outbound",
    title: "Flights",
    search: committed.value,
    flights: findFlights(committed.value),
  },
]);

function dateLabel(date: string) {
  return new Intl.DateTimeFormat("en-PH", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(date));
}

async function search() {
  if (pending.value) return;
  error.value = "";
  if (!form.origin || !form.destination || form.origin === form.destination) {
    error.value = "Choose two different airports.";
    return;
  }
  const query = { ...form };
  refreshError.value = "";
  searching.value = true;
  document.getElementById("flight-results")?.scrollIntoView({ block: "start" });
  try {
    await loadFlights(query);
    committed.value = query;
  } finally {
    searching.value = false;
  }
}

function selectFlight(flight: Flight) {
  selected.value = flight;
  if (state.value === "live" && store.user) return continueBooking();
  gate.value?.showModal();
}

function continueBooking() {
  if (state.value !== "live" || !selected.value) return;
  saveSelection();
  return navigateTo(
    store.user ? bookingPath : { path: "/login", query: { next: bookingPath } },
  );
}

function saveSelection() {
  const flight = selected.value;
  if (!flight) return;
  store.search = {
    origin: flight.origin.code,
    destination: flight.destination.code,
    date: dateAt(new Date(flight.departureAt), flight.origin.timezone),
    passengers: committed.value.passengers,
  };
  store.selectedFlight = flight;
  store.passengers = [];
  store.selectedSeats = [];
  store.saveBookingDraft();
}

function signUp() {
  saveSelection();
  return navigateTo({ path: "/register", query: { next: bookingPath } });
}
</script>

<template>
  <div class="flight-home">
    <div class="container masthead">
      <section class="home-hero" aria-labelledby="home-heading">
        <div class="hero-content">
          <p class="eyebrow">Domestic Philippine flights</p>
          <h1 id="home-heading">Find your<br />next flight.</h1>
          <p>
            Compare fares and departure times across airlines, wherever you’re
            headed.
          </p>
        </div>
      </section>

      <section class="search-panel" aria-labelledby="search-heading">
        <div class="search-head">
          <h2 id="search-heading">Search flights</h2>
        </div>
        <form @submit.prevent="search">
          <fieldset class="search-fields" :disabled="pending">
            <label
              >From
              <select v-model="form.origin" required>
                <option
                  v-for="airport in airports"
                  :key="airport.code"
                  :value="airport.code"
                >
                  {{ airport.city }} ({{ airport.code }})
                </option>
              </select>
            </label>
            <button
              type="button"
              class="swap"
              aria-label="Swap airports"
              @click="
                [form.origin, form.destination] = [
                  form.destination,
                  form.origin,
                ]
              "
            >
              ⇄
            </button>
            <label
              >To
              <select v-model="form.destination" required>
                <option
                  v-for="airport in airports"
                  :key="airport.code"
                  :value="airport.code"
                >
                  {{ airport.city }} ({{ airport.code }})
                </option>
              </select>
            </label>
            <label
              >Departure
              <input v-model="form.date" type="date" :min="today" required />
            </label>
            <label class="passenger-count"
              >Passengers
              <select v-model.number="form.passengers">
                <option v-for="count in 9" :key="count" :value="count">
                  {{ count }}
                </option>
              </select>
            </label>
            <button
              type="submit"
              class="btn search-button"
              :aria-busy="searching"
            >
              <AirplaneLoader v-if="searching" />
              {{ searching ? "Searching…" : "Search flights" }}
            </button>
          </fieldset>
          <p v-if="error" class="error" role="alert">{{ error }}</p>
        </form>
      </section>
    </div>

    <section
      id="flight-results"
      class="container flight-results"
      aria-labelledby="results-heading"
    >
      <div class="search-head">
        <div>
          <p class="eyebrow">Compare fares</p>
          <h2 id="results-heading">Available flights</h2>
        </div>
        <label
          >Sort by
          <select v-model="sort">
            <option value="price">Lowest price</option>
            <option value="time">Earliest departure</option>
          </select>
        </label>
      </div>
      <div class="results-layout">
        <aside class="departure-filter panel" aria-label="Flight filters">
          <h3>Filters</h3>
          <fieldset>
            <legend>Departure time</legend>
            <label
              v-for="band in timeBands"
              :key="band.id"
              class="time-filter-option"
            >
              <input
                v-model="selectedTimeBands"
                type="checkbox"
                :value="band.id"
              />
              <span>{{ band.label }} · {{ band.range }}</span>
            </label>
            <button
              v-if="selectedTimeBands.length"
              type="button"
              class="clear-filters"
              @click="selectedTimeBands = []"
            >
              Clear filters
            </button>
          </fieldset>
        </aside>
        <div class="results-list">
          <div v-if="pending" class="panel loading-results">
            <AirplaneLoader
              :label="
                searching ? 'Searching flights…' : 'Loading flight schedules…'
              "
            />
          </div>
          <div :aria-busy="pending" aria-live="polite">
            <template v-if="!pending">
              <p v-if="refreshError" class="sample-notice">
                {{ refreshError }}
              </p>
              <p v-if="state === 'sample'" class="sample-notice">
                <strong>Sample schedules and fares.</strong> The AirLink API is
                unavailable. Sample flights are for comparison only.
              </p>
              <section
                v-for="leg in resultLegs"
                :key="leg.key"
                class="flight-leg"
                :aria-label="leg.title"
              >
                <p class="result-summary">
                  {{ leg.search.origin }} to {{ leg.search.destination }} ·
                  {{ dateLabel(leg.search.date) }} · {{ leg.flights.length }}
                  {{ leg.flights.length === 1 ? "flight" : "flights" }}
                </p>
                <FlightCard
                  v-for="flight in leg.flights"
                  :key="flight.id"
                  :flight="flight"
                  @select="selectFlight"
                />
                <div v-if="!leg.flights.length" class="panel empty">
                  <h4>No matching flights</h4>
                  <p>Try another route, date, or time range.</p>
                </div>
              </section>
            </template>
          </div>
        </div>
      </div>
    </section>

    <dialog ref="gate" class="booking-gate" aria-labelledby="gate-heading">
      <form method="dialog" class="gate-close">
        <button class="btn btn-light" aria-label="Close">×</button>
      </form>
      <h2 id="gate-heading">
        {{
          state === "sample"
            ? "Sample flight"
            : "Continue with an AirLink account"
        }}
      </h2>
      <p>
        {{ selected?.airline.name }} · {{ selected?.flightNumber }} ·
        {{ selected?.origin.code }} to {{ selected?.destination.code }}
      </p>
      <p v-if="state === 'sample'">
        Sample flights can’t be reserved. With the API connected, log in or sign
        up to continue with a live flight.
      </p>
      <template v-else>
        <p>Log in or create an account to continue with this flight.</p>
        <div class="gate-actions">
          <button
            type="button"
            class="btn search-button"
            @click="continueBooking"
          >
            Log in
          </button>
          <button type="button" class="btn btn-light" @click="signUp">
            Sign up
          </button>
        </div>
      </template>
    </dialog>
  </div>
</template>

<style scoped>
.flight-home {
  font-size: 1rem;
}
.masthead {
  padding-top: 24px;
}
.home-hero {
  min-height: 390px;
  overflow: hidden;
  border-radius: 24px;
  color: var(--cloud);
  background:
    linear-gradient(
      90deg,
      #182451 0%,
      #182451e8 30%,
      #192b5c38 76%,
      #192b5c21 100%
    ),
    url("/images/flight-wing.jpg") center 53% / cover #223761;
}
.hero-content {
  padding: 52px 48px 96px;
}
.hero-content h1 {
  font-size: clamp(3.1rem, 7vw, 5.4rem);
  line-height: 1;
  letter-spacing: -0.065em;
  margin: 16px 0;
}
.hero-content p:last-child {
  max-width: 340px;
  margin: 0;
}
.hero-content .eyebrow {
  color: var(--cream);
}
.eyebrow {
  display: flex;
  align-items: center;
  gap: 9px;
  margin: 0;
  font-size: 0.82rem;
}
.eyebrow::before {
  content: "";
  width: 20px;
  border-top: 2px solid currentColor;
}
.search-panel {
  position: relative;
  margin: -56px 24px 0;
  padding: 20px 24px 24px;
  background: var(--cloud);
  border: 1px solid var(--line);
  border-radius: 18px;
  box-shadow: 0 14px 40px #24387919;
}
.search-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}
.search-head h2 {
  margin: 0;
  line-height: 1.2;
}
.search-panel h2 {
  font-size: 1.35rem;
}
.flight-leg {
  margin-block: 16px 26px;
}
.flight-leg h3 {
  margin: 0;
}
.flight-leg .result-summary {
  margin-bottom: 12px;
}
.flight-leg h4 {
  margin: 0;
}
.search-fields {
  display: grid;
  grid-template-columns: minmax(130px, 1fr) 44px minmax(130px, 1fr) minmax(
      150px,
      1fr
    ) 0.65fr auto;
  align-items: end;
  gap: 10px;
  padding: 0;
  border: 0;
  margin: 0;
  min-width: 0;
}
.passenger-count {
  min-width: 92px;
}
:deep(.time-parts select) {
  width: 100%;
  min-width: 0;
  min-height: 46px;
  padding: 5px 2px;
  border: 1px solid var(--blue);
  border-radius: 8px;
  background: var(--cloud);
  color: var(--ink);
  font: inherit;
}
:deep(.time-parts select:focus-visible) {
  outline: 2px solid var(--blue);
  outline-offset: 2px;
}
.time-hint {
  margin: 8px 0 0;
  color: #4c5d81;
  font-size: 0.875rem;
}
label {
  display: grid;
  gap: 5px;
  min-width: 0;
  font-weight: 600;
  font-size: 0.875rem;
}
select,
input {
  width: 100%;
  min-width: 0;
  min-height: 46px;
  color: var(--ink);
  background: var(--cloud);
  border: 1px solid var(--blue);
  border-radius: 8px;
  padding: 8px 10px;
}
select {
  appearance: none;
  padding-right: 24px;
  background-image:
    linear-gradient(45deg, transparent 50%, var(--blue) 50%),
    linear-gradient(135deg, var(--blue) 50%, transparent 50%);
  background-position:
    calc(100% - 15px) 50%,
    calc(100% - 10px) 50%;
  background-size: 5px 5px;
  background-repeat: no-repeat;
}
.swap,
.search-button {
  border: 1px solid var(--blue);
  border-radius: 9px;
  color: var(--ink);
  cursor: pointer;
  min-height: 46px;
}
.swap {
  background: #e8efff;
  font-size: 1.25rem;
}
.search-button {
  background: var(--peri);
  white-space: nowrap;
}
.search-button:hover,
.swap:hover {
  background: var(--sky);
}
:focus-visible {
  outline: 2px solid var(--blue);
  outline-offset: 3px;
}
.flight-results {
  padding-top: 46px;
  scroll-margin-top: 90px;
}
.results-layout {
  display: grid;
  grid-template-columns: 230px minmax(0, 1fr);
  gap: 18px;
  align-items: start;
}
.departure-filter {
  position: sticky;
  top: 96px;
  padding: 18px;
}
.departure-filter h3 {
  margin: 0 0 14px;
  font-size: 1rem;
}
.departure-filter fieldset {
  border: 0;
  padding: 0;
  margin: 0;
}
.departure-filter legend {
  font-weight: 700;
  margin-bottom: 12px;
}
.time-filter-option {
  display: flex;
  grid-template-columns: auto 1fr;
  align-items: center;
  gap: 9px;
  margin: 12px 0;
  font-weight: 400;
}
.time-filter-option input {
  width: 17px;
  min-height: 17px;
  accent-color: var(--blue);
}
.clear-filters {
  border: 0;
  background: transparent;
  color: var(--blue);
  font-weight: 700;
  padding: 4px 0;
  cursor: pointer;
}
.flight-results .search-head {
  align-items: end;
}
.loading-results {
  min-height: 112px;
  display: grid;
  place-items: center;
  color: var(--blue);
  font-weight: 600;
}
.flight-results h2 {
  font-size: clamp(1.55rem, 3vw, 2rem);
  margin-top: 5px;
}
.result-summary {
  margin: 5px 0 0;
  color: #4c5d81;
}
.sample-notice {
  background: var(--ivory);
  border-radius: 8px;
  padding: 10px 14px;
  font-size: 0.875rem;
}
.booking-gate {
  color: var(--ink);
  background: var(--cloud);
  border: 1px solid var(--sky);
  border-radius: 18px;
  width: min(470px, calc(100% - 32px));
  padding: 36px 24px 24px;
}
.booking-gate::backdrop {
  background: #121b44aa;
}
.gate-close {
  position: absolute;
  top: 4px;
  right: 4px;
}
.gate-close button {
  font-size: 1.2rem;
  padding: 4px 14px;
}
.gate-actions {
  display: flex;
  gap: 10px;
}
@media (max-width: 1020px) {
  .search-fields {
    grid-template-columns: 1fr 44px 1fr;
  }
  .passenger-count {
    grid-column: 3;
  }
  .search-button {
    grid-column: 1 / -1;
  }
}
@media (max-width: 800px) {
  .results-layout {
    grid-template-columns: 1fr;
  }
  .departure-filter {
    position: static;
  }
  .departure-filter fieldset {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 14px;
  }
  .departure-filter legend {
    width: 100%;
  }
  .time-filter-option {
    margin: 2px 0;
  }
}
@media (max-width: 640px) {
  .masthead {
    padding-top: 16px;
  }
  .home-hero {
    min-height: 315px;
    background-position: 60% center;
  }
  .hero-content {
    padding: 32px 20px 73px;
  }
  .search-panel {
    margin: -34px 8px 0;
    padding: 16px;
  }
  .search-fields {
    grid-template-columns: minmax(0, 1fr) 40px minmax(0, 1fr);
  }
  .search-fields label:nth-of-type(3) {
    grid-column: 1 / 3;
  }
  .passenger-count {
    grid-column: 3;
  }
  .search-button {
    grid-column: 1 / -1;
  }
  .flight-results {
    padding-top: 30px;
  }
  .flight-results .search-head {
    align-items: start;
    flex-wrap: wrap;
  }
}
</style>
