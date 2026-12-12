<script setup lang="ts">
defineProps<{ label: string }>();
const time = defineModel<string>({ required: true });
const labelId = useId();

const hours = computed(() =>
  time.value ? Number(time.value.slice(0, 2)) : 21,
);
const hour = computed({
  get: () => (time.value ? String(hours.value % 12 || 12) : ""),
  set: (value: string) => {
    time.value = value
      ? formatTime(Number(value), minute.value, period.value)
      : "";
  },
});
const minute = computed({
  get: () => time.value.slice(3) || "00",
  set: (value: string) => {
    time.value = formatTime(Number(hour.value), value, period.value);
  },
});
const period = computed({
  get: () => (hours.value >= 12 ? "PM" : "AM"),
  set: (value: string) => {
    time.value = formatTime(Number(hour.value), minute.value, value);
  },
});
const minutes = Array.from({ length: 60 }, (_, index) =>
  String(index).padStart(2, "0"),
);

function formatTime(hour: number, minute: string, period: string) {
  const clockHour = (hour % 12) + (period === "PM" ? 12 : 0);
  return `${String(clockHour).padStart(2, "0")}:${minute}`;
}
</script>

<template>
  <div
    class="flight-time"
    role="group"
    :aria-labelledby="labelId"
    aria-describedby="time-hint"
  >
    <span :id="labelId" class="time-label">{{ label }}</span>
    <div class="time-parts">
      <select v-model="hour" :aria-label="`${label}: hour`">
        <option value="">Any</option>
        <option v-for="number in 12" :key="number" :value="String(number)">
          {{ number }}
        </option>
      </select>
      <select
        v-model="minute"
        :aria-label="`${label}: minute`"
        :disabled="!time"
      >
        <option v-for="number in minutes" :key="number" :value="number">
          {{ number }}
        </option>
      </select>
      <select
        v-model="period"
        :aria-label="`${label}: AM or PM`"
        :disabled="!time"
      >
        <option>AM</option>
        <option>PM</option>
      </select>
    </div>
  </div>
</template>

<style scoped>
.flight-time {
  min-width: 0;
}
.time-label {
  display: block;
  margin-bottom: 5px;
  font-size: 0.875rem;
  font-weight: 600;
}
.time-parts {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px;
}
</style>
