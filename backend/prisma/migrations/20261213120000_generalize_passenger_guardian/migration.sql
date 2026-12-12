ALTER TABLE "passengers" RENAME COLUMN "lap_guardian_passenger_id" TO "guardian_passenger_id";

ALTER INDEX "passengers_lap_guardian_passenger_id_idx" RENAME TO "passengers_guardian_passenger_id_idx";

ALTER TABLE "passengers"
RENAME CONSTRAINT "passengers_lap_guardian_passenger_id_fkey" TO "passengers_guardian_passenger_id_fkey";
