-- CreateEnum
CREATE TYPE "AircraftCabinLayout" AS ENUM ('economy_only', 'economy_business', 'all_classes');

-- Add aircraft cabin configuration; existing aircraft default to Economy only.
ALTER TABLE "aircrafts" ADD COLUMN "cabin_layout" "AircraftCabinLayout" NOT NULL DEFAULT 'economy_only';

-- Persist the class assigned to each seat in a flight inventory.
ALTER TABLE "flight_seats" ADD COLUMN "travel_class" "TravelClass" NOT NULL DEFAULT 'economy';
