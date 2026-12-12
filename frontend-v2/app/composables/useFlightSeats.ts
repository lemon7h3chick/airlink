import { useAirlinkApi } from "./useAirlinkApi";

export type FlightSeat = {
  id: number;
  flightId: number;
  seatNumber: string;
  travelClass: "ECONOMY" | "BUSINESS" | "FIRST";
  isPromo: boolean;
  isAvailable: boolean;
  originalFare: number;
  fare: number;
};

export function useFlightSeats() {
  const api = useAirlinkApi();

  async function list(flightId: number) {
    const seats = await api.request<FlightSeat[]>(
      `/flights/${flightId}/seats`,
      { timeout: 5000 },
    );
    if (!Array.isArray(seats)) throw new Error("Invalid seat inventory");
    return [...seats].sort((a, b) =>
      a.seatNumber.localeCompare(b.seatNumber, "en", { numeric: true }),
    );
  }

  return { list };
}
