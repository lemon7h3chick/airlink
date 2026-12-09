import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Prisma } from '../generated/prisma/client';
import { UserRole, UserStatus } from '../generated/prisma/enums';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const findOne = jest.fn();
  const create = jest.fn();
  const signAsync = jest.fn();
  const usersService = { findOne, create } as unknown as UsersService;
  const jwtService = { signAsync } as unknown as JwtService;
  let service: AuthService;

  const registrationData = {
    email: '  NEW.USER@example.com ',
    password: 'StrongPass123!',
    fullName: 'New User',
    phone: '+639171234567',
  };

  const user = {
    id: 7,
    email: 'new.user@example.com',
    passwordHash: 'not-used-for-registration-response',
    fullName: 'New User',
    phone: '+639171234567',
    status: UserStatus.ACTIVE,
    role: UserRole.PASSENGER,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
  };

  beforeEach(() => {
    findOne.mockReset();
    create.mockReset();
    signAsync.mockReset();
    service = new AuthService(usersService, jwtService);
  });

  it('normalizes registration email, hashes the password, and omits the hash from its response', async () => {
    findOne.mockResolvedValue(null);
    create.mockImplementation(async (data) => ({ ...user, ...data }));

    const result = await service.register(registrationData);
    const savedUser = create.mock.calls[0][0];

    expect(findOne).toHaveBeenCalledWith('new.user@example.com');
    expect(savedUser.email).toBe('new.user@example.com');
    expect(await bcrypt.compare(registrationData.password, savedUser.passwordHash)).toBe(
      true,
    );
    expect(result).not.toHaveProperty('passwordHash');
  });

  it('rejects registration when the email already exists', async () => {
    findOne.mockResolvedValue(user);

    await expect(service.register(registrationData)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(create).not.toHaveBeenCalled();
  });

  it('maps a concurrent duplicate-email database error to a conflict', async () => {
    findOne.mockResolvedValue(null);
    create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    await expect(service.register(registrationData)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('issues a token with the user id and role after successful login', async () => {
    const passwordHash = await bcrypt.hash('StrongPass123!', 4);
    findOne.mockResolvedValue({ ...user, passwordHash });
    signAsync.mockResolvedValue('signed-access-token');

    const result = await service.login({
      email: '  NEW.USER@example.com ',
      password: 'StrongPass123!',
    });

    expect(findOne).toHaveBeenCalledWith('new.user@example.com');
    expect(signAsync).toHaveBeenCalledWith({
      sub: user.id,
      role: UserRole.PASSENGER,
    });
    expect(result.accessToken).toBe('signed-access-token');
    expect(result.tokenType).toBe('Bearer');
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  it('rejects login when the email is not found', async () => {
    findOne.mockResolvedValue(null);

    await expect(
      service.login({ email: 'missing@example.com', password: 'anything' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(signAsync).not.toHaveBeenCalled();
  });
});
