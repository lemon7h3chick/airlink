import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { UsersService } from '../users/users.service';
import { RegisterDto } from './dto/register.dto';
import * as bcrypt from 'bcrypt';
import { Prisma } from '../generated/prisma/client';
import { UserStatus } from '../generated/prisma/enums';
import { LoginDto } from './dto/login.dto';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async register(registerDto: RegisterDto) {
    const email = registerDto.email.trim().toLowerCase();

    if ((await this.usersService.findOne(email)) !== null) {
      throw new ConflictException(
        'The email is already exist. Please login instead.',
      );
    }

    try {
      const passwordHash = await bcrypt.hash(registerDto.password, 12);
      const user = await this.usersService.create({
        email: email,
        passwordHash: passwordHash,
        fullName: registerDto.fullName,
        phone: registerDto.phone,
      });

      const accessToken = await this.jwtService.signAsync({
        sub: user.id,
        role: user.role,
      });
      return {
        accessToken,
        tokenType: 'Bearer',
        user: {
          email: user.email,
          fullName: user.fullName,
          phone: user.phone,
          status: user.status,
          createdAt: user.createdAt,
        },
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'The email is already exist. Please login instead.',
        );
      }

      throw error;
    }
  }

  async login(loginDto: LoginDto) {
    const email = loginDto.email.trim().toLowerCase();
    const user = await this.usersService.findOne(email);

    if (
      !user ||
      user.status !== UserStatus.ACTIVE ||
      !(await bcrypt.compare(loginDto.password, user.passwordHash))
    ) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      role: user.role,
    });

    return {
      accessToken,
      tokenType: 'Bearer',
      user: {
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        status: user.status,
        createdAt: user.createdAt,
      },
    };
  }
}
