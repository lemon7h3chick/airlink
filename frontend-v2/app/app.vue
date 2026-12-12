<script setup lang="ts">
const { isLoading } = useLoadingIndicator({ throttle: 200 });
</script>

<template>
  <div>
    <NuxtRouteAnnouncer />
    <div v-if="isLoading" class="route-loader">
      <AirplaneLoader label="Loading page…" />
    </div>
    <AppNavbar />
    <main><NuxtPage /></main>
    <AppFooter />
  </div>
</template>

<style scoped>
.route-loader {
  position: fixed;
  z-index: 100;
  inset: auto 1rem 1rem auto;
  padding: 0.8rem 1rem;
  border: 1px solid var(--sky);
  border-radius: 0.75rem;
  background: var(--cloud);
  color: var(--blue);
  font-weight: 600;
  box-shadow: 0 8px 24px #1b25592b;
  pointer-events: none;
}
</style>
