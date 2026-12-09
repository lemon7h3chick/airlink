-- CreateTable
CREATE TABLE "aircrafts" (
    "id" SERIAL NOT NULL,
    "model" VARCHAR(100) NOT NULL,
    "seat_capacity" INTEGER NOT NULL,
    "registration" VARCHAR(20) NOT NULL,
    "airline_id" INTEGER NOT NULL,

    CONSTRAINT "aircrafts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "aircrafts_registration_key" ON "aircrafts"("registration");

-- AddForeignKey
ALTER TABLE "aircrafts" ADD CONSTRAINT "aircrafts_airline_id_fkey" FOREIGN KEY ("airline_id") REFERENCES "airlines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
