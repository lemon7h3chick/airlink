<script setup lang="ts">
import type { FlightSeat } from "~/composables/useFlightSeats";
import { useAirlinkStore } from "~/stores/airlink";

const store = useAirlinkStore();
const inventory = useFlightSeats();
const seats = ref<FlightSeat[]>([]);
const loading = ref(true);
const error = ref("");
const partySize = computed(() => store.search.passengers);
const availableCount = computed(
  () => seats.value.filter((seat) => seat.isAvailable).length,
);
const canContinue = computed(
  () =>
    !loading.value &&
    !error.value &&
    store.selectedSeats.length === partySize.value,
);
const classOrder = ["FIRST", "BUSINESS", "ECONOMY"] as const;
const letters = ["A", "B", "C", "D", "E", "F"];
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
const selectedFare = computed(() =>
  store.selectedSeats.reduce((sum, seat) => sum + Number(seat.fare), 0),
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

onMounted(() => {
  store.hydrate();
  if (!store.user)
    return navigateTo({
      path: "/login",
      query: { next: "/booking/passengers" },
    });
  if (!store.selectedFlight) return navigateTo("/");
  if (store.passengers.length !== partySize.value)
    return navigateTo("/booking/passengers");
  return loadSeats();
});

async function loadSeats() {
  loading.value = true;
  error.value = "";
  try {
    seats.value = await inventory.list(store.selectedFlight.id);
    const seatById = new Map(seats.value.map((seat) => [seat.id, seat]));
    store.selectedSeats = store.selectedSeats.flatMap((selected) => {
      const current = seatById.get(selected.id);
      return current?.isAvailable ? [current] : [];
    });
    store.saveBookingDraft();
  } catch {
    error.value = "Could not load seats for this flight. Try again.";
  } finally {
    loading.value = false;
  }
}

function isSelected(seat: FlightSeat) {
  return store.selectedSeats.some((selected) => selected.id === seat.id);
}
function toggle(seat: FlightSeat) {
  if (!seat.isAvailable) return;
  if (isSelected(seat)) {
    store.selectedSeats = store.selectedSeats.filter(
      (selected) => selected.id !== seat.id,
    );
  } else if (store.selectedSeats.length < partySize.value) {
    store.selectedSeats = [...store.selectedSeats, seat];
  }
  store.saveBookingDraft();
}
</script>

<template>
  <div class="container page-wrap seat-page">
    <div class="eyebrow">Your booking</div>
    <h1 class="page-title">Choose your seats</h1>
    <p class="muted">
      {{ store.selectedFlight?.flightNumber }} ·
      {{ store.selectedFlight?.origin?.code }} to
      {{ store.selectedFlight?.destination?.code }} · {{ store.search.date }}
    </p>
    <div class="steps">
      <div class="step">Passengers</div>
      <div class="step active" aria-current="step">Seats</div>
      <div class="step">Review &amp; pay</div>
    </div>

    <div class="seat-layout">
      <section class="panel cabin-panel" aria-labelledby="seat-heading">
        <div class="cabin-heading">
          <div>
            <h2 id="seat-heading">Cabin map</h2>
            <p>Choose {{ partySize }} seat(s). Prices are per traveler.</p>
          </div>
          <span class="aircraft-label"
            >✈
            {{
              store.selectedFlight?.aircraft?.model || "AirLink aircraft"
            }}</span
          >
        </div>
        <div class="seat-legend" aria-label="Seat legend">
          <span><i class="legend-seat econ"></i> Economy</span>
          <span><i class="legend-seat business"></i> Business</span>
          <span><i class="legend-seat first"></i> First</span>
          <span><i class="legend-seat promo"></i> Promo fare</span>
          <span><i class="legend-seat occupied"></i> Occupied</span>
        </div>

        <p v-if="loading" class="seat-loading">
          <AirplaneLoader label="Loading cabin seats…" />
        </p>
        <template v-else-if="error">
          <p class="error" role="alert">{{ error }}</p>
          <button type="button" class="btn btn-light" @click="loadSeats">
            Try again
          </button>
        </template>
        <p v-else-if="!rows.length">No seats are listed for this flight yet.</p>
        <template v-else>
          <p v-if="availableCount < partySize" class="notice">
            There are too few available seats for your group.
          </p>
          <p class="cabin-front">
            <span></span> FRONT OF AIRCRAFT <span></span>
          </p>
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
              ><span class="aisle-heading" aria-hidden="true"></span
              ><span class="letter-heading">D</span
              ><span class="letter-heading">E</span
              ><span class="letter-heading">F</span>
              <template v-for="section in sections" :key="section.travelClass">
                <div
                  class="cabin-section"
                  :class="`section-${section.travelClass.toLowerCase()}`"
                >
                  <strong>{{ classLabel(section.travelClass) }}</strong>
                  <small>{{ section.rows.length * 6 }} seats</small>
                </div>
                <template v-for="row in section.rows" :key="row.rowNumber">
                  <span class="row-number">{{ row.rowNumber }}</span>
                  <template v-for="(letter, index) in letters" :key="letter">
                    <span
                      v-if="index === 3"
                      class="aisle-gap"
                      aria-hidden="true"
                    ></span>
                    <button
                      v-if="row.seats.get(letter)"
                      :key="row.seats.get(letter)!.id"
                      type="button"
                      :class="[
                        'seat-button',
                        `seat-${section.travelClass.toLowerCase()}`,
                        {
                          selected: isSelected(row.seats.get(letter)!),
                          occupied: !row.seats.get(letter)!.isAvailable,
                          'promo-seat': row.seats.get(letter)!.isPromo,
                        },
                      ]"
                      :aria-pressed="isSelected(row.seats.get(letter)!)"
                      :aria-label="`${row.seats.get(letter)!.seatNumber}, ${classLabel(section.travelClass)}, ${row.seats.get(letter)!.isAvailable ? money(row.seats.get(letter)!.fare) : 'occupied'}${row.seats.get(letter)!.isPromo ? ', promo fare' : ''}`"
                      :title="`${classLabel(section.travelClass)} · ${money(row.seats.get(letter)!.fare)}${row.seats.get(letter)!.isPromo ? ' · Promo' : ''}`"
                      :disabled="
                        !row.seats.get(letter)!.isAvailable ||
                        (store.selectedSeats.length >= partySize &&
                          !isSelected(row.seats.get(letter)!))
                      "
                      @click="toggle(row.seats.get(letter)!)"
                    >
                      <span class="seat-number">{{
                        row.seats.get(letter)!.isAvailable
                          ? row.seats.get(letter)!.seatNumber
                          : "×"
                      }}</span>
                      <span
                        v-if="
                          row.seats.get(letter)!.isPromo &&
                          row.seats.get(letter)!.isAvailable
                        "
                        class="promo-star"
                        aria-hidden="true"
                        >★</span
                      >
                    </button>
                    <span v-else class="seat-missing" aria-hidden="true"></span>
                  </template>
                </template>
              </template>
            </div>
          </div>
          <p v-if="availableCount >= partySize" class="muted seat-hint">
            The center aisle separates the left and right seat groups. Select a
            seat to see its class and fare.
          </p>
        </template>
      </section>

      <aside class="panel selected-panel">
        <h3>Your selection</h3>
        <p v-if="!store.selectedSeats.length" class="muted">
          Select a seat to see its fare.
        </p>
        <ul v-else class="selected-list">
          <li v-for="seat in store.selectedSeats" :key="seat.id">
            <span
              ><strong>{{ seat.seatNumber }}</strong
              ><small
                >{{ classLabel(seat.travelClass)
                }}<template v-if="seat.isPromo"> · Promo</template></small
              ></span
            >
            <span class="selected-fare">{{ money(seat.fare) }}</span>
          </li>
        </ul>
        <p class="selection-count">
          {{ store.selectedSeats.length }} of {{ partySize }} selected
        </p>
        <div class="selection-total">
          <span>Selected fare total</span
          ><strong>{{ money(selectedFare) }}</strong>
        </div>
        <button
          type="button"
          class="btn btn-primary continue-seat"
          :disabled="!canContinue"
          @click="navigateTo('/booking/summary')"
        >
          Continue to review
        </button>
        <NuxtLink to="/booking/passengers" class="change-passengers"
          >Back to passenger details</NuxtLink
        >
      </aside>
    </div>
  </div>
</template>

<style scoped>
.seat-page {
  --seat-ink: #1b2559;
}
.seat-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(250px, 0.8fr);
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
  background: #edf2ff;
  color: var(--blue);
  font-size: 0.78rem;
  white-space: nowrap;
}
.seat-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  margin: 18px 0;
  padding: 12px;
  border-radius: 10px;
  background: #f5f8ff;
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
  border: 1px solid #7180a5;
  border-radius: 4px;
}
.legend-seat.econ {
  background: var(--seafoam);
}
.legend-seat.business {
  background: var(--lavender);
}
.legend-seat.first {
  background: var(--warm-gold);
}
.legend-seat.promo {
  background: #fff;
  border: 2px solid #29846b;
}
.legend-seat.occupied {
  background: #d9deea;
}
.cabin-front {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin: 22px 0 10px;
  color: #7681a2;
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
  color: #697397;
  font-size: 0.68rem;
  font-weight: 700;
}
.aisle-heading,
.aisle-gap {
  min-height: 1px;
}
.cabin-section {
  grid-column: 1 / -1;
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 8px;
  padding: 9px 12px;
  border-radius: 8px;
  font-size: 0.82rem;
}
.cabin-section small {
  opacity: 0.78;
}
.section-first {
  background: #fff2c6;
  color: #725314;
}
.section-business {
  background: #eee8fb;
  color: #544278;
}
.section-economy {
  background: #e5f5f1;
  color: #2c6558;
}
.row-number {
  color: #697397;
  text-align: center;
  font-size: 0.72rem;
  font-weight: 600;
}
.seat-button {
  position: relative;
  display: grid;
  place-items: center;
  min-width: 0;
  min-height: 39px;
  padding: 4px 2px;
  border: 1px solid #7b8bab;
  border-radius: 7px 7px 5px 5px;
  color: var(--seat-ink);
  cursor: pointer;
  font-size: 0.68rem;
  font-weight: 700;
  transition:
    transform 0.12s ease,
    box-shadow 0.12s ease;
}
.seat-button:hover:enabled {
  transform: translateY(-2px);
  box-shadow: 0 3px 8px #1b25592b;
}
.seat-economy {
  background: var(--seafoam);
}
.seat-business {
  background: var(--lavender);
}
.seat-first {
  background: var(--warm-gold);
}
.seat-button.promo-seat {
  border: 2px solid #29846b;
}
.seat-button.selected {
  background: var(--blue);
  border-color: var(--blue);
  color: #fff;
  box-shadow: 0 0 0 2px #aac4f5;
}
.seat-button.occupied {
  background: #d9deea;
  color: #7b8295;
  cursor: not-allowed;
}
.seat-number {
  line-height: 1.1;
}
.promo-star {
  position: absolute;
  top: 1px;
  right: 3px;
  font-size: 0.48rem;
  color: #27715d;
}
.selected .promo-star {
  color: #fff;
}
.seat-missing {
  min-height: 39px;
}
.seat-hint {
  text-align: center;
  font-size: 0.8rem;
  margin-bottom: 0;
}
.selected-panel {
  position: sticky;
  top: 96px;
}
.selected-panel h3 {
  margin-top: 0;
}
.selected-list {
  display: grid;
  gap: 12px;
  padding: 0;
  list-style: none;
}
.selected-list li {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--line);
}
.selected-list small {
  display: block;
  color: var(--muted);
  font-size: 0.75rem;
}
.selected-fare {
  font-weight: 700;
  white-space: nowrap;
}
.selection-count {
  color: var(--muted);
  font-size: 0.8rem;
}
.selection-total {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-top: 1px solid var(--line);
  padding-top: 14px;
  margin-top: 14px;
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
  font-weight: 700;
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
  .aircraft-label {
    align-self: flex-start;
  }
}
</style>
