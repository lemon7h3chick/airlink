export type BookingStatus = "PENDING" | "CONFIRMED" | "CANCELLED";
export type PaymentMethod = "CARD" | "EWALLET" | "BANK";

export type Booking = {
  id: number;
  bookingRef: string;
  status: BookingStatus;
  totalAmount: number | string;
  expiresAt: string | null;
  tickets: Array<{
    id: number;
    seatNumber: string | null;
    travelClass?: "ECONOMY" | "BUSINESS" | "FIRST";
    fare?: number | string;
    isLapInfant?: boolean;
    passenger: {
      firstName: string;
      lastName: string;
      lapGuardianPassenger?: { firstName: string; lastName: string } | null;
    };
    flight: { flightNumber: string; departureAt: string };
  }>;
  payment: { method: PaymentMethod; status: string } | null;
  user?: { fullName: string; email: string };
};

export function apiError(error: unknown, fallback: string) {
  const message = (error as { data?: { message?: unknown } } | null)?.data
    ?.message;
  if (typeof message === "string") return message;
  if (Array.isArray(message))
    return (
      message.filter((item) => typeof item === "string").join(" ") || fallback
    );
  return fallback;
}

export const fareLabel = (value: number | string) =>
  new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(
    Number(value),
  );
