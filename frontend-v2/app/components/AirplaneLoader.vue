<script setup lang="ts">
defineProps<{ label?: string }>();
</script>

<template>
  <span class="airplane-loader" :role="label ? 'status' : undefined">
    <span class="orbit" aria-hidden="true">
      <span class="flight-path"><span class="airplane">✈︎</span></span>
    </span>
    <span v-if="label">{{ label }}</span>
  </span>
</template>

<style scoped>
.airplane-loader {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.65em;
  vertical-align: middle;
}
.orbit {
  position: relative;
  flex: none;
  width: 1.4em;
  height: 1.4em;
  border: 1px dashed currentColor;
  border-radius: 50%;
}
.flight-path {
  position: absolute;
  inset: 0;
  animation: airplane-orbit 1.35s linear infinite;
}
.airplane {
  position: absolute;
  top: 0;
  left: 50%;
  font:
    1em/1 system-ui,
    sans-serif;
  transform: translate(-50%, -50%) rotate(25deg);
}
@keyframes airplane-orbit {
  to {
    transform: rotate(360deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .flight-path {
    animation: none;
  }
}
</style>
