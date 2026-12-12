<script setup lang="ts">
import { useAirlinkStore } from "~/stores/airlink";
import { apiError, fareLabel, type Booking } from "~/utils/airlinkBookings";

const store = useAirlinkStore();
const api = useAirlinkApi();
const bookings = ref<Booking[]>([]);
const status = ref("");
const loading = ref(true);
const error = ref("");
const cancelling = ref(false);

onMounted(() => {
  store.hydrate();
  if (!store.user) return navigateTo("/login");
  if (String(store.user.role).toUpperCase() !== "ADMIN") return navigateTo("/");
  return load();
});

async function load() {
  loading.value = true;
  error.value = "";
  try {
    bookings.value = await api.request<Booking[]>("/admin/bookings", {
      query: status.value ? { status: status.value } : {},
    });
  } catch (cause) {
    error.value = apiError(cause, "Could not load bookings.");
  } finally {
    loading.value = false;
  }
}

async function cancel(booking: Booking) {
  if (
    cancelling.value ||
    !window.confirm(`Cancel booking ${booking.bookingRef}?`)
  )
    return;
  cancelling.value = true;
  error.value = "";
  try {
    await api.request(`/admin/bookings/${booking.id}/cancel`, {
      method: "PATCH",
    });
    await load();
  } catch (cause) {
    error.value = apiError(cause, "Could not cancel the booking.");
  } finally {
    cancelling.value = false;
  }
}
</script>

<template>
  <div class="container page-wrap">
    <h1 class="page-title">Manage bookings</h1>
    <div class="admin-layout">
      <AdminNav />
      <section class="panel">
        <label class="field">
          Status
          <select
            v-model="status"
            :disabled="loading || cancelling"
            @change="load"
          >
            <option value="">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </label>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <p v-if="loading"><AirplaneLoader label="Loading bookings…" /></p>
        <p v-else-if="!bookings.length && !error">
          No bookings match this status.
        </p>
        <div v-else-if="bookings.length" class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Booking</th>
                <th>Customer</th>
                <th>Status</th>
                <th>Total</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="booking in bookings" :key="booking.id">
                <th scope="row">{{ booking.bookingRef }}</th>
                <td>{{ booking.user?.fullName }}</td>
                <td>{{ booking.status }}</td>
                <td>{{ fareLabel(booking.totalAmount) }}</td>
                <td>
                  <button
                    v-if="booking.status !== 'CANCELLED'"
                    type="button"
                    class="btn btn-light"
                    :disabled="cancelling"
                    @click="cancel(booking)"
                  >
                    Cancel booking
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  </div>
</template>
