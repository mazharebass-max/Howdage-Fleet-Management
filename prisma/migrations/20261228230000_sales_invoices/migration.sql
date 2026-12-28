CREATE TYPE "SaleType" AS ENUM ('CASH','CREDIT');
CREATE TYPE "VatTreatment" AS ENUM ('STANDARD','ZERO_RATED','EXEMPT','OUT_OF_SCOPE');
CREATE TYPE "SalesInvoiceStatus" AS ENUM ('PAID','PARTIALLY_PAID','UNPAID');
CREATE TABLE "SalesInvoice" (
 "id" TEXT NOT NULL, "invoiceNumber" TEXT NOT NULL, "bookingId" TEXT NOT NULL, "customerId" TEXT NOT NULL,
 "invoiceDate" TIMESTAMP(3) NOT NULL, "saleType" "SaleType" NOT NULL, "vatTreatment" "VatTreatment" NOT NULL,
 "vatRate" DECIMAL(5,2) NOT NULL, "subtotal" DECIMAL(14,2) NOT NULL, "vatAmount" DECIMAL(14,2) NOT NULL,
 "total" DECIMAL(14,2) NOT NULL, "paidAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
 "status" "SalesInvoiceStatus" NOT NULL DEFAULT 'UNPAID', "journalEntryId" TEXT NOT NULL, "description" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "SalesInvoice_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "ReceiptAllocation" (
 "id" TEXT NOT NULL, "receiptJournalEntryId" TEXT NOT NULL, "invoiceId" TEXT NOT NULL,
 "amount" DECIMAL(14,2) NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "ReceiptAllocation_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SalesInvoice_invoiceNumber_key" ON "SalesInvoice"("invoiceNumber");
CREATE UNIQUE INDEX "SalesInvoice_bookingId_key" ON "SalesInvoice"("bookingId");
CREATE UNIQUE INDEX "SalesInvoice_journalEntryId_key" ON "SalesInvoice"("journalEntryId");
CREATE INDEX "SalesInvoice_customerId_status_invoiceDate_idx" ON "SalesInvoice"("customerId","status","invoiceDate");
CREATE INDEX "SalesInvoice_invoiceDate_status_idx" ON "SalesInvoice"("invoiceDate","status");
CREATE UNIQUE INDEX "ReceiptAllocation_receiptJournalEntryId_invoiceId_key" ON "ReceiptAllocation"("receiptJournalEntryId","invoiceId");
CREATE INDEX "ReceiptAllocation_invoiceId_idx" ON "ReceiptAllocation"("invoiceId");
ALTER TABLE "SalesInvoice" ADD CONSTRAINT "SalesInvoice_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SalesInvoice" ADD CONSTRAINT "SalesInvoice_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SalesInvoice" ADD CONSTRAINT "SalesInvoice_journalEntryId_fkey" FOREIGN KEY ("journalEntryId") REFERENCES "JournalEntry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ReceiptAllocation" ADD CONSTRAINT "ReceiptAllocation_receiptJournalEntryId_fkey" FOREIGN KEY ("receiptJournalEntryId") REFERENCES "JournalEntry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ReceiptAllocation" ADD CONSTRAINT "ReceiptAllocation_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "SalesInvoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
