import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserData } from './types/create-user-data.type';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findOne(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  create(data: CreateUserData) {
    return this.prisma.user.create({ data });
  }
}
