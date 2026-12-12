ALTER TABLE "passengers" ADD COLUMN "lap_guardian_passenger_id" INTEGER;

CREATE INDEX "passengers_lap_guardian_passenger_id_idx" ON "passengers"("lap_guardian_passenger_id");

ALTER TABLE "passengers"
ADD CONSTRAINT "passengers_lap_guardian_passenger_id_fkey"
FOREIGN KEY ("lap_guardian_passenger_id") REFERENCES "passengers"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
