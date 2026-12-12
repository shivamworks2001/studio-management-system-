import test from "node:test";
import assert from "node:assert/strict";
import { totals } from "../src/lib/money";
import { allowed } from "../src/lib/policy";
import { schemaFor, registerSchema } from "../src/lib/validation";
test("GST and partial payments use exact decimal calculations", () => {
  assert.deepEqual(
    totals([{ quantity: 3, unitPrice: "199.99", taxRate: 18 }], 0, 100),
    {
      subtotal: "599.97",
      tax: "107.99",
      total: "707.96",
      paid: "100.00",
      balance: "607.96",
    },
  );
});
test("Discount is applied before tax", () => {
  assert.equal(
    totals([{ quantity: 1, unitPrice: 1000, taxRate: 18 }], 100).total,
    "1062.00",
  );
});
test("Discount cannot exceed subtotal", () => {
  assert.throws(() =>
    totals([{ quantity: 1, unitPrice: 100, taxRate: 18 }], 101),
  );
});
test("Role boundaries deny finance to creative staff and studio access to platform admin", () => {
  assert.equal(allowed("PHOTOGRAPHER", "payments"), false);
  assert.equal(allowed("CLIENT", "clients"), false);
  assert.equal(allowed("CLIENT", "invoices", true), false);
  assert.equal(allowed("SUPER_ADMIN", "clients"), false);
  assert.equal(allowed("ACCOUNTANT", "invoices", true), true);
  assert.equal(allowed("STUDIO_ADMIN", "payments", true), false);
});
test("Booking validation rejects reversed dates and injected tenant fields", () => {
  const b = {
    name: "Shoot",
    clientId: "9c872082-ab32-486a-8328-12df43d734d0",
    startsAt: "2026-12-09T12:00:00Z",
    endsAt: "2026-12-09T11:00:00Z",
    location: "Mumbai",
  };
  assert.equal(schemaFor("bookings").safeParse(b).success, false);
  assert.equal(
    schemaFor("bookings").safeParse({
      ...b,
      endsAt: "2026-12-09T15:00:00Z",
      tenantId: "evil",
    }).success,
    false,
  );
});
test("Registration and invoice validation enforce strong inputs", () => {
  assert.equal(
    registerSchema.safeParse({
      name: "Raj",
      studio: "Raj Studio",
      email: "raj@example.com",
      password: "short",
    }).success,
    false,
  );
  assert.equal(
    schemaFor("invoice-items").safeParse({
      name: "Package",
      invoiceId: "9c872082-ab32-486a-8328-12df43d734d0",
      quantity: 0,
      unitPrice: 100,
      taxRate: 101,
    }).success,
    false,
  );
});
