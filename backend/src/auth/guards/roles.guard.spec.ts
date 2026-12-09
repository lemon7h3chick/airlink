import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../../generated/prisma/enums';
import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  const getAllAndOverride = jest.fn();
  const reflector = { getAllAndOverride } as unknown as Reflector;
  let guard: RolesGuard;

  const contextFor = (user?: { role?: string }) => {
    const context = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    } as unknown as ExecutionContext;

    return context;
  };

  beforeEach(() => {
    getAllAndOverride.mockReset();
    guard = new RolesGuard(reflector);
  });

  it('denies access when route role metadata is missing', () => {
    getAllAndOverride.mockReturnValue(undefined);

    expect(guard.canActivate(contextFor({ role: UserRole.ADMIN }))).toBe(false);
  });

  it('denies access when the request has no role', () => {
    getAllAndOverride.mockReturnValue([UserRole.ADMIN]);

    expect(guard.canActivate(contextFor())).toBe(false);
  });

  it('allows an admin for an admin-only route', () => {
    getAllAndOverride.mockReturnValue([UserRole.ADMIN]);

    expect(
      guard.canActivate(contextFor({ role: UserRole.ADMIN })),
    ).toBe(true);
  });

  it('denies a passenger for an admin-only route', () => {
    getAllAndOverride.mockReturnValue([UserRole.ADMIN]);

    expect(
      guard.canActivate(contextFor({ role: UserRole.PASSENGER })),
    ).toBe(false);
  });
});
