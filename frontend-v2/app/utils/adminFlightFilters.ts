type FlightRecord = {
  flightNumber: string;
  originId: number;
  destId: number;
  departureAt: string;
  status: string;
};

type FlightFilters = {
  flightNumber: string;
  originId: string;
  destinationId: string;
  date: string;
  status: string;
};

export function filterAdminFlights<T extends FlightRecord>(
  flights: T[],
  filters: FlightFilters,
): T[] {
  return flights.filter((flight) => {
    if (
      filters.flightNumber &&
      !flight.flightNumber
        .toLowerCase()
        .includes(filters.flightNumber.trim().toLowerCase())
    )
      return false;
    if (filters.originId && String(flight.originId) !== filters.originId)
      return false;
    if (
      filters.destinationId &&
      String(flight.destId) !== filters.destinationId
    )
      return false;
    if (filters.status && flight.status !== filters.status) return false;
    if (filters.date) {
      const start = Date.parse(`${filters.date}T00:00:00+08:00`);
      if (!Number.isFinite(start)) return false;
      const end = start + 24 * 60 * 60 * 1000;
      const departure = Date.parse(flight.departureAt);
      if (!Number.isFinite(departure) || departure < start || departure >= end)
        return false;
    }
    return true;
  });
}
