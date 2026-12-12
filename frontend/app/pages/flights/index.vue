<script setup lang="ts">
import { useAirlinkStore } from '~/stores/airlink'

const route = useRoute()
const store = useAirlinkStore()
const api = useAirlinkApi()

const flights = ref<any[]>([])
const loading = ref(true)
const error = ref('')
const sampleOnly = ref(false)
const sort = ref('price')

const origin = computed(() => String(route.query.origin || 'MNL'))
const destination = computed(() => String(route.query.destination || 'CEB'))
const date = computed(() => String(route.query.date || new Date().toISOString().slice(0, 10)))
const passengers = computed(() => Number(route.query.passengers || 1))

const samples = [
  { id: 1, flightNumber: 'AL101', airline: 'SkyBridge Air', depart: '08:00', arrive: '09:30', basePrice: 2499 },
  { id: 2, flightNumber: 'IW204', airline: 'Isla Wings', depart: '11:15', arrive: '12:45', basePrice: 2899 },
  { id: 3, flightNumber: 'AL315', airline: 'SkyBridge Air', depart: '15:30', arrive: '17:00', basePrice: 2199 },
]

const filtered = computed(() => flights.value
  .filter(flight =>
    (flight.origin?.code || flight.originCode) === origin.value &&
    (flight.destination?.code || flight.destinationCode) === destination.value &&
    String(flight.status || 'scheduled').toLowerCase() !== 'cancelled',
  )
  .sort((a, b) => sort.value === 'price'
    ? Number(a.basePrice) - Number(b.basePrice)
    : Date.parse(a.departureAt) - Date.parse(b.departureAt),
  ),
)

onMounted(async () => {
  store.hydrate()
  store.search = {
    origin: origin.value,
    destination: destination.value,
    date: date.value,
    passengers: passengers.value,
  }

  try {
    const [rows, airports, airlines] = await Promise.all([
      api.request<any[]>('/flights'),
      api.request<any[]>('/airports'),
      api.request<any[]>('/airlines'),
    ])

    flights.value = rows.map(flight => ({
      ...flight,
      origin: airports.find(airport => airport.id === flight.originId),
      destination: airports.find(airport => airport.id === flight.destId),
      airline: airlines.find(airline => airline.id === flight.airlineId),
    }))
  } catch {
    const day = date.value
    flights.value = samples.map(sample => ({
      id: sample.id,
      flightNumber: sample.flightNumber,
      airline: { name: sample.airline },
      origin: { code: 'MNL', city: 'Manila' },
      destination: { code: 'CEB', city: 'Cebu' },
      departureAt: `${day}T${sample.depart}:00+08:00`,
      arrivalAt: `${day}T${sample.arrive}:00+08:00`,
      basePrice: sample.basePrice,
      status: 'scheduled',
    }))

    sampleOnly.value = true
    error.value = 'Demo results are shown because the API is unavailable.'
  } finally {
    loading.value = false
  }
})

function select(flight: any) {
  if (sampleOnly.value) {
    error.value = 'Sample flights are for comparison only.'
    return
  }

  store.selectedFlight = flight
  store.selectedSeats = []
  store.passengers = []

  return navigateTo(store.user ? '/booking/passengers' : '/login?next=/booking/passengers')
}
</script>

<template>
  <div class="page-wrap">
    <div class="container">
      <div class="eyebrow">FLIGHT SEARCH</div>
      <h1 class="page-title">
        {{ origin }} <span style="color: var(--blue)">→</span> {{ destination }}
      </h1>
      <p class="muted">{{ date }} · {{ passengers }} passenger(s)</p>
      <div v-if="error" class="notice" role="status">{{ error }}</div>

      <div class="section-head">
        <h2>Available flights <span class="muted">({{ filtered.length }})</span></h2>
        <label class="field">
          Sort by
          <select v-model="sort">
            <option value="price">Lowest price</option>
            <option value="time">Departure time</option>
          </select>
        </label>
      </div>

      <div v-if="loading" class="panel">
        <AirplaneLoader label="Loading flight schedules…" />
      </div>
      <div v-else-if="filtered.length">
        <FlightCard
          v-for="flight in filtered"
          :key="flight.id"
          :flight="flight"
          @select="select"
        />
      </div>
      <div v-else class="panel empty">
        <h3>No flights found</h3>
        <p>Try another date or route.</p>
        <NuxtLink to="/" class="btn btn-primary">Change search</NuxtLink>
      </div>
    </div>
  </div>
</template>