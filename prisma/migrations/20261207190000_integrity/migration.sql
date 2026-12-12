CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE "EquipmentAllocation" ADD CONSTRAINT "allocation_no_overlap"
EXCLUDE USING gist ("tenantId" WITH =, "equipmentId" WITH =, tsrange("startsAt", "endsAt", '[)') WITH &&)
WHERE ("deletedAt" IS NULL AND "returnedAt" IS NULL);
ALTER TABLE "EquipmentAllocation" ADD CONSTRAINT "allocation_valid_period" CHECK ("endsAt" > "startsAt");
ALTER TABLE "Booking" ADD CONSTRAINT "booking_valid_period" CHECK ("endsAt" > "startsAt");
ALTER TABLE "BookingEvent" ADD CONSTRAINT "event_valid_period" CHECK ("endsAt" > "startsAt");
ALTER TABLE "Leave" ADD CONSTRAINT "leave_valid_period" CHECK ("endsAt" > "startsAt");
ALTER TABLE "Payment" ADD CONSTRAINT "positive_payment" CHECK ("amount" > 0);
ALTER TABLE "Expense" ADD CONSTRAINT "positive_expense" CHECK ("amount" >= 0);
ALTER TABLE "InvoiceItem" ADD CONSTRAINT "valid_invoice_item" CHECK ("quantity" > 0 AND "unitPrice" >= 0 AND "taxRate" BETWEEN 0 AND 100);
ALTER TABLE "Package" ADD CONSTRAINT "valid_package_price" CHECK ("price" >= 0 AND "taxRate" BETWEEN 0 AND 100);
ALTER TABLE "Invoice" ADD CONSTRAINT "positive_discount" CHECK ("discount" >= 0);
ALTER TABLE "User" ADD CONSTRAINT "user_tenant_unique" UNIQUE ("tenantId", "id");
ALTER TABLE "User" ADD CONSTRAINT "user_client_same_tenant" FOREIGN KEY ("tenantId","clientId") REFERENCES "Client" ("tenantId","id");
ALTER TABLE "Employee" ADD CONSTRAINT "employee_user_same_tenant" FOREIGN KEY ("tenantId","userId") REFERENCES "User" ("tenantId","id");
ALTER TABLE "User" ADD CONSTRAINT "user_role_tenant" CHECK (("role" = 'SUPER_ADMIN' AND "tenantId" IS NULL) OR ("role" <> 'SUPER_ADMIN' AND "tenantId" IS NOT NULL));
