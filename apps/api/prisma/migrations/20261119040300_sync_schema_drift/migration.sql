-- AlterTable
ALTER TABLE "assets" ADD COLUMN     "assigned_to_id" TEXT;

-- AlterTable
ALTER TABLE "maintenance_records" ADD COLUMN     "vendor_id" TEXT,
ALTER COLUMN "technician" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "vendors_name_key" ON "vendors"("name");

-- AddForeignKey
ALTER TABLE "assets" ADD CONSTRAINT "assets_assigned_to_id_fkey" FOREIGN KEY ("assigned_to_id") REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_records" ADD CONSTRAINT "maintenance_records_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "vendors"("id") ON DELETE SET NULL ON UPDATE CASCADE;
