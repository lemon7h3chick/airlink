import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { filterAdminFlights } from "../app/utils/adminFlightFilters.ts";

const flights = [
  {
    flightNumber: "SB101",
    originId: 1,
    destId: 2,
    departureAt: "2027-01-14T16:00:00.000Z",
    status: "SCHEDULED",
  },
  {
    flightNumber: "IW202",
    originId: 1,
    destId: 3,
    departureAt: "2027-01-15T08:00:00.000Z",
    status: "CANCELLED",
  },
  {
    flightNumber: "SB303",
    originId: 2,
    destId: 1,
    departureAt: "2027-01-16T00:00:00.000Z",
    status: "ARRIVED",
  },
];

const emptyFilters = {
  flightNumber: "",
  originId: "",
  destinationId: "",
  date: "",
  status: "",
};

describe("filterAdminFlights", () => {
  it("keeps past and cancelled records when no filters are selected", () => {
    assert.deepEqual(filterAdminFlights(flights, emptyFilters), flights);
  });

  it("combines flight number, route, Manila date, and status filters", () => {
    assert.deepEqual(
      filterAdminFlights(flights, {
        ...emptyFilters,
        flightNumber: "sb1",
        originId: "1",
        destinationId: "2",
        date: "2027-01-15",
        status: "SCHEDULED",
      }),
      [flights[0]],
    );
  });

  it("rejects invalid dates and excludes flights outside the selected Manila day", () => {
    assert.deepEqual(
      filterAdminFlights(flights, { ...emptyFilters, date: "not-a-date" }),
      [],
    );
    assert.deepEqual(
      filterAdminFlights(flights, {
        ...emptyFilters,
        date: "2027-01-15",
      }),
      [flights[0], flights[1]],
    );
  });
});
