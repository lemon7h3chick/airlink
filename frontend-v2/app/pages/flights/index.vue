<script setup lang="ts">
import { useAirlinkStore } from "~/stores/airlink";
const route = useRoute(),
  store = useAirlinkStore(),
  api = useAirlinkApi();
const flights = ref<any[]>([]),
  loading = ref(true),
  error = ref(""),
  sampleOnly = ref(false),
  sort = ref("price");
const sample = [
  {
    id: 1,
    flightNumber: "AL101",
    airline: { name: "SkyBridge Air" },
    origin: { code: "MNL", city: "Manila" },
    destination: { code: "CEB", city: "Cebu" },
    departureAt: "2026-12-20T08:00:00+08:00",
    arrivalAt: "2026-12-20T09:30:00+08:00",
    basePrice: 2499,
    status: "scheduled",
  },
  {
    id: 2,
    flightNumber: "IW204",
    airline: { name: "Isla Wings" },
    origin: { code: "MNL", city: "Manila" },
    destination: { code: "CEB", city: "Cebu" },
    departureAt: "2026-12-20T11:15:00+08:00",
    arrivalAt: "2026-12-20T12:45:00+08:00",
    basePrice: 2899,
    status: "scheduled",
  },
  {
    id: 3,
    flightNumber: "AL315",
    airline: { name: "SkyBridge Air" },
    origin: { code: "MNL", city: "Manila" },
    destination: { code: "CEB", city: "Cebu" },
    departureAt: "2026-12-20T15:30:00+08:00",
    arrivalAt: "2026-12-20T17:00:00+08:00",
    basePrice: 2199,
    status: "scheduled",
  },
];
const filtered = computed(() =>
  flights.value
    .filter(
      (f) =>
        (f.origin?.code || f.originCode) ===
          String(route.query.origin || "MNL") &&
        (f.destination?.code || f.destinationCode) ===
          String(route.query.destination || "CEB") &&
        String(f.status || "scheduled").toLowerCase() !== "cancelled",
    )
    .sort((a, b) =>
      sort.value === "price"
        ? Number(a.lowestFare ?? a.basePrice) -
          Number(b.lowestFare ?? b.basePrice)
        : new Date(a.departureAt).getTime() - new Date(b.departureAt).getTime(),
    ),
);
onMounted(async () => {
  store.hydrate();
  if (String(store.user?.role || "").toUpperCase() === "ADMIN")
    return navigateTo("/admin");
  store.search = {
    origin: String(route.query.origin || "MNL"),
    destination: String(route.query.destination || "CEB"),
    date: String(route.query.date || new Date().toISOString().slice(0, 10)),
    passengers: Number(route.query.passengers || 1),
  };
  try {
    const [raw, airports, airlines] = await Promise.all([
      api.request<any[]>("/flights", {
        query: {
          origin: store.search.origin,
          destination: store.search.destination,
          date: store.search.date,
          passengers: store.search.passengers,
        },
      }),
      api.request<any[]>("/airports"),
      api.request<any[]>("/airlines"),
    ]);
    flights.value = raw.map((f: any) => ({
      ...f,
      origin: airports.find((a: any) => a.id === f.originId),
      destination: airports.find((a: any) => a.id === f.destId),
      airline: airlines.find((a: any) => a.id === f.airlineId),
    }));
  } catch {
    const day = String(
      route.query.date || new Date().toISOString().slice(0, 10),
    );
    flights.value = sample.map((f: any, i: number) => ({
      ...f,
      departureAt: `${day}T${["08:00:00", "11:15:00", "15:30:00"][i]}+08:00`,
      arrivalAt: `${day}T${["09:30:00", "12:45:00", "17:00:00"][i]}+08:00`,
    }));
    sampleOnly.value = true;
    error.value = "Demo results are shown because the API is unavailable.";
  } finally {
    loading.value = false;
  }
});
function select(f: any) {
  if (sampleOnly.value) {
    error.value = "Sample flights are for comparison only.";
    return;
  }
  store.selectedFlight = f;
  const keepTravelers = store.preserveTravelersOnFlightChange;
  store.search = {
    origin: f.origin?.code || String(route.query.origin || "MNL"),
    destination:
      f.destination?.code || String(route.query.destination || "CEB"),
    date: String(route.query.date || ""),
    passengers: keepTravelers
      ? store.passengers.length
      : Number(route.query.passengers || 1),
  };
  store.selectedSeats = [];
  if (!keepTravelers) store.passengers = [];
  store.preserveTravelersOnFlightChange = false;
  store.saveBookingDraft();
  if (!store.user) navigateTo("/register?next=/booking/passengers");
  else navigateTo("/booking/passengers");
}
</script>
<template>
  <div class="page-wrap">
    <div class="container">
      <div class="eyebrow">FLIGHT SEARCH</div>
      <h1 class="page-title">
        {{ route.query.origin || "MNL" }}
        <span style="color: var(--blue)">→</span>
        {{ route.query.destination || "CEB" }}
      </h1>
      <p class="muted">
        {{ route.query.date }} · {{ route.query.passengers || 1 }} passenger(s)
      </p>
      <div v-if="error" class="notice">{{ error }}</div>
      <div class="section-head">
        <h2>
          Available flights <span class="muted">({{ filtered.length }})</span>
        </h2>
        <div class="field">
          <label>SORT BY</label
          ><select v-model="sort">
            <option value="price">Lowest price</option>
            <option value="time">Departure time</option>
          </select>
        </div>
      </div>
      <div v-if="loading" class="panel">
        <AirplaneLoader label="Loading flight schedules…" />
      </div>
      <div v-else-if="filtered.length">
        <FlightCard
          v-for="f in filtered"
          :key="f.id"
          :flight="f"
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
