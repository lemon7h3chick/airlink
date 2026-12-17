import type { FlightSeat } from "~/composables/useFlightSeats";
import { defineStore } from "pinia";

type Search = {
  origin: string;
  destination: string;
  date: string;
  passengers: number;
};
type User = {
  id?: number;
  fullName?: string;
  email?: string;
  phone?: string;
  role?: string;
};

const bookingDraftKey = "airlink_booking_draft";

function manilaToday() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  return ["year", "month", "day"]
    .map((type) => parts.find((part) => part.type === type)?.value)
    .join("-");
}

export const useAirlinkStore = defineStore("airlink-v2", {
  state: () => ({
    user: null as User | null,
    token: "",
    search: {
      origin: "MNL",
      destination: "CEB",
      date: manilaToday(),
      passengers: 1,
    } as Search,
    selectedFlight: null as any,
    flightSort: "price" as "price" | "time",
    flightTimeBands: [] as string[],
    returnToFlightSearch: false,
    passengers: [] as any[],
    selectedSeats: [] as FlightSeat[],
    preserveTravelersOnFlightChange: false,
  }),
  actions: {
    hydrate() {
      if (!import.meta.client) return;
      this.token = localStorage.getItem("airlink_token") || "";
      try {
        this.user = JSON.parse(localStorage.getItem("airlink_user") || "null");
      } catch {
        this.user = null;
      }
      try {
        const draft = JSON.parse(
          localStorage.getItem(bookingDraftKey) || "null",
        );
        if (draft?.search) this.search = { ...this.search, ...draft.search };
        if (draft?.selectedFlight) this.selectedFlight = draft.selectedFlight;
        if (Array.isArray(draft?.selectedSeats))
          this.selectedSeats = draft.selectedSeats;
        if (draft?.flightSort === "price" || draft?.flightSort === "time")
          this.flightSort = draft.flightSort;
        if (Array.isArray(draft?.flightTimeBands))
          this.flightTimeBands = draft.flightTimeBands.filter(
            (band: unknown): band is string => typeof band === "string",
          );
        if (draft?.returnToFlightSearch === true)
          this.returnToFlightSearch = true;
      } catch {
        localStorage.removeItem(bookingDraftKey);
      }
    },
    saveBookingDraft() {
      if (!import.meta.client) return;
      localStorage.setItem(
        bookingDraftKey,
        JSON.stringify({
          search: this.search,
          selectedFlight: this.selectedFlight,
          selectedSeats: this.selectedSeats,
          flightSort: this.flightSort,
          flightTimeBands: this.flightTimeBands,
          returnToFlightSearch: this.returnToFlightSearch,
        }),
      );
    },
    setSession(token: string, user: User) {
      this.token = token;
      this.user = user;
      if (import.meta.client) {
        localStorage.setItem("airlink_token", token);
        localStorage.setItem("airlink_user", JSON.stringify(user));
      }
    },
    logout() {
      this.token = "";
      this.user = null;
      if (import.meta.client) {
        localStorage.removeItem("airlink_token");
        localStorage.removeItem("airlink_user");
      }
    },
    clearBookingDraft() {
      this.selectedFlight = null;
      this.passengers = [];
      this.selectedSeats = [];
      this.preserveTravelersOnFlightChange = false;
      if (import.meta.client) localStorage.removeItem(bookingDraftKey);
    },
  },
});
