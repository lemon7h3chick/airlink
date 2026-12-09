import { PrismaService } from '../prisma/prisma.service';
import { CreateUserData } from './types/create-user-data.type';
import { UsersService } from './users.service';

describe('UsersService', () => {
  const findUnique = jest.fn();
  const create = jest.fn();
  const prisma = {
    user: { findUnique, create },
  } as unknown as PrismaService;
  let service: UsersService;

  beforeEach(() => {
    findUnique.mockReset();
    create.mockReset();
    service = new UsersService(prisma);
  });

  it('looks up a user by its normalized email value', async () => {
    const foundUser = { id: 1, email: 'user@example.com' };
    findUnique.mockResolvedValue(foundUser);

    await expect(service.findOne('user@example.com')).resolves.toBe(foundUser);
    expect(findUnique).toHaveBeenCalledWith({
      where: { email: 'user@example.com' },
    });
  });

  it('creates a user with the supplied data', async () => {
    const data: CreateUserData = {
      email: 'user@example.com',
      passwordHash: 'hashed-password',
      fullName: 'Test User',
      phone: '+639171234567',
    };
    const createdUser = { id: 1, ...data };
    create.mockResolvedValue(createdUser);

    await expect(service.create(data)).resolves.toBe(createdUser);
    expect(create).toHaveBeenCalledWith({ data });
  });
});
