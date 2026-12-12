import { PrismaService } from '../src/prisma/prisma.service';
import { airports } from './seed-data/airports';
import {
  AircraftCabinLayout,
  TravelClass,
} from '../src/generated/prisma/enums';
import { createSeatLayout } from '../src/flights/seat-layout';

const prisma = new PrismaService();
const flightSchedules = [
  {
    flightNumber: 'SB101',
    airlineCode: 'SB',
    registration: 'RP-SB001',
    originCode: 'MNL',
    destinationCode: 'CEB',
    departure: '07:00',
    arrival: '08:30',
    basePrice: 2499,
  },
  {
    flightNumber: 'SB102',
    airlineCode: 'SB',
    registration: 'RP-SB001',
    originCode: 'CEB',
    destinationCode: 'MNL',
    departure: '10:00',
    arrival: '11:30',
    basePrice: 2599,
  },
  {
    flightNumber: 'SB201',
    airlineCode: 'SB',
    registration: 'RP-SB002',
    originCode: 'MNL',
    destinationCode: 'DVO',
    departure: '08:30',
    arrival: '10:30',
    basePrice: 3299,
  },
  {
    flightNumber: 'SB202',
    airlineCode: 'SB',
    registration: 'RP-SB002',
    originCode: 'DVO',
    destinationCode: 'MNL',
    departure: '12:00',
    arrival: '14:00',
    basePrice: 3399,
  },
  {
    flightNumber: 'IW301',
    airlineCode: 'IW',
    registration: 'RP-IW001',
    originCode: 'MNL',
    destinationCode: 'ILO',
    departure: '13:00',
    arrival: '14:15',
    basePrice: 2199,
  },
  {
    flightNumber: 'IW302',
    airlineCode: 'IW',
    registration: 'RP-IW001',
    originCode: 'ILO',
    destinationCode: 'MNL',
    departure: '15:30',
    arrival: '16:45',
    basePrice: 2299,
  },
  {
    flightNumber: 'IW401',
    airlineCode: 'IW',
    registration: 'RP-IW001',
    originCode: 'MNL',
    destinationCode: 'PPS',
    departure: '17:00',
    arrival: '18:30',
    basePrice: 2899,
  },
  {
    flightNumber: 'IW402',
    airlineCode: 'IW',
    registration: 'RP-IW001',
    originCode: 'PPS',
    destinationCode: 'MNL',
    departure: '19:30',
    arrival: '21:00',
    basePrice: 2999,
  },
];

const startDate = '2026-12-12';
const endDate = '2027-01-31';

function manilaDate(date: string, time: string) {
  return new Date(`${date}T${time}:00+08:00`);
}

function datesInRange(start: string, end: string) {
  const dates: string[] = [];
  const current = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);
  while (current <= last) {
    dates.push(current.toISOString().slice(0, 10));
    current.setUTCDate(current.getUTCDate() + 1);
  }
  return dates;
}

function promoSeatsForFlight(
  seats: ReturnType<typeof createSeatLayout>,
  hasPromo: boolean,
) {
  if (!hasPromo) return new Set<string>();
  const counts = new Map<TravelClass, number>([
    [
      TravelClass.ECONOMY,
      seats.filter((seat) => seat.travelClass === TravelClass.ECONOMY).length,
    ],
    [
      TravelClass.BUSINESS,
      seats.filter((seat) => seat.travelClass === TravelClass.BUSINESS).length,
    ],
    [
      TravelClass.FIRST,
      seats.filter((seat) => seat.travelClass === TravelClass.FIRST).length,
    ],
  ]);
  let remaining = 12;
  const promos = new Set<string>();
  for (const travelClass of [
    TravelClass.ECONOMY,
    TravelClass.BUSINESS,
    TravelClass.FIRST,
  ]) {
    const classSeats = seats.filter((seat) => seat.travelClass === travelClass);
    if (!classSeats.length) continue;
    const count = Math.min(
      classSeats.length,
      Math.round(12 * (counts.get(travelClass)! / seats.length)),
    );
    const chosen = Math.min(remaining, Math.max(0, count));
    classSeats.slice(0, chosen).forEach((seat) => promos.add(seat.seatNumber));
    remaining -= chosen;
  }
  for (const seat of seats) {
    if (!remaining) break;
    if (!promos.has(seat.seatNumber)) {
      promos.add(seat.seatNumber);
      remaining -= 1;
    }
  }
  return promos;
}

async function main() {
  const airportByCode = new Map<string, number>();
  for (const airport of airports) {
    const savedAirport = await prisma.airport.upsert({
      where: { code: airport.code },
      update: airport,
      create: airport,
      select: { id: true, code: true },
    });
    airportByCode.set(savedAirport.code, savedAirport.id);
  }

  const airlines = [
    { code: 'SB', name: 'SkyBridge Air' },
    { code: 'IW', name: 'Isla Wings' },
  ];
  const airlineByCode = new Map<string, number>();
  for (const airline of airlines) {
    const savedAirline = await prisma.airline.upsert({
      where: { code: airline.code },
      update: airline,
      create: airline,
      select: { id: true, code: true },
    });
    airlineByCode.set(savedAirline.code, savedAirline.id);
  }

  const aircraft = [
    {
      registration: 'RP-SB001',
      model: 'SB Demo 120 Economy',
      seatCapacity: 120,
      cabinLayout: AircraftCabinLayout.ECONOMY_ONLY,
      airlineCode: 'SB',
    },
    {
      registration: 'RP-IW001',
      model: 'IW Demo 120 Economy Business',
      seatCapacity: 120,
      cabinLayout: AircraftCabinLayout.ECONOMY_BUSINESS,
      airlineCode: 'IW',
    },
    {
      registration: 'RP-SB002',
      model: 'SB Demo 120 Full Cabin',
      seatCapacity: 120,
      cabinLayout: AircraftCabinLayout.ALL_CLASSES,
      airlineCode: 'SB',
    },
  ];
  const aircraftByRegistration = new Map<string, number>();
  for (const plane of aircraft) {
    const airlineId = airlineByCode.get(plane.airlineCode);
    if (airlineId === undefined)
      throw new Error(`Missing airline ${plane.airlineCode}`);

    const savedAircraft = await prisma.aircraft.upsert({
      where: { registration: plane.registration },
      update: {
        model: plane.model,
        seatCapacity: plane.seatCapacity,
        cabinLayout: plane.cabinLayout,
        airlineId,
      },
      create: {
        registration: plane.registration,
        model: plane.model,
        seatCapacity: plane.seatCapacity,
        cabinLayout: plane.cabinLayout,
        airlineId,
      },
      select: { id: true, registration: true },
    });
    aircraftByRegistration.set(savedAircraft.registration, savedAircraft.id);
  }

  let createdFlights = 0;
  let createdSeats = 0;
  const dates = datesInRange(startDate, endDate);
  for (const [scheduleIndex, schedule] of flightSchedules.entries()) {
    const planeConfig = aircraft.find(
      (plane) => plane.registration === schedule.registration,
    );
    if (!planeConfig)
      throw new Error(`Missing aircraft ${schedule.registration}`);
    const seatLayout = createSeatLayout(
      planeConfig.seatCapacity,
      planeConfig.cabinLayout,
    );
    for (const date of dates) {
      const airlineId = airlineByCode.get(schedule.airlineCode);
      const aircraftId = aircraftByRegistration.get(schedule.registration);
      const originId = airportByCode.get(schedule.originCode);
      const destId = airportByCode.get(schedule.destinationCode);
      if (
        airlineId === undefined ||
        aircraftId === undefined ||
        originId === undefined ||
        destId === undefined
      ) {
        throw new Error(`Missing seed reference for ${schedule.flightNumber}`);
      }

      const departureAt = manilaDate(date, schedule.departure);
      const arrivalAt = manilaDate(date, schedule.arrival);
      const basePrice =
        schedule.basePrice +
        ((new Date(`${date}T00:00:00Z`).getUTCDate() - 1) % 5) * 100;
      let flight = await prisma.flight.findFirst({
        where: { flightNumber: schedule.flightNumber, departureAt },
        select: { id: true },
      });
      const flightData = {
        flightNumber: schedule.flightNumber,
        departureAt,
        arrivalAt,
        basePrice,
        airlineId,
        aircraftId,
        originId,
        destId,
      };
      if (!flight) {
        flight = await prisma.flight.create({
          data: flightData,
          select: { id: true },
        });
        createdFlights += 1;
      } else {
        await prisma.flight.update({
          where: { id: flight.id },
          data: flightData,
        });
      }

      const hasPromo = scheduleIndex % 2 === 0;
      const promoSeatNumbers = promoSeatsForFlight(seatLayout, hasPromo);
      const result = await prisma.flightSeat.createMany({
        data: seatLayout.map((seat) => ({
          flightId: flight.id,
          seatNumber: seat.seatNumber,
          travelClass: seat.travelClass,
          isPromo: promoSeatNumbers.has(seat.seatNumber),
        })),
        skipDuplicates: true,
      });
      createdSeats += result.count;
      for (const travelClass of [
        TravelClass.ECONOMY,
        TravelClass.BUSINESS,
        TravelClass.FIRST,
      ]) {
        const classSeatNumbers = seatLayout
          .filter((seat) => seat.travelClass === travelClass)
          .map((seat) => seat.seatNumber);
        if (classSeatNumbers.length)
          await prisma.flightSeat.updateMany({
            where: {
              flightId: flight.id,
              seatNumber: { in: classSeatNumbers },
            },
            data: { travelClass },
          });
      }
      await prisma.flightSeat.updateMany({
        where: { flightId: flight.id },
        data: { isPromo: false },
      });
      if (promoSeatNumbers.size)
        await prisma.flightSeat.updateMany({
          where: {
            flightId: flight.id,
            seatNumber: { in: [...promoSeatNumbers] },
          },
          data: { isPromo: true },
        });
    }
  }

  console.log(
    `Seed complete (${startDate} through ${endDate}): ${createdFlights} flights created and ${createdSeats} seats created across ${flightSchedules.length} daily flights.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
