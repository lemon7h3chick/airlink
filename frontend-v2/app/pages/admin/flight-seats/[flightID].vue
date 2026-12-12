<script setup lang="ts">
import type { FlightSeat } from "~/composables/useFlightSeats";
import { useAirlinkStore } from "~/stores/airlink";

definePageMeta({ key: (route) => route.path });

const route = useRoute();
const store = useAirlinkStore();
const api = useAirlinkApi();
const inventory = useFlightSeats();
const flightId = Number(route.params.flightID);
const seats = ref<FlightSeat[]>([]);
const loading = ref(true);
const saving = ref(false);
const loadError = ref("");
const saveError = ref("");
const editingId = ref<number>();
const form = reactive({
  seatNumber: "",
  travelClass: "ECONOMY" as FlightSeat["travelClass"],
  isAvailable: true,
  isPromo: false,
});

onMounted(() => {
  store.hydrate();
  if (!store.user || String(store.user.role).toUpperCase() !== "ADMIN")
    return navigateTo("/login");
  if (!Number.isSafeInteger(flightId) || flightId < 1)
    return navigateTo("/admin/flights");
  return loadSeats();
});

async function loadSeats() {
  loading.value = true;
  loadError.value = "";

  try {
    seats.value = await inventory.list(flightId);
  } catch {
    loadError.value = "Could not load this flight’s seats.";
  } finally {
    loading.value = false;
  }
}

function edit(seat?: FlightSeat) {
  editingId.value = seat?.id;
  form.seatNumber = seat?.seatNumber ?? "";
  form.travelClass = seat?.travelClass ?? "ECONOMY";
  form.isAvailable = seat?.isAvailable ?? true;
  form.isPromo = seat?.isPromo ?? false;
  saveError.value = "";
}

async function save() {
  const seatNumber = form.seatNumber.trim();
  if (!seatNumber) {
    saveError.value = "Enter a seat number.";
    return;
  }

  const body = { ...form, seatNumber };
  const id = editingId.value;
  await mutate(() =>
    id
      ? api.request(`/admin/flight-seats/${id}`, { method: "PATCH", body })
      : api.request("/admin/flight-seats", {
          method: "POST",
          body: { ...body, flightId },
        }),
  );
}

async function remove(seat: FlightSeat) {
  if (!window.confirm(`Delete seat ${seat.seatNumber} from this flight?`))
    return;
  await mutate(() =>
    api.request(`/admin/flight-seats/${seat.id}`, { method: "DELETE" }),
  );
}

async function mutate(request: () => Promise<unknown>) {
  if (saving.value || loading.value || loadError.value) return;
  saving.value = true;
  saveError.value = "";

  try {
    await request();
    edit();
    await loadSeats();
  } catch (error) {
    const message = (error as { data?: { message?: unknown } }).data?.message;
    saveError.value =
      typeof message === "string"
        ? message
        : "Could not save the seat change. Try again.";
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="container page-wrap">
    <NuxtLink to="/admin/flights" class="btn btn-light">All flights</NuxtLink>
    <h1 class="page-title">Manage seats for flight {{ flightId }}</h1>

    <section class="panel">
      <AirplaneLoader v-if="loading" label="Loading seats…" />

      <template v-else-if="loadError">
        <p class="error" role="alert">{{ loadError }}</p>
        <button type="button" class="btn btn-light" @click="loadSeats">
          Try again
        </button>
      </template>

      <template v-else>
        <form class="form-stack" @submit.prevent="save">
          <h2>{{ editingId ? "Edit seat" : "Add seat" }}</h2>
          <fieldset class="seat-form" :disabled="saving">
            <label class="field">
              Seat number
              <input v-model="form.seatNumber" required maxlength="4" />
            </label>
            <label class="field"
              >Travel class<select v-model="form.travelClass">
                <option value="ECONOMY">Economy</option>
                <option value="BUSINESS">Business</option>
                <option value="FIRST">First</option>
              </select></label
            >
            <label
              ><input v-model="form.isAvailable" type="checkbox" />
              Available</label
            >
            <label
              ><input v-model="form.isPromo" type="checkbox" /> Promo
              seat</label
            >
            <div>
              <button class="btn btn-primary" type="submit">
                {{ editingId ? "Save seat" : "Add seat" }}
              </button>
              <button
                v-if="editingId"
                class="btn btn-light"
                type="button"
                @click="edit()"
              >
                Cancel edit
              </button>
            </div>
          </fieldset>
        </form>

        <AirplaneLoader v-if="saving" label="Saving seat changes…" />
        <p v-if="saveError" class="error" role="alert">{{ saveError }}</p>
        <p v-if="!seats.length">No seats are listed for this flight yet.</p>

        <div v-else class="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Seat</th>
                <th scope="col">Cabin</th>
                <th scope="col">Fare</th>
                <th scope="col">Availability</th>
                <th scope="col">Fare type</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="seat in seats" :key="seat.id">
                <th scope="row">{{ seat.seatNumber }}</th>
                <td>{{ seat.travelClass }}</td>
                <td>
                  {{
                    new Intl.NumberFormat("en-PH", {
                      style: "currency",
                      currency: "PHP",
                    }).format(seat.fare)
                  }}
                </td>
                <td>{{ seat.isAvailable ? "Available" : "Unavailable" }}</td>
                <td>{{ seat.isPromo ? "Promo" : "Standard" }}</td>
                <td>
                  <button
                    type="button"
                    class="btn btn-light"
                    :disabled="saving"
                    @click="edit(seat)"
                  >
                    Edit {{ seat.seatNumber }}
                  </button>
                  <button
                    type="button"
                    class="btn btn-light"
                    :disabled="saving"
                    @click="remove(seat)"
                  >
                    Delete {{ seat.seatNumber }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.seat-form {
  display: grid;
  gap: 12px;
  padding: 0;
  border: 0;
  margin: 0 0 20px;
  min-inline-size: 0;
}
.seat-form .field {
  max-width: 220px;
}
.seat-form input[type="checkbox"] {
  margin-inline-end: 6px;
}
</style>
