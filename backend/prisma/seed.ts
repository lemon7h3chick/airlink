import { PrismaService } from '../src/prisma/prisma.service';
import { airports } from './seed-data/airports';

const prisma = new PrismaService();

async function main() {
  for (const airport of airports) {
    await prisma.airport.upsert({
      where: { code: airport.code },
      update: airport,
      create: airport,
    });
  }

  console.log(`Upserted ${airports.length} airports`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
