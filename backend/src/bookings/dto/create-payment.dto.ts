import { Transform, Type } from 'class-transformer';
import { IsEnum, IsInt, Min } from 'class-validator';
import { PaymentMethod } from '../../generated/prisma/enums';

export class CreatePaymentDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  bookingId!: number;

  @Transform(({ value }) =>
    typeof value === 'string' ? value.toUpperCase() : value,
  )
  @IsEnum(PaymentMethod)
  method!: PaymentMethod;
}
