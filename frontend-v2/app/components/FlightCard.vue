<script setup lang="ts">
const props = defineProps<{ flight: any }>();
const emit = defineEmits<{ select: [flight: any] }>();

function time(value: string, timezone = "Asia/Manila") {
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(value));
}

function money(value: string | number) {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    maximumFractionDigits: 2,
  }).format(Number(value));
}

const lowestFare = computed(() =>
  Number(
    props.flight.lowestFare ??
      props.flight.basePrice ??
      props.flight.price ??
      0,
  ),
);
const hasPromo = computed(
  () => lowestFare.value < Number(props.flight.basePrice ?? Infinity),
);
</script>

<template>
  <article class="flight-card">
    <div class="airline">
      <span class="airline-logo" aria-hidden="true"><PlaneIcon /></span>
      <div>
        <b>{{
          flight.airline?.name || flight.airlineName || "AirLink Airways"
        }}</b>
        <small>{{ flight.flightNumber || `AL${flight.id}` }}</small>
      </div>
    </div>
    <div class="route-time">
      <div>
        <strong>{{ time(flight.departureAt, flight.origin?.timezone) }}</strong>
        <b>{{ flight.origin?.code || flight.originCode || "MNL" }}</b>
        <small>{{
          flight.origin?.city || flight.origin?.name || "Origin"
        }}</small>
      </div>
      <div class="flight-line">
        <PlaneIcon class="flight-icon" /><i></i><small>Direct flight</small>
      </div>
      <div>
        <strong>{{
          time(flight.arrivalAt, flight.destination?.timezone)
        }}</strong>
        <b>{{ flight.destination?.code || flight.destinationCode || "CEB" }}</b>
        <small>{{
          flight.destination?.city || flight.destination?.name || "Destination"
        }}</small>
      </div>
    </div>
    <div class="flight-price">
      <small>Starting fare · per traveler</small>
      <strong>{{ money(lowestFare) }}</strong>
      <span v-if="hasPromo" class="promo-caption">Promo seats available</span>
      <button
        class="btn btn-primary"
        type="button"
        @click="emit('select', flight)"
      >
        Choose flight
      </button>
    </div>
  </article>
</template>

<style scoped>
.airline-logo {
  display: grid;
  place-items: center;
  flex: 0 0 40px;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--mist);
  color: var(--blue);
  font-size: 1.25rem;
}
.flight-line {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 38px;
  color: var(--blue);
}
.flight-line i {
  flex: 1;
  border-top: 1px solid var(--sky);
}
.flight-line small {
  white-space: nowrap;
  font-size: 0.68rem;
}
.flight-icon {
  font-size: 0.85rem;
}
.promo-caption {
  display: block;
  color: var(--green);
  font-size: 0.75rem;
  font-weight: 700;
  margin: -7px 0 7px;
}
</style>
