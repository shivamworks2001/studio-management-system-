ALTER TABLE "Quotation" ADD COLUMN "quotedPrice" DECIMAL(14,2), ADD COLUMN "quotedTaxRate" DECIMAL(5,2), ADD COLUMN "packageName" TEXT;
UPDATE "Quotation" q SET "quotedPrice"=p.price,"quotedTaxRate"=p."taxRate","packageName"=p.name FROM "Package" p WHERE q."packageId"=p.id AND q."tenantId"=p."tenantId";
