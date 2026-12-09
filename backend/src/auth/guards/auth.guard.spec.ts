import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthGuard } from './auth.guard';

describe('AuthGuard', () => {
  const verify = jest.fn();
  const jwtService = { verify } as unknown as JwtService;
  let guard: AuthGuard;

  const contextFor = (authorization?: string) => {
    const request = {
      headers: authorization ? { authorization } : {},
    };
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;

    return { context, request };
  };

  beforeEach(() => {
    verify.mockReset();
    guard = new AuthGuard(jwtService);
  });

  it('rejects a request without an authorization header', () => {
    const { context } = contextFor();

    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
    expect(verify).not.toHaveBeenCalled();
  });

  it('rejects a bearer header with extra text', () => {
    const { context } = contextFor('Bearer valid-token extra');

    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
    expect(verify).not.toHaveBeenCalled();
  });

  it('verifies a bearer token and attaches its user claims to the request', () => {
    const payload = { sub: 12, role: 'ADMIN', email: 'admin@example.com' };
    const { context, request } = contextFor('Bearer valid-token');
    verify.mockReturnValue(payload);

    expect(guard.canActivate(context)).toBe(true);
    expect(verify).toHaveBeenCalledWith('valid-token');
    expect(request).toHaveProperty('user', { sub: 12, role: 'ADMIN' });
  });

  it('rejects an invalid token', () => {
    const { context } = contextFor('Bearer invalid-token');
    verify.mockImplementation(() => {
      throw new Error('invalid token');
    });

    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });
});
