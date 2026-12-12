<script setup lang="ts">
import { useAirlinkStore } from "~/stores/airlink";

type Passenger = {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  idType: string;
  idNumber: string;
};

const store = useAirlinkStore();
const passengers = ref<Passenger[]>([]);
const error = ref("");
const ready = ref(false);

onMounted(() => {
  store.hydrate();
  if (!store.user) return navigateTo("/login?next=/booking/passengers");
  if (!store.selectedFlight) return navigateTo("/");
  passengers.value = Array.from(
    { length: store.search.passengers },
    (_, index) => ({
      firstName: "",
      lastName: "",
      dateOfBirth: "",
      idType: "",
      idNumber: "",
      ...store.passengers[index],
    }),
  );
  ready.value = true;
});

function next() {
  error.value = "";
  if (
    passengers.value.some((p) => !p.firstName || !p.lastName || !p.dateOfBirth)
  ) {
    error.value = "Enter a name and birth date for every passenger.";
    return;
  }
  if (passengers.value.some((p) => Boolean(p.idType) !== Boolean(p.idNumber))) {
    error.value = "Enter both the ID type and ID number, or leave both blank.";
    return;
  }
  store.passengers = passengers.value;
  return navigateTo("/booking/seats");
}
</script>

<template>
  <div class="container page-wrap">
    <div class="eyebrow">Your booking</div>
    <h1 class="page-title">Passenger details</h1>
    <div class="steps">
      <div class="step active" aria-current="step">Passengers</div>
      <div class="step">Seats</div>
      <div class="step">Review &amp; pay</div>
    </div>
    <div v-if="ready" class="two-col">
      <section class="panel">
        <h2>Who’s traveling?</h2>
        <form autocomplete="off" @submit.prevent="next">
          <fieldset
            v-for="(passenger, index) in passengers"
            :key="index"
            class="passenger-form"
          >
            <legend>Passenger {{ index + 1 }}</legend>
            <label class="field"
              >First name
              <input v-model.trim="passenger.firstName" maxlength="50" required
            /></label>
            <label class="field"
              >Last name
              <input v-model.trim="passenger.lastName" maxlength="50" required
            /></label>
            <label class="field"
              >Date of birth
              <input v-model="passenger.dateOfBirth" type="date" required
            /></label>
            <label class="field">
              ID type (optional)
              <select v-model="passenger.idType">
                <option value="">Not provided</option>
                <option value="national_id">National ID</option>
                <option value="passport">Passport</option>
                <option value="drivers_license">Driver’s license</option>
              </select>
            </label>
            <label class="field"
              >ID number (optional)
              <input v-model.trim="passenger.idNumber" maxlength="50"
            /></label>
          </fieldset>
          <p v-if="error" class="error" role="alert">{{ error }}</p>
          <button type="submit" class="btn btn-primary">
            Continue to seat selection
          </button>
        </form>
      </section>
      <aside class="panel">
        <h3>Flight summary</h3>
        <p>
          {{ store.selectedFlight?.origin?.code }} to
          {{ store.selectedFlight?.destination?.code }}
        </p>
        <p class="muted">
          {{ store.selectedFlight?.flightNumber }} · {{ store.search.date }}
        </p>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.passenger-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  padding: 12px 0;
  margin: 16px 0;
  border: 0;
  border-bottom: 1px solid var(--line);
}
.passenger-form legend {
  font-weight: 700;
}
@media (max-width: 525px) {
  .passenger-form {
    grid-template-columns: 1fr;
  }
}
</style>
