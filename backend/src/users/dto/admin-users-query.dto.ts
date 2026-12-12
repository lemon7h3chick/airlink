import { IsEnum, IsOptional } from 'class-validator';
import { UserRole, UserStatus } from '../../generated/prisma/enums';
export class AdminUsersQueryDto {
  @IsOptional() @IsEnum(UserRole) role?: UserRole;
  @IsOptional() @IsEnum(UserStatus) status?: UserStatus;
}
