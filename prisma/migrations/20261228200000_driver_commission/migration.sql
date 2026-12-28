CREATE TYPE "CommissionStatus" AS ENUM ('APPROVED', 'PARTIALLY_PAID', 'PAID');

CREATE TABLE "DriverCommission" (
  "id" TEXT NOT NULL,
  "reference" TEXT NOT NULL,
  "bookingId" TEXT NOT NULL,
  "driverId" TEXT NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "status" "CommissionStatus" NOT NULL DEFAULT 'APPROVED',
  "notes" TEXT,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DriverCommission_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "DriverCommissionPayment" (
  "id" TEXT NOT NULL,
  "reference" TEXT NOT NULL,
  "commissionId" TEXT NOT NULL,
  "driverId" TEXT NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "method" TEXT,
  "notes" TEXT,
  "recordedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DriverCommissionPayment_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "DriverCommission_reference_key" ON "DriverCommission"("reference");
CREATE UNIQUE INDEX "DriverCommission_bookingId_key" ON "DriverCommission"("bookingId");
CREATE INDEX "DriverCommission_driverId_createdAt_idx" ON "DriverCommission"("driverId", "createdAt");
CREATE INDEX "DriverCommission_status_createdAt_idx" ON "DriverCommission"("status", "createdAt");
CREATE UNIQUE INDEX "DriverCommissionPayment_reference_key" ON "DriverCommissionPayment"("reference");
CREATE INDEX "DriverCommissionPayment_driverId_paidAt_idx" ON "DriverCommissionPayment"("driverId", "paidAt");
CREATE INDEX "DriverCommissionPayment_commissionId_paidAt_idx" ON "DriverCommissionPayment"("commissionId", "paidAt");
ALTER TABLE "DriverCommission" ADD CONSTRAINT "DriverCommission_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DriverCommission" ADD CONSTRAINT "DriverCommission_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "Driver"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DriverCommissionPayment" ADD CONSTRAINT "DriverCommissionPayment_commissionId_fkey" FOREIGN KEY ("commissionId") REFERENCES "DriverCommission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DriverCommissionPayment" ADD CONSTRAINT "DriverCommissionPayment_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "Driver"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
