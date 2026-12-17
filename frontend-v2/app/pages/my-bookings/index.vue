<script setup lang="ts">
import { useAirlinkStore } from "~/stores/airlink";
import { apiError, fareLabel, type Booking } from "~/utils/airlinkBookings";

const store = useAirlinkStore();
const api = useAirlinkApi();
const bookings = ref<Booking[]>([]);
const loading = ref(true);
const cancelling = ref<number>();
const error = ref("");

onMounted(async () => {
  store.hydrate();
  if (!store.user) return navigateTo("/login");
  if (String(store.user.role).toUpperCase() === "ADMIN")
    return navigateTo("/admin");
  await load();
});

async function load() {
  try {
    bookings.value = await api.request<Booking[]>("/bookings/me");
  } catch (cause) {
    error.value = apiError(cause, "Could not load your trips.");
  } finally {
    loading.value = false;
  }
}

async function cancel(id: number) {
  if (cancelling.value || !window.confirm("Cancel this booking?")) return;
  error.value = "";
  cancelling.value = id;
  try {
    await api.request(`/bookings/${id}/cancel`, { method: "PATCH" });
    await load();
  } catch (cause) {
    error.value = apiError(cause, "Could not cancel this booking.");
  } finally {
    cancelling.value = undefined;
  }
}
</script>

<template>
  <div class="container page-wrap">
    <h1 class="page-title">My trips</h1>
    <AirplaneLoader v-if="loading" label="Loading your trips…" />
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="!loading && !error && !bookings.length">
      You have no bookings yet.
    </p>
    <article v-for="booking in bookings" :key="booking.id" class="panel trip">
      <h2>{{ booking.bookingRef }}</h2>
      <p>
        {{ booking.tickets[0]?.flight.flightNumber }} · {{ booking.status }} ·
        {{ fareLabel(booking.totalAmount) }}
      </p>
      <NuxtLink
        class="btn btn-light"
        :to="{ path: '/booking/confirmation', query: { id: booking.id } }"
        >Details</NuxtLink
      >
      <NuxtLink
        v-if="booking.status === 'PENDING'"
        class="btn btn-primary"
        :to="{ path: '/booking/summary', query: { id: booking.id } }"
        >Continue payment</NuxtLink
      >
      <button
        v-if="booking.status !== 'CANCELLED'"
        type="button"
        class="btn btn-light"
        :disabled="!!cancelling"
        @click="cancel(booking.id)"
      >
        Cancel booking
      </button>
    </article>
  </div>
</template>

<style scoped>
.trip {
  margin-block: 12px;
}
.trip .btn {
  display: inline-block;
  margin-inline-end: 6px;
}
</style>
