<script setup lang="ts">
import { useAirlinkStore } from "~/stores/airlink";
const store = useAirlinkStore();
const open = ref(false);
onMounted(() => store.hydrate());
const isAdmin = computed(() =>
  String(store.user?.role || "")
    .toLowerCase()
    .includes("admin"),
);
</script>
<template>
  <header class="topbar">
    <div class="nav-wrap">
      <NuxtLink :to="isAdmin ? '/admin' : '/'" class="brand"
        ><img class="brand-mark" src="/images/airlink-logo.png" alt="" />
        <span>air<span>link</span><small>FLY CLOSER</small></span></NuxtLink
      ><button
        class="mobile-toggle"
        :aria-expanded="open"
        aria-label="Toggle navigation"
        @click="open = !open"
      >
        ☰
      </button>
      <nav :class="{ shown: open }">
        <NuxtLink v-if="!isAdmin" to="/">Find flights</NuxtLink
        ><NuxtLink v-if="!isAdmin" to="/my-bookings">My trips</NuxtLink
        ><NuxtLink v-if="isAdmin" to="/admin">Admin</NuxtLink
        ><template v-if="store.user"
          ><NuxtLink to="/profile" @click="open = false">{{
            store.user.fullName || "My profile"
          }}</NuxtLink
          ><button
            class="nav-login"
            @click="
              store.logout();
              navigateTo('/');
            "
          >
            Log out
          </button></template
        ><template v-else
          ><NuxtLink to="/login">Log in</NuxtLink
          ><NuxtLink to="/register" class="nav-cta"
            >Create account</NuxtLink
          ></template
        >
      </nav>
    </div>
  </header>
</template>
