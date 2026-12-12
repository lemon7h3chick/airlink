<script setup lang="ts">
import { useAirlinkStore } from '~/stores/airlink'

type Airport = { id: number; code: string; city: string; timezone: string }
type Airline = { id: number; name: string }
type ApiFlight = {
  id: number; originId: number; destId: number; airlineId: number;
  flightNumber: string; departureAt: string; arrivalAt: string;
  basePrice: string | number; status: string
}
type Flight = Omit<ApiFlight, 'originId' | 'destId' | 'airlineId'> & {
  origin: Airport; destination: Airport; airline: { name: string }
}
type Leg = { origin: string; destination: string; date: string; earliestTime: string; passengers: number }
type Search = Leg & { tripType: 'one-way' | 'round-trip'; returnDate: string; returnTime: string }

const store = useAirlinkStore()
const route = useRoute()
const api = useAirlinkApi()
const demoAirports: Airport[] = [
  { id: 1, code: 'MNL', city: 'Manila', timezone: 'Asia/Manila' },
  { id: 2, code: 'CEB', city: 'Cebu', timezone: 'Asia/Manila' },
  { id: 3, code: 'DVO', city: 'Davao', timezone: 'Asia/Manila' },
  { id: 4, code: 'HKG', city: 'Hong Kong', timezone: 'Asia/Hong_Kong' },
  { id: 5, code: 'SIN', city: 'Singapore', timezone: 'Asia/Singapore' },
]
const today = dateAt(new Date(), 'Asia/Manila')
const tomorrow = dateAt(new Date(Date.now() + 86_400_000), 'Asia/Manila')
const queryDate = typeof route.query.date === 'string' ? route.query.date : ''
const initialDate = /^\d{4}-\d{2}-\d{2}$/.test(queryDate) && queryDate >= today &&
  Number.isFinite(Date.parse(queryDate)) ? queryDate : tomorrow
const form = reactive<Search>({
  origin: 'MNL', destination: 'CEB', date: initialDate, earliestTime: '',
  tripType: 'one-way', returnDate: '', returnTime: '', passengers: 1,
})
const committed = ref<Search>({ ...form })
const airports = ref<Airport[]>(demoAirports)
const flights = ref<Flight[]>([])
const state = ref<'loading' | 'live' | 'sample'>('loading')
const searching = ref(false)
const pending = computed(() => state.value === 'loading' || searching.value)
const refreshError = ref('')
const sort = ref('price')
const error = ref('')
const gate = ref<HTMLDialogElement>()
const selected = ref<Flight>()
const bookingPath = '/booking/passengers'

function dateAt(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date)
  return ['year', 'month', 'day'].map(type => parts.find(part => part.type === type)?.value).join('-')
}

function sampleFlights(search: Leg): Flight[] {
  const origin = demoAirports.find(airport => airport.code === search.origin)
  const destination = demoAirports.find(airport => airport.code === search.destination)
  if (!origin || !destination || ![origin.code, destination.code].includes('MNL')) return []
  const durations: Record<string, number> = { CEB: 90, DVO: 120, HKG: 145, SIN: 235 }
  const other = origin.code === 'MNL' ? destination.code : origin.code
  const international = other === 'HKG' || other === 'SIN'
  return [
    { number: 'SB101', airline: 'SkyBridge Air', time: '08:00', price: 2499 },
    { number: 'IW204', airline: 'Isla Wings', time: '13:15', price: 2899 },
    { number: 'SB315', airline: 'SkyBridge Air', time: '18:30', price: 2199 },
  ].map((sample, index) => {
    const departure = new Date(`${search.date}T${sample.time}:00+08:00`)
    return {
      id: index + 1, origin, destination, airline: { name: sample.airline },
      flightNumber: sample.number, departureAt: departure.toISOString(),
      arrivalAt: new Date(+departure + durations[other]! * 60_000).toISOString(),
      basePrice: sample.price + (international ? 3600 : 0), status: 'SCHEDULED',
    }
  })
}

let airlineById = new Map<number, Airline>()
let airportById = new Map<number, Airport>()

onMounted(async () => {
  try {
    const [airportRows, airlineRows] = await Promise.all([
      api.request<Airport[]>('/airports', { timeout: 4500 }),
      api.request<Airline[]>('/airlines', { timeout: 4500 }),
    ])
    if (![airportRows, airlineRows].every(Array.isArray)) throw new Error('Invalid search data')
    airportById = new Map(airportRows.map(airport => [airport.id, airport]))
    airlineById = new Map(airlineRows.map(airline => [airline.id, airline]))
    airports.value = airportRows
    form.origin = airportRows.find(airport => airport.code === form.origin)?.code ?? airportRows[0]?.code ?? ''
    form.destination = airportRows.find(airport => airport.code === form.destination && airport.code !== form.origin)?.code
      ?? airportRows.find(airport => airport.code !== form.origin)?.code ?? ''
    committed.value = { ...form }
    await loadFlights(committed.value)
  } catch {
    state.value = 'sample'
  }
})

function returnLeg(search: Search): Leg {
  return {
    ...search, origin: search.destination, destination: search.origin,
    date: search.returnDate, earliestTime: search.returnTime,
  }
}

async function loadFlights(search: Search) {
  try {
    const legs = search.tripType === 'round-trip' ? [search, returnLeg(search)] : [search]
    const rows = await Promise.all(legs.filter(leg => leg.origin && leg.destination).map(leg => {
      const origin = airports.value.find(airport => airport.code === leg.origin)
      return api.request<ApiFlight[]>('/flights', {
        timeout: 4500,
        query: {
          origin: leg.origin,
          destination: leg.destination,
          passengers: leg.passengers,
          // The current server treats date as an Asia/Manila calendar date.
          date: origin?.timezone === 'Asia/Manila' ? leg.date : undefined,
        },
      })
    }))
    if (!rows.every(Array.isArray)) throw new Error('Invalid flight data')
    const unique = new Map(rows.flat().map(row => [row.id, row]))
    flights.value = [...unique.values()].flatMap(row => {
      const origin = airportById.get(row.originId)
      const destination = airportById.get(row.destId)
      const airline = airlineById.get(row.airlineId)
      return origin && destination && airline ? [{ ...row, origin, destination, airline }] : []
    })
    state.value = 'live'
  } catch {
    flights.value = []
    if (state.value === 'live') {
      refreshError.value = 'Could not refresh schedules. Search again to retry.'
    } else {
      state.value = 'sample'
    }
  }
}

function findFlights(search: Leg) {
  const candidates = state.value === 'sample' ? sampleFlights(search) : flights.value
  return candidates.filter(flight => {
    if (flight.origin.code !== search.origin || flight.destination.code !== search.destination ||
      !['SCHEDULED', 'BOARDING'].includes(flight.status.toUpperCase())) return false
    const departure = new Date(flight.departureAt)
    if (+departure < Date.now() || dateAt(departure, flight.origin.timezone) !== search.date) return false
    if (!search.earliestTime) return true
    const localTime = new Intl.DateTimeFormat('en-GB', {
      timeZone: flight.origin.timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).format(departure)
    return localTime >= search.earliestTime
  }).sort((a, b) => sort.value === 'price'
    ? Number(a.basePrice) - Number(b.basePrice)
    : Date.parse(a.departureAt) - Date.parse(b.departureAt))
}

const resultLegs = computed(() => {
  const search = committed.value
  const legs = [{ key: 'outbound', title: 'Outbound flights', search }]
    .map(leg => ({ ...leg, flights: findFlights(leg.search) }))
  if (search.tripType === 'round-trip') {
    const returnSearch = returnLeg(search)
    legs.push({ key: 'return', title: 'Return flights', search: returnSearch, flights: findFlights(returnSearch) })
  }
  return legs
})

function dateLabel(date: string) {
  return new Intl.DateTimeFormat('en-PH', {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(date))
}

async function search() {
  if (pending.value) return
  error.value = ''
  if (!form.origin || !form.destination || form.origin === form.destination) {
    error.value = 'Choose two different airports.'
    return
  }
  if (form.tripType === 'round-trip' && (!form.returnDate || form.returnDate < form.date)) {
    error.value = 'Choose a return date on or after your departure date.'
    return
  }
  const query = { ...form }
  refreshError.value = ''
  searching.value = true
  document.getElementById('flight-results')?.scrollIntoView({ block: 'start' })
  try {
    await loadFlights(query)
    committed.value = query
  } finally {
    searching.value = false
  }
}

function selectFlight(flight: Flight) {
  selected.value = flight
  if (state.value === 'live' && store.user) return continueBooking()
  gate.value?.showModal()
}

function continueBooking() {
  if (state.value !== 'live' || !selected.value) return
  saveSelection()
  return navigateTo(store.user ? bookingPath : { path: '/login', query: { next: bookingPath } })
}

function saveSelection() {
  const flight = selected.value
  if (!flight) return
  store.search = {
    origin: flight.origin.code, destination: flight.destination.code,
    date: dateAt(new Date(flight.departureAt), flight.origin.timezone), passengers: committed.value.passengers,
  }
  store.selectedFlight = flight
  store.passengers = []
  store.selectedSeats = []
}

function signUp() {
  saveSelection()
  return navigateTo({ path: '/register', query: { next: bookingPath } })
}
</script>

<template>
  <div class="flight-home">
    <div class="container masthead">
      <section class="home-hero" aria-labelledby="home-heading">
        <div class="hero-content">
          <p class="eyebrow">Domestic &amp; international flights</p>
          <h1 id="home-heading">Find your<br>next flight.</h1>
          <p>Compare fares and departure times across airlines, wherever you’re headed.</p>
        </div>
      </section>

      <section class="search-panel" aria-labelledby="search-heading">
        <div class="search-head">
          <h2 id="search-heading">Search flights</h2>
        </div>
        <form @submit.prevent="search">
          <label class="trip-type">Trip type
            <select v-model="form.tripType" :disabled="pending">
              <option value="one-way">One way</option>
              <option value="round-trip">Round trip</option>
            </select>
          </label>
          <fieldset class="search-fields" :class="{ 'round-trip': form.tripType === 'round-trip' }" :disabled="pending">
            <label>From
              <select v-model="form.origin" required>
                <option v-for="airport in airports" :key="airport.code" :value="airport.code">{{ airport.city }} ({{ airport.code }})</option>
              </select>
            </label>
            <button type="button" class="swap" aria-label="Swap airports" @click="[form.origin, form.destination] = [form.destination, form.origin]">⇄</button>
            <label>To
              <select v-model="form.destination" required>
                <option v-for="airport in airports" :key="airport.code" :value="airport.code">{{ airport.city }} ({{ airport.code }})</option>
              </select>
            </label>
            <label>Departure
              <input v-model="form.date" type="date" :min="today" required>
            </label>
            <label v-if="form.tripType === 'round-trip'">Return date
              <input v-model="form.returnDate" type="date" :min="form.date || today" required>
            </label>
            <FlightTimeSelect v-model="form.earliestTime" class="outbound-time"
              :label="form.tripType === 'round-trip' ? 'Outbound at or after' : 'Depart at or after'" />
            <FlightTimeSelect v-if="form.tripType === 'round-trip'" v-model="form.returnTime"
              class="return-time" label="Return at or after" />
            <label class="passenger-count">Passengers
              <select v-model.number="form.passengers">
                <option v-for="count in 9" :key="count" :value="count">{{ count }}</option>
              </select>
            </label>
            <button type="submit" class="btn search-button" :aria-busy="searching">
              <AirplaneLoader v-if="searching" /> {{ searching ? 'Searching…' : 'Search flights' }}
            </button>
          </fieldset>
          <p id="time-hint" class="time-hint">Times are local to the departure airport. Choose Any to see all departure times.</p>
          <p v-if="error" class="error" role="alert">{{ error }}</p>
        </form>
      </section>
    </div>

    <section id="flight-results" class="container flight-results" aria-labelledby="results-heading">
      <div class="search-head">
        <div>
          <p class="eyebrow">Compare fares</p>
          <h2 id="results-heading">Available flights</h2>
        </div>
        <label>Sort by
          <select v-model="sort">
            <option value="price">Lowest price</option>
            <option value="time">Earliest departure</option>
          </select>
        </label>
      </div>
      <div v-if="pending" class="panel loading-results">
        <AirplaneLoader :label="searching ? 'Searching flights…' : 'Loading flight schedules…'" />
      </div>
      <div :aria-busy="pending" aria-live="polite">
        <template v-if="!pending">
          <p v-if="refreshError" class="sample-notice">{{ refreshError }}</p>
          <p v-if="state === 'sample'" class="sample-notice"><strong>Sample schedules and fares.</strong> The AirLink API is unavailable. Sample flights are for comparison only.</p>
          <p v-if="committed.tripType === 'round-trip'" class="result-summary">Fares are shown per leg. Select and book each flight separately.</p>
          <section v-for="leg in resultLegs" :key="leg.key" class="flight-leg" :aria-label="leg.title">
            <h3 v-if="committed.tripType === 'round-trip'">{{ leg.title }}</h3>
            <p class="result-summary">{{ leg.search.origin }} to {{ leg.search.destination }} · {{ dateLabel(leg.search.date) }}<template v-if="leg.search.earliestTime"> · From {{ leg.search.earliestTime }} local time</template> · {{ leg.flights.length }} {{ leg.flights.length === 1 ? 'flight' : 'flights' }}</p>
            <FlightCard v-for="flight in leg.flights" :key="flight.id" :flight="flight" @select="selectFlight" />
            <div v-if="!leg.flights.length" class="panel empty">
              <h4>No matching flights</h4>
              <p>Try another route, date, or departure time.</p>
            </div>
          </section>
        </template>
      </div>
    </section>

    <dialog ref="gate" class="booking-gate" aria-labelledby="gate-heading">
      <form method="dialog" class="gate-close"><button class="btn btn-light" aria-label="Close">×</button></form>
      <h2 id="gate-heading">{{ state === 'sample' ? 'Sample flight' : 'Continue with an AirLink account' }}</h2>
      <p>{{ selected?.airline.name }} · {{ selected?.flightNumber }} · {{ selected?.origin.code }} to {{ selected?.destination.code }}</p>
      <p v-if="state === 'sample'">Sample flights can’t be reserved. With the API connected, log in or sign up to continue with a live flight.</p>
      <template v-else>
        <p>Log in or create an account to continue with this flight.</p>
        <div class="gate-actions">
          <button type="button" class="btn search-button" @click="continueBooking">Log in</button>
          <button type="button" class="btn btn-light" @click="signUp">Sign up</button>
        </div>
      </template>
    </dialog>
  </div>
</template>

<style scoped>
.flight-home { font-size: 1rem; }
.masthead { padding-top: 24px; }
.home-hero {
  min-height: 390px;
  overflow: hidden;
  border-radius: 24px;
  color: var(--cloud);
  background: linear-gradient(90deg, #182451 0%, #182451e8 30%, #192b5c38 76%, #192b5c21 100%), url('/images/flight-wing.jpg') center 53% / cover #223761;
}
.hero-content { padding: 52px 48px 96px; }
.hero-content h1 { font-size: clamp(3.1rem, 7vw, 5.4rem); line-height: 1; letter-spacing: -.065em; margin: 16px 0; }
.hero-content p:last-child { max-width: 340px; margin: 0; }
.hero-content .eyebrow { color: var(--cream); }
.eyebrow { display: flex; align-items: center; gap: 9px; margin: 0; font-size: .82rem; }
.eyebrow::before { content: ''; width: 20px; border-top: 2px solid currentColor; }
.search-panel {
  position: relative;
  margin: -56px 24px 0;
  padding: 20px 24px 24px;
  background: var(--cloud);
  border: 1px solid var(--line);
  border-radius: 18px;
  box-shadow: 0 14px 40px #24387919;
}
.search-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 16px; }
.search-head h2 { margin: 0; line-height: 1.2; }
.search-panel h2 { font-size: 1.35rem; }
.trip-type { width: 148px; margin-bottom: 12px; }
.trip-type select { background-color: var(--ivory); }
.flight-leg { margin-block: 16px 26px; }
.flight-leg h3 { margin: 0; }
.flight-leg .result-summary { margin-bottom: 12px; }
.flight-leg h4 { margin: 0; }
.search-fields {
  display: grid;
  grid-template-columns: 1fr 44px 1fr 1fr minmax(176px, 1fr) auto auto;
  align-items: end;
  gap: 10px;
  padding: 0;
  border: 0;
  margin: 0;
  min-width: 0;
}
.search-fields.round-trip { grid-template-columns: 1fr 44px 1fr 1fr 1fr; }
.round-trip .outbound-time { grid-column: 1 / 3; }
.passenger-count { min-width: 92px; }
:deep(.time-parts select) {
  width: 100%; min-width: 0; min-height: 46px; padding: 5px 2px;
  border: 1px solid var(--blue); border-radius: 8px;
  background: var(--cloud); color: var(--ink); font: inherit;
}
:deep(.time-parts select:focus-visible) { outline: 2px solid var(--blue); outline-offset: 2px; }
.time-hint { margin: 8px 0 0; color: #4c5d81; font-size: .875rem; }
label { display: grid; gap: 5px; min-width: 0; font-weight: 600; font-size: .875rem; }
select, input { width: 100%; min-width: 0; min-height: 46px; color: var(--ink); background: var(--cloud); border: 1px solid var(--blue); border-radius: 8px; padding: 8px 10px; }
select { appearance: none; padding-right: 24px; background-image: linear-gradient(45deg, transparent 50%, var(--blue) 50%), linear-gradient(135deg, var(--blue) 50%, transparent 50%); background-position: calc(100% - 15px) 50%, calc(100% - 10px) 50%; background-size: 5px 5px; background-repeat: no-repeat; }
.swap, .search-button { border: 1px solid var(--blue); border-radius: 9px; color: var(--ink); cursor: pointer; min-height: 46px; }
.swap { background: #e8efff; font-size: 1.25rem; }
.search-button { background: var(--peri); white-space: nowrap; }
.search-button:hover, .swap:hover { background: var(--sky); }
:focus-visible { outline: 2px solid var(--blue); outline-offset: 3px; }
.flight-results { padding-top: 46px; scroll-margin-top: 90px; }
.flight-results .search-head { align-items: end; }
.loading-results { min-height: 112px; display: grid; place-items: center; color: var(--blue); font-weight: 600; }
.flight-results h2 { font-size: clamp(1.55rem, 3vw, 2rem); margin-top: 5px; }
.result-summary { margin: 5px 0 0; color: #4c5d81; }
.sample-notice { background: var(--ivory); border-radius: 8px; padding: 10px 14px; font-size: .875rem; }
.booking-gate { color: var(--ink); background: var(--cloud); border: 1px solid var(--sky); border-radius: 18px; width: min(470px, calc(100% - 32px)); padding: 36px 24px 24px; }
.booking-gate::backdrop { background: #121b44aa; }
.gate-close { position: absolute; top: 4px; right: 4px; }
.gate-close button { font-size: 1.2rem; padding: 4px 14px; }
.gate-actions { display: flex; gap: 10px; }
@media (max-width: 1020px) {
  .search-fields, .search-fields.round-trip { grid-template-columns: 1fr 44px 1fr; }
  .round-trip .outbound-time { grid-column: 1; }
  .round-trip .return-time { grid-column: 3; }
  .round-trip label:nth-of-type(4) { grid-column: 3; }
  .round-trip .search-button { grid-column: 3; }
  .passenger-count { grid-column: 1; }
}
@media (max-width: 640px) {
  .masthead { padding-top: 16px; }
  .home-hero { min-height: 315px; background-position: 60% center; }
  .hero-content { padding: 32px 20px 73px; }
  .search-panel { margin: -34px 8px 0; padding: 16px; }
  .search-fields, .search-fields.round-trip { grid-template-columns: minmax(0, 1fr) 40px minmax(0, 1fr); }
  .search-fields label:nth-of-type(4) { grid-column: 3; }
  .outbound-time, .round-trip .outbound-time, .round-trip .return-time,
  .search-button, .round-trip .search-button { grid-column: 1 / -1; }
  .flight-results { padding-top: 30px; }
  .flight-results .search-head { align-items: start; flex-wrap: wrap; }
}
</style>