import { UserRole } from '../generated/prisma/enums';

export type BookingRequestUser = {
  sub: number;
  role: UserRole;
};
