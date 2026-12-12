<script setup lang="ts">
import { useAirlinkStore } from "~/stores/airlink";
import { apiError, fareLabel } from "~/utils/airlinkBookings";

type Dashboard = {
  users: number;
  flights: number;
  bookings: number;
  pendingBookings: number;
  confirmedBookings: number;
  paidAmount: number | string;
};

const store = useAirlinkStore();
const api = useAirlinkApi();
const dashboard = ref<Dashboard>();
const error = ref("");

onMounted(async () => {
  store.hydrate();
  if (!store.user) return navigateTo("/login");
  if (String(store.user.role).toUpperCase() !== "ADMIN") return navigateTo("/");
  try {
    dashboard.value = await api.request<Dashboard>("/admin/dashboard");
  } catch (cause) {
    error.value = apiError(cause, "Could not load the dashboard.");
  }
});
</script>

<template>
  <div class="container page-wrap">
    <h1 class="page-title">Admin dashboard</h1>
    <div class="admin-layout">
      <AdminNav />
      <section class="panel">
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <div v-else-if="dashboard" class="stats">
          <div class="stat">
            <strong>{{ dashboard.users }}</strong> Users
          </div>
          <div class="stat">
            <strong>{{ dashboard.flights }}</strong> Flights
          </div>
          <div class="stat">
            <strong>{{ dashboard.bookings }}</strong> Bookings
          </div>
          <div class="stat">
            <strong>{{ dashboard.pendingBookings }}</strong> Pending
          </div>
          <div class="stat">
            <strong>{{ dashboard.confirmedBookings }}</strong> Confirmed
          </div>
          <div class="stat">
            <strong>{{ fareLabel(dashboard.paidAmount) }}</strong> Payments
            recorded
          </div>
        </div>
        <AirplaneLoader v-else label="Loading dashboard…" />
      </section>
    </div>
  </div>
</template>
