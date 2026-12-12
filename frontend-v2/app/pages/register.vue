<script setup lang="ts">
import { useAirlinkStore } from "~/stores/airlink";
import { apiError } from "~/utils/airlinkBookings";

const api = useAirlinkApi();
const store = useAirlinkStore();
const route = useRoute();
const next =
  route.query.next === "/booking/passengers" ? "/booking/passengers" : "/";
const form = reactive({ fullName: "", email: "", phone: "", password: "" });
const busy = ref(false);
const error = ref("");
const success = ref(false);
onMounted(() => store.hydrate());
let redirectTimer: ReturnType<typeof setTimeout> | undefined;

onBeforeUnmount(() => clearTimeout(redirectTimer));

function normalizePhoneEntry(event: Event) {
  const input = event.target as HTMLInputElement;
  let digits = input.value.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("63")) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  form.phone = digits;
  input.value = digits;
}

async function submit() {
  if (busy.value || success.value) return;
  busy.value = true;
  error.value = "";

  try {
    const result = await api.request<any>("/auth/register", {
      method: "POST",
      body: { ...form, phone: `+63${form.phone}` },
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
    store.saveBookingDraft();
    success.value = true;
    redirectTimer = setTimeout(() => navigateTo(next), 700);
  } catch (cause) {
    error.value = apiError(
      cause,
      "Could not create an account. Check your details and try again.",
    );
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="container">
    <section class="auth-card">
      <div class="eyebrow">Join the journey</div>
      <h1>Create your account</h1>
      <p class="muted">Sign up as a passenger and start planning your trips.</p>

      <p v-if="success" class="notice" role="status">
        Account created. Taking you back to your booking…
      </p>
      <form v-else class="form-stack" @submit.prevent="submit">
        <label class="field">
          Full name
          <input
            v-model.trim="form.fullName"
            required
            autocomplete="name"
            placeholder="Your full name"
          />
        </label>
        <label class="field">
          Email address
          <input
            v-model.trim="form.email"
            type="email"
            required
            autocomplete="email"
            placeholder="you@example.com"
          />
        </label>
        <label class="field">
          <span id="registration-phone-label">Phone number</span>
          <span class="phone-input">
            <span class="phone-prefix" aria-hidden="true">+63</span>
            <input
              v-model="form.phone"
              type="tel"
              inputmode="numeric"
              autocomplete="tel-national"
              minlength="10"
              pattern="[0-9]{10}"
              placeholder="917 123 4567"
              required
              aria-label="Philippine mobile number after +63"
              aria-describedby="registration-phone-hint"
              @input="normalizePhoneEntry"
            />
          </span>
          <small id="registration-phone-hint" class="muted"
            >Enter the 10 digits after +63, for example 9171234567.</small
          >
        </label>
        <label class="field">
          Password
          <input
            v-model="form.password"
            type="password"
            minlength="8"
            required
            autocomplete="new-password"
          />
          <small class="muted"
            >Use uppercase, lowercase, number and symbol.</small
          >
        </label>

        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <button
          type="submit"
          class="btn btn-primary"
          :disabled="busy"
          :aria-busy="busy"
        >
          <AirplaneLoader v-if="busy" />
          {{ busy ? "Creating account…" : "Create account" }}
        </button>
      </form>
      <p class="register-login muted">
        <span v-if="!success">Already registered? </span>
        <NuxtLink
          :to="{
            path: '/login',
            query: { next: next === '/' ? undefined : next },
          }"
          >Log in</NuxtLink
        >
      </p>
    </section>
  </div>
</template>

<style scoped>
.register-login {
  text-align: center;
  margin-top: 22px;
}
.register-login a {
  color: var(--blue);
  font-weight: 700;
}
.phone-input {
  display: flex;
  min-height: 45px;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--white);
}
.phone-input:focus-within {
  outline: 3px solid rgb(141 168 255 / 28%);
  border-color: var(--blue);
}
.phone-prefix {
  display: grid;
  place-items: center;
  min-width: 58px;
  padding: 0 12px;
  border-right: 1px solid var(--line);
  background: var(--mist);
  color: var(--ink);
  font-weight: 700;
}
.phone-input input {
  flex: 1;
  min-height: 43px;
  border: 0;
  border-radius: 0;
  background: transparent;
}
.phone-input input:focus {
  outline: 0;
}
</style>
