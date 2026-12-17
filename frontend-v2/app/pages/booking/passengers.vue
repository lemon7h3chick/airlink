<script setup lang="ts">
import { useAirlinkStore } from "~/stores/airlink";
import { useFlightSeats } from "~/composables/useFlightSeats";
import {
  manilaToday,
  passengerAge,
  type PassengerDraft,
} from "~/utils/passengerAge";

const store = useAirlinkStore();
const inventory = useFlightSeats();
const passengers = ref<PassengerDraft[]>([]);
const seatsAvailable = ref(0);
const inventoryLoading = ref(true);
const inventoryError = ref("");
const error = ref("");
const capacityError = ref("");
const today = manilaToday();
let nextDraftKey = 1;

const ages = computed(() =>
  passengers.value.map((passenger) => passengerAge(passenger.dateOfBirth)),
);
const adultPassengers = computed(() =>
  passengers.value.flatMap((passenger, index) =>
    ages.value[index] !== null && ages.value[index]! >= 18
      ? [{ passenger, number: index + 1, key: passenger.draftKey! }]
      : [],
  ),
);
const seatDemand = computed(
  () => passengers.value.filter((passenger) => needsSeat(passenger)).length,
);
const remainingSeats = computed(() =>
  Math.max(0, seatsAvailable.value - seatDemand.value),
);
const dependentIndexes = computed(() =>
  ages.value.flatMap((age, index) => (age !== null && age < 12 ? [index] : [])),
);
const needsAdult = computed(() =>
  dependentIndexes.value.some((index) => !passengers.value[index]?.guardianKey),
);
const lapGuardianKeys = computed(
  () =>
    new Set(
      passengers.value.flatMap((passenger) =>
        isLapInfant(passenger) && passenger.guardianKey
          ? [passenger.guardianKey]
          : [],
      ),
    ),
);
const eligibleLapAdults = computed(() =>
  adultPassengers.value.filter(
    (adult) => !lapGuardianKeys.value.has(adult.key),
  ),
);
const canAddTraveler = computed(
  () =>
    !inventoryLoading.value &&
    !inventoryError.value &&
    remainingSeats.value > 0 &&
    passengers.value.length < 120,
);
const canAddLapInfant = computed(
  () =>
    !inventoryLoading.value &&
    !inventoryError.value &&
    remainingSeats.value === 0 &&
    eligibleLapAdults.value.length > 0 &&
    passengers.value.length < 120,
);
const canContinue = computed(
  () =>
    !inventoryLoading.value &&
    !inventoryError.value &&
    !capacityError.value &&
    passengers.value.length > 0 &&
    seatDemand.value <= seatsAvailable.value &&
    passengers.value.every((passenger, index) => {
      const age = ages.value[index];
      if (
        !passenger.firstName.trim() ||
        !passenger.lastName.trim() ||
        age === null ||
        age < 0
      )
        return false;
      if (age >= 18)
        return Boolean(passenger.idType && passenger.idNumber.trim());
      if (Boolean(passenger.idType) !== Boolean(passenger.idNumber))
        return false;
      if (age < 2 && passenger.isLapInfant === undefined) return false;
      if (
        age < 12 &&
        !passengers.value.some(
          (adult) =>
            adult.draftKey === passenger.guardianKey &&
            passengerAge(adult.dateOfBirth) !== null &&
            passengerAge(adult.dateOfBirth)! >= 18,
        )
      )
        return false;
      if (
        isLapInfant(passenger) &&
        lapGuardianKeys.value.has(passenger.guardianKey!)
      ) {
        return (
          passengers.value.filter(
            (other) =>
              isLapInfant(other) && other.guardianKey === passenger.guardianKey,
          ).length === 1
        );
      }
      return true;
    }),
);

function makePassenger(extra: Partial<PassengerDraft> = {}): PassengerDraft {
  return {
    draftKey: `traveler-${Date.now()}-${nextDraftKey++}`,
    firstName: "",
    lastName: "",
    dateOfBirth: "",
    idType: "",
    idNumber: "",
    ...extra,
  };
}
function isLapInfant(passenger: PassengerDraft) {
  return (
    passenger.isLapInfant === true &&
    (passenger.lapOnly === true ||
      (passengerAge(passenger.dateOfBirth) !== null &&
        passengerAge(passenger.dateOfBirth)! < 2))
  );
}
function travelerType(index: number) {
  const age = ages.value[index];
  if (age === null) return "Age not set";
  if (age < 2) return "Infant · under 2";
  if (age < 12) return `Child · ${age} years`;
  if (age < 18) return `Young traveler · ${age} years`;
  return `Adult · ${age} years`;
}
function guardianOptions(index: number) {
  const passenger = passengers.value[index];
  if (!passenger) return [];
  const used = new Set(
    passengers.value.flatMap((other) =>
      other.draftKey !== passenger.draftKey &&
      isLapInfant(other) &&
      other.guardianKey
        ? [other.guardianKey]
        : [],
    ),
  );
  return adultPassengers.value.filter(
    (adult) =>
      adult.key !== passenger.draftKey &&
      (!isLapInfant(passenger) || !used.has(adult.key)),
  );
}
function assignDefaultGuardians() {
  for (let index = 0; index < passengers.value.length; index += 1) {
    const passenger = passengers.value[index]!;
    const age = ages.value[index];
    if (age === null || age >= 12) continue;
    if (
      passenger.guardianKey &&
      guardianOptions(index).some(
        (adult) => adult.key === passenger.guardianKey,
      )
    )
      continue;
    const options = guardianOptions(index);
    if (options.length === 1) passenger.guardianKey = options[0]!.key;
  }
}
function ensureAdultCompanion() {
  assignDefaultGuardians();
  const needsAdditionalAdult = dependentIndexes.value.some((index) => {
    const passenger = passengers.value[index]!;
    return !guardianOptions(index).length;
  });
  if (!needsAdditionalAdult) {
    capacityError.value =
      seatDemand.value > seatsAvailable.value
        ? `This booking needs ${seatDemand.value} seats, but only ${seatsAvailable.value} remain. Choose another flight.`
        : "";
    return;
  }
  const pendingAutoAdult = passengers.value.some(
    (passenger) => passenger.autoCompanion && !passenger.dateOfBirth,
  );
  if (pendingAutoAdult) {
    capacityError.value =
      seatDemand.value > seatsAvailable.value
        ? `This booking needs ${seatDemand.value} seats, but only ${seatsAvailable.value} remain. Choose another flight.`
        : "";
    return;
  }
  const requiredWithAdult = seatDemand.value + 1;
  if (requiredWithAdult > seatsAvailable.value) {
    capacityError.value = `This flight needs ${requiredWithAdult} seats for these travelers and an adult companion, but only ${seatsAvailable.value} remain. Choose another flight to continue.`;
    return;
  }
  passengers.value.push(makePassenger({ autoCompanion: true }));
  capacityError.value = "";
}
function onBirthDateChanged(passenger: PassengerDraft) {
  error.value = "";
  const age = passengerAge(passenger.dateOfBirth);
  if (age === null) return;
  if (age < 18) {
    passenger.idType = "";
    passenger.idNumber = "";
  }
  if (age >= 12) {
    passenger.isLapInfant = undefined;
    passenger.guardianKey = undefined;
    passenger.lapOnly = undefined;
  } else if (age < 2) {
    if (!passenger.lapOnly) passenger.isLapInfant = undefined;
  } else {
    passenger.isLapInfant = undefined;
    passenger.guardianKey = undefined;
    passenger.lapOnly = undefined;
  }
  ensureAdultCompanion();
}
function onInfantModeChanged() {
  error.value = "";
  capacityError.value = "";
  ensureAdultCompanion();
}
async function refreshInventory() {
  if (!store.selectedFlight) return false;
  inventoryLoading.value = true;
  inventoryError.value = "";
  try {
    const seats = await inventory.list(store.selectedFlight.id);
    seatsAvailable.value = seats.filter((seat) => seat.isAvailable).length;
    if (seatDemand.value > seatsAvailable.value)
      capacityError.value = `This booking needs ${seatDemand.value} seats, but only ${seatsAvailable.value} remain. Choose another flight.`;
    return true;
  } catch {
    inventoryError.value =
      "We couldn’t verify current seat availability. Try again.";
    return false;
  } finally {
    inventoryLoading.value = false;
  }
}
async function addTraveler() {
  if (!canAddTraveler.value) return;
  if (!(await refreshInventory())) return;
  if (remainingSeats.value < 1) return;
  passengers.value.push(makePassenger());
  error.value = "";
  capacityError.value = "";
}
async function addLapInfant() {
  if (!canAddLapInfant.value) return;
  if (!(await refreshInventory())) return;
  if (remainingSeats.value > 0 || !eligibleLapAdults.value.length) return;
  const infant = makePassenger({
    isLapInfant: true,
    lapOnly: true,
    guardianKey: eligibleLapAdults.value[0]!.key,
  });
  passengers.value.push(infant);
  error.value = "";
}
function removeTraveler(index: number) {
  const passenger = passengers.value[index];
  if (!passenger || passengers.value.length <= 1) return;
  const dependents = passengers.value.filter(
    (traveler) => traveler.guardianKey === passenger.draftKey,
  );
  if (dependents.length) {
    error.value = `Reassign or remove ${dependents.length === 1 ? "the traveler who depends" : "the travelers who depend"} on this adult before removing them.`;
    return;
  }
  passengers.value.splice(index, 1);
  assignDefaultGuardians();
  ensureAdultCompanion();
  error.value = "";
}
function backToFlightResults() {
  store.search.passengers = passengers.value.length;
  store.passengers = passengers.value.map((passenger) => ({ ...passenger }));
  store.selectedSeats = [];
  store.preserveTravelersOnFlightChange = true;
  store.returnToFlightSearch = true;
  store.saveBookingDraft();
  return navigateTo("/");
}

function chooseAnotherFlight() {
  store.search.passengers = passengers.value.length;
  store.passengers = passengers.value.map((passenger) => ({ ...passenger }));
  store.selectedSeats = [];
  store.preserveTravelersOnFlightChange = true;
  store.saveBookingDraft();
  const needsNewAdult = dependentIndexes.value.some(
    (index) => !guardianOptions(index).length,
  );
  const pendingAdult = passengers.value.some(
    (passenger) => passenger.autoCompanion && !passenger.dateOfBirth,
  );
  const seatsToSearch =
    seatDemand.value + (needsNewAdult && !pendingAdult ? 1 : 0);
  return navigateTo({
    path: "/flights",
    query: {
      origin: store.search.origin,
      destination: store.search.destination,
      date: store.search.date,
      passengers: String(Math.min(120, Math.max(1, seatsToSearch))),
    },
  });
}
async function next() {
  error.value = "";
  if (!(await refreshInventory())) return;
  if (seatDemand.value > seatsAvailable.value) {
    capacityError.value = `This booking needs ${seatDemand.value} seats, but only ${seatsAvailable.value} remain. Choose another flight.`;
    return;
  }
  ensureAdultCompanion();
  if (!canContinue.value) {
    if (needsAdult.value && !capacityError.value)
      error.value = "Choose an adult companion for each traveler under 12.";
    else if (!error.value)
      error.value = "Complete the required traveler details before continuing.";
    return;
  }
  store.search.passengers = passengers.value.length;
  store.passengers = passengers.value.map((passenger) => ({ ...passenger }));
  store.selectedSeats = [];
  store.saveBookingDraft();
  return navigateTo("/booking/seats");
}

onMounted(async () => {
  store.hydrate();
  if (!store.user)
    return navigateTo({
      path: "/login",
      query: { next: "/booking/passengers" },
    });
  if (String(store.user.role).toUpperCase() === "ADMIN")
    return navigateTo("/admin");
  if (!store.selectedFlight) return navigateTo("/");
  const saved = store.passengers;
  passengers.value = saved.length
    ? saved.map((passenger) =>
        makePassenger({
          ...passenger,
          draftKey: passenger.draftKey || `saved-${nextDraftKey++}`,
        }),
      )
    : Array.from({ length: store.search.passengers }, () => makePassenger());
  const loaded = await refreshInventory();
  if (loaded) ensureAdultCompanion();
});
</script>

<template>
  <div class="container page-wrap passengers-screen">
    <header class="booking-heading">
      <div>
        <button
          type="button"
          class="btn btn-light back-to-flights"
          @click="backToFlightResults"
        >
          ← Back to flight results
        </button>
        <p class="eyebrow">BOOK YOUR FLIGHT · 01 / 03</p>
        <h1 class="page-title">Travelers</h1>
        <p class="passenger-intro">
          Add everyone flying with you. We’ll help make sure every young
          traveler has an adult companion.
        </p>
      </div>
      <div class="route-ticket" v-if="store.selectedFlight">
        <span class="route-code">{{ store.selectedFlight.origin?.code }}</span>
        <span class="route-arrow">→</span>
        <span class="route-code">{{
          store.selectedFlight.destination?.code
        }}</span>
        <small
          >{{ store.selectedFlight.flightNumber }} ·
          {{ store.search.date }}</small
        >
      </div>
    </header>

    <nav class="booking-steps" aria-label="Booking progress">
      <span class="step-current"><b>1</b> Travelers</span><i></i
      ><span><b>2</b> Seats</span><i></i><span><b>3</b> Review</span>
    </nav>

    <div class="traveler-workspace">
      <form class="traveler-editor" autocomplete="off" @submit.prevent="next">
        <div class="traveler-section-title">
          <div>
            <h2>Passenger details</h2>
            <p>
              {{ passengers.length }} traveler{{
                passengers.length === 1 ? "" : "s"
              }}
              in this booking
            </p>
          </div>
          <span
            class="availability-pill"
            :class="{ 'availability-low': remainingSeats < 3 }"
          >
            <template v-if="inventoryLoading">Checking seats…</template>
            <template v-else
              >{{ remainingSeats }} seat{{
                remainingSeats === 1 ? "" : "s"
              }}
              left</template
            >
          </span>
        </div>

        <article
          v-for="(passenger, index) in passengers"
          :key="passenger.draftKey"
          class="traveler-card"
        >
          <div class="traveler-card-heading">
            <div class="traveler-number">
              {{ String(index + 1).padStart(2, "0") }}
            </div>
            <div class="traveler-title">
              <h3>
                Traveler {{ index + 1
                }}<span v-if="passenger.autoCompanion" class="auto-tag"
                  >ADULT COMPANION</span
                >
              </h3>
              <p>{{ travelerType(index) }}</p>
            </div>
            <button
              v-if="passengers.length > 1"
              type="button"
              class="remove-traveler"
              :aria-label="`Remove traveler ${index + 1}`"
              @click="removeTraveler(index)"
            >
              ×
            </button>
          </div>
          <div class="traveler-fields">
            <label class="field"
              >First name<input
                v-model.trim="passenger.firstName"
                required
                maxlength="50"
                placeholder="As shown on travel documents"
            /></label>
            <label class="field"
              >Last name<input
                v-model.trim="passenger.lastName"
                required
                maxlength="50"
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
          </div>

          <section
            v-if="ages[index] !== null && ages[index]! < 2"
            class="infant-options"
          >
            <p class="subheading">How will this infant travel?</p>
            <div class="choice-row">
              <label
                class="choice-card"
                :class="{ selected: passenger.isLapInfant === true }"
                ><input
                  v-model="passenger.isLapInfant"
                  type="radio"
                  :name="`infant-${passenger.draftKey}`"
                  :value="true"
                  :disabled="passenger.lapOnly"
                  @change="onInfantModeChanged"
                /><span
                  ><b>On an adult’s lap</b
                  ><small>No fare · no seat needed</small></span
                ></label
              >
              <label
                class="choice-card"
                :class="{ selected: passenger.isLapInfant === false }"
                ><input
                  v-model="passenger.isLapInfant"
                  type="radio"
                  :name="`infant-${passenger.draftKey}`"
                  :value="false"
                  :disabled="passenger.lapOnly"
                  @change="onInfantModeChanged"
                /><span
                  ><b>In their own seat</b
                  ><small>Standard selected-seat fare</small></span
                ></label
              >
            </div>
            <p v-if="passenger.lapOnly" class="field-hint">
              This traveler was added as a lap infant because the flight has no
              seats remaining.
            </p>
          </section>

          <label
            v-if="ages[index] !== null && ages[index]! < 12"
            class="field guardian-field"
          >
            {{
              isLapInfant(passenger)
                ? "Adult who will hold this infant"
                : "Adult accompanying this traveler"
            }}
            <select v-model="passenger.guardianKey" required>
              <option value="" disabled>Select an adult traveler</option>
              <option
                v-for="adult in guardianOptions(index)"
                :key="adult.key"
                :value="adult.key"
              >
                Traveler {{ adult.number }} ·
                {{ adult.passenger.firstName || "Adult traveler" }}
                {{ adult.passenger.lastName }}
              </option>
            </select>
            <small
              v-if="ages[index]! < 12 && !guardianOptions(index).length"
              class="field-hint"
              >An adult traveler will be added when there are enough
              seats.</small
            >
          </label>
          <p
            v-if="
              ages[index] !== null && ages[index]! >= 12 && ages[index]! < 18
            "
            class="age-note"
          >
            Young travelers aged 12–17 may travel alone. The booking account’s
            contact details will be used.
          </p>

          <div
            v-if="ages[index] !== null && ages[index]! >= 18"
            class="adult-id-fields"
          >
            <label class="field"
              >ID type<select v-model="passenger.idType" required>
                <option value="" disabled>Select ID type</option>
                <option value="NATIONAL_ID">National ID</option>
                <option value="PASSPORT">Passport</option>
                <option value="DRIVERS_LICENSE">Driver’s license</option>
              </select></label
            >
            <label class="field"
              >ID number<input
                v-model.trim="passenger.idNumber"
                required
                maxlength="50"
                placeholder="Enter ID number"
            /></label>
          </div>
        </article>

        <div class="add-traveler-actions">
          <button
            v-if="remainingSeats > 0 || inventoryLoading || inventoryError"
            type="button"
            class="add-traveler-button"
            :disabled="!canAddTraveler"
            @click="addTraveler"
          >
            <span>＋</span
            ><span
              >Add traveler<small>{{
                inventoryLoading
                  ? "Checking seat availability"
                  : remainingSeats
                    ? `${remainingSeats} seat${remainingSeats === 1 ? "" : "s"} available`
                    : "No seats available"
              }}</small></span
            >
          </button>
          <button
            v-else
            type="button"
            class="add-lap-button"
            :disabled="!canAddLapInfant"
            @click="addLapInfant"
          >
            <span>＋</span
            ><span
              >Add lap infant<small v-if="!eligibleLapAdults.length"
                >An adult without a lap infant is required</small
              ><small v-else
                >No seat required · adult guardian included</small
              ></span
            >
          </button>
        </div>

        <p v-if="inventoryError" class="feedback error-box" role="alert">
          {{ inventoryError }}
          <button type="button" @click="refreshInventory">Retry</button>
        </p>
        <p v-if="capacityError" class="feedback capacity-box" role="alert">
          {{ capacityError }}
          <button type="button" @click="chooseAnotherFlight">
            Choose another flight
          </button>
        </p>
        <p v-if="error" class="feedback error-box" role="alert">{{ error }}</p>
        <button type="submit" class="continue-button" :disabled="!canContinue">
          Continue to seat selection <span>→</span>
        </button>
      </form>

      <aside class="booking-sidebar">
        <div class="sidebar-label">YOUR FLIGHT</div>
        <h2>
          {{
            store.selectedFlight?.origin?.city ||
            store.selectedFlight?.origin?.code
          }}
          <span>→</span>
          {{
            store.selectedFlight?.destination?.city ||
            store.selectedFlight?.destination?.code
          }}
        </h2>
        <p class="sidebar-flight">
          {{ store.selectedFlight?.flightNumber }} · {{ store.search.date }}
        </p>
        <div class="sidebar-rule"></div>
        <div class="sidebar-stat">
          <span>Travelers</span><strong>{{ passengers.length }}</strong>
        </div>
        <div class="sidebar-stat">
          <span>Seats needed</span
          ><strong>{{ seatDemand }} / {{ seatsAvailable }}</strong>
        </div>
        <div v-if="dependentIndexes.length" class="companion-summary">
          <span class="companion-icon">✦</span>
          <p>
            <b>Adult companions included</b
            ><small>Every traveler under 12 needs an assigned adult.</small>
          </p>
        </div>
        <div v-if="store.user" class="contact-summary">
          <small>BOOKING CONTACT</small><b>{{ store.user.fullName }}</b
          ><span>{{ store.user.phone }}</span>
        </div>
        <button
          v-if="capacityError"
          type="button"
          class="sidebar-link"
          @click="chooseAnotherFlight"
        >
          Find a flight with more seats →
        </button>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.passengers-screen {
  max-width: 1120px;
}
.back-to-flights {
  margin-bottom: 12px;
}
.booking-heading {
  display: flex;
  justify-content: space-between;
  align-items: end;
  gap: 24px;
  margin-bottom: 28px;
}
.booking-heading .page-title {
  font-size: clamp(2.2rem, 5vw, 3.4rem);
  letter-spacing: -0.055em;
  margin: 8px 0;
}
.passenger-intro {
  max-width: 560px;
  margin: 0;
  color: var(--muted);
}
.route-ticket {
  display: grid;
  grid-template-columns: auto auto auto;
  align-items: center;
  gap: 5px 12px;
  padding: 15px 18px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--mist);
}
.route-code {
  font-family: Poppins, Inter, sans-serif;
  font-size: 1.55rem;
  font-weight: 700;
  color: var(--ink);
}
.route-arrow {
  color: var(--blue);
  font-size: 1.2rem;
}
.route-ticket small {
  grid-column: 1/-1;
  color: var(--muted);
}
.booking-steps {
  display: flex;
  align-items: center;
  gap: 14px;
  max-width: 560px;
  margin: 0 0 28px;
  color: var(--muted);
  font-size: 0.88rem;
  font-weight: 600;
}
.booking-steps span {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.booking-steps b {
  display: grid;
  place-items: center;
  width: 27px;
  height: 27px;
  border: 1px solid var(--line);
  border-radius: 50%;
  background: var(--white);
  font-size: 0.75rem;
}
.booking-steps .step-current {
  color: var(--blue);
}
.booking-steps .step-current b {
  border-color: var(--blue);
  background: var(--blue);
  color: white;
}
.booking-steps i {
  width: 48px;
  border-top: 1px solid var(--line);
}
.traveler-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1.65fr) minmax(260px, 0.75fr);
  gap: 24px;
  align-items: start;
}
.traveler-editor {
  display: grid;
  gap: 14px;
}
.traveler-section-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 2px;
}
.traveler-section-title h2 {
  margin: 0;
  font-size: 1.35rem;
}
.traveler-section-title p {
  margin: 2px 0 0;
  color: var(--muted);
  font-size: 0.87rem;
}
.availability-pill {
  white-space: nowrap;
  padding: 7px 11px;
  border-radius: 999px;
  background: var(--cloud);
  color: var(--green);
  font-size: 0.76rem;
  font-weight: 700;
}
.availability-low {
  background: var(--mist);
  color: var(--ink);
}
.traveler-card {
  padding: 20px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--white);
}
.traveler-card-heading {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 17px;
}
.traveler-number {
  display: grid;
  place-items: center;
  width: 37px;
  height: 37px;
  border-radius: 11px;
  background: var(--cloud);
  color: var(--blue);
  font-weight: 750;
}
.traveler-title {
  flex: 1;
}
.traveler-title h3 {
  display: flex;
  align-items: center;
  gap: 9px;
  margin: 0;
  font-size: 1rem;
}
.traveler-title p {
  margin: 2px 0 0;
  color: var(--muted);
  font-size: 0.8rem;
}
.auto-tag {
  padding: 4px 7px;
  border-radius: 999px;
  background: var(--mist);
  color: var(--ink);
  font:
    700 0.58rem Inter,
    sans-serif;
  letter-spacing: 0.04em;
}
.remove-traveler {
  width: 33px;
  height: 33px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--white);
  color: var(--muted);
  font-size: 1.3rem;
  cursor: pointer;
}
.remove-traveler:hover {
  border-color: var(--red);
  color: var(--red);
}
.traveler-fields {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 13px;
}
.traveler-fields .birth-field {
  grid-column: 1/-1;
  max-width: 320px;
}
.field {
  display: grid;
  gap: 6px;
  min-width: 0;
  color: var(--muted);
  font-size: 0.8rem;
  font-weight: 650;
}
.field input,
.field select {
  width: 100%;
  min-width: 0;
  height: 45px;
  padding: 0 12px;
  border: 1px solid var(--sky);
  border-radius: 8px;
  background: var(--white);
  color: var(--ink);
  font:
    500 0.9rem Inter,
    Arial,
    sans-serif;
}
.field input:focus,
.field select:focus {
  outline: 3px solid rgb(141 168 255 / 35%);
  border-color: var(--blue);
  background: var(--white);
}
.infant-options {
  margin-top: 17px;
}
.subheading {
  margin: 0 0 9px;
  font-weight: 700;
  font-size: 0.86rem;
}
.choice-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 9px;
}
.choice-card {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--white);
  cursor: pointer;
}
.choice-card.selected {
  border-color: var(--blue);
  background: var(--mist);
}
.choice-card input {
  margin-top: 3px;
  accent-color: var(--blue);
}
.choice-card b,
.choice-card small {
  display: block;
}
.choice-card b {
  font-size: 0.81rem;
}
.choice-card small,
.field-hint {
  margin-top: 3px;
  color: var(--muted);
  font-size: 0.73rem;
}
.guardian-field {
  max-width: 460px;
  margin-top: 14px;
}
.age-note {
  margin: 14px 0 0;
  padding: 11px 13px;
  border-radius: 8px;
  background: var(--mist);
  color: var(--ink);
  font-size: 0.83rem;
}
.adult-id-fields {
  display: grid;
  grid-template-columns: 0.8fr 1.2fr;
  gap: 13px;
  margin-top: 14px;
}
.add-traveler-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.add-traveler-button,
.add-lap-button {
  display: flex;
  align-items: center;
  gap: 11px;
  min-height: 55px;
  padding: 9px 15px;
  border: 1px dashed var(--sky);
  border-radius: 8px;
  background: var(--cloud);
  color: var(--blue);
  font-weight: 700;
  text-align: left;
  cursor: pointer;
}
.add-traveler-button > span:first-child,
.add-lap-button > span:first-child {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: var(--mist);
  font-size: 1.2rem;
}
.add-traveler-button small,
.add-lap-button small {
  display: block;
  color: var(--muted);
  font-size: 0.7rem;
  font-weight: 500;
}
.add-traveler-button:disabled,
.add-lap-button:disabled {
  opacity: 0.47;
  cursor: not-allowed;
}
.add-lap-button {
  border-color: var(--sky);
  background: var(--white);
  color: var(--blue);
}
.add-lap-button > span:first-child {
  background: var(--mist);
}
.feedback {
  padding: 12px 14px;
  border-radius: 8px;
  font-size: 0.83rem;
}
.feedback button {
  display: block;
  margin-top: 7px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font:
    700 0.82rem Inter,
    sans-serif;
  text-decoration: underline;
  cursor: pointer;
}
.error-box {
  border: 1px solid var(--red);
  background: var(--white);
  color: var(--red);
}
.capacity-box {
  border: 1px solid var(--sky);
  background: var(--mist);
  color: var(--ink);
}
.continue-button {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  min-height: 54px;
  padding: 0 18px;
  border: 0;
  border-radius: 8px;
  background: var(--blue);
  color: white;
  font-weight: 700;
  cursor: pointer;
}
.continue-button:hover:not(:disabled) {
  background: var(--ink);
}
.continue-button span {
  font-size: 1.15rem;
}
.continue-button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.booking-sidebar {
  position: sticky;
  top: 100px;
  padding: 22px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--white);
}
.sidebar-label,
.contact-summary small {
  color: var(--muted);
  font-size: 0.68rem;
  font-weight: 750;
  letter-spacing: 0.09em;
}
.booking-sidebar h2 {
  margin: 10px 0 2px;
  font-size: 1.26rem;
  line-height: 1.3;
}
.booking-sidebar h2 span {
  color: var(--blue);
}
.sidebar-flight {
  margin: 0;
  color: var(--muted);
  font-size: 0.84rem;
}
.sidebar-rule {
  margin: 19px 0;
  border-top: 1px solid var(--line);
}
.sidebar-stat {
  display: flex;
  justify-content: space-between;
  padding: 7px 0;
  color: var(--muted);
  font-size: 0.85rem;
}
.sidebar-stat strong {
  color: var(--ink);
}
.companion-summary {
  display: flex;
  gap: 10px;
  margin-top: 16px;
  padding: 12px;
  border-radius: 8px;
  background: var(--cloud);
}
.companion-icon {
  color: var(--blue);
}
.companion-summary p {
  display: grid;
  gap: 3px;
  margin: 0;
  font-size: 0.78rem;
}
.companion-summary small {
  color: var(--muted);
  line-height: 1.4;
}
.contact-summary {
  display: grid;
  gap: 4px;
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
  font-size: 0.82rem;
}
.contact-summary span {
  color: var(--muted);
}
.sidebar-link {
  margin-top: 15px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--blue);
  font-weight: 700;
  cursor: pointer;
}
@media (max-width: 800px) {
  .booking-heading {
    align-items: start;
    flex-direction: column;
  }
  .traveler-workspace {
    grid-template-columns: 1fr;
  }
  .booking-sidebar {
    position: static;
    grid-row: 1;
  }
  .route-ticket {
    align-self: stretch;
    max-width: 350px;
  }
}
@media (max-width: 520px) {
  .traveler-fields,
  .adult-id-fields,
  .choice-row {
    grid-template-columns: 1fr;
  }
  .traveler-fields .birth-field {
    grid-column: auto;
    max-width: none;
  }
  .booking-steps {
    gap: 8px;
    font-size: 0.76rem;
  }
  .booking-steps i {
    width: 22px;
  }
  .booking-steps b {
    width: 24px;
    height: 24px;
  }
  .traveler-card {
    padding: 15px;
  }
  .traveler-section-title {
    align-items: flex-start;
    flex-direction: column;
  }
  .continue-button {
    position: sticky;
    bottom: 12px;
    z-index: 5;
    box-shadow: var(--shadow-hover);
  }
}
</style>
