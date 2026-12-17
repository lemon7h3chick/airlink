<script setup lang="ts">
import type { FlightSeat } from "~/composables/useFlightSeats";
import { useAirlinkStore } from "~/stores/airlink";
import { needsSeat, passengerAge } from "~/utils/passengerAge";

const store = useAirlinkStore();
const inventory = useFlightSeats();
const seats = ref<FlightSeat[]>([]);
const loading = ref(true);
const error = ref("");
const activePassengerIndex = ref(0);
const passengersNeedingSeats = computed(() =>
  store.passengers.flatMap((passenger, index) =>
    needsSeat(passenger) ? [index] : [],
  ),
);
const availableCount = computed(
  () => seats.value.filter((seat) => seat.isAvailable).length,
);
const canContinue = computed(
  () =>
    !loading.value &&
    !error.value &&
    passengersNeedingSeats.value.every((index) =>
      Boolean(store.passengers[index]?.seatId),
    ),
);
const totalFare = computed(() =>
  store.selectedSeats.reduce((sum, seat) => sum + Number(seat.fare), 0),
);
const classOrder = ["FIRST", "BUSINESS", "ECONOMY"] as const;
const letters = ["A", "B", "C", "D", "E", "F"];
const seatById = computed(
  () => new Map(seats.value.map((seat) => [seat.id, seat])),
);
const rows = computed(() => {
  const byNumber = new Map<
    number,
    {
      rowNumber: number;
      travelClass: FlightSeat["travelClass"];
      seats: Map<string, FlightSeat>;
    }
  >();
  for (const seat of seats.value) {
    const match = seat.seatNumber.match(/^(\d+)([A-F])$/i);
    if (!match) continue;
    const rowNumber = Number(match[1]);
    const row = byNumber.get(rowNumber) ?? {
      rowNumber,
      travelClass: seat.travelClass,
      seats: new Map<string, FlightSeat>(),
    };
    row.seats.set(match[2]!.toUpperCase(), seat);
    byNumber.set(rowNumber, row);
  }
  return [...byNumber.values()].sort((a, b) => a.rowNumber - b.rowNumber);
});
const sections = computed(() =>
  classOrder
    .map((travelClass) => ({
      travelClass,
      rows: rows.value.filter((row) => row.travelClass === travelClass),
    }))
    .filter((section) => section.rows.length),
);

function classLabel(travelClass: string) {
  return (
    (
      {
        FIRST: "First class",
        BUSINESS: "Business class",
        ECONOMY: "Economy class",
      } as Record<string, string>
    )[travelClass] || travelClass
  );
}
function money(value: number) {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    maximumFractionDigits: 2,
  }).format(value);
}
function passengerLabel(index: number) {
  const passenger = store.passengers[index];
  return passenger?.firstName?.trim()
    ? `${passenger.firstName} ${passenger.lastName}`
    : `Traveler ${index + 1}`;
}
function guardianLabel(passenger: any) {
  const index = store.passengers.findIndex(
    (traveler) => traveler.draftKey === passenger.guardianKey,
  );
  return passengerLabel(index);
}
function isLap(passenger: any) {
  return (
    passengerAge(passenger.dateOfBirth) !== null &&
    passengerAge(passenger.dateOfBirth)! < 2 &&
    passenger.isLapInfant === true
  );
}
function assignedPassengerIndex(seatId: number) {
  return store.passengers.findIndex((passenger) => passenger.seatId === seatId);
}
function syncSelectedSeats() {
  const ids = store.passengers.flatMap((passenger) =>
    passenger.seatId ? [passenger.seatId] : [],
  );
  store.selectedSeats = ids.flatMap((id) =>
    seatById.value.has(id) ? [seatById.value.get(id)!] : [],
  );
  store.saveBookingDraft();
}

onMounted(() => {
  store.hydrate();
  if (!store.user)
    return navigateTo({
      path: "/login",
      query: { next: "/booking/passengers" },
    });
  if (String(store.user.role).toUpperCase() === "ADMIN")
    return navigateTo("/admin");
  if (!store.selectedFlight) return navigateTo("/");
  if (store.passengers.length !== store.search.passengers)
    return navigateTo("/booking/passengers");
  activePassengerIndex.value = passengersNeedingSeats.value[0] ?? 0;
  return loadSeats();
});

async function loadSeats() {
  loading.value = true;
  error.value = "";
  try {
    seats.value = await inventory.list(store.selectedFlight.id);
    const available = new Set(
      seats.value.filter((seat) => seat.isAvailable).map((seat) => seat.id),
    );
    store.passengers = store.passengers.map((passenger) => ({
      ...passenger,
      ...(!needsSeat(passenger) || !available.has(passenger.seatId)
        ? { seatId: undefined }
        : {}),
    }));
    syncSelectedSeats();
  } catch {
    error.value = "Could not load this flight’s cabin. Try again.";
  } finally {
    loading.value = false;
  }
}
function choosePassenger(index: number) {
  if (needsSeat(store.passengers[index]!)) activePassengerIndex.value = index;
}
function isSelected(seat: FlightSeat) {
  return store.passengers[activePassengerIndex.value]?.seatId === seat.id;
}
function toggle(seat: FlightSeat) {
  if (!seat.isAvailable) return;
  const otherPassenger = assignedPassengerIndex(seat.id);
  if (otherPassenger !== -1 && otherPassenger !== activePassengerIndex.value)
    return;
  const passenger = store.passengers[activePassengerIndex.value];
  if (!passenger || !needsSeat(passenger)) return;
  passenger.seatId = isSelected(seat) ? undefined : seat.id;
  syncSelectedSeats();
  if (passenger.seatId) {
    const next = passengersNeedingSeats.value.find(
      (index) => !store.passengers[index]?.seatId,
    );
    if (next !== undefined) activePassengerIndex.value = next;
  }
}
</script>

<template>
  <div class="container page-wrap seat-page">
    <div class="eyebrow">Seat selection · Step 2 of 3</div>
    <h1 class="page-title">Choose your seats</h1>
    <p class="muted">
      {{ store.selectedFlight?.flightNumber }} ·
      {{ store.selectedFlight?.origin?.code }} to
      {{ store.selectedFlight?.destination?.code }} · {{ store.search.date }}
    </p>
    <div class="booking-progress" aria-label="Booking progress">
      <span><i>1</i> Travelers</span><span class="current"><i>2</i> Seats</span
      ><span><i>3</i> Review</span>
    </div>

    <div class="seat-layout">
      <section class="panel cabin-panel" aria-labelledby="seat-heading">
        <div class="cabin-heading">
          <div>
            <h2 id="seat-heading">Cabin map</h2>
            <p>Assign a seat to each traveler who needs one.</p>
          </div>
          <span class="aircraft-label">{{
            store.selectedFlight?.aircraft?.model || "AirLink aircraft"
          }}</span>
        </div>
        <div class="seat-legend">
          <span><i class="legend-seat econ"></i> Economy</span
          ><span><i class="legend-seat business"></i> Business</span
          ><span><i class="legend-seat first"></i> First</span
          ><span><i class="legend-seat promo"></i> Promo</span
          ><span><i class="legend-seat occupied"></i> Unavailable</span>
        </div>
        <p v-if="loading" class="seat-loading">
          <AirplaneLoader label="Loading cabin seats…" />
        </p>
        <template v-else-if="error"
          ><p class="error-message" role="alert">{{ error }}</p>
          <button class="btn btn-light" type="button" @click="loadSeats">
            Try again
          </button></template
        >
        <template v-else>
          <div
            class="traveler-selectors"
            aria-label="Choose which traveler to assign a seat"
          >
            <button
              v-for="(passenger, index) in store.passengers"
              :key="index"
              type="button"
              :class="[
                'traveler-selector',
                {
                  active: activePassengerIndex === index,
                  complete: isLap(passenger) || passenger.seatId,
                },
              ]"
              :disabled="isLap(passenger)"
              @click="choosePassenger(index)"
            >
              <span class="selector-number">{{ index + 1 }}</span><span
                ><strong>{{ passengerLabel(index) }}</strong
                ><small v-if="isLap(passenger)"
                  >On {{ guardianLabel(passenger) }}’s lap · ₱0</small
                ><small v-else-if="passenger.seatId"
                  >Seat {{ seatById.get(passenger.seatId)?.seatNumber }}</small
                ><small v-else>Choose a seat</small></span
              >
            </button>
          </div>
          <p
            v-if="availableCount < passengersNeedingSeats.length"
            class="notice"
          >
            There are not enough available seats for the travelers in this
            booking.
          </p>
          <div class="cabin-front">
            <span></span> FRONT OF AIRCRAFT <span></span>
          </div>
          <div class="cabin-scroll">
            <div
              class="cabin-map"
              role="group"
              :aria-label="`Seat map for ${store.selectedFlight?.flightNumber}`"
            >
              <span class="row-heading">ROW</span
              ><span class="letter-heading">A</span
              ><span class="letter-heading">B</span
              ><span class="letter-heading">C</span
              ><span class="aisle-heading"></span
              ><span class="letter-heading">D</span
              ><span class="letter-heading">E</span
              ><span class="letter-heading">F</span>
              <template v-for="section in sections" :key="section.travelClass"
                ><div
                  class="cabin-section"
                  :class="`section-${section.travelClass.toLowerCase()}`"
                >
                  <strong>{{ classLabel(section.travelClass) }}</strong><small
                    >{{ section.rows.length * 6 }} seats</small
                  >
                </div>
                <template v-for="row in section.rows" :key="row.rowNumber"
                  ><span class="row-number">{{ row.rowNumber }}</span
                  ><template
                    v-for="(letter, letterIndex) in letters"
                    :key="letter"
                    ><span v-if="letterIndex === 3" class="aisle-gap"></span
                    ><button
                      v-if="row.seats.get(letter)"
                      :class="[
                        'seat-button',
                        `seat-${section.travelClass.toLowerCase()}`,
                        {
                          selected: isSelected(row.seats.get(letter)!),
                          occupied: !row.seats.get(letter)!.isAvailable,
                          'promo-seat': row.seats.get(letter)!.isPromo,
                          assigned:
                            assignedPassengerIndex(
                              row.seats.get(letter)!.id,
                            ) !== -1 &&
                            assignedPassengerIndex(
                              row.seats.get(letter)!.id,
                            ) !== activePassengerIndex,
                        },
                      ]"
                      :disabled="
                        !row.seats.get(letter)!.isAvailable ||
                        (assignedPassengerIndex(row.seats.get(letter)!.id) !==
                          -1 &&
                          assignedPassengerIndex(row.seats.get(letter)!.id) !==
                            activePassengerIndex) ||
                        !needsSeat(store.passengers[activePassengerIndex]!)
                      "
                      :aria-pressed="isSelected(row.seats.get(letter)!)"
                      :aria-label="`${row.seats.get(letter)!.seatNumber}, ${classLabel(section.travelClass)}, ${row.seats.get(letter)!.isAvailable ? money(row.seats.get(letter)!.fare) : 'unavailable'}`"
                      :title="`${classLabel(section.travelClass)} · ${money(row.seats.get(letter)!.fare)}${row.seats.get(letter)!.isPromo ? ' · Promo' : ''}`"
                      @click="toggle(row.seats.get(letter)!)"
                    >
                      <span class="seat-number">{{
                        row.seats.get(letter)!.isAvailable
                          ? row.seats.get(letter)!.seatNumber
                          : "×"
                      }}</span><span
                        v-if="
                          row.seats.get(letter)!.isPromo &&
                          row.seats.get(letter)!.isAvailable
                        "
                        class="promo-star"
                        >★</span
                      ></button
                    ><span
                      v-else
                      class="seat-missing"
                    ></span></template></template
              ></template>
            </div>
          </div>
        </template>
      </section>

      <aside class="panel selected-panel">
        <h3>Trip selection</h3>
        <ul class="selection-list">
          <li v-for="(passenger, index) in store.passengers" :key="index">
            <span
              ><strong>{{ passengerLabel(index) }}</strong
              ><small v-if="isLap(passenger)"
                >Lap infant · {{ guardianLabel(passenger) }}</small
              ><small v-else-if="passenger.seatId"
                >Seat {{ seatById.get(passenger.seatId)?.seatNumber }} ·
                {{
                  classLabel(
                    seatById.get(passenger.seatId)?.travelClass || "ECONOMY",
                  )
                }}</small
              ><small v-else>Seat not selected</small></span
            ><strong v-if="isLap(passenger)" class="lap-fare">₱0</strong
            ><strong v-else-if="passenger.seatId">{{
              money(seatById.get(passenger.seatId)?.fare || 0)
            }}</strong>
          </li>
        </ul>
        <div class="selection-total">
          <span>Seat fares</span><strong>{{ money(totalFare) }}</strong>
        </div>
        <p v-if="store.passengers.some(isLap)" class="lap-note">
          Lap infants travel free. Seated infants pay their selected seat fare.
        </p>
        <button
          class="btn btn-primary continue-seat"
          type="button"
          :disabled="!canContinue"
          @click="navigateTo('/booking/summary')"
        >
          Review booking</button
        ><NuxtLink to="/booking/passengers" class="change-passengers"
          >Back to travelers</NuxtLink
        >
      </aside>
    </div>
  </div>
</template>

<style scoped>
.seat-page {
  max-width: 1200px;
}
.booking-progress {
  display: flex;
  max-width: 640px;
  margin: 28px 0;
  color: var(--muted);
  border-bottom: 1px solid var(--line);
}
.booking-progress span {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-right: 28px;
  padding: 0 24px 14px 0;
  font-size: 0.87rem;
  font-weight: 600;
}
.booking-progress .current {
  color: var(--ink);
  border-bottom: 2px solid var(--blue);
}
.booking-progress i {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--mist);
  font-style: normal;
  font-size: 0.75rem;
}
.booking-progress .current i {
  color: white;
  background: var(--blue);
}
.seat-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(260px, 0.8fr);
  gap: 20px;
  align-items: start;
}
.cabin-panel {
  min-width: 0;
  padding: 22px clamp(14px, 3vw, 28px);
}
.cabin-heading {
  display: flex;
  justify-content: space-between;
  align-items: start;
  gap: 16px;
}
.cabin-heading h2 {
  margin: 0;
}
.cabin-heading p {
  margin: 4px 0 0;
  color: var(--muted);
}
.aircraft-label {
  padding: 7px 10px;
  border-radius: 999px;
  background: var(--mist);
  color: var(--ink);
  font-size: 0.78rem;
}
.seat-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  margin: 18px 0;
  padding: 12px;
  border-radius: 8px;
  background: var(--cloud);
}
.seat-legend span {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 0.78rem;
}
.legend-seat {
  width: 14px;
  height: 14px;
  border: 1px solid var(--ink);
  border-radius: 4px;
}
.legend-seat.econ {
  background: var(--sky);
}
.legend-seat.business {
  background: var(--blue);
}
.legend-seat.first {
  background: var(--peri);
}
.legend-seat.promo {
  background: var(--white);
  border: 2px solid var(--green);
}
.legend-seat.occupied {
  background: var(--mist);
}
.traveler-selectors {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 20px 0;
}
.traveler-selector {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 165px;
  padding: 9px 12px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--white);
  text-align: left;
  cursor: pointer;
}
.traveler-selector.active {
  border-color: var(--blue);
  box-shadow: 0 0 0 2px var(--soft-blue);
}
.traveler-selector.complete:not(.active) {
  background: var(--cloud);
}
.traveler-selector:disabled {
  cursor: default;
}
.selector-number {
  display: grid;
  place-items: center;
  width: 25px;
  height: 25px;
  border-radius: 50%;
  background: var(--mist);
  font-weight: 700;
  font-size: 0.78rem;
}
.traveler-selector strong,
.traveler-selector small {
  display: block;
}
.traveler-selector strong {
  font-size: 0.8rem;
}
.traveler-selector small {
  color: var(--muted);
  font-size: 0.71rem;
}
.cabin-front {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin: 22px 0 10px;
  color: var(--muted);
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.12em;
}
.cabin-front span {
  width: min(20%, 90px);
  border-top: 1px solid var(--line);
}
.cabin-scroll {
  overflow-x: auto;
  padding-bottom: 8px;
}
.cabin-map {
  display: grid;
  grid-template-columns: 2.3rem repeat(3, minmax(35px, 1fr)) 1.45rem repeat(
      3,
      minmax(35px, 1fr)
    );
  gap: 6px clamp(4px, 1vw, 9px);
  width: min(100%, 480px);
  min-width: 330px;
  margin: auto;
  align-items: center;
}
.row-heading,
.letter-heading {
  text-align: center;
  color: var(--muted);
  font-size: 0.68rem;
  font-weight: 700;
}
.aisle-heading,
.aisle-gap {
  min-height: 1px;
}
.cabin-section {
  grid-column: 1/-1;
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 8px;
  padding: 9px 12px;
  border-radius: 7px;
  font-size: 0.82rem;
}
.cabin-section small {
  opacity: 0.78;
}
.section-first {
  background: var(--peri);
  color: var(--ink);
}
.section-business {
  background: var(--blue);
  color: var(--white);
}
.section-economy {
  background: var(--sky);
  color: var(--ink);
}
.row-number {
  text-align: center;
  color: var(--muted);
  font-size: 0.72rem;
}
.seat-button {
  position: relative;
  transition:
    box-shadow 0.16s ease,
    transform 0.16s ease;
  display: grid;
  place-items: center;
  min-height: 39px;
  padding: 4px 2px;
  border: 1px solid var(--ink);
  border-radius: 6px;
  color: var(--ink);
  cursor: pointer;
  font-size: 0.68rem;
  font-weight: 700;
}
.seat-economy {
  background: var(--sky);
}
.seat-business {
  background: var(--blue);
  color: var(--white);
}
.seat-first {
  background: var(--peri);
  color: var(--ink);
}
.seat-button.promo-seat {
  border: 2px solid var(--green);
}
.seat-button.selected {
  background: var(--green);
  border-color: var(--green);
  color: white;
}
.seat-button:not(:disabled):hover {
  box-shadow: var(--shadow-hover);
  transform: translateY(-2px);
}
.seat-button.assigned {
  outline: 2px solid var(--muted);
  outline-offset: 1px;
}
.seat-button.occupied {
  background: var(--mist);
  color: var(--muted);
  cursor: not-allowed;
}
.promo-star {
  position: absolute;
  top: 1px;
  right: 3px;
  font-size: 0.48rem;
  color: var(--green);
}
.seat-number {
  line-height: 1.1;
}
.seat-missing {
  min-height: 39px;
}
.selected-panel {
  position: sticky;
  top: 96px;
}
.selected-panel h3 {
  margin-top: 0;
}
.selection-list {
  display: grid;
  gap: 12px;
  list-style: none;
  padding: 0;
}
.selection-list li {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--line);
  font-size: 0.85rem;
}
.selection-list small {
  display: block;
  color: var(--muted);
  font-size: 0.75rem;
}
.lap-fare {
  color: var(--green);
}
.selection-total {
  display: flex;
  justify-content: space-between;
  padding-top: 14px;
  border-top: 1px solid var(--line);
}
.lap-note {
  margin-top: 12px;
  color: var(--muted);
  font-size: 0.78rem;
}
.continue-seat {
  width: 100%;
  margin-top: 18px;
}
.continue-seat:disabled {
  opacity: 0.48;
  cursor: not-allowed;
}
.change-passengers {
  display: block;
  margin-top: 14px;
  text-align: center;
  color: var(--blue);
  font-size: 0.85rem;
  font-weight: 650;
}
@media (max-width: 760px) {
  .seat-layout {
    grid-template-columns: 1fr;
  }
  .selected-panel {
    position: static;
  }
  .cabin-heading {
    flex-direction: column;
  }
}
@media (max-width: 540px) {
  .booking-progress span {
    margin-right: 12px;
    padding-right: 8px;
    font-size: 0.77rem;
  }
}
</style>
