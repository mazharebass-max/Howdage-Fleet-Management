ALTER TABLE "Booking"
  ADD COLUMN "mapTotalDistanceKm" DOUBLE PRECISION,
  ADD COLUMN "mapTotalDurationMinutes" DOUBLE PRECISION,
  ADD COLUMN "mapRouteJson" JSONB;
