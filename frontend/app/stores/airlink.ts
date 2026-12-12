import type { FlightSeat } from '~/composables/useFlightSeats'
import { defineStore } from 'pinia'
export const useAirlinkStore = defineStore('airlink', {
 state: () => ({ user: null as any, token: '', search: { origin: 'MNL', destination: 'CEB', date: new Date().toISOString().slice(0,10), passengers: 1 }, selectedFlight: null as any, passengers: [] as any[], selectedSeats: [] as FlightSeat[] }),
 actions: {
  hydrate() { if (import.meta.client) { this.token=localStorage.getItem('airlink_token')||''; this.user=JSON.parse(localStorage.getItem('airlink_user')||'null') } },
  setSession(token:string,user:any) { this.token=token; this.user=user; if(import.meta.client){localStorage.setItem('airlink_token',token);localStorage.setItem('airlink_user',JSON.stringify(user))} },
  logout() { this.token='';this.user=null;if(import.meta.client){localStorage.removeItem('airlink_token');localStorage.removeItem('airlink_user')} },
 }
})