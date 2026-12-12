import { Prisma } from "@prisma/client";

import { db } from "./db";

import { catalog } from "./catalog";

import { schemaFor, progressSchema } from "./validation";

import { Actor, AppError } from "./auth";

import { allowed, staffRoles } from "./policy";

import { totals } from "./money";

// Delegates are selected exclusively from the server-owned module catalog.

export function delegate(tx: any, module: string): any {
  const config = catalog[module];
  if (!Object.hasOwn(catalog, module))
    throw new AppError("Unknown module", 404);
  return tx[config.model];
}

export async function authorize(actor: Actor, module: string, write = false) {
  if (!actor.tenantId || !Object.hasOwn(catalog, module))
    throw new AppError("Studio access required", 403);

  let permit = allowed(actor.role, module, write);

  if (
    !["STUDIO_OWNER", "SUPER_ADMIN", "CLIENT", ...staffRoles].includes(
      actor.role,
    )
  ) {
    const override = await db.permission.findUnique({
      where: {
        tenantId_role_module: {
          tenantId: actor.tenantId,
          role: actor.role,
          module,
        },
      },
    });

    if (override) permit = write ? override.canWrite : override.canRead;
  }

  if (!permit) throw new AppError("Your role does not permit this action", 403);

  if (write) {
    const s = actor.tenant?.subscription;
    if (
      !s ||
      !["ACTIVE", "TRIAL"].includes(s.status) ||
      s.expiresAt < new Date()
    )
      throw new AppError(
        "Your subscription has expired. Contact the studio owner.",
        403,
      );
  }
}

export async function scope(
  actor: Actor,
  module: string,
  tx: any = db,
): Promise<any> {
  const base: any = { tenantId: actor.tenantId, deletedAt: null };

  if (actor.role === "CLIENT") {
    if (!actor.clientId)
      return { ...base, id: "00000000-0000-0000-0000-000000000000" };

    if (
      [
        "bookings",
        "quotations",
        "invoices",
        "contracts",
        "selections",
        "comments",
        "feedback",
      ].includes(module)
    )
      return { ...base, clientId: actor.clientId };

    if (["payments", "invoice-items"].includes(module))
      return {
        ...base,
        invoice: { clientId: actor.clientId, deletedAt: null },
      };

    const p = {
      booking: { clientId: actor.clientId, deletedAt: null },
      deletedAt: null,
    };

    if (module === "galleries" || module === "deliveries")
      return { ...base, project: p };

    if (module === "media")
      return {
        ...base,
        status: "READY",
        gallery: { project: p, expiresAt: { gt: new Date() }, deletedAt: null },
      };

    return { ...base, id: "00000000-0000-0000-0000-000000000000" };
  }

  if (staffRoles.includes(actor.role)) {
    const employee = await tx.employee.findFirst({
      where: { ...base, userId: actor.id },
    });

    const members = employee
      ? await tx.projectMember.findMany({
          where: { ...base, employeeId: employee.id },
          select: { projectId: true },
        })
      : [];

    const ids = members.map((m: any) => m.projectId);

    if (module === "projects") return { ...base, id: { in: ids } };

    if (
      [
        "tasks",
        "milestones",
        "assignments",
        "allocations",
        "galleries",
      ].includes(module)
    )
      return { ...base, projectId: { in: ids } };

    if (module === "media")
      return { ...base, gallery: { projectId: { in: ids }, deletedAt: null } };

    if (module === "equipment") {
      const alloc = await tx.equipmentAllocation.findMany({
        where: { ...base, projectId: { in: ids } },
        select: { equipmentId: true },
      });
      return { ...base, id: { in: alloc.map((a: any) => a.equipmentId) } };
    }

    const projects = await tx.project.findMany({
      where: { ...base, id: { in: ids } },
      select: { bookingId: true },
    });

    if (module === "bookings")
      return { ...base, id: { in: projects.map((p: any) => p.bookingId) } };

    if (module === "events")
      return {
        ...base,
        bookingId: { in: projects.map((p: any) => p.bookingId) },
      };

    return { ...base, id: "00000000-0000-0000-0000-000000000000" };
  }

  return base;
}

export async function list(
  actor: Actor,
  module: string,
  search = "",
  page = 1,
) {
  await authorize(actor, module);
  const where = {
    ...(await scope(actor, module)),
    ...(search ? { name: { contains: search, mode: "insensitive" } } : {}),
  };

  const [records, count] = await Promise.all([
    delegate(db, module).findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 50,
      skip: (Math.max(1, page) - 1) * 50,
    }),
    delegate(db, module).count({ where }),
  ]);

  const safe = records.map((r: any) => {
    const { passwordHash, shareTokenHash, objectKey, previewKey, ...rest } = r;
    return rest;
  });
  return { records: safe, count };
}

export async function lockTenant(tx: any, tenantId: string) {
  await tx.$queryRaw`SELECT id FROM "Tenant" WHERE id = ${tenantId}::uuid FOR UPDATE`;
}

export async function audit(
  tx: any,
  actor: Actor,
  action: string,
  entity: string,
  entityId: string,
) {
  await tx.auditLog.create({
    data: {
      tenantId: actor.tenantId,
      actorId: actor.id,
      action,
      entity,
      entityId,
    },
  });
}

export async function invoiceTotals(tx: any, tenantId: string, id: string) {
  const inv = await tx.invoice.findFirst({
    where: { id, tenantId, deletedAt: null },
  });
  if (!inv) throw new AppError("Invoice not found", 404);

  const items = await tx.invoiceItem.findMany({
    where: { tenantId, invoiceId: id, deletedAt: null },
  });

  const payments = await tx.payment.aggregate({
    where: { tenantId, invoiceId: id, deletedAt: null },
    _sum: { amount: true },
  });

  return totals(items, inv.discount, payments._sum.amount || 0);
}

async function validateReferences(
  tx: any,
  actor: Actor,
  module: string,
  data: any,
) {
  for (const f of catalog[module].fields) {
    if (f.relation && data[f.key]) {
      const ref = await delegate(tx, f.relation).findFirst({
        where: { id: data[f.key], tenantId: actor.tenantId, deletedAt: null },
      });
      if (!ref) throw new AppError(`${f.label} is unavailable`, 422);
    }
  }
}

export async function mutate(
  actor: Actor,
  module: string,
  body: unknown,
  id?: string,
  remove = false,
) {
  await authorize(actor, module, true);

  if (catalog[module].readOnly)
    throw new AppError("Use the dedicated workflow for this resource", 403);

  if (staffRoles.includes(actor.role) && (!id || remove))
    throw new AppError("Staff can update assigned work only", 403);

  const data: any = remove
    ? {}
    : (staffRoles.includes(actor.role)
        ? progressSchema(module)
        : schemaFor(module)
      ).parse(body);

  return db.$transaction(
    async (tx) => {
      await lockTenant(tx, actor.tenantId!);
      const model = delegate(tx, module);

      const existing = id
        ? await model.findFirst({
            where: { ...(await scope(actor, module, tx)), id },
          })
        : null;

      if (id && !existing) throw new AppError("Record not found", 404);

      if (staffRoles.includes(actor.role))
        for (const key of Object.keys(data))
          if (
            !["status", "notes"].includes(key) &&
            String(data[key]) !== String(existing[key])
          )
            throw new AppError("Only progress and notes can be changed", 403);

      if (remove) {
        if (["payments", "invoice-items", "invoices"].includes(module))
          throw new AppError(
            "Financial records cannot be archived; void unpaid invoices instead",
            409,
          );

        const result = await model.update({
          where: { id },
          data: { deletedAt: new Date() },
        });
        await audit(tx, actor, "ARCHIVE", module, id!);
        return result;
      }

      await validateReferences(tx, actor, module, data);

      if (module === "bookings" && !id) {
        const s = actor.tenant!.subscription!;
        const count = await tx.booking.count({
          where: { tenantId: actor.tenantId!, deletedAt: null },
        });
        if (count >= s.plan.maxBookings)
          throw new AppError("Booking limit reached for your plan", 403);
      }

      if (module === "employees" && !id) {
        const count = await tx.employee.count({
          where: { tenantId: actor.tenantId!, deletedAt: null },
        });
        if (count >= actor.tenant!.subscription!.plan.maxUsers)
          throw new AppError("Team limit reached for your plan", 403);
      }

      if (module === "projects" && data.bookingId) {
        const booking = await tx.booking.findFirst({
          where: { tenantId: actor.tenantId!, id: data.bookingId },
        });

        if (
          !booking ||
          !["CONFIRMED", "SCHEDULED", "IN_PROGRESS", "COMPLETED"].includes(
            booking.status,
          )
        )
          throw new AppError(
            "Confirm the booking before creating its project",
            422,
          );
      }

      if (
        module === "bookings" &&
        !["INQUIRY", "QUOTATION", "CANCELLED"].includes(data.status)
      ) {
        const conflict = await tx.booking.findFirst({
          where: {
            tenantId: actor.tenantId!,
            clientId: data.clientId,
            deletedAt: null,
            id: { not: id },
            status: { notIn: ["CANCELLED", "INQUIRY", "QUOTATION"] },
            startsAt: { lt: data.endsAt },
            endsAt: { gt: data.startsAt },
          },
        });

        if (conflict)
          throw new AppError(
            "This client already has an overlapping booking",
            409,
          );
      }

      if (
        module === "bookings" &&
        existing &&
        (data.startsAt.getTime() !== existing.startsAt.getTime() ||
          data.endsAt.getTime() !== existing.endsAt.getTime())
      ) {
        const project = await tx.project.findFirst({
          where: { tenantId: actor.tenantId!, bookingId: id, deletedAt: null },
        });

        if (project) {
          const members = await tx.projectMember.findMany({
            where: {
              tenantId: actor.tenantId!,
              projectId: project.id,
              deletedAt: null,
            },
          });
          const employeeIds = members.map((m) => m.employeeId);
          const conflict = await tx.projectMember.findFirst({
            where: {
              tenantId: actor.tenantId!,
              employeeId: { in: employeeIds },
              projectId: { not: project.id },
              deletedAt: null,
              project: {
                deletedAt: null,
                booking: {
                  deletedAt: null,
                  status: { not: "CANCELLED" },
                  startsAt: { lt: data.endsAt },
                  endsAt: { gt: data.startsAt },
                },
              },
            },
          });
          if (conflict)
            throw new AppError(
              "Reschedule conflicts with an assigned team member’s shoot",
              409,
            );
          const leave = await tx.leave.findFirst({
            where: {
              tenantId: actor.tenantId!,
              employeeId: { in: employeeIds },
              status: "APPROVED",
              deletedAt: null,
              startsAt: { lt: data.endsAt },
              endsAt: { gt: data.startsAt },
            },
          });
          if (leave)
            throw new AppError(
              "Reschedule conflicts with approved team leave",
              409,
            );
        }
      }

      if (module === "allocations") {
        const equipment = await tx.equipment.findFirst({
          where: { id: data.equipmentId, tenantId: actor.tenantId! },
        });

        if (["NEEDS_REPAIR", "RETIRED"].includes(equipment!.condition))
          throw new AppError("Equipment is unavailable", 409);

        const overlap = await tx.equipmentAllocation.findFirst({
          where: {
            tenantId: actor.tenantId!,
            equipmentId: data.equipmentId,
            id: { not: id },
            deletedAt: null,
            returnedAt: null,
            startsAt: { lt: data.endsAt },
            endsAt: { gt: data.startsAt },
          },
        });

        if (overlap && !data.returnedAt)
          throw new AppError(
            "Equipment is already allocated during this time",
            409,
          );
      }

      if (module === "assignments") {
        const project = await tx.project.findFirst({
          where: { id: data.projectId, tenantId: actor.tenantId! },
          include: { booking: true },
        });

        const assignments = await tx.projectMember.findMany({
          where: {
            tenantId: actor.tenantId!,
            employeeId: data.employeeId,
            deletedAt: null,
            id: { not: id },
          },
          include: { project: { include: { booking: true } } },
        });

        if (
          assignments.some(
            (a) =>
              a.project.booking.startsAt < project!.booking.endsAt &&
              a.project.booking.endsAt > project!.booking.startsAt,
          )
        )
          throw new AppError("Team member has an overlapping shoot", 409);

        const leave = await tx.leave.findFirst({
          where: {
            tenantId: actor.tenantId!,
            employeeId: data.employeeId,
            status: "APPROVED",
            deletedAt: null,
            startsAt: { lt: project!.booking.endsAt },
            endsAt: { gt: project!.booking.startsAt },
          },
        });
        if (leave) throw new AppError("Team member is on leave", 409);
      }

      if (module === "quotations") {
        if (existing && existing.status !== "DRAFT") {
          for (const key of Object.keys(data))
            if (
              key !== "status" &&
              String(data[key] ?? "") !== String(existing[key] ?? "")
            )
              throw new AppError(
                "Sent quotations are immutable. Create a new quotation for revised terms.",
                409,
              );
          if (
            !["SENT", "ACCEPTED", "DECLINED"].includes(data.status) ||
            existing.status === "CONVERTED"
          )
            throw new AppError("Invalid quotation transition", 409);
        } else {
          const pkg = await tx.package.findFirstOrThrow({
            where: {
              id: data.packageId,
              tenantId: actor.tenantId!,
              deletedAt: null,
            },
          });
          data.quotedPrice = pkg.price;
          data.quotedTaxRate = pkg.taxRate;
          data.packageName = pkg.name;
          try {
            totals(
              [{ quantity: 1, unitPrice: pkg.price, taxRate: pkg.taxRate }],
              data.discount,
            );
          } catch {
            throw new AppError("Discount exceeds quotation subtotal", 422);
          }
        }
      }
      if (module === "payments") {
        if (id) throw new AppError("Payments are immutable", 409);

        const inv = await tx.invoice.findFirst({
          where: { id: data.invoiceId, tenantId: actor.tenantId! },
        });
        if (inv?.status !== "ISSUED")
          throw new AppError(
            "Issue the invoice before recording a payment",
            422,
          );

        const t = await invoiceTotals(tx, actor.tenantId!, data.invoiceId);
        if (data.amount <= 0 || new Prisma.Decimal(data.amount).gt(t.balance))
          throw new AppError(
            "Payment must be positive and cannot exceed the balance",
            422,
          );
      }

      if (module === "invoice-items") {
        const inv = await tx.invoice.findFirst({
          where: { id: data.invoiceId, tenantId: actor.tenantId! },
        });

        if (inv?.status !== "DRAFT")
          throw new AppError("Only draft invoices can be edited", 409);

        if (existing && existing.invoiceId !== data.invoiceId)
          throw new AppError("Cannot move invoice items", 409);
      }

      if (module === "invoices") {
        if (!id) {
          data.number =
            "SF-" +
            new Date().getFullYear() +
            "-" +
            String(
              (await tx.invoice.count({
                where: { tenantId: actor.tenantId! },
              })) + 1,
            ).padStart(5, "0");
          if (data.status !== "DRAFT")
            throw new AppError("Create a draft, add items, then issue it", 422);
        } else {
          const t = await invoiceTotals(tx, actor.tenantId!, id);

          if (existing.status !== "DRAFT") {
            if (existing.status === "VOID" || data.status !== "VOID")
              throw new AppError("Issued invoices are immutable", 409);
            for (const key of Object.keys(data)) {
              if (
                key !== "status" &&
                String(data[key] ?? "") !== String(existing[key] ?? "")
              )
                throw new AppError(
                  "Only the status can change when voiding an issued invoice",
                  409,
                );
            }
          }

          if (data.status === "VOID" && new Prisma.Decimal(t.paid).gt(0))
            throw new AppError("Paid invoices cannot be voided", 409);

          if (data.status === "ISSUED") {
            const items = await tx.invoiceItem.findMany({
              where: {
                tenantId: actor.tenantId!,
                invoiceId: id,
                deletedAt: null,
              },
            });

            if (!items.length)
              throw new AppError("Add at least one invoice item", 422);

            try {
              totals(items, data.discount);
            } catch {
              throw new AppError("Discount exceeds invoice subtotal", 422);
            }
          }
        }

        if (data.bookingId) {
          const b = await tx.booking.findFirst({
            where: { id: data.bookingId, tenantId: actor.tenantId! },
          });
          if (b?.clientId !== data.clientId)
            throw new AppError("Booking belongs to another client", 422);
        }
      }

      if (module === "deliveries") {
        const g = await tx.gallery.findFirst({
          where: { id: data.galleryId, tenantId: actor.tenantId! },
        });
        if (g?.projectId !== data.projectId)
          throw new AppError("Gallery belongs to another project", 422);
      }

      if (module === "notifications" && data.status !== "QUEUED")
        throw new AppError(
          "Notification status is set by the delivery worker",
          422,
        );

      if (module === "contracts" && data.status === "SIGNED")
        throw new AppError(
          "Signature provider integration is required to mark a contract signed",
          422,
        );

      const result = id
        ? await model.update({ where: { id }, data })
        : await model.create({ data: { ...data, tenantId: actor.tenantId } });

      await audit(tx, actor, id ? "UPDATE" : "CREATE", module, result.id);
      return result;
    },
    { timeout: 15000 },
  );
}
