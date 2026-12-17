<script setup lang="ts">
import { useAirlinkStore } from "~/stores/airlink";
import { apiError } from "~/utils/airlinkBookings";
import { filterAdminFlights } from "~/utils/adminFlightFilters";

type FlightStatus =
  "SCHEDULED" | "BOARDING" | "DEPARTED" | "ARRIVED" | "CANCELLED";

const store = useAirlinkStore();
const api = useAirlinkApi();
const flights = ref<any[]>([]);
const airports = ref<any[]>([]);
const airlines = ref<any[]>([]);
const aircraft = ref<any[]>([]);
const error = ref("");
const loadError = ref("");
const notice = ref("");
const loading = ref(true);
const saving = ref(false);
const savingStatus = ref<number>();
const statusDrafts = reactive<Record<number, FlightStatus>>({});
const show = ref(false);
const filters = reactive({
  flightNumber: "",
  originId: "",
  destinationId: "",
  date: "",
  status: "",
});

const form = reactive({
  flightNumber: "",
  departureAt: "",
  arrivalAt: "",
  basePrice: 0,
  airlineId: 1,
  aircraftId: 1,
  originId: 1,
  destId: 2,
});

const filteredFlights = computed(() =>
  filterAdminFlights(flights.value, filters),
);

function nextStatuses(status: FlightStatus): FlightStatus[] {
  const next: Record<FlightStatus, FlightStatus[]> = {
    SCHEDULED: ["SCHEDULED", "BOARDING", "CANCELLED"],
    BOARDING: ["BOARDING", "DEPARTED", "CANCELLED"],
    DEPARTED: ["DEPARTED", "ARRIVED"],
    ARRIVED: ["ARRIVED"],
    CANCELLED: ["CANCELLED"],
  };
  return next[status];
}

function setStatusDraft(id: number, event: Event) {
  statusDrafts[id] = (event.target as HTMLSelectElement).value as FlightStatus;
}

function resetFilters() {
  Object.assign(filters, {
    flightNumber: "",
    originId: "",
    destinationId: "",
    date: "",
    status: "",
  });
}

async function load() {
  loading.value = true;
  loadError.value = "";
  try {
    const [flightRows, airportRows, airlineRows, aircraftRows] =
      await Promise.all([
        api.request<any[]>("/admin/flights"),
        api.request<any[]>("/airports"),
        api.request<any[]>("/airlines"),
        api.request<any[]>("/aircrafts"),
      ]);
    flights.value = flightRows;
    airports.value = airportRows;
    airlines.value = airlineRows;
    aircraft.value = aircraftRows;
    for (const flight of flightRows) delete statusDrafts[flight.id];
    if (airlines.value.length && !form.airlineId)
      form.airlineId = airlines.value[0].id;
    if (aircraft.value.length && !form.aircraftId)
      form.aircraftId = aircraft.value[0].id;
    if (airports.value.length) {
      if (!form.originId) form.originId = airports.value[0].id;
      if (!form.destId)
        form.destId =
          airports.value.find((item: any) => item.id !== form.originId)?.id ??
          airports.value[0].id;
    }
  } catch (cause) {
    loadError.value = apiError(cause, "Could not load flight records.");
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  store.hydrate();
  if (!store.user) return navigateTo("/login");
  if (String(store.user.role || "").toUpperCase() !== "ADMIN")
    return navigateTo("/");
  return load();
});

async function create() {
  if (saving.value) return;
  saving.value = true;
  error.value = "";
  notice.value = "";
  try {
    await api.request("/admin/flights", {
      method: "POST",
      body: {
        ...form,
        basePrice: Number(form.basePrice),
        departureAt: new Date(form.departureAt).toISOString(),
        arrivalAt: new Date(form.arrivalAt).toISOString(),
        airlineId: Number(form.airlineId),
        aircraftId: Number(form.aircraftId),
        originId: Number(form.originId),
        destId: Number(form.destId),
      },
    });
    notice.value = "Flight created.";
    show.value = false;
    await load();
  } catch (cause) {
    error.value = apiError(cause, "Could not create this flight.");
  } finally {
    saving.value = false;
  }
}

async function saveStatus(flight: any) {
  const status = statusDrafts[flight.id] ?? flight.status;
  if (status === flight.status || savingStatus.value) return;
  if (
    status === "CANCELLED" &&
    !window.confirm("Cancel this flight and its active bookings?")
  ) {
    delete statusDrafts[flight.id];
    return;
  }

  savingStatus.value = flight.id;
  error.value = "";
  notice.value = "";
  try {
    await api.request(`/admin/flights/${flight.id}`, {
      method: "PATCH",
      body: { status },
    });
    notice.value = `Flight ${flight.flightNumber} status updated.`;
    delete statusDrafts[flight.id];
    await load();
  } catch (cause) {
    statusDrafts[flight.id] = flight.status;
    error.value = apiError(cause, "Could not update flight status.");
  } finally {
    savingStatus.value = undefined;
  }
}

async function remove(flight: any) {
  if (!window.confirm(`Delete flight ${flight.flightNumber}?`)) return;
  error.value = "";
  notice.value = "";
  try {
    await api.request(`/admin/flights/${flight.id}`, { method: "DELETE" });
    notice.value = "Flight deleted.";
    await load();
  } catch (cause) {
    error.value = apiError(cause, "Could not delete this flight.");
  }
}
</script>

<template>
  <div class="container page-wrap">
    <div class="eyebrow">ADMINISTRATION</div>
    <h1 class="page-title">Manage flights</h1>

    <div class="admin-layout">
      <AdminNav />
      <section>
        <div class="section-head">
          <h2>Flight records</h2>
          <button type="button" class="btn btn-primary" @click="show = !show">
            {{ show ? "Close form" : "+ Add flight" }}
          </button>
        </div>

        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <p v-if="loadError" class="error" role="alert">
          {{ loadError }}
          <button type="button" class="btn btn-light" @click="load">
            Retry
          </button>
        </p>
        <p v-if="notice" class="notice" role="status">{{ notice }}</p>

        <form v-if="show" class="panel form-stack" @submit.prevent="create">
          <div class="search-grid" style="grid-template-columns: 1fr 1fr">
            <label class="field">
              Flight number
              <input v-model="form.flightNumber" required />
            </label>
            <label class="field">
              Base price (PHP)
              <input
                v-model.number="form.basePrice"
                type="number"
                min="1"
                required
              />
            </label>
            <label class="field">
              Departure
              <input
                v-model="form.departureAt"
                type="datetime-local"
                required
              />
            </label>
            <label class="field">
              Arrival
              <input v-model="form.arrivalAt" type="datetime-local" required />
            </label>
            <label class="field">
              Airline
              <select v-model.number="form.airlineId" required>
                <option v-for="x in airlines" :key="x.id" :value="x.id">
                  {{ x.name }}
                </option>
              </select>
            </label>
            <label class="field">
              Aircraft
              <select v-model.number="form.aircraftId" required>
                <option v-for="x in aircraft" :key="x.id" :value="x.id">
                  {{ x.model }} · {{ x.registration }}
                </option>
              </select>
            </label>
            <label class="field">
              Origin
              <select v-model.number="form.originId" required>
                <option v-for="x in airports" :key="x.id" :value="x.id">
                  {{ x.city }} ({{ x.code }})
                </option>
              </select>
            </label>
            <label class="field">
              Destination
              <select v-model.number="form.destId" required>
                <option v-for="x in airports" :key="x.id" :value="x.id">
                  {{ x.city }} ({{ x.code }})
                </option>
              </select>
            </label>
          </div>
          <button
            type="submit"
            class="btn btn-primary"
            :disabled="saving || loading"
          >
            {{ saving ? "Saving…" : "Save flight" }}
          </button>
        </form>

        <AirplaneLoader v-if="loading" label="Loading flights…" />
        <div v-else-if="!loadError && !flights.length" class="panel empty">
          No flight records found.
        </div>
        <template v-else-if="!loadError">
          <div class="panel flight-filters">
            <label class="field">
              Flight number
              <input v-model.trim="filters.flightNumber" type="search" />
            </label>
            <label class="field">
              Origin
              <select v-model="filters.originId">
                <option value="">All origins</option>
                <option
                  v-for="airport in airports"
                  :key="airport.id"
                  :value="String(airport.id)"
                >
                  {{ airport.city }} ({{ airport.code }})
                </option>
              </select>
            </label>
            <label class="field">
              Destination
              <select v-model="filters.destinationId">
                <option value="">All destinations</option>
                <option
                  v-for="airport in airports"
                  :key="airport.id"
                  :value="String(airport.id)"
                >
                  {{ airport.city }} ({{ airport.code }})
                </option>
              </select>
            </label>
            <label class="field">
              Departure date
              <input v-model="filters.date" type="date" />
            </label>
            <label class="field">
              Status
              <select v-model="filters.status">
                <option value="">All statuses</option>
                <option value="SCHEDULED">Scheduled</option>
                <option value="BOARDING">Boarding</option>
                <option value="DEPARTED">Departed</option>
                <option value="ARRIVED">Arrived</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </label>
            <button type="button" class="btn btn-light" @click="resetFilters">
              Clear filters
            </button>
          </div>

          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Flight</th>
                  <th>Route</th>
                  <th>Aircraft / cabin</th>
                  <th>Departure</th>
                  <th>Base fare</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="flight in filteredFlights" :key="flight.id">
                  <td>
                    <b>{{ flight.flightNumber }}</b>
                    <small>#{{ flight.id }}</small>
                  </td>
                  <td>
                    {{
                      airports.find((item) => item.id === flight.originId)
                        ?.code || flight.originId
                    }}
                    →
                    {{
                      airports.find((item) => item.id === flight.destId)
                        ?.code || flight.destId
                    }}
                  </td>
                  <td>
                    {{
                      aircraft.find((item) => item.id === flight.aircraftId)
                        ?.model || "Aircraft"
                    }}
                    <small>
                      {{
                        aircraft.find((item) => item.id === flight.aircraftId)
                          ?.cabinLayout || "ECONOMY_ONLY"
                      }}
                      ·
                      {{
                        aircraft.find((item) => item.id === flight.aircraftId)
                          ?.seatCapacity || "—"
                      }}
                      seats
                    </small>
                  </td>
                  <td>
                    {{
                      new Date(flight.departureAt).toLocaleString("en-PH", {
                        timeZone: "Asia/Manila",
                      })
                    }}
                  </td>
                  <td>₱{{ Number(flight.basePrice).toLocaleString() }}</td>
                  <td>
                    <select
                      :value="statusDrafts[flight.id] ?? flight.status"
                      :disabled="
                        loading ||
                        savingStatus === flight.id ||
                        flight.status === 'ARRIVED' ||
                        flight.status === 'CANCELLED'
                      "
                      :aria-label="`Status for flight ${flight.flightNumber}`"
                      @change="setStatusDraft(flight.id, $event)"
                    >
                      <option
                        v-for="status in nextStatuses(flight.status)"
                        :key="status"
                        :value="status"
                      >
                        {{ status }}
                      </option>
                    </select>
                  </td>
                  <td class="row-actions">
                    <NuxtLink
                      :to="`/admin/flight-seats/${flight.id}`"
                      class="btn btn-light"
                    >
                      Manage seats
                    </NuxtLink>
                    <button
                      type="button"
                      class="btn btn-light"
                      :disabled="
                        statusDrafts[flight.id] === undefined ||
                        statusDrafts[flight.id] === flight.status ||
                        savingStatus !== undefined
                      "
                      @click="saveStatus(flight)"
                    >
                      {{
                        savingStatus === flight.id ? "Saving…" : "Save status"
                      }}
                    </button>
                    <button
                      type="button"
                      class="btn btn-light"
                      @click="remove(flight)"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
                <tr v-if="!filteredFlights.length">
                  <td colspan="7" class="empty">
                    No flights match these filters.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </section>
    </div>
  </div>
</template>

<style scoped>
.section-head,
.row-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.flight-filters {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  align-items: end;
  gap: 12px;
  margin-block: 16px;
}
.row-actions {
  justify-content: flex-start;
}
</style>
