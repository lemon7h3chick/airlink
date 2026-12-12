<script setup lang="ts">
import { useAirlinkStore } from "~/stores/airlink";

const store = useAirlinkStore();
const api = useAirlinkApi();
const flights = ref<any[]>([]);
const airports = ref<any[]>([]);
const airlines = ref<any[]>([]);
const aircraft = ref<any[]>([]);
const error = ref("");
const notice = ref("");
const show = ref(false);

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

async function load() {
  try {
    [flights.value, airports.value, airlines.value, aircraft.value] =
      await Promise.all([
        api.request<any[]>("/flights"),
        api.request<any[]>("/airports"),
        api.request<any[]>("/airlines"),
        api.request<any[]>("/aircrafts"),
      ]);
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
  } catch (e: any) {
    error.value =
      e?.data?.message || "Could not load records. Check the API connection.";
  }
}

onMounted(() => {
  store.hydrate();
  if (!store.user) return navigateTo("/login");
  if (
    !String(store.user.role || "")
      .toLowerCase()
      .includes("admin")
  )
    return navigateTo("/");
  return load();
});

async function create() {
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
  } catch (e: any) {
    error.value =
      e?.data?.message ||
      "Create failed. Verify the selected IDs and form values.";
  }
}

async function cancelFlight(id: number) {
  if (!window.confirm("Cancel this flight and its active bookings?")) return;
  error.value = "";
  notice.value = "";
  try {
    await api.request(`/admin/flights/${id}`, {
      method: "PATCH",
      body: { status: "CANCELLED" },
    });
    notice.value = "Flight cancelled.";
    await load();
  } catch {
    error.value = "Could not cancel this flight.";
  }
}

async function remove(id: number) {
  if (!confirm("Delete this flight?")) return;

  try {
    await api.request(`/admin/flights/${id}`, { method: "DELETE" });
    await load();
  } catch (e: any) {
    error.value = e?.data?.message || "Delete failed.";
  }
}
</script>

<template>
  <div class="container page-wrap">
    <div class="eyebrow">ADMINISTRATION</div>
    <h1 class="page-title">Manage flights</h1>

    <div class="admin-layout">
      <aside class="panel admin-nav">
        <NuxtLink to="/admin">Overview</NuxtLink>
        <NuxtLink to="/admin/flights">Flights</NuxtLink>
        <NuxtLink to="/admin/airports">Airports</NuxtLink>
        <NuxtLink to="/admin/airlines">Airlines</NuxtLink>
        <NuxtLink to="/admin/aircraft">Aircraft</NuxtLink>
        <NuxtLink to="/admin/bookings">Bookings</NuxtLink>
        <NuxtLink to="/admin/users">Users</NuxtLink>
      </aside>

      <section>
        <div
          style="
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 12px;
          "
        >
          <h2>Flight records</h2>
          <button type="button" class="btn btn-primary" @click="show = !show">
            + Add flight
          </button>
        </div>

        <p v-if="error" class="error">{{ error }}</p>
        <p v-if="notice" class="notice">{{ notice }}</p>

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
              <select v-model.number="form.airlineId">
                <option v-for="x in airlines" :key="x.id" :value="x.id">
                  {{ x.name }}
                </option>
              </select>
            </label>
            <label class="field">
              Aircraft
              <select v-model.number="form.aircraftId">
                <option v-for="x in aircraft" :key="x.id" :value="x.id">
                  {{ x.model }} · {{ x.registration }}
                </option>
              </select>
            </label>
            <label class="field">
              Origin
              <select v-model.number="form.originId">
                <option v-for="x in airports" :key="x.id" :value="x.id">
                  {{ x.city }} ({{ x.code }})
                </option>
              </select>
            </label>
            <label class="field">
              Destination
              <select v-model.number="form.destId">
                <option v-for="x in airports" :key="x.id" :value="x.id">
                  {{ x.city }} ({{ x.code }})
                </option>
              </select>
            </label>
          </div>

          <button type="submit" class="btn btn-primary">Save flight</button>
        </form>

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
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="f in flights" :key="f.id">
                <td>
                  <b>{{ f.flightNumber }}</b> <small>#{{ f.id }}</small>
                </td>
                <td>
                  {{
                    airports.find((item: any) => item.id === f.originId)
                      ?.code || f.originId
                  }}
                  →
                  {{
                    airports.find((item: any) => item.id === f.destId)?.code ||
                    f.destId
                  }}
                </td>
                <td>
                  {{
                    aircraft.find((item: any) => item.id === f.aircraftId)
                      ?.model || "Aircraft"
                  }}<small
                    >{{
                      aircraft.find((item: any) => item.id === f.aircraftId)
                        ?.cabinLayout || "ECONOMY_ONLY"
                    }}
                    ·
                    {{
                      aircraft.find((item: any) => item.id === f.aircraftId)
                        ?.seatCapacity || "—"
                    }}
                    seats</small
                  >
                </td>
                <td>
                  {{
                    new Date(f.departureAt).toLocaleString("en-PH", {
                      timeZone: "Asia/Manila",
                    })
                  }}
                </td>
                <td>₱{{ Number(f.basePrice).toLocaleString() }}</td>
                <td>{{ f.status }}</td>
                <td>
                  <NuxtLink
                    :to="`/admin/flight-seats/${f.id}`"
                    class="btn btn-light"
                  >
                    Manage seats
                  </NuxtLink>
                  <button
                    v-if="String(f.status).toUpperCase() !== 'CANCELLED'"
                    type="button"
                    class="btn btn-light"
                    @click="cancelFlight(f.id)"
                  >
                    Cancel flight
                  </button>
                  <button
                    type="button"
                    class="btn btn-light"
                    @click="remove(f.id)"
                  >
                    Delete
                  </button>
                </td>
              </tr>
              <tr v-if="!flights.length">
                <td colspan="7" class="empty">
                  No flight records returned by API.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  </div>
</template>
