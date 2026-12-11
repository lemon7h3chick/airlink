-- CreateTable
CREATE TABLE "flight_seats" (
    "id" SERIAL NOT NULL,
    "seat_number" VARCHAR(4) NOT NULL,
    "is_promo" BOOLEAN NOT NULL DEFAULT false,
    "is_available" BOOLEAN NOT NULL DEFAULT true,
    "flight_id" INTEGER NOT NULL,

    CONSTRAINT "flight_seats_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "flight_seats_flight_id_seat_number_key" ON "flight_seats"("flight_id", "seat_number");

-- AddForeignKey
ALTER TABLE "flight_seats" ADD CONSTRAINT "flight_seats_flight_id_fkey" FOREIGN KEY ("flight_id") REFERENCES "flights"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
