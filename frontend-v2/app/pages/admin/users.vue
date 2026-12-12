<script setup lang="ts">
import { useAirlinkStore } from "~/stores/airlink";
import { apiError } from "~/utils/airlinkBookings";

type UserRecord = {
  id: number;
  fullName: string;
  email: string;
  role: "ADMIN" | "PASSENGER";
  status: "ACTIVE" | "DISABLED";
};

const store = useAirlinkStore();
const api = useAirlinkApi();
const users = ref<UserRecord[]>([]);
const loading = ref(true);
const saving = ref<number>();
const error = ref("");
const notice = ref("");

onMounted(async () => {
  store.hydrate();
  if (!store.user) return navigateTo("/login");
  if (String(store.user.role).toUpperCase() !== "ADMIN") return navigateTo("/");
  try {
    users.value = await api.request<UserRecord[]>("/admin/users");
  } catch (cause) {
    error.value = apiError(cause, "Could not load users.");
  } finally {
    loading.value = false;
  }
});

async function save(user: UserRecord) {
  if (saving.value) return;
  error.value = "";
  notice.value = "";
  saving.value = user.id;
  try {
    const result = await api.request<UserRecord>(`/admin/users/${user.id}`, {
      method: "PATCH",
      body: { role: user.role, status: user.status },
    });
    users.value = users.value.map((record) =>
      record.id === result.id ? result : record,
    );
    notice.value = `${result.fullName} updated.`;
  } catch (cause) {
    error.value = apiError(cause, "Could not update this user.");
  } finally {
    saving.value = undefined;
  }
}
</script>

<template>
  <div class="container page-wrap">
    <h1 class="page-title">Manage users</h1>
    <div class="admin-layout">
      <AdminNav />
      <section class="panel">
        <AirplaneLoader v-if="loading" label="Loading users…" />
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <p v-if="notice" class="notice" role="status">{{ notice }}</p>
        <p v-if="!loading && !error && !users.length">
          No users are available.
        </p>
        <div v-if="users.length" class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="user in users" :key="user.id">
                <th scope="row">{{ user.fullName }}<br />{{ user.email }}</th>
                <td>
                  <select
                    v-model="user.role"
                    :aria-label="'Role for ' + user.email"
                    :disabled="!!saving || user.id === store.user?.id"
                  >
                    <option value="PASSENGER">Passenger</option>
                    <option value="ADMIN">Admin</option>
                  </select>
                </td>
                <td>
                  <select
                    v-model="user.status"
                    :aria-label="'Status for ' + user.email"
                    :disabled="!!saving || user.id === store.user?.id"
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="DISABLED">Disabled</option>
                  </select>
                </td>
                <td>
                  <button
                    type="button"
                    class="btn btn-light"
                    :disabled="!!saving || user.id === store.user?.id"
                    @click="save(user)"
                  >
                    Save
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
