-- CreateEnum
CREATE TYPE "TravelClass" AS ENUM ('economy', 'business', 'first');
CREATE TYPE "PaymentMethod" AS ENUM ('card', 'ewallet', 'bank');
CREATE TYPE "PaymentStatus" AS ENUM ('pending', 'completed', 'failed', 'refunded');

-- CreateTable
CREATE TABLE "tickets" (
    "id" SERIAL NOT NULL,
    "travel_class" "TravelClass" NOT NULL,
    "is_lap_infant" BOOLEAN NOT NULL DEFAULT false,
    "fare" DECIMAL(10,2) NOT NULL,
    "seat_number" VARCHAR(4),
    "booking_id" INTEGER NOT NULL,
    "passenger_id" INTEGER NOT NULL,
    "flight_id" INTEGER NOT NULL,
    "seat_id" INTEGER,
    CONSTRAINT "tickets_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "tickets_seat_id_key" ON "tickets"("seat_id");
CREATE UNIQUE INDEX "tickets_passenger_id_flight_id_key" ON "tickets"("passenger_id", "flight_id");
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_passenger_id_fkey" FOREIGN KEY ("passenger_id") REFERENCES "passengers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_flight_id_fkey" FOREIGN KEY ("flight_id") REFERENCES "flights"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_seat_id_fkey" FOREIGN KEY ("seat_id") REFERENCES "flight_seats"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "payments" (
    "id" SERIAL NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'pending',
    "reference" VARCHAR(50) NOT NULL,
    "paid_at" TIMESTAMP(3),
    "booking_id" INTEGER NOT NULL,
    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "payments_reference_key" ON "payments"("reference");
CREATE UNIQUE INDEX "payments_booking_id_key" ON "payments"("booking_id");
ALTER TABLE "payments" ADD CONSTRAINT "payments_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
