import { PrismaService } from '../src/prisma/prisma.service';
import { airports } from './seed-data/airports';

const prisma = new PrismaService();
const seatLetters = ['A', 'B', 'C'];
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
    registration: 'RP-SB001',
    originCode: 'MNL',
    destinationCode: 'DVO',
    departure: '08:30',
    arrival: '10:30',
    basePrice: 3299,
  },
  {
    flightNumber: 'SB202',
    airlineCode: 'SB',
    registration: 'RP-SB001',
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

function manilaDate(day: number, time: string) {
  return new Date(`2027-01-${String(day).padStart(2, '0')}T${time}:00+08:00`);
}

function seatsForCapacity(capacity: number) {
  return Array.from({ length: capacity }, (_, index) => {
    const row = Math.floor(index / seatLetters.length) + 1;
    const letter = seatLetters[index % seatLetters.length];
    return `${row}${letter}`;
  });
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
      model: 'SB Demo 18',
      seatCapacity: 18,
      airlineCode: 'SB',
    },
    {
      registration: 'RP-IW001',
      model: 'IW Demo 18',
      seatCapacity: 18,
      airlineCode: 'IW',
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
        airlineId,
      },
      create: {
        registration: plane.registration,
        model: plane.model,
        seatCapacity: plane.seatCapacity,
        airlineId,
      },
      select: { id: true, registration: true },
    });
    aircraftByRegistration.set(savedAircraft.registration, savedAircraft.id);
  }

  let createdFlights = 0;
  let createdSeats = 0;
  for (let day = 1; day <= 31; day += 1) {
    for (const schedule of flightSchedules) {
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

      const departureAt = manilaDate(day, schedule.departure);
      const arrivalAt = manilaDate(day, schedule.arrival);
      let flight = await prisma.flight.findFirst({
        where: { flightNumber: schedule.flightNumber, departureAt },
        select: { id: true },
      });
      if (!flight) {
        flight = await prisma.flight.create({
          data: {
            flightNumber: schedule.flightNumber,
            departureAt,
            arrivalAt,
            basePrice: schedule.basePrice + ((day - 1) % 5) * 100,
            airlineId,
            aircraftId,
            originId,
            destId,
          },
          select: { id: true },
        });
        createdFlights += 1;
      }

      const result = await prisma.flightSeat.createMany({
        data: seatsForCapacity(18).map((seatNumber) => ({
          flightId: flight.id,
          seatNumber,
        })),
        skipDuplicates: true,
      });
      createdSeats += result.count;
    }
  }

  console.log(
    `January 2027 seed complete: ${createdFlights} flights created, ${createdSeats} seats created across 8 daily flights.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
