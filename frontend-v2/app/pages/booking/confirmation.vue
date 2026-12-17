<script setup lang="ts">
import { useAirlinkStore } from "~/stores/airlink";
import { apiError, fareLabel, type Booking } from "~/utils/airlinkBookings";

const store = useAirlinkStore();
const route = useRoute();
const api = useAirlinkApi();
const booking = ref<Booking>();
const loading = ref(true);
const error = ref("");

onMounted(async () => {
  store.hydrate();
  if (!store.user) return navigateTo("/login");
  if (String(store.user.role).toUpperCase() === "ADMIN")
    return navigateTo("/admin");
  const id = typeof route.query.id === "string" ? Number(route.query.id) : 0;
  if (!Number.isSafeInteger(id) || id < 1) return navigateTo("/my-bookings");
  try {
    booking.value = await api.request<Booking>(`/bookings/${id}`);
  } catch (cause) {
    error.value = apiError(cause, "Could not load your booking.");
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="container page-wrap">
    <h1 class="page-title">
      {{
        booking?.status === "CONFIRMED"
          ? "Booking confirmed"
          : "Booking details"
      }}
    </h1>
    <AirplaneLoader v-if="loading" label="Loading booking…" />
    <p v-else-if="error" class="error" role="alert">{{ error }}</p>
    <section v-else-if="booking" class="panel">
      <h2>{{ booking.bookingRef }}</h2>
      <p>{{ booking.status }} · {{ fareLabel(booking.totalAmount) }}</p>
      <p v-if="booking.payment">
        Payment {{ booking.payment.status.toLowerCase() }}.
      </p>
      <template v-if="booking.tickets[0]">
        <h3>Flight details</h3>
        <p>
          {{ booking.tickets[0].flight.flightNumber }} ·
          {{ booking.tickets[0].flight.airline.name }}
        </p>
        <p>
          {{ booking.tickets[0].flight.origin.city }}
          ({{ booking.tickets[0].flight.origin.code }}) →
          {{ booking.tickets[0].flight.destination.city }}
          ({{ booking.tickets[0].flight.destination.code }})
        </p>
        <p>Flight status: {{ booking.tickets[0].flight.status }}</p>
        <p>
          Departs
          {{
            new Date(booking.tickets[0].flight.departureAt).toLocaleString(
              "en-PH",
              { timeZone: "Asia/Manila" },
            )
          }}
          · Arrives
          {{
            new Date(booking.tickets[0].flight.arrivalAt).toLocaleString(
              "en-PH",
              { timeZone: "Asia/Manila" },
            )
          }}
        </p>
      </template>
      <h3>Tickets</h3>
      <ul>
        <li v-for="ticket in booking.tickets" :key="ticket.id">
          Ticket #{{ ticket.id }} · {{ ticket.passenger.firstName }}
          {{ ticket.passenger.lastName }} · {{ ticket.flight.flightNumber }} ·
          <template v-if="ticket.isLapInfant">Lap infant · no seat</template>
          <template v-else>
            <template v-if="ticket.passenger.guardianPassenger"
              >With {{ ticket.passenger.guardianPassenger.firstName }} ·
            </template>
            {{ ticket.travelClass }} · Seat {{ ticket.seatNumber || "—" }}
          </template>
          · {{ fareLabel(ticket.fare || 0) }}
        </li>
      </ul>
    </section>
    <p class="booking-actions">
      <NuxtLink to="/my-bookings" class="btn btn-light">View my trips</NuxtLink>
    </p>
  </div>
</template>

<style scoped>
.booking-actions {
  margin-top: 24px;
}
</style>
