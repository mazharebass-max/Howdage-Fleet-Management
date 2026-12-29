CREATE TABLE "TripFuelRecord" (
  "id" TEXT NOT NULL,
  "bookingId" TEXT NOT NULL,
  "estimatedDistanceKm" DOUBLE PRECISION,
  "fuelEfficiencyKmPerLitre" DOUBLE PRECISION,
  "fuelPricePerLitre" DECIMAL(10,3),
  "estimatedLitres" DOUBLE PRECISION,
  "estimatedCost" DECIMAL(12,2),
  "actualDistanceKm" DOUBLE PRECISION,
  "actualLitres" DOUBLE PRECISION,
  "actualCost" DECIMAL(12,2),
  "source" TEXT NOT NULL DEFAULT 'MANUAL',
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TripFuelRecord_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "TripFuelRecord_bookingId_key" ON "TripFuelRecord"("bookingId");
CREATE INDEX "TripFuelRecord_createdAt_idx" ON "TripFuelRecord"("createdAt");
ALTER TABLE "TripFuelRecord" ADD CONSTRAINT "TripFuelRecord_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
