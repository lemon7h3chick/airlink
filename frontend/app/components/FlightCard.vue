<script setup lang="ts">defineProps<{flight:any}>()
const emit=defineEmits(['select'])
const money=(v:any)=>'₱'+Number(v||0).toLocaleString('en-PH',{maximumFractionDigits:2})
const time = (value: string, timeZone = 'Asia/Manila') => value
  ? new Intl.DateTimeFormat('en-PH', { hour: '2-digit', minute: '2-digit', timeZone }).format(new Date(value))
  : '—'
</script>
<template><article class="flight-card"><div class="airline"><span class="airline-logo">✈</span><div><b>{{flight.airline?.name || flight.airlineName || 'AirLink Airways'}}</b><small>{{flight.flightNumber || 'AL'+flight.id}}</small></div></div><div class="route-time"><div><strong>{{time(flight.departureAt, flight.origin?.timezone)}}</strong><b>{{flight.origin?.code || flight.originCode || 'MNL'}}</b><small>{{flight.origin?.city || flight.origin?.name || 'Origin'}}</small></div><div class="flight-line"><span>✈</span><i></i><small>Direct flight</small></div><div><strong>{{time(flight.arrivalAt, flight.destination?.timezone)}}</strong><b>{{flight.destination?.code || flight.destinationCode || 'CEB'}}</b><small>{{flight.destination?.city || flight.destination?.name || 'Destination'}}</small></div></div><div class="flight-price"><small>Starting from</small><strong>{{money(flight.basePrice ?? flight.price)}}</strong><button class="btn btn-primary" @click="emit('select',flight)">Select flight</button></div></article></template>
