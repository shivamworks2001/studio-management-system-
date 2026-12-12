import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db } from "../../src/lib/db";
import { Actor } from "../../src/lib/auth";
import { list, mutate, invoiceTotals } from "../../src/lib/service";
let a: Actor,
  b: Actor,
  clientA: any,
  clientB: any,
  booking: any,
  project: any,
  equipment: any;
const tenantIds: string[] = [];
before(async () => {
  const plan = await db.plan.findUniqueOrThrow({
    where: { name: "Professional" },
  });
  for (const name of ["A", "B"]) {
    const tenant = await db.tenant.create({
      data: {
        name: "TEST " + name,
        slug: "test-" + randomUUID(),
        email: "test@example.com",
        subscription: {
          create: {
            planId: plan.id,
            status: "ACTIVE",
            expiresAt: new Date(Date.now() + 86400000),
          },
        },
      },
    });
    tenantIds.push(tenant.id);
    const user = await db.user.create({
      data: {
        tenantId: tenant.id,
        name: "Test Owner",
        email: randomUUID() + "@example.com",
        role: "STUDIO_OWNER",
        passwordHash: "not-a-login",
      },
    });
    const actor = await db.user.findUniqueOrThrow({
      where: { id: user.id },
      include: {
        tenant: { include: { subscription: { include: { plan: true } } } },
      },
    });
    if (name === "A") a = actor;
    else b = actor;
  }
  clientA = await mutate(a, "clients", {
    name: "Client A",
    email: "a@example.com",
    phone: "123",
  });
  clientB = await mutate(b, "clients", {
    name: "Client B",
    email: "b@example.com",
    phone: "456",
  });
  booking = await mutate(a, "bookings", {
    name: "Test booking",
    clientId: clientA.id,
    startsAt: "2027-01-01T10:00:00Z",
    endsAt: "2027-01-01T15:00:00Z",
    location: "Mumbai",
    status: "CONFIRMED",
  });
  project = await mutate(a, "projects", {
    name: "Test project",
    bookingId: booking.id,
    dueAt: "2027-02-01",
  });
  equipment = await mutate(a, "equipment", {
    name: "Test camera",
    serialNumber: "TEST-" + randomUUID(),
  });
});
after(async () => {
  const order = [
    "auditLog",
    "payment",
    "invoiceItem",
    "invoice",
    "equipmentAllocation",
    "projectTask",
    "projectMember",
    "project",
    "booking",
    "equipment",
    "client",
    "subscription",
    "user",
    "tenant",
  ];
  for (const model of order) {
    await (db as any)[model].deleteMany({
      where:
        model === "tenant"
          ? { id: { in: tenantIds } }
          : { tenantId: { in: tenantIds } },
    });
  }
  await db.$disconnect();
});
test("List and ID tampering cannot expose or update another tenant", async () => {
  const result = await list(a, "clients");
  assert.ok(result.records.some((r: any) => r.id === clientA.id));
  assert.ok(!result.records.some((r: any) => r.id === clientB.id));
  await assert.rejects(
    () =>
      mutate(
        a,
        "clients",
        { name: "Hacked", email: "hack@example.com", phone: "123" },
        clientB.id,
      ),
    /not found/,
  );
});
test("Cross-tenant foreign keys rejected by service and database", async () => {
  await assert.rejects(
    () =>
      mutate(a, "bookings", {
        name: "Cross tenant",
        clientId: clientB.id,
        startsAt: "2027-02-01",
        endsAt: "2027-02-02",
        location: "Mumbai",
      }),
    /unavailable/,
  );
  await assert.rejects(() =>
    db.booking.create({
      data: {
        tenantId: a.tenantId!,
        name: "Bypass attempt",
        clientId: clientB.id,
        startsAt: new Date("2027-02-01"),
        endsAt: new Date("2027-02-02"),
        location: "Mumbai",
      },
    }),
  );
});
test("Concurrent equipment allocations cannot overlap", async () => {
  const body = {
    name: "Allocation",
    equipmentId: equipment.id,
    projectId: project.id,
    startsAt: "2027-01-01T10:00:00Z",
    endsAt: "2027-01-01T15:00:00Z",
  };
  const results = await Promise.allSettled([
    mutate(a, "allocations", body),
    mutate(a, "allocations", body),
  ]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(results.filter((r) => r.status === "rejected").length, 1);
});
test("Invoices enforce issuance, decimal balance and immutable payments", async () => {
  const inv = await mutate(a, "invoices", {
    name: "Test invoice",
    clientId: clientA.id,
    dueAt: "2027-01-10",
  });
  await mutate(a, "invoice-items", {
    name: "Package",
    invoiceId: inv.id,
    quantity: 1,
    unitPrice: 1000,
    taxRate: 18,
  });
  await assert.rejects(
    () =>
      mutate(a, "payments", {
        name: "Advance",
        invoiceId: inv.id,
        amount: 100,
        date: "2027-01-01",
        reference: randomUUID(),
      }),
    /Issue/,
  );
  await mutate(
    a,
    "invoices",
    {
      name: inv.name,
      clientId: clientA.id,
      dueAt: "2027-01-10",
      status: "ISSUED",
    },
    inv.id,
  );
  await mutate(a, "payments", {
    name: "Advance",
    invoiceId: inv.id,
    amount: 500,
    date: "2027-01-01",
    reference: randomUUID(),
  });
  assert.equal(
    (await invoiceTotals(db, a.tenantId!, inv.id)).balance,
    "680.00",
  );
  await assert.rejects(
    () =>
      mutate(a, "payments", {
        name: "Overpay",
        invoiceId: inv.id,
        amount: 681,
        date: "2027-01-01",
        reference: randomUUID(),
      }),
    /balance/,
  );
  await assert.rejects(
    () =>
      mutate(a, "invoice-items", {
        name: "Tamper",
        invoiceId: inv.id,
        quantity: 1,
        unitPrice: 1,
        taxRate: 18,
      }),
    /draft/,
  );
});
test("Unassigned staff and clients are row-scoped", async () => {
  const staff = { ...a, role: "PHOTOGRAPHER" } as Actor;
  assert.equal((await list(staff, "projects")).count, 0);
  await assert.rejects(() => list(staff, "payments"), /role/);
  const client = { ...a, role: "CLIENT", clientId: clientA.id } as Actor;
  assert.equal((await list(client, "bookings")).count, 1);
  assert.equal(
    (await list({ ...client, clientId: clientB.id }, "bookings")).count,
    0,
  );
  await assert.rejects(() => mutate(client, "bookings", {}), /role/);
});
test("Expired subscriptions and limits block writes", async () => {
  const expired = {
    ...a,
    tenant: {
      ...a.tenant!,
      subscription: { ...a.tenant!.subscription!, expiresAt: new Date(0) },
    },
  } as Actor;
  await assert.rejects(
    () =>
      mutate(expired, "clients", {
        name: "Expired",
        email: "e@example.com",
        phone: "123",
      }),
    /expired/,
  );
  const capped = {
    ...a,
    tenant: {
      ...a.tenant!,
      subscription: {
        ...a.tenant!.subscription!,
        plan: { ...a.tenant!.subscription!.plan, maxBookings: 0 },
      },
    },
  } as Actor;
  await assert.rejects(
    () =>
      mutate(capped, "bookings", {
        name: "Capped",
        clientId: clientA.id,
        startsAt: "2027-03-01",
        endsAt: "2027-03-02",
        location: "Mumbai",
      }),
    /limit/,
  );
});
