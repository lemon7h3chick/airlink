<script setup lang="ts">
import { useAirlinkStore } from "~/stores/airlink";
import { apiError } from "~/utils/airlinkBookings";
import { matchesSearch } from "~/utils/matchesSearch";

const store = useAirlinkStore();
const api = useAirlinkApi();
const airports = ref<any[]>([]);
const error = ref("");
const loadError = ref("");
const notice = ref("");
const loading = ref(true);
const busy = ref(false);
const search = ref("");
const editingCode = ref("");
const form = reactive({ code: "", city: "", name: "" });
const filteredAirports = computed(() =>
  airports.value.filter((airport) =>
    matchesSearch(search.value, [airport.city, airport.name, airport.code]),
  ),
);

async function load() {
  loading.value = true;
  loadError.value = "";
  try {
    airports.value = await api.request<any[]>("/airports");
  } catch (cause) {
    loadError.value = apiError(cause, "Could not load airport records.");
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
  editingCode.value = "";
  Object.assign(form, { code: "", city: "", name: "" });
}
function edit(airport: any) {
  editingCode.value = airport.code;
  Object.assign(form, {
    code: airport.code,
    city: airport.city,
    name: airport.name,
  });
}
async function save() {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  notice.value = "";
  const body = { ...form, code: form.code.trim().toUpperCase() };
  try {
    if (editingCode.value) {
      await api.request(
        `/admin/airports/${encodeURIComponent(editingCode.value)}`,
        { method: "PATCH", body },
      );
      notice.value = "Airport updated.";
    } else {
      await api.request("/admin/airports", { method: "POST", body });
      notice.value = "Airport added.";
    }
    resetForm();
    await load();
  } catch (cause: any) {
    error.value = cause?.data?.message || "Could not save this airport.";
  } finally {
    busy.value = false;
  }
}
async function remove(airport: any) {
  if (!window.confirm(`Delete ${airport.city} (${airport.code})?`)) return;
  try {
    await api.request(`/admin/airports/${encodeURIComponent(airport.code)}`, {
      method: "DELETE",
    });
    notice.value = "Airport deleted.";
    error.value = "";
    await load();
  } catch (cause: any) {
    error.value =
      cause?.data?.message || "This airport is still used by flight schedules.";
  }
}
</script>

<template>
  <div class="container page-wrap">
    <div class="eyebrow">Administration</div>
    <h1 class="page-title">Airports</h1>
    <div class="admin-layout">
      <AdminNav />
      <section class="admin-content">
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <p v-if="loadError" class="error" role="alert">
          {{ loadError }}
          <button type="button" class="btn btn-light" @click="load">
            Retry
          </button>
        </p>
        <p v-if="notice" class="notice" role="status">{{ notice }}</p>
        <form class="panel form-stack admin-form" @submit.prevent="save">
          <div>
            <h2>{{ editingCode ? `Edit ${editingCode}` : "Add airport" }}</h2>
            <p class="muted">
              Use the three-letter airport code shown in search results.
            </p>
          </div>
          <div class="search-grid admin-form-grid">
            <label class="field"
              >Airport code<input
                v-model.trim="form.code"
                required
                maxlength="3"
                minlength="3"
                :readonly="!!editingCode"
            /></label>
            <label class="field"
              >City<input v-model.trim="form.city" required maxlength="100"
            /></label>
            <label class="field admin-full"
              >Airport name<input
                v-model.trim="form.name"
                required
                maxlength="150"
            /></label>
          </div>
          <div class="form-actions">
            <button class="btn btn-primary" :disabled="busy">
              {{
                busy ? "Saving…" : editingCode ? "Save changes" : "Add airport"
              }}</button><button
              v-if="editingCode"
              type="button"
              class="btn btn-light"
              @click="resetForm"
            >
              Cancel
            </button>
          </div>
        </form>
        <label
          v-if="!loading && !loadError && airports.length"
          class="field admin-search"
        >
          Search airports
          <input
            v-model="search"
            type="search"
            placeholder="City, name, or code"
          />
        </label>
        <AirplaneLoader v-if="loading" label="Loading airports…" />
        <div v-else-if="!loadError" class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>City</th>
                <th>Airport</th>
                <th>Code</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="airport in filteredAirports" :key="airport.id">
                <td>{{ airport.city }}</td>
                <td>{{ airport.name }}</td>
                <td>
                  <span class="code-pill">{{ airport.code }}</span>
                </td>
                <td class="row-actions">
                  <button class="btn btn-light" @click="edit(airport)">
                    Edit</button
                  ><button class="btn btn-light" @click="remove(airport)">
                    Delete
                  </button>
                </td>
              </tr>
              <tr v-if="!filteredAirports.length">
                <td colspan="4" class="empty">
                  {{
                    airports.length
                      ? "No airports match your search."
                      : "No airport records found."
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
.admin-content {
  min-width: 0;
}
.admin-form {
  margin-bottom: 18px;
}
.admin-form h2 {
  margin: 0;
}
.admin-form-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.admin-full {
  grid-column: 1/-1;
}
.form-actions,
.row-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.row-actions .btn {
  min-height: 36px;
  padding: 7px 10px;
}
.code-pill {
  display: inline-block;
  padding: 5px 9px;
  border-radius: 999px;
  background: var(--cloud);
  color: var(--green);
  font-weight: 700;
  font-size: 0.78rem;
}
@media (max-width: 600px) {
  .admin-form-grid {
    grid-template-columns: 1fr;
  }
  .admin-full {
    grid-column: auto;
  }
}
</style>
