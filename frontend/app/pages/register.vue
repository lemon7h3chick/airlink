<script setup lang="ts">
import { apiError } from '~/utils/airlinkBookings'

const api = useAirlinkApi()
const route = useRoute()
const next = route.query.next === '/booking/passengers' ? '/booking/passengers' : undefined
const form = reactive({ fullName: '', email: '', phone: '+63', password: '' })
const busy = ref(false)
const error = ref('')
const success = ref(false)
let redirectTimer: ReturnType<typeof setTimeout> | undefined

onBeforeUnmount(() => clearTimeout(redirectTimer))

function phoneCharacters(value: string) {
  const leadingPlus = value.trimStart().startsWith('+') ? '+' : ''
  return leadingPlus + value.replace(/[^0-9]/g, '')
}

function restrictPhone(event: Event) {
  const input = event.target as HTMLInputElement
  const entered = input.value
  const caret = input.selectionStart ?? entered.length
  const phone = phoneCharacters(entered)

  if (entered !== phone) {
    input.value = phone
    const nextCaret = phoneCharacters(entered.slice(0, caret)).length
    input.setSelectionRange(nextCaret, nextCaret)
  }
  form.phone = phone
}

async function submit() {
  if (busy.value || success.value) return
  busy.value = true
  error.value = ''

  try {
    await api.request('/auth/register', { method: 'POST', body: form })
    success.value = true
    redirectTimer = setTimeout(() => navigateTo({ path: '/login', query: { next } }), 900)
  } catch (cause) {
    error.value = apiError(cause, 'Could not create an account. Check your details and try again.')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="container">
    <section class="auth-card">
      <div class="eyebrow">Join the journey</div>
      <h1>Create your account</h1>
      <p class="muted">Sign up as a passenger and start planning your trips.</p>

      <p v-if="success" class="notice" role="status">Account created. You can now log in.</p>
      <form v-else class="form-stack" @submit.prevent="submit">
        <label class="field">
          Full name
          <input v-model.trim="form.fullName" required autocomplete="name" placeholder="Your full name">
        </label>
        <label class="field">
          Email address
          <input v-model.trim="form.email" type="email" required autocomplete="email" placeholder="you@example.com">
        </label>
        <label class="field">
          <span id="registration-phone-label">Phone number</span>
          <input
            :value="form.phone"
            type="tel"
            inputmode="tel"
            autocomplete="tel"
            maxlength="20"
            pattern="\+?[0-9]+"
            required
            aria-labelledby="registration-phone-label"
            aria-describedby="registration-phone-hint"
            @input="restrictPhone"
          >
          <small id="registration-phone-hint" class="muted">Use a Philippine number, such as +639171234567.</small>
        </label>
        <label class="field">
          Password
          <input v-model="form.password" type="password" minlength="8" required autocomplete="new-password">
          <small class="muted">Use uppercase, lowercase, number and symbol.</small>
        </label>

        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <button type="submit" class="btn btn-primary" :disabled="busy" :aria-busy="busy">
          <AirplaneLoader v-if="busy" /> {{ busy ? 'Creating account…' : 'Create account' }}
        </button>
      </form>
      <p class="register-login muted">
        <span v-if="!success">Already registered? </span>
        <NuxtLink :to="{ path: '/login', query: { next } }">Log in</NuxtLink>
      </p>
    </section>
  </div>
</template>

<style scoped>
.register-login { text-align: center; margin-top: 22px; }
.register-login a { color: var(--blue); font-weight: 700; }
</style>