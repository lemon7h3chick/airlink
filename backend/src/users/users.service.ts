import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { UserRole, UserStatus } from '../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserData } from './types/create-user-data.type';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateAdminUserDto } from './dto/update-admin-user.dto';
import { AdminUsersQueryDto } from './dto/admin-users-query.dto';
@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}
  findOne(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }
  create(data: CreateUserData) {
    return this.prisma.user.create({ data });
  }
  async getProfile(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        status: true,
        createdAt: true,
      },
    });
    if (!user) throw new NotFoundException('User was not found');
    return user;
  }
  async updateProfile(id: number, data: UpdateProfileDto) {
    if (!Object.values(data).some((value) => value !== undefined))
      throw new BadRequestException('Provide at least one field to update');
    try {
      return await this.prisma.user.update({
        where: { id },
        data,
        select: {
          id: true,
          email: true,
          fullName: true,
          phone: true,
          role: true,
          status: true,
          createdAt: true,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      )
        throw new NotFoundException('User was not found');
      throw error;
    }
  }
  findAllForAdmin(query: AdminUsersQueryDto) {
    return this.prisma.user.findMany({
      where: { role: query.role, status: query.status },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        status: true,
        createdAt: true,
        _count: { select: { bookings: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
  async updateForAdmin(id: number, actorId: number, data: UpdateAdminUserDto) {
    if (!Object.values(data).some((value) => value !== undefined))
      throw new BadRequestException('Provide at least one field to update');
    if (
      id === actorId &&
      (data.role === UserRole.PASSENGER || data.status === UserStatus.DISABLED)
    )
      throw new ConflictException(
        'You cannot remove your own admin access or disable your account',
      );
    try {
      return await this.prisma.user.update({
        where: { id },
        data,
        select: {
          id: true,
          email: true,
          fullName: true,
          phone: true,
          role: true,
          status: true,
          createdAt: true,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      )
        throw new NotFoundException('User was not found');
      throw error;
    }
  }
}
