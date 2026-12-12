<script setup lang="ts">
import { useAirlinkStore } from "~/stores/airlink";
import { apiError } from "~/utils/airlinkBookings";

const api = useAirlinkApi();
const store = useAirlinkStore();
const route = useRoute();
const next =
  route.query.next === "/booking/passengers" ? "/booking/passengers" : "/";
const form = reactive({ email: "", password: "" });
const busy = ref(false);
const error = ref("");

onMounted(() => store.hydrate());

async function submit() {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    const result = await api.request<any>("/auth/login", {
      method: "POST",
      body: form,
    });
    const payload = JSON.parse(
      atob(
        result.accessToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"),
      ),
    );
    store.setSession(result.accessToken, {
      ...result.user,
      role: result.user?.role ?? payload.role,
    });
    await navigateTo(next);
  } catch (cause) {
    error.value = apiError(
      cause,
      "Unable to log in. Check your details and API connection.",
    );
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="container">
    <section class="auth-card">
      <div class="eyebrow">Welcome back</div>
      <h1>Log in to AirLink</h1>
      <p class="muted">Access your trips and continue planning your journey.</p>
      <form class="form-stack" @submit.prevent="submit">
        <label class="field"
          >Email address<input
            v-model.trim="form.email"
            type="email"
            required
            autocomplete="email"
            placeholder="you@example.com"
        /></label>
        <label class="field"
          >Password<input
            v-model="form.password"
            type="password"
            required
            autocomplete="current-password"
            placeholder="Enter your password"
        /></label>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <button class="btn btn-primary" :disabled="busy" :aria-busy="busy">
          <AirplaneLoader v-if="busy" /> {{ busy ? "Signing in…" : "Log in" }}
        </button>
      </form>
      <p class="auth-switch muted">
        New to AirLink?
        <NuxtLink
          :to="{
            path: '/register',
            query: { next: next === '/' ? undefined : next },
          }"
          >Create an account</NuxtLink
        >
      </p>
    </section>
  </div>
</template>
