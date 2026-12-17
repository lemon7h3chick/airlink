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
  if (String(store.user?.role || "").toUpperCase() === "ADMIN")
    return navigateTo("/admin");
  const restoreFlightSearch = store.returnToFlightSearch;
  if (restoreFlightSearch) {
    Object.assign(form, store.search);
    committed.value = { ...form };
    sort.value = store.flightSort;
    selectedTimeBands.value = store.flightTimeBands.filter(
      (band): band is TimeBand => timeBands.some((option) => option.id === band),
    );
    store.returnToFlightSearch = false;
    store.saveBookingDraft();
  }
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
  if (restoreFlightSearch) {
    await nextTick();
    document.getElementById("flight-results")?.scrollIntoView({ block: "start" });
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
  store.passengers = [];
  store.preserveTravelersOnFlightChange = false;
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
  const keepTravelers = store.preserveTravelersOnFlightChange;
  store.search = {
    origin: flight.origin.code,
    destination: flight.destination.code,
    date: dateAt(new Date(flight.departureAt), flight.origin.timezone),
    passengers: keepTravelers
      ? store.passengers.length
      : committed.value.passengers,
  };
  store.selectedFlight = flight;
  if (!keepTravelers) store.passengers = [];
  store.preserveTravelersOnFlightChange = false;
  store.selectedSeats = [];
  store.flightSort = sort.value === "time" ? "time" : "price";
  store.flightTimeBands = [...selectedTimeBands.value];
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
  padding-bottom: 10px;
}
.masthead {
  padding-top: 27px;
}
.home-hero {
  position: relative;
  isolation: isolate;
  min-height: 370px;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: linear-gradient(
    112deg,
    var(--mist) 0%,
    var(--cloud) 58%,
    var(--white) 100%
  );
}
.home-hero:before,
.home-hero:after {
  content: "";
  position: absolute;
  z-index: -1;
  border: 1px solid rgb(141 168 255 / 34%);
  border-radius: 50%;
  pointer-events: none;
}
.home-hero:before {
  width: 420px;
  height: 420px;
  right: 9%;
  top: -140px;
}
.home-hero:after {
  width: 310px;
  height: 310px;
  right: 14%;
  top: -85px;
}
.hero-content {
  max-width: 680px;
  padding: 60px 55px 95px;
}
.hero-content h1 {
  margin: 18px 0 14px;
  color: var(--ink);
  font-size: clamp(3rem, 7vw, 5.3rem);
  line-height: 0.99;
  letter-spacing: -0.07em;
}
.hero-content p:last-child {
  max-width: 390px;
  margin: 0;
  color: var(--muted);
  font-size: 1.05rem;
}
.hero-content .eyebrow {
  color: var(--blue);
}
.eyebrow {
  font-size: 0.73rem;
  letter-spacing: 0.12em;
}
.search-panel {
  position: relative;
  margin: -55px 24px 0;
  padding: 23px 25px 25px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--white);
  box-shadow: var(--shadow-hover);
}
.search-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}
.search-head h2 {
  margin: 0;
  font-size: 1.3rem;
  letter-spacing: -0.03em;
}
.search-fields {
  display: grid;
  grid-template-columns:
    minmax(130px, 1fr) 42px minmax(130px, 1fr) minmax(145px, 1fr)
    0.62fr auto;
  align-items: end;
  gap: 10px;
  padding: 0;
  border: 0;
  margin: 0;
}
.passenger-count {
  min-width: 85px;
}
:deep(.time-parts select) {
  width: 100%;
  min-width: 0;
  min-height: 46px;
  padding: 5px 9px;
  border: 1px solid var(--sky);
  border-radius: 8px;
  background: var(--white);
  color: var(--ink);
  font: inherit;
}
:deep(.time-parts select:focus-visible) {
  outline: 3px solid rgb(141 168 255 / 35%);
}
.time-hint {
  margin: 7px 0 0;
  color: var(--muted);
  font-size: 0.8rem;
}
label {
  display: grid;
  gap: 6px;
  min-width: 0;
  color: var(--muted);
  font-size: 0.8rem;
  font-weight: 650;
}
select,
input {
  width: 100%;
  min-width: 0;
  min-height: 45px;
  padding: 8px 11px;
  border: 1px solid var(--sky);
  border-radius: 8px;
  background: var(--white);
  color: var(--ink);
}
.swap,
.search-button {
  min-height: 45px;
  border: 1px solid var(--line);
  border-radius: 8px;
  cursor: pointer;
}
.swap {
  background: var(--cloud);
  color: var(--blue);
  font-size: 1.2rem;
}
.search-button {
  background: var(--blue);
  color: white;
  white-space: nowrap;
  font-weight: 700;
}
.search-button:hover {
  background: var(--ink);
}
.flight-results {
  padding-top: 45px;
  scroll-margin-top: 95px;
}
.flight-results .search-head {
  align-items: end;
}
.flight-results .search-head h2 {
  margin: 4px 0 0;
  font-size: clamp(1.5rem, 3vw, 2rem);
  letter-spacing: -0.04em;
}
.results-layout {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  gap: 18px;
  align-items: start;
}
.departure-filter {
  position: sticky;
  top: 96px;
  padding: 18px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--white);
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
  margin-bottom: 11px;
  font-weight: 700;
}
.time-filter-option {
  display: flex;
  align-items: center;
  gap: 9px;
  margin: 11px 0;
  font-weight: 450;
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
  cursor: pointer;
}
.flight-leg {
  margin: 15px 0 26px;
}
.result-summary {
  margin: 4px 0 12px;
  color: var(--muted);
  font-size: 0.83rem;
}
.flight-card {
  display: grid;
  grid-template-columns: minmax(130px, 0.8fr) minmax(260px, 1.5fr) minmax(
      160px,
      0.65fr
    );
  align-items: center;
  gap: 18px;
  margin: 0 0 12px;
  padding: 18px 20px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--white);
  box-shadow: var(--shadow);
}
.airline {
  display: flex;
  align-items: center;
  gap: 11px;
}
.airline-logo {
  display: grid;
  place-items: center;
  flex: 0 0 40px;
  width: 40px;
  height: 40px;
  border-radius: 8px;
  background: var(--cloud);
  color: var(--blue);
  font-size: 1.2rem;
}
.airline small,
.flight-card small {
  display: block;
  color: var(--muted);
  font-size: 0.72rem;
}
.route-time {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  text-align: center;
}
.route-time strong {
  display: block;
  font-size: 1.18rem;
}
.route-time b {
  display: block;
  font-size: 0.82rem;
}
.flight-line {
  flex: 1;
  min-width: 38px;
  color: var(--blue);
}
.flight-line i {
  display: block;
  margin: 0 4px;
  border-top: 1px solid var(--sky);
}
.flight-line span {
  font-size: 0.8rem;
}
.flight-price {
  text-align: right;
}
.flight-price strong {
  display: block;
  margin: 2px 0 7px;
  font-size: 1.25rem;
}
.flight-price .btn {
  min-height: 37px;
  padding: 8px 12px;
  font-size: 0.78rem;
}
.promo-caption {
  display: block;
  margin: -4px 0 5px;
  color: var(--green);
  font-size: 0.7rem;
  font-weight: 700;
}
.flight-leg .empty {
  padding: 25px;
  border: 1px dashed var(--line);
  border-radius: 8px;
  background: var(--white);
}
.loading-results {
  display: grid;
  min-height: 112px;
  place-items: center;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--white);
  color: var(--blue);
}
.sample-notice {
  padding: 11px 14px;
  border-radius: 8px;
  background: var(--mist);
  font-size: 0.83rem;
}
.booking-gate {
  position: fixed;
  inset: 50% auto auto 50%;
  transform: translate(-50%, -50%);
  width: min(460px, calc(100% - 32px));
  padding: 30px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--white);
  color: var(--ink);
  box-shadow: 0 25px 90px rgb(27 37 89 / 31%);
}
.booking-gate::backdrop {
  background: rgb(27 37 89 / 44%);
  backdrop-filter: blur(3px);
}
.gate-close {
  position: absolute;
  top: 9px;
  right: 9px;
}
.gate-close button {
  padding: 3px 12px;
  font-size: 1.2rem;
}
.gate-actions {
  display: flex;
  gap: 10px;
}
.booking-gate h2 {
  letter-spacing: -0.03em;
}
@media (max-width: 1050px) {
  .search-fields {
    grid-template-columns: 1fr 40px 1fr;
  }
  .search-fields label:nth-of-type(3) {
    grid-column: 1 / 3;
  }
  .passenger-count {
    grid-column: 3;
  }
  .search-button {
    grid-column: 1/-1;
  }
  .flight-card {
    grid-template-columns: minmax(130px, 0.7fr) minmax(230px, 1.4fr) minmax(
        150px,
        0.7fr
      );
  }
}
@media (max-width: 850px) {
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
    gap: 4px 16px;
  }
  .departure-filter legend {
    width: 100%;
  }
  .time-filter-option {
    margin: 2px 0;
  }
  .flight-card {
    grid-template-columns: 1fr 1fr;
  }
  .route-time {
    grid-column: 1/-1;
    grid-row: 2;
  }
  .flight-price {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 10px;
  }
  .flight-price strong {
    margin: 0;
  }
  .flight-price small {
    margin-right: auto;
  }
}
@media (max-width: 620px) {
  .masthead {
    padding-top: 15px;
  }
  .home-hero {
    min-height: 310px;
    border-radius: 8px;
  }
  .hero-content {
    padding: 38px 22px 70px;
  }
  .hero-content h1 {
    font-size: 3.1rem;
  }
  .home-hero:before {
    right: -55%;
    top: -30px;
  }
  .home-hero:after {
    right: -42%;
    top: 20px;
  }
  .search-panel {
    margin: -38px 8px 0;
    padding: 17px;
    border-radius: 8px;
  }
  .search-fields {
    grid-template-columns: minmax(0, 1fr) 38px minmax(0, 1fr);
  }
  .search-fields label:nth-of-type(3) {
    grid-column: 1 / 3;
  }
  .passenger-count {
    grid-column: 3;
  }
  .search-button {
    grid-column: 1/-1;
  }
  .flight-results {
    padding-top: 31px;
  }
  .flight-results .search-head {
    align-items: start;
    flex-wrap: wrap;
  }
  .flight-card {
    grid-template-columns: 1fr;
    padding: 16px;
  }
  .route-time {
    grid-column: auto;
    grid-row: auto;
  }
  .flight-price {
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
    text-align: left;
  }
  .flight-price small {
    width: 100%;
  }
  .flight-price strong {
    margin-right: auto;
  }
  .gate-actions {
    flex-direction: column;
  }
}
</style>
