<script setup lang="ts">
import { useAirlinkStore } from "~/stores/airlink";
import { apiError } from "~/utils/airlinkBookings";
import { matchesSearch } from "~/utils/matchesSearch";

const store = useAirlinkStore();
const api = useAirlinkApi();
const airlines = ref<any[]>([]);
const error = ref("");
const loadError = ref("");
const notice = ref("");
const loading = ref(true);
const busy = ref(false);
const search = ref("");
const editingCode = ref("");
const form = reactive({ code: "", name: "", logoUrl: "" });
const filteredAirlines = computed(() =>
  airlines.value.filter((airline) =>
    matchesSearch(search.value, [airline.name, airline.code]),
  ),
);

async function load() {
  loading.value = true;
  loadError.value = "";
  try {
    airlines.value = await api.request<any[]>("/airlines");
  } catch (cause) {
    loadError.value = apiError(cause, "Could not load airline records.");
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
  Object.assign(form, { code: "", name: "", logoUrl: "" });
}
function edit(airline: any) {
  editingCode.value = airline.code;
  Object.assign(form, {
    code: airline.code,
    name: airline.name,
    logoUrl: airline.logoUrl || "",
  });
}
async function save() {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  notice.value = "";
  const body = {
    ...form,
    code: form.code.trim().toUpperCase(),
    logoUrl: form.logoUrl.trim() || undefined,
  };
  try {
    if (editingCode.value) {
      await api.request(
        `/admin/airlines/${encodeURIComponent(editingCode.value)}`,
        { method: "PATCH", body },
      );
      notice.value = "Airline updated.";
    } else {
      await api.request("/admin/airlines", { method: "POST", body });
      notice.value = "Airline added.";
    }
    resetForm();
    await load();
  } catch (cause: any) {
    error.value = cause?.data?.message || "Could not save this airline.";
  } finally {
    busy.value = false;
  }
}
async function remove(airline: any) {
  if (!window.confirm(`Delete ${airline.name}?`)) return;
  try {
    await api.request(`/admin/airlines/${encodeURIComponent(airline.code)}`, {
      method: "DELETE",
    });
    notice.value = "Airline deleted.";
    error.value = "";
    await load();
  } catch (cause: any) {
    error.value =
      cause?.data?.message ||
      "This airline is still assigned to aircraft or flights.";
  }
}
</script>

<template>
  <div class="container page-wrap">
    <div class="eyebrow">Administration</div>
    <h1 class="page-title">Airlines</h1>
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
            <h2>{{ editingCode ? `Edit ${editingCode}` : "Add airline" }}</h2>
            <p class="muted">
              Airlines are used by aircraft and flight schedules.
            </p>
          </div>
          <div class="search-grid admin-form-grid">
            <label class="field"
              >Code<input
                v-model.trim="form.code"
                required
                maxlength="3"
                :readonly="!!editingCode"
            /></label>
            <label class="field"
              >Airline name<input
                v-model.trim="form.name"
                required
                maxlength="100"
            /></label>
            <label class="field admin-full"
              >Logo URL <span class="muted">Optional</span
              ><input
                v-model.trim="form.logoUrl"
                type="url"
                maxlength="255"
                placeholder="https://…"
            /></label>
          </div>
          <div class="form-actions">
            <button class="btn btn-primary" :disabled="busy">
              {{
                busy ? "Saving…" : editingCode ? "Save changes" : "Add airline"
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
          v-if="!loading && !loadError && airlines.length"
          class="field admin-search"
        >
          Search airlines
          <input v-model="search" type="search" placeholder="Name or code" />
        </label>
        <AirplaneLoader v-if="loading" label="Loading airlines…" />
        <div v-else-if="!loadError" class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Airline</th>
                <th>Code</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="airline in filteredAirlines" :key="airline.id">
                <td>{{ airline.name }}</td>
                <td>
                  <span class="code-pill">{{ airline.code }}</span>
                </td>
                <td class="row-actions">
                  <button class="btn btn-light" @click="edit(airline)">
                    Edit</button
                  ><button class="btn btn-light" @click="remove(airline)">
                    Delete
                  </button>
                </td>
              </tr>
              <tr v-if="!filteredAirlines.length">
                <td colspan="3" class="empty">
                  {{
                    airlines.length
                      ? "No airlines match your search."
                      : "No airline records found."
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
  background: var(--mist);
  color: var(--ink);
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
