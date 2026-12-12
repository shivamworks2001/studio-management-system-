import { db } from "./db";
import { Actor } from "./auth";
import { authorize } from "./service";
export async function analytics(actor: Actor) {
  await Promise.all(
    ["payments", "expenses", "invoices"].map((m) => authorize(actor, m)),
  );
  const where = { tenantId: actor.tenantId!, deletedAt: null };
  const [bookings, projects, leads, equipment, allocations] = await Promise.all(
    [
      db.booking.findMany({
        where,
        include: { package: { select: { name: true } } },
      }),
      db.project.findMany({
        where,
        include: {
          booking: {
            include: {
              invoice_bookingId: {
                where: { deletedAt: null },
                include: { payment_invoiceId: { where: { deletedAt: null } } },
              },
            },
          },
          expense_projectId: { where: { deletedAt: null } },
        },
      }),
      db.lead.groupBy({ by: ["status"], where, _count: true }),
      db.equipment.findMany({ where, select: { id: true, name: true } }),
      db.equipmentAllocation.findMany({
        where: {
          ...where,
          endsAt: { gt: new Date(Date.now() - 30 * 86400000) },
          startsAt: { lt: new Date() },
        },
      }),
    ],
  );
  const packageCounts: Record<string, number> = {};
  for (const b of bookings) {
    const name = b.package?.name || "Custom shoot";
    packageCounts[name] = (packageCounts[name] || 0) + 1;
  }
  const profitability = projects.map((p) => {
    const revenue = p.booking.invoice_bookingId.reduce(
      (s, i) =>
        s + i.payment_invoiceId.reduce((v, pay) => v + Number(pay.amount), 0),
      0,
    );
    const expenses = p.expense_projectId.reduce(
      (s, e) => s + Number(e.amount),
      0,
    );
    return { name: p.name, revenue, expenses, profit: revenue - expenses };
  });
  const now = Date.now(),
    start = now - 30 * 86400000;
  const utilization = equipment.map((e) => ({
    name: e.name,
    hours: Math.round(
      allocations
        .filter((a) => a.equipmentId === e.id)
        .reduce(
          (s, a) =>
            s +
            Math.max(
              0,
              Math.min(
                a.endsAt.getTime(),
                a.returnedAt?.getTime() || now,
                now,
              ) - Math.max(a.startsAt.getTime(), start),
            ),
          0,
        ) / 3600000,
    ),
  }));
  return {
    packageCounts,
    profitability,
    utilization,
    leads,
    cancelled: bookings.filter((b) => b.status === "CANCELLED").length,
    completed: bookings.filter((b) => b.status === "COMPLETED").length,
  };
}
