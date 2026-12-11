<script setup lang="ts">
import { useAirlinkStore } from '~/stores/airlink'

const store = useAirlinkStore()
const inventory = useFlightSeats()
const busy = ref(false)
const error = ref('')
const total = computed(() => Number(store.selectedFlight?.basePrice ?? 0) * store.search.passengers)

onMounted(() => {
  store.hydrate()
  if (!store.user) return navigateTo('/login?next=/booking/passengers')
  if (!store.selectedFlight) return navigateTo('/')
  if (store.selectedSeats.length !== store.search.passengers) return navigateTo('/booking/seats')
})

async function pay() {
  if (busy.value || !store.user || !store.selectedFlight || store.selectedSeats.length !== store.search.passengers) return

  busy.value = true
  error.value = ''
  const flight = store.selectedFlight
  const selected = [...store.selectedSeats]

  try {
    const seats = await inventory.list(flight.id)
    const available = new Set(seats.filter(seat => seat.isAvailable).map(seat => seat.seatNumber))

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