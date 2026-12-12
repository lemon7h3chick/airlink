<script setup lang="ts">
import type { FlightSeat } from '~/composables/useFlightSeats'
import { useAirlinkStore } from '~/stores/airlink'

const store = useAirlinkStore()
const inventory = useFlightSeats()
const seats = ref<FlightSeat[]>([])
const loading = ref(true)
const error = ref('')
const partySize = computed(() => store.search.passengers)
const availableCount = computed(() => seats.value.filter(seat => seat.isAvailable).length)
const canContinue = computed(() =>
  !loading.value && !error.value && store.selectedSeats.length === partySize.value,
)

onMounted(() => {
  store.hydrate()
  if (!store.user) return navigateTo('/login?next=/booking/passengers')
  if (!store.selectedFlight) return navigateTo('/')
  if (store.passengers.length !== partySize.value) return navigateTo('/booking/passengers')
  return loadSeats()
})

async function loadSeats() {
  loading.value = true
  error.value = ''

  try {
    seats.value = await inventory.list(store.selectedFlight.id)
    const available = new Set(
      seats.value.filter(seat => seat.isAvailable).map(seat => seat.id),
    )
    store.selectedSeats = store.selectedSeats.filter(seat => available.has(seat.id))
  } catch {
    error.value = 'Could not load seats for this flight. Try again.'
  } finally {
    loading.value = false
  }
}

function isSelected(seat: FlightSeat) {
  return store.selectedSeats.some(selected => selected.id === seat.id)
}

function toggle(seat: FlightSeat) {
  if (!seat.isAvailable) return

  if (isSelected(seat)) {
    store.selectedSeats = store.selectedSeats.filter(selected => selected.id !== seat.id)
  } else if (store.selectedSeats.length < partySize.value) {
    store.selectedSeats = [...store.selectedSeats, seat]
  }
}
</script>

<template>
  <div class="container page-wrap">
    <div class="eyebrow">Your booking</div>
    <h1 class="page-title">Choose your seats</h1>

    <div class="steps">
      <div class="step">Passengers</div>
      <div class="step active" aria-current="step">Seats</div>
      <div class="step">Review &amp; pay</div>
    </div>

    <div class="two-col">
      <section class="panel" aria-labelledby="seat-heading">
        <h2 id="seat-heading">Seats on {{ store.selectedFlight?.flightNumber || 'your flight' }}</h2>
        <p v-if="loading"><AirplaneLoader label="Loading seats…" /></p>

        <template v-else-if="error">
          <p class="error" role="alert">{{ error }}</p>
          <button type="button" class="btn btn-light" @click="loadSeats">Try again</button>
        </template>

        <p v-else-if="!seats.length">No seats are listed for this flight yet.</p>

        <template v-else>
          <p v-if="availableCount < partySize" class="notice">
            There are too few available seats for your group.
          </p>
          <p v-else>Choose one seat per passenger. Seats are held when you create the booking.</p>

          <div class="seat-grid">
            <button
              v-for="seat in seats"
              :key="seat.id"
              type="button"
              class="seat"
              :class="{ selected: isSelected(seat), taken: !seat.isAvailable }"
              :aria-pressed="isSelected(seat)"
              :aria-label="'Seat ' + seat.seatNumber + (seat.isPromo ? ', promo' : '') + (seat.isAvailable ? '' : ', unavailable')"
              :disabled="!seat.isAvailable || (store.selectedSeats.length >= partySize && !isSelected(seat))"
              @click="toggle(seat)"
            >
              {{ seat.seatNumber }}
              <span v-if="!seat.isAvailable" class="seat-detail">Unavailable</span>
              <span v-else-if="seat.isPromo" class="seat-detail">Promo</span>
            </button>
          </div>

          <button type="button" class="btn btn-primary" :disabled="!canContinue" @click="navigateTo('/booking/summary')">
            Continue to review
          </button>
        </template>
      </section>

      <aside class="panel">
        <h3>Selected seats</h3>
        <p aria-live="polite">{{ store.selectedSeats.map(seat => seat.seatNumber).join(', ') || 'No seats selected yet' }}</p>
        <p class="muted">{{ store.selectedSeats.length }} of {{ partySize }} selected</p>
        <NuxtLink to="/booking/passengers" class="btn btn-light">Passenger details</NuxtLink>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.seat-grid { grid-template-columns: repeat(auto-fit, minmax(75px, 1fr)); }
.seat { min-height: 44px; }
.seat-detail { display: block; font-size: .69rem; }
.seat.taken { color: #4c5d81; }
.seat:focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; }
</style>