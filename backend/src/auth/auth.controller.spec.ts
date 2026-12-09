import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';

describe('AuthController', () => {
  const register = jest.fn();
  const login = jest.fn();
  const authService = { register, login } as unknown as AuthService;
  let controller: AuthController;

  beforeEach(() => {
    register.mockReset();
    login.mockReset();
    controller = new AuthController(authService);
  });

  it('passes registration data to AuthService', () => {
    const data = { email: 'user@example.com' } as RegisterDto;
    const result = { email: data.email };
    register.mockReturnValue(result);

    expect(controller.register(data)).toBe(result);
    expect(register).toHaveBeenCalledWith(data);
  });

  it('passes login data to AuthService', () => {
    const data = { email: 'user@example.com', password: 'password' } as LoginDto;
    const result = { accessToken: 'token' };
    login.mockReturnValue(result);

    expect(controller.login(data)).toBe(result);
    expect(login).toHaveBeenCalledWith(data);
  });
});
