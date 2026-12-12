<script setup lang="ts">
import { useAirlinkStore } from '~/stores/airlink'

const store = useAirlinkStore()
const inventory = useFlightSeats()
const busy = ref(false)
const error = ref('')
const fare = computed(() => Number(store.selectedFlight?.basePrice ?? 0))
const total = computed(() => fare.value * store.search.passengers)

onMounted(() => {
  store.hydrate()
  if (!store.user) return navigateTo('/login?next=/booking/passengers')
  if (!store.selectedFlight) return navigateTo('/')
  if (store.selectedSeats.length !== store.search.passengers) {
    return navigateTo('/booking/seats')
  }
})

async function pay() {
  if (busy.value || !store.user || !store.selectedFlight) return
  if (store.selectedSeats.length !== store.search.passengers) return

  busy.value = true
  error.value = ''

  const flight = store.selectedFlight
  const selected = [...store.selectedSeats]

  try {
    const seats = await inventory.list(flight.id)
    const available = new Set(
      seats.filter(seat => seat.isAvailable).map(seat => seat.seatNumber),
    )

    if (selected.some(number => !available.has(number))) {
      error.value = 'A selected seat is no longer available. Choose your seats again.'
      return
    }

    const reference = 'AL' + Math.random().toString(36).slice(2, 8).toUpperCase()
    store.addBooking({
      reference,
      flight,
      passengers: store.passengers,
      seats: selected,
      total: total.value,
      status: 'confirmed',
      createdAt: new Date().toISOString(),
    })

    await navigateTo({ path: '/booking/confirmation', query: { ref: reference } })
  } catch {
    error.value = 'Could not verify your seats. Try again.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="container page-wrap">
    <div class="eyebrow">FINAL STEP</div>
    <h1 class="page-title">Review and payment</h1>

    <div class="steps">
      <div class="step">1 · Passengers</div>
      <div class="step">2 · Seats</div>
      <div class="step active" aria-current="step">3 · Review &amp; pay</div>
    </div>

    <div class="two-col">
      <section class="panel">
        <h2>Trip details</h2>
        <h3>
          {{ store.selectedFlight?.origin?.city || 'Manila' }}
          →
          {{ store.selectedFlight?.destination?.city || 'Cebu' }}
        </h3>
        <p class="muted">{{ store.selectedFlight?.flightNumber }} · {{ store.search.date }}</p>

        <h3>Passengers</h3>
        <p v-for="(passenger, index) in store.passengers" :key="index">
          {{ passenger.firstName }} {{ passenger.lastName }}
        </p>

        <h3>Seats</h3>
        <p>{{ store.selectedSeats.join(', ') }}</p>
        <NuxtLink to="/booking/seats" class="btn btn-light">Change seats</NuxtLink>
        <div class="notice">Demo booking only. Seats are not reserved and no payment is collected.</div>
      </section>

      <aside class="panel">
        <h2>Price summary</h2>
        <p class="muted">{{ store.search.passengers }} passenger(s) × ₱{{ fare.toLocaleString() }}</p>
        <hr style="border: 0; border-top: 1px solid var(--line)">
        <div style="display: flex; justify-content: space-between">
          <b>Total</b>
          <strong style="font-size: 25px">₱{{ total.toLocaleString() }}</strong>
        </div>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <button
          type="button"
          class="btn btn-primary"
          style="width: 100%; margin-top: 20px"
          :disabled="busy"
          :aria-busy="busy"
          @click="pay"
        >
          <AirplaneLoader v-if="busy" />
          {{ busy ? 'Checking seat availability…' : 'Confirm demo payment' }}
        </button>
      </aside>
    </div>
  </div>
</template>