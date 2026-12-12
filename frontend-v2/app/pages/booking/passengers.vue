<script setup lang="ts">
import { useAirlinkStore } from "~/stores/airlink";
import {
  manilaToday,
  passengerAge,
  type PassengerDraft,
} from "~/utils/passengerAge";

const store = useAirlinkStore();
const passengers = ref<PassengerDraft[]>([]);
const error = ref("");
const ready = ref(false);
const today = manilaToday();
const ages = computed(() =>
  passengers.value.map((passenger) => passengerAge(passenger.dateOfBirth)),
);
const adultPassengers = computed(() =>
  passengers.value.flatMap((passenger, index) =>
    ages.value[index] !== null && ages.value[index]! >= 18
      ? [{ passenger, number: index + 1 }]
      : [],
  ),
);
const needsAdult = computed(() =>
  ages.value.some((age) => age !== null && age >= 2 && age < 12),
);
const hasInfant = computed(() =>
  ages.value.some((age) => age !== null && age < 2),
);

onMounted(() => {
  store.hydrate();
  if (!store.user)
    return navigateTo({
      path: "/login",
      query: { next: "/booking/passengers" },
    });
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

function onBirthDateChanged(passenger: PassengerDraft) {
  const age = passengerAge(passenger.dateOfBirth);
  if (age === null) return;
  if (age < 18) {
    passenger.idType = "";
    passenger.idNumber = "";
  }
  if (age >= 2) {
    passenger.isLapInfant = undefined;
    passenger.lapGuardianPassengerNumber = undefined;
  } else {
    passenger.isLapInfant = undefined;
    passenger.lapGuardianPassengerNumber = undefined;
  }
  if (
    passenger.lapGuardianPassengerNumber &&
    !adultPassengers.value.some(
      (adult) => adult.number === passenger.lapGuardianPassengerNumber,
    )
  ) {
    passenger.lapGuardianPassengerNumber = undefined;
  }
}

function next() {
  error.value = "";
  if (
    passengers.value.some(
      (passenger) =>
        !passenger.firstName.trim() ||
        !passenger.lastName.trim() ||
        !passenger.dateOfBirth,
    )
  ) {
    error.value = "Enter each traveler’s name and date of birth.";
    return;
  }
  if (ages.value.some((age) => age === null || age < 0)) {
    error.value = "Enter a valid date of birth that is not in the future.";
    return;
  }
  if (needsAdult.value && !adultPassengers.value.length) {
    error.value =
      "Travelers aged 2–11 must be accompanied by an adult aged 18 or older on this booking.";
    return;
  }
  for (let index = 0; index < passengers.value.length; index += 1) {
    const passenger = passengers.value[index]!;
    const age = ages.value[index]!;
    if (age >= 18 && (!passenger.idType || !passenger.idNumber.trim())) {
      error.value = `Passenger ${index + 1} is 18 or older and needs an ID type and number.`;
      return;
    }
    if (age < 2) {
      if (passenger.isLapInfant === undefined) {
        error.value = `Choose whether infant ${index + 1} will travel on a lap or in their own seat.`;
        return;
      }
      if (!adultPassengers.value.length) {
        error.value =
          "Every infant must travel with an adult aged 18 or older.";
        return;
      }
      if (
        passenger.isLapInfant &&
        (!passenger.lapGuardianPassengerNumber ||
          passenger.lapGuardianPassengerNumber === index + 1)
      ) {
        error.value = `Choose the adult who will hold infant ${index + 1}.`;
        return;
      }
    }
    if (Boolean(passenger.idType) !== Boolean(passenger.idNumber)) {
      error.value = `Provide both ID fields for passenger ${index + 1}, or leave both blank.`;
      return;
    }
  }
  store.passengers = passengers.value.map((passenger) => ({ ...passenger }));
  store.selectedSeats = [];
  return navigateTo("/booking/seats");
}
</script>

<template>
  <div class="container page-wrap passenger-page">
    <div class="eyebrow">Passenger details · Step 1 of 3</div>
    <h1 class="page-title">Who’s traveling?</h1>
    <p class="passenger-intro">
      Add the traveler details for
      <strong>{{ store.selectedFlight?.flightNumber }}</strong>. We’ll show only
      the information needed for each age group.
    </p>

    <div class="booking-progress" aria-label="Booking progress">
      <span class="current"><i>1</i> Travelers</span><span><i>2</i> Seats</span
      ><span><i>3</i> Review</span>
    </div>

    <div v-if="ready" class="passenger-layout">
      <form class="traveler-list" autocomplete="off" @submit.prevent="next">
        <fieldset
          v-for="(passenger, index) in passengers"
          :key="index"
          class="traveler-card"
        >
          <legend>Traveler {{ index + 1 }}</legend>
          <div class="traveler-fields">
            <label class="field"
              >First name<input
                v-model.trim="passenger.firstName"
                maxlength="50"
                autocomplete="off"
                required
                placeholder="As shown on travel documents"
            /></label>
            <label class="field"
              >Last name<input
                v-model.trim="passenger.lastName"
                maxlength="50"
                autocomplete="off"
                required
                placeholder="Family name"
            /></label>
            <label class="field birth-field"
              >Date of birth<input
                v-model="passenger.dateOfBirth"
                type="date"
                :max="today"
                required
                @change="onBirthDateChanged(passenger)"
            /></label>
            <p v-if="ages[index] !== null" class="age-summary">
              <span v-if="ages[index]! < 2" class="age-badge infant-badge"
                >Infant · under 2</span
              >
              <span v-else-if="ages[index]! < 12" class="age-badge child-badge"
                >Child · {{ ages[index] }} years</span
              >
              <span v-else-if="ages[index]! < 18" class="age-badge teen-badge"
                >Young traveler · {{ ages[index] }} years</span
              >
              <span v-else class="age-badge adult-badge"
                >Adult · {{ ages[index] }} years</span
              >
            </p>
          </div>

          <div
            v-if="ages[index] !== null && ages[index]! < 18"
            class="age-guidance"
          >
            <template v-if="ages[index]! < 2">
              <p class="guidance-title">How will this infant travel?</p>
              <div class="choice-row">
                <label class="choice-card"
                  ><input
                    v-model="passenger.isLapInfant"
                    type="radio"
                    :name="`infant-${index}`"
                    :value="true"
                  /><span
                    ><strong>On an adult’s lap</strong
                    ><small
                      >No fare. Select the adult traveler below.</small
                    ></span
                  ></label
                >
                <label class="choice-card"
                  ><input
                    v-model="passenger.isLapInfant"
                    type="radio"
                    :name="`infant-${index}`"
                    :value="false"
                  /><span
                    ><strong>In their own seat</strong
                    ><small>Choose and pay for a seat.</small></span
                  ></label
                >
              </div>
              <label v-if="passenger.isLapInfant" class="field guardian-field"
                >Adult who will hold this infant
                <select
                  v-model.number="passenger.lapGuardianPassengerNumber"
                  required
                >
                  <option :value="undefined" disabled>
                    Select an adult traveler
                  </option>
                  <option
                    v-for="adult in adultPassengers.filter(
                      (item) => item.number !== index + 1,
                    )"
                    :key="adult.number"
                    :value="adult.number"
                  >
                    Traveler {{ adult.number }} ·
                    {{ adult.passenger.firstName || "Adult" }}
                    {{ adult.passenger.lastName }}
                  </option>
                </select>
              </label>
              <p v-if="!adultPassengers.length" class="inline-error">
                An infant must travel with an adult aged 18 or older on this
                booking.
              </p>
            </template>
            <p v-else-if="ages[index]! < 12" class="rule-note">
              <strong>Adult companion required.</strong> A traveler aged 2–11
              needs an adult aged 18 or older on the same booking. ID is not
              required under 18.
            </p>
            <p v-else class="rule-note">
              <strong>May travel alone.</strong> ID is not required under 18.
              The booking account’s contact details will be used.
            </p>
          </div>

          <div
            v-if="ages[index] !== null && ages[index]! >= 18"
            class="adult-id-fields"
          >
            <label class="field"
              >ID type
              <select v-model="passenger.idType" required>
                <option value="" disabled>Select ID type</option>
                <option value="NATIONAL_ID">National ID</option>
                <option value="PASSPORT">Passport</option>
                <option value="DRIVERS_LICENSE">Driver’s license</option>
              </select>
            </label>
            <label class="field"
              >ID number<input
                v-model.trim="passenger.idNumber"
                maxlength="50"
                required
                autocomplete="off"
                placeholder="Enter ID number"
            /></label>
          </div>
        </fieldset>

        <p v-if="error" class="error-message" role="alert">{{ error }}</p>
        <button type="submit" class="btn btn-primary continue-button">
          Continue to seat selection
        </button>
      </form>

      <aside class="trip-summary">
        <div class="summary-kicker">Your flight</div>
        <h2>
          {{ store.selectedFlight?.origin?.code }} <span>→</span>
          {{ store.selectedFlight?.destination?.code }}
        </h2>
        <p>
          {{ store.selectedFlight?.flightNumber }} · {{ store.search.date }}
        </p>
        <div class="summary-divider"></div>
        <p class="summary-meta">{{ store.search.passengers }} traveler(s)</p>
        <p v-if="adultPassengers.length" class="summary-meta">
          Adult companion included
        </p>
        <p v-if="hasInfant" class="summary-meta">Lap infant fare: ₱0</p>
        <div v-if="store.user?.phone" class="account-contact">
          <small>Booking contact</small
          ><strong>{{ store.user.fullName }}</strong
          ><span>{{ store.user.phone }}</span>
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.passenger-page {
  max-width: 1120px;
}
.passenger-intro {
  max-width: 680px;
  color: var(--muted);
  margin: 8px 0 24px;
}
.booking-progress {
  display: flex;
  max-width: 640px;
  margin: 28px 0;
  color: #8b94ac;
  border-bottom: 1px solid var(--line);
}
.booking-progress span {
  display: flex;
  gap: 9px;
  align-items: center;
  padding: 0 24px 14px 0;
  margin-right: 28px;
  font-size: 0.87rem;
  font-weight: 600;
}
.booking-progress span.current {
  color: var(--ink);
  border-bottom: 2px solid var(--blue);
}
.booking-progress i {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: #eff2f8;
  font-style: normal;
  font-size: 0.75rem;
}
.booking-progress .current i {
  background: var(--blue);
  color: white;
}
.passenger-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(240px, 0.75fr);
  gap: 24px;
  align-items: start;
}
.traveler-list {
  display: grid;
  gap: 16px;
}
.traveler-card {
  min-width: 0;
  margin: 0;
  padding: 20px 22px 22px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: white;
}
.traveler-card legend {
  padding: 0 8px;
  font-family: Poppins, Inter, sans-serif;
  font-size: 1.03rem;
  font-weight: 600;
}
.traveler-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}
.age-summary {
  display: flex;
  align-items: end;
  margin: 0;
}
.age-badge {
  display: inline-flex;
  align-items: center;
  padding: 6px 11px;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 650;
}
.infant-badge {
  color: #625080;
  background: var(--lavender);
}
.child-badge {
  color: #286052;
  background: var(--seafoam);
}
.teen-badge {
  color: #3b568e;
  background: #e6edff;
}
.adult-badge {
  color: #755a21;
  background: #fbf0d1;
}
.age-guidance {
  margin-top: 16px;
  padding: 15px;
  border-radius: 9px;
  background: #f8f9fc;
}
.guidance-title {
  margin: 0 0 10px;
  font-weight: 650;
}
.choice-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.choice-card {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: white;
  cursor: pointer;
}
.choice-card input {
  width: 16px;
  height: 16px;
  margin-top: 3px;
  accent-color: var(--blue);
}
.choice-card strong,
.choice-card small {
  display: block;
}
.choice-card strong {
  font-size: 0.86rem;
}
.choice-card small {
  margin-top: 3px;
  color: var(--muted);
  font-size: 0.75rem;
}
.guardian-field {
  max-width: 430px;
  margin-top: 14px;
}
.rule-note {
  margin: 0;
  color: #4f5c7c;
  font-size: 0.88rem;
}
.inline-error,
.error-message {
  color: var(--red);
  font-size: 0.84rem;
}
.inline-error {
  margin: 10px 0 0;
}
.adult-id-fields {
  display: grid;
  grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
  gap: 14px;
  margin-top: 16px;
}
.continue-button {
  justify-self: start;
  min-width: 230px;
}
.trip-summary {
  position: sticky;
  top: 100px;
  padding: 22px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: white;
}
.summary-kicker {
  color: var(--muted);
  font-size: 0.77rem;
  font-weight: 650;
  text-transform: uppercase;
  letter-spacing: 0.09em;
}
.trip-summary h2 {
  margin: 9px 0 2px;
  font-size: 1.45rem;
}
.trip-summary h2 span {
  color: var(--blue);
}
.trip-summary > p {
  margin: 0;
  color: var(--muted);
  font-size: 0.86rem;
}
.summary-divider {
  border-top: 1px solid var(--line);
  margin: 18px 0 12px;
}
.trip-summary .summary-meta {
  margin: 8px 0;
  color: var(--ink);
}
.account-contact {
  display: grid;
  gap: 3px;
  margin-top: 18px;
  padding: 12px;
  border-radius: 8px;
  background: #f7f8fb;
  font-size: 0.83rem;
}
.account-contact small,
.account-contact span {
  color: var(--muted);
}
@media (max-width: 780px) {
  .passenger-layout {
    grid-template-columns: 1fr;
  }
  .trip-summary {
    position: static;
    grid-row: 1;
  }
  .choice-row {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 540px) {
  .booking-progress span {
    margin-right: 12px;
    padding-right: 8px;
    font-size: 0.77rem;
  }
  .traveler-card {
    padding: 16px;
  }
  .traveler-fields,
  .adult-id-fields {
    grid-template-columns: 1fr;
  }
  .age-summary {
    min-height: 38px;
  }
  .continue-button {
    width: 100%;
  }
}
</style>
