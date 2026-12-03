import {
  IsEmail,
  IsNotEmpty,
  IsPhoneNumber,
  IsString,
  IsStrongPassword,
} from 'class-validator';

export class RegisterDto {
  @IsEmail()
  email!: string;

  @IsStrongPassword()
  password!: string;

  @IsNotEmpty()
  @IsString()
  fullName!: string;

  @IsPhoneNumber('PH')
  phone!: string;
}
