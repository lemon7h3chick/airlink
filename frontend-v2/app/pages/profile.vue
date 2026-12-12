<script setup lang="ts">
import { useAirlinkStore } from "~/stores/airlink";
import { apiError } from "~/utils/airlinkBookings";

type Profile = {
  id: number;
  fullName: string;
  phone: string;
  email: string;
  role: string;
};

const store = useAirlinkStore();
const api = useAirlinkApi();
const profile = ref<Profile>();
const form = reactive({ fullName: "", phone: "" });
const loading = ref(true);
const saving = ref(false);
const error = ref("");
const notice = ref("");

onMounted(async () => {
  store.hydrate();
  if (!store.user) return navigateTo("/login");
  try {
    updateForm(await api.request<Profile>("/users/me"));
  } catch (cause) {
    error.value = apiError(cause, "Could not load your profile.");
  } finally {
    loading.value = false;
  }
});

function updateForm(next: Profile) {
  profile.value = next;
  form.fullName = next.fullName;
  form.phone = next.phone;
}

async function save() {
  if (saving.value) return;
  error.value = "";
  notice.value = "";
  saving.value = true;
  try {
    const updated = await api.request<Profile>("/users/me", {
      method: "PATCH",
      body: form,
    });
    updateForm(updated);
    store.setSession(store.token, { ...store.user, ...updated });
    notice.value = "Profile saved.";
  } catch (cause) {
    error.value = apiError(cause, "Could not save your profile.");
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="container page-wrap">
    <h1 class="page-title">My profile</h1>
    <AirplaneLoader v-if="loading" label="Loading profile…" />
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="notice" class="notice" role="status">{{ notice }}</p>
    <form v-if="profile" class="panel form-stack" @submit.prevent="save">
      <label class="field"
        >Email address <input :value="profile.email" type="email" readonly
      /></label>
      <label class="field"
        >Full name <input v-model.trim="form.fullName" maxlength="100" required
      /></label>
      <label class="field"
        >Phone
        <input v-model.trim="form.phone" type="tel" maxlength="20" required
      /></label>
      <button type="submit" class="btn btn-primary" :disabled="saving">
        <AirplaneLoader v-if="saving" />
        {{ saving ? "Saving…" : "Save profile" }}
      </button>
    </form>
  </div>
</template>
