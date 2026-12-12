import { requireUser, AppError } from "@/lib/auth";

import { db } from "@/lib/db";

import { authorize, scope, delegate, invoiceTotals } from "@/lib/service";

import { json, failure } from "@/lib/http";

import { totals } from "@/lib/money";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ module: string; id: string }> },
) {
  try {
    const actor = await requireUser();
    const { module, id } = await params;
    await authorize(actor, module);
    const record = await delegate(db, module).findFirst({
      where: { ...(await scope(actor, module)), id },
    });
    if (!record) throw new AppError("Not found", 404);
    const data: any = {
      record: {
        ...record,
        passwordHash: undefined,
        shareTokenHash: undefined,
        objectKey: undefined,
        previewKey: undefined,
      },
      related: {},
    };
    const where = { tenantId: actor.tenantId!, deletedAt: null };

    if (module === "clients") {
      data.related.bookings = await db.booking.findMany({
        where: { ...where, clientId: id },
        take: 100,
        orderBy: { startsAt: "desc" },
      });

      if (["STUDIO_OWNER", "ACCOUNTANT"].includes(actor.role))
        data.related.payments = await db.payment.findMany({
          where: { ...where, invoice: { clientId: id } },
          take: 100,
          orderBy: { date: "desc" },
        });

      data.related.communications = await db.communication.findMany({
        where: { ...where, clientId: id },
        take: 100,
        orderBy: { date: "desc" },
      });
    }

    if (module === "invoices") {
      data.totals = await invoiceTotals(db, actor.tenantId!, id);
      data.related.items = await db.invoiceItem.findMany({
        where: { ...where, invoiceId: id },
      });
      data.related.payments = await db.payment.findMany({
        where: { ...where, invoiceId: id },
      });
    }

    if (module === "quotations") {
      const p = await db.package.findFirst({
        where: { ...where, id: record.packageId },
      });
      if (p)
        data.totals = totals(
          [
            {
              quantity: 1,
              unitPrice: record.quotedPrice ?? p.price,
              taxRate: record.quotedTaxRate ?? p.taxRate,
            },
          ],
          record.discount,
        );
    }

    if (module === "projects") {
      data.related.tasks = await db.projectTask.findMany({
        where: { ...where, projectId: id },
      });
      data.related.milestones = await db.projectMilestone.findMany({
        where: { ...where, projectId: id },
      });
      data.related.assignments = await db.projectMember.findMany({
        where: { ...where, projectId: id },
        include: { employee: { select: { name: true } } },
      });
    }

    if (module === "bookings") {
      data.related.events = await db.bookingEvent.findMany({
        where: { ...where, bookingId: id },
      });
      if (["STUDIO_OWNER", "ACCOUNTANT"].includes(actor.role)) {
        const invoices = await db.invoice.findMany({
          where: { ...where, bookingId: id, status: "ISSUED" },
        });
        const amounts = await Promise.all(
          invoices.map((i) => invoiceTotals(db, actor.tenantId!, i.id)),
        );
        data.totals = {
          total: amounts.reduce((s, t) => s + Number(t.total), 0).toFixed(2),
          paid: amounts.reduce((s, t) => s + Number(t.paid), 0).toFixed(2),
          balance: amounts
            .reduce((s, t) => s + Number(t.balance), 0)
            .toFixed(2),
        };
      }
    }

    if (module === "equipment") {
      data.related.allocations = await db.equipmentAllocation.findMany({
        where: {
          ...where,
          equipmentId: id,
          ...(actor.role === "PHOTOGRAPHER" ||
          actor.role === "VIDEOGRAPHER" ||
          actor.role === "EDITOR"
            ? await scope(actor, "allocations")
            : {}),
        },
      });
      data.related.maintenance = await db.maintenance.findMany({
        where: { ...where, equipmentId: id },
      });
    }

    return json(data);
  } catch (e) {
    return failure(e);
  }
}
