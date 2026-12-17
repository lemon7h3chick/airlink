<script setup lang="ts">
import { useAirlinkStore } from "~/stores/airlink";
import { apiError } from "~/utils/airlinkBookings";
import { matchesSearch } from "~/utils/matchesSearch";

const store = useAirlinkStore();
const api = useAirlinkApi();
const aircraft = ref<any[]>([]);
const airlines = ref<any[]>([]);
const error = ref("");
const loadError = ref("");
const notice = ref("");
const loading = ref(true);
const busy = ref(false);
const search = ref("");
const editingRegistration = ref("");
const form = reactive({
  registration: "",
  model: "",
  seatCapacity: 120,
  cabinLayout: "ECONOMY_ONLY",
  airlineId: 0,
});
const layoutDescriptions: Record<string, string> = {
  ECONOMY_ONLY: "120 Economy seats",
  ECONOMY_BUSINESS: "96 Economy · 24 Business",
  ALL_CLASSES: "90 Economy · 24 Business · 6 First",
};
const filteredAircraft = computed(() =>
  aircraft.value.filter((plane) =>
    matchesSearch(search.value, [
      plane.model,
      plane.registration,
      plane.cabinLayout,
      airlines.value.find((airline) => airline.id === plane.airlineId)?.name,
      airlines.value.find((airline) => airline.id === plane.airlineId)?.code,
    ]),
  ),
);

async function load() {
  loading.value = true;
  loadError.value = "";
  try {
    [aircraft.value, airlines.value] = await Promise.all([
      api.request<any[]>("/aircrafts"),
      api.request<any[]>("/airlines"),
    ]);
    if (!form.airlineId && airlines.value.length)
      form.airlineId = airlines.value[0].id;
  } catch (cause) {
    loadError.value = apiError(cause, "Could not load aircraft records.");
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

function resetForm() {
  editingRegistration.value = "";
  Object.assign(form, {
    registration: "",
    model: "",
    seatCapacity: 120,
    cabinLayout: "ECONOMY_ONLY",
    airlineId: airlines.value[0]?.id ?? 0,
  });
}
function edit(plane: any) {
  editingRegistration.value = plane.registration;
  Object.assign(form, {
    registration: plane.registration,
    model: plane.model,
    seatCapacity: plane.seatCapacity,
    cabinLayout: plane.cabinLayout || "ECONOMY_ONLY",
    airlineId: plane.airlineId,
  });
  notice.value = "";
}
async function save() {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  notice.value = "";
  const body = {
    ...form,
    airlineId: Number(form.airlineId),
    seatCapacity: Number(form.seatCapacity),
  };
  try {
    if (editingRegistration.value) {
      await api.request(
        `/admin/aircrafts/${encodeURIComponent(editingRegistration.value)}`,
        { method: "PATCH", body },
      );
      notice.value = "Aircraft updated.";
    } else {
      await api.request("/admin/aircrafts", { method: "POST", body });
      notice.value = "Aircraft added.";
    }
    resetForm();
    await load();
  } catch (cause: any) {
    error.value = cause?.data?.message || "Could not save this aircraft.";
  } finally {
    busy.value = false;
  }
}
async function remove(plane: any) {
  if (!window.confirm(`Delete aircraft ${plane.registration}?`)) return;
  error.value = "";
  notice.value = "";
  try {
    await api.request(
      `/admin/aircrafts/${encodeURIComponent(plane.registration)}`,
      { method: "DELETE" },
    );
    notice.value = "Aircraft deleted.";
    await load();
  } catch (cause: any) {
    error.value =
      cause?.data?.message ||
      "Aircraft is still assigned to a flight and cannot be deleted.";
  }
}
</script>

<template>
  <div class="container page-wrap">
    <div class="eyebrow">Administration</div>
    <h1 class="page-title">Aircraft &amp; cabin layouts</h1>
    <div class="admin-layout">
      <AdminNav />
      <section class="aircraft-content">
        <p class="muted">
          Each aircraft gets its cabin layout when new flights are created. A
          120-seat plane has 20 rows with a center aisle.
        </p>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <p v-if="loadError" class="error" role="alert">
          {{ loadError }}
          <button type="button" class="btn btn-light" @click="load">
            Retry
          </button>
        </p>
        <p v-if="notice" class="notice" role="status">{{ notice }}</p>

        <form class="panel form-stack aircraft-form" @submit.prevent="save">
          <div>
            <h2>
              {{
                editingRegistration
                  ? `Edit ${editingRegistration}`
                  : "Add aircraft"
              }}
            </h2>
            <p class="muted">
              All demo aircraft use 120 seats, split according to the selected
              cabin layout.
            </p>
          </div>
          <div class="search-grid aircraft-form-grid">
            <label class="field"
              >Registration<input
                v-model.trim="form.registration"
                required
                maxlength="20"
                :readonly="!!editingRegistration"
            /></label>
            <label class="field"
              >Aircraft model<input
                v-model.trim="form.model"
                required
                maxlength="100"
            /></label>
            <label class="field"
              >Airline<select v-model.number="form.airlineId" required>
                <option
                  v-for="airline in airlines"
                  :key="airline.id"
                  :value="airline.id"
                >
                  {{ airline.name }} ({{ airline.code }})
                </option>
              </select></label
            >
            <label class="field"
              >Seat capacity<input
                v-model.number="form.seatCapacity"
                type="number"
                min="120"
                max="120"
                step="6"
                readonly
                required
            /></label>
            <label class="field cabin-choice"
              >Cabin layout<select v-model="form.cabinLayout">
                <option value="ECONOMY_ONLY">Economy only</option>
                <option value="ECONOMY_BUSINESS">Economy + Business</option>
                <option value="ALL_CLASSES">
                  Economy + Business + First
                </option></select
              ><small
                >{{ layoutDescriptions[form.cabinLayout] }} · 120 seats</small
              ></label
            >
          </div>
          <div class="form-actions">
            <button
              type="submit"
              class="btn btn-primary"
              :disabled="busy || loading || !airlines.length"
            >
              {{
                busy
                  ? "Saving…"
                  : editingRegistration
                    ? "Save changes"
                    : "Add aircraft"
              }}</button><button
              v-if="editingRegistration"
              type="button"
              class="btn btn-light"
              @click="resetForm"
            >
              Cancel edit
            </button>
          </div>
        </form>

        <label
          v-if="!loading && !loadError && aircraft.length"
          class="field admin-search"
        >
          Search aircraft
          <input
            v-model="search"
            type="search"
            placeholder="Model, registration, airline, or cabin"
          />
        </label>

        <AirplaneLoader v-if="loading" label="Loading aircraft…" />
        <div v-else-if="!loadError" class="table-wrap aircraft-table">
          <table>
            <thead>
              <tr>
                <th>Aircraft</th>
                <th>Airline</th>
                <th>Capacity</th>
                <th>Cabin layout</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="plane in filteredAircraft" :key="plane.id">
                <td>
                  <strong>{{ plane.model }}</strong><small>{{
                    plane.registration
                  }}</small>
                </td>
                <td>
                  {{
                    airlines.find((item) => item.id === plane.airlineId)
                      ?.name || "—"
                  }}
                </td>
                <td>{{ plane.seatCapacity }} seats</td>
                <td>
                  <span class="layout-pill">{{
                    layoutDescriptions[plane.cabinLayout] ||
                    plane.cabinLayout ||
                    "Economy only"
                  }}</span>
                </td>
                <td class="aircraft-actions">
                  <button
                    type="button"
                    class="btn btn-light"
                    @click="edit(plane)"
                  >
                    Edit</button
                  ><button
                    type="button"
                    class="btn btn-light"
                    @click="remove(plane)"
                  >
                    Delete
                  </button>
                </td>
              </tr>
              <tr v-if="!filteredAircraft.length">
                <td colspan="5" class="empty">
                  {{
                    aircraft.length
                      ? "No aircraft match your search."
                      : "No aircraft records found."
                  }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.aircraft-content {
  min-width: 0;
}
.aircraft-content > .muted {
  margin-top: 0;
}
.aircraft-form {
  margin: 18px 0;
}
.aircraft-form h2 {
  margin: 0;
}
.aircraft-form-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.cabin-choice small {
  color: var(--muted);
  font-weight: 400;
}
.form-actions,
.aircraft-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.aircraft-table td small {
  display: block;
  color: var(--muted);
}
.layout-pill {
  display: inline-flex;
  padding: 5px 9px;
  border-radius: 999px;
  background: var(--cloud);
  color: var(--green);
  font-size: 0.76rem;
}
.aircraft-actions .btn {
  min-height: 36px;
  padding: 7px 10px;
}
@media (max-width: 600px) {
  .aircraft-form-grid {
    grid-template-columns: 1fr;
  }
  .aircraft-actions {
    flex-direction: column;
  }
}
</style>
