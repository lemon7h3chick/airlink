import { IsEnum, IsOptional } from 'class-validator';
import { UserRole, UserStatus } from '../../generated/prisma/enums';
export class UpdateAdminUserDto {
  @IsOptional() @IsEnum(UserRole) role?: UserRole;
  @IsOptional() @IsEnum(UserStatus) status?: UserStatus;
}
