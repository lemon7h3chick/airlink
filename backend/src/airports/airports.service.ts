import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AirportsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.airport.findMany({ orderBy: { name: 'asc' } });
  }
}
