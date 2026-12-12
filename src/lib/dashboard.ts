import { db } from "./db";
import { Actor } from "./auth";
import { scope, invoiceTotals, authorize } from "./service";
export async function dashboard(actor: Actor) {
  const where = { tenantId: actor.tenantId!, deletedAt: null };
  async function can(module: string) {
    try {
      await authorize(actor, module);
      return true;
    } catch {
      return false;
    }
  }
  const [
    canBookings,
    canProjects,
    canTasks,
    canEmployees,
    canPayments,
    canExpenses,
    canInvoices,
  ] = await Promise.all(
    [
      "bookings",
      "projects",
      "tasks",
      "employees",
      "payments",
      "expenses",
      "invoices",
    ].map(can),
  );
  const financial = canPayments && canExpenses && canInvoices;
  const [
    bookings,
    projects,
    tasks,
    employees,
    activities,
    payments,
    expenses,
    invoices,
  ] = await Promise.all([
    canBookings
      ? db.booking.findMany({
          where: await scope(actor, "bookings"),
          include: { client: true },
          orderBy: { startsAt: "asc" },
        })
      : [],
    canProjects
      ? db.project.findMany({
          where: await scope(actor, "projects"),
          orderBy: { dueAt: "asc" },
        })
      : [],
    canTasks
      ? db.projectTask.findMany({ where: await scope(actor, "tasks") })
      : [],
    canEmployees
      ? db.employee.findMany({
          where,
          select: { id: true, name: true, designation: true },
          take: 5,
        })
      : [],
    ["STUDIO_OWNER", "STUDIO_ADMIN"].includes(actor.role)
      ? db.auditLog.findMany({
          where: { tenantId: actor.tenantId },
          orderBy: { createdAt: "desc" },
          take: 5,
        })
      : [],
    financial ? db.payment.findMany({ where }) : [],
    financial ? db.expense.findMany({ where }) : [],
    financial
      ? db.invoice.findMany({ where: { ...where, status: "ISSUED" } })
      : [],
  ]);
  const balances = await Promise.all(
    invoices.map((i) => invoiceTotals(db, actor.tenantId!, i.id)),
  );
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthly = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    return {
      month: d.toLocaleDateString("en-GB", { month: "short" }),
      revenue: payments
        .filter((p) => p.date >= d && p.date < end)
        .reduce((s, p) => s + Number(p.amount), 0),
      expenses: expenses
        .filter((p) => p.date >= d && p.date < end)
        .reduce((s, p) => s + Number(p.amount), 0),
      bookings: bookings.filter((b) => b.startsAt >= d && b.startsAt < end)
        .length,
    };
  });
  return {
    financial,
    totalRevenue: payments.reduce((s, p) => s + Number(p.amount), 0),
    monthlyRevenue: payments
      .filter((p) => p.date >= start)
      .reduce((s, p) => s + Number(p.amount), 0),
    totalExpenses: expenses.reduce((s, p) => s + Number(p.amount), 0),
    pending: balances.reduce((s, b) => s + Number(b.balance), 0),
    bookingCount: bookings.length,
    activeBookingCount: bookings.filter(
      (b) => !["COMPLETED", "CANCELLED"].includes(b.status),
    ).length,
    today: bookings.filter(
      (b) =>
        b.startsAt.toDateString() === now.toDateString() &&
        b.status !== "CANCELLED",
    ).length,
    activeProjects: projects.filter((p) => p.status !== "COMPLETED").length,
    pendingEditing: tasks.filter((t) => t.status !== "COMPLETED").length,
    pendingDelivery: projects.filter((p) => p.status === "DELIVERY").length,
    upcoming: bookings
      .filter((b) => b.endsAt >= now && b.status !== "CANCELLED")
      .slice(0, 4),
    projects: projects.filter((p) => p.status !== "COMPLETED").slice(0, 4),
    employees,
    activities,
    monthly,
  };
}
