<script setup lang="ts">
import { useAirlinkStore } from "~/stores/airlink";
import { needsSeat, passengerAge } from "~/utils/passengerAge";
import {
  apiError,
  fareLabel,
  type Booking,
  type PaymentMethod,
} from "~/utils/airlinkBookings";

definePageMeta({ key: (route) => route.fullPath });
const store = useAirlinkStore();
const api = useAirlinkApi();
const route = useRoute();
const bookingId =
  typeof route.query.id === "string" ? Number(route.query.id) : 0;
const booking = ref<Booking>();
function passengerAgeInYears(value: string) {
  return passengerAge(value) ?? 0;
}
const loading = ref(true);
const busy = ref(false);
const error = ref("");
const uncertain = ref(false);
const method = ref<PaymentMethod>("CARD");
const total = computed(
  () =>
    booking.value?.totalAmount ??
    store.selectedSeats.reduce((sum, seat) => sum + Number(seat.fare), 0),
);
const hasDraft = computed(
  () =>
    store.selectedFlight &&
    store.passengers.length === store.search.passengers &&
    store.passengers.every(
      (passenger) => !needsSeat(passenger) || Boolean(passenger.seatId),
    ),
);

onMounted(async () => {
  store.hydrate();
  if (!store.user) return navigateTo("/login?next=/booking/passengers");
  if (String(store.user.role).toUpperCase() === "ADMIN")
    return navigateTo("/admin");
  if (bookingId) {
    await loadBooking();
  } else if (!hasDraft.value) {
    return navigateTo(store.selectedFlight ? "/booking/seats" : "/");
  }
  loading.value = false;
});

async function loadBooking() {
  try {
    booking.value = await api.request<Booking>(`/bookings/${bookingId}`);
    if (booking.value.status === "CONFIRMED") {
      await navigateTo(
        { path: "/booking/confirmation", query: { id: bookingId } },
        { replace: true },
      );
    }
  } catch (cause) {
    error.value = apiError(
      cause,
      "Could not load this booking. Open My trips to try again.",
    );
  }
}

async function reserve() {
  if (!hasDraft.value || busy.value || uncertain.value) return;
  busy.value = true;
  error.value = "";
  try {
    const passengers = store.passengers.map((passenger) => ({
      firstName: passenger.firstName.trim(),
      lastName: passenger.lastName.trim(),
      dateOfBirth: passenger.dateOfBirth,
      ...(passenger.idType
        ? { idType: passenger.idType, idNumber: passenger.idNumber.trim() }
        : {}),
      ...(passenger.seatId ? { seatId: passenger.seatId } : {}),
      ...(passengerAgeInYears(passenger.dateOfBirth) < 12
        ? {
            guardianPassengerNumber:
              store.passengers.findIndex(
                (traveler) => traveler.draftKey === passenger.guardianKey,
              ) + 1,
          }
        : {}),
      ...(passengerAgeInYears(passenger.dateOfBirth) < 2
        ? { isLapInfant: Boolean(passenger.isLapInfant) }
        : {}),
    }));
    const created = await api.request<Booking>("/bookings", {
      method: "POST",
      body: { flightId: store.selectedFlight.id, passengers },
    });
    store.clearBookingDraft();
    await navigateTo(
      { path: "/booking/summary", query: { id: created.id } },
      { replace: true },
    );
  } catch (cause) {
    const status = (cause as { status?: number } | null)?.status;
    uncertain.value = !status || status >= 500;
    error.value = apiError(
      cause,
      uncertain.value
        ? "Could not confirm whether the booking was created. Check My trips before trying again."
        : "Could not hold these seats. Go back to seat selection and try again.",
    );
  } finally {
    busy.value = false;
  }
}

async function pay() {
  if (busy.value || booking.value?.status !== "PENDING") return;
  busy.value = true;
  error.value = "";
  try {
    await api.request("/payments", {
      method: "POST",
      body: { bookingId, method: method.value },
    });
    await navigateTo({
      path: "/booking/confirmation",
      query: { id: bookingId },
    });
  } catch (cause) {
    error.value = apiError(
      cause,
      "Could not complete the payment. Check the booking status and try again.",
    );
    await loadBooking();
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="container page-wrap">
    <div class="eyebrow">Your booking</div>
    <h1 class="page-title">Review and payment</h1>
    <div v-if="loading" class="panel">
      <AirplaneLoader label="Loading booking…" />
    </div>
    <template v-else>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <div v-if="booking || (hasDraft && !bookingId)" class="two-col">
        <section class="panel">
          <h2>
            {{ booking ? "Booking " + booking.bookingRef : "Trip details" }}
          </h2>
          <template v-if="booking">
            <p>
              {{ booking.status }} ·
              {{ booking.tickets[0]?.flight.flightNumber }}
            </p>
            <p v-for="ticket in booking.tickets" :key="ticket.id">
              {{ ticket.passenger.firstName }} {{ ticket.passenger.lastName }} ·
              <template v-if="ticket.isLapInfant">
                Lap infant on
                {{ ticket.passenger.guardianPassenger?.firstName }}
                {{ ticket.passenger.guardianPassenger?.lastName }}’s lap ·
                {{ fareLabel(ticket.fare ?? 0) }}
              </template>
              <template v-else>
                <template v-if="ticket.passenger.guardianPassenger">
                  With {{ ticket.passenger.guardianPassenger.firstName }} ·
                </template>
                Seat {{ ticket.seatNumber || "—" }}
                <template v-if="ticket.travelClass">
                  · {{ ticket.travelClass.toLowerCase() }}
                </template>
                <template v-if="ticket.fare !== undefined">
                  · {{ fareLabel(ticket.fare) }}
                </template>
              </template>
            </p>
          </template>
          <template v-else>
            <p>
              {{ store.selectedFlight?.flightNumber }} · {{ store.search.date }}
            </p>
            <p v-for="(passenger, index) in store.passengers" :key="index">
              {{ passenger.firstName }} {{ passenger.lastName }} ·
              <template
                v-if="
                  passengerAgeInYears(passenger.dateOfBirth) < 2 &&
                  passenger.isLapInfant
                "
              >
                Lap infant on
                {{
                  store.passengers[
                    store.passengers.findIndex(
                      (traveler) => traveler.draftKey === passenger.guardianKey,
                    )
                  ]?.firstName
                }}’s lap ·
                {{ fareLabel(0) }}
              </template>
              <template v-else>
                <template
                  v-if="passengerAgeInYears(passenger.dateOfBirth) < 12"
                >
                  With
                  {{
                    store.passengers[
                      store.passengers.findIndex(
                        (traveler) =>
                          traveler.draftKey === passenger.guardianKey,
                      )
                    ]?.firstName
                  }}
                  ·
                </template>
                Seat
                {{
                  store.selectedSeats.find(
                    (seat) => seat.id === passenger.seatId,
                  )?.seatNumber
                }}
                ·
                {{
                  store.selectedSeats
                    .find((seat) => seat.id === passenger.seatId)
                    ?.travelClass.toLowerCase()
                }}
                ·
                {{
                  fareLabel(
                    store.selectedSeats.find(
                      (seat) => seat.id === passenger.seatId,
                    )?.fare ?? 0,
                  )
                }}
              </template>
            </p>
            <NuxtLink v-if="!busy" to="/booking/seats" class="btn btn-light"
              >Change seats</NuxtLink
            >
          </template>
        </section>
        <aside class="panel">
          <h2>Total</h2>
          <p>{{ fareLabel(total) }}</p>
          <p v-if="!booking" class="muted">
            Calculated from each selected seat’s cabin and promo status.
          </p>
          <template v-if="booking?.status === 'PENDING'">
            <p v-if="booking.expiresAt">
              Seat hold expires
              {{ new Date(booking.expiresAt).toLocaleString() }}.
            </p>
            <p class="muted">
              The app records the payment. No card or bank details are
              collected.
            </p>
            <label class="field">
              Payment method
              <select v-model="method" :disabled="busy">
                <option value="CARD">Card</option>
                <option value="EWALLET">E-wallet</option>
                <option value="BANK">Bank transfer</option>
              </select>
            </label>
            <button
              type="button"
              class="btn btn-primary checkout-action"
              :disabled="busy"
              @click="pay"
            >
              Record payment
            </button>
          </template>
          <button
            v-else-if="!booking"
            type="button"
            class="btn btn-primary checkout-action"
            :disabled="busy || uncertain"
            @click="reserve"
          >
            Hold seats and continue
          </button>
          <AirplaneLoader v-if="busy" label="Updating booking…" />
        </aside>
      </div>
      <p><NuxtLink to="/my-bookings">My trips</NuxtLink></p>
    </template>
  </div>
</template>

<style scoped>
.checkout-action {
  margin-block: 16px;
}
</style>
