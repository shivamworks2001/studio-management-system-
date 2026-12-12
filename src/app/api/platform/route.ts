import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser, originGuard, AppError } from "@/lib/auth";
import { audit } from "@/lib/service";
import { failure, json } from "@/lib/http";
export async function GET() {
  try {
    const u = await requireUser();
    if (u.role !== "SUPER_ADMIN")
      throw new AppError("Platform administrator required", 403);
    const [tenants, plans, tickets, audits] = await Promise.all([
      db.tenant.findMany({
        include: {
          subscription: { include: { plan: true } },
          _count: {
            select: {
              users: true,
              bookingRecords: true,
              mediaAssetRecords: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
      db.plan.findMany({ orderBy: { monthlyPrice: "asc" } }),
      db.supportTicket.findMany({
        where: { deletedAt: null },
        include: { tenant: { select: { name: true } } },
        take: 100,
        orderBy: { createdAt: "desc" },
      }),
      db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
    ]);
    const storage = await db.mediaAsset.groupBy({
      by: ["tenantId"],
      _sum: { size: true },
      where: { deletedAt: null },
    });
    return json({ tenants, plans, tickets, audits, storage });
  } catch (e) {
    return failure(e);
  }
}
export async function POST(req: Request) {
  try {
    originGuard(req);
    const u = await requireUser();
    if (u.role !== "SUPER_ADMIN")
      throw new AppError("Platform administrator required", 403);
    const body = await req.json();
    await db.$transaction(async (tx) => {
      if (body.action === "tenant") {
        const d = z
          .object({ id: z.string().uuid(), active: z.boolean() })
          .parse(body);
        await tx.tenant.update({
          where: { id: d.id },
          data: { active: d.active },
        });
        await audit(tx, u, "UPDATE_TENANT", "tenant", d.id);
      } else if (body.action === "subscription") {
        const d = z
          .object({
            tenantId: z.string().uuid(),
            planId: z.string().uuid(),
            status: z.enum(["ACTIVE", "TRIAL", "EXPIRED", "CANCELLED"]),
            expiresAt: z.coerce.date(),
          })
          .parse(body);
        await tx.subscription.update({
          where: { tenantId: d.tenantId },
          data: { planId: d.planId, status: d.status, expiresAt: d.expiresAt },
        });
        await audit(tx, u, "UPDATE_SUBSCRIPTION", "tenant", d.tenantId);
      } else if (body.action === "plan") {
        const d = z
          .object({
            name: z.string().min(2).max(100),
            monthlyPrice: z.coerce.number().min(0),
            maxUsers: z.coerce.number().int().min(1),
            maxBookings: z.coerce.number().int().min(1),
            storageGB: z.coerce.number().int().min(1).max(100000),
          })
          .parse(body);
        await tx.plan.upsert({
          where: { name: d.name },
          create: {
            name: d.name,
            monthlyPrice: d.monthlyPrice,
            maxUsers: d.maxUsers,
            maxBookings: d.maxBookings,
            storageBytes: BigInt(d.storageGB) * BigInt(1073741824),
          },
          update: {
            monthlyPrice: d.monthlyPrice,
            maxUsers: d.maxUsers,
            maxBookings: d.maxBookings,
            storageBytes: BigInt(d.storageGB) * BigInt(1073741824),
          },
        });
        await audit(tx, u, "UPSERT", "plan", d.name);
      } else if (body.action === "ticket") {
        const d = z
          .object({
            id: z.string().uuid(),
            status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED"]),
          })
          .parse(body);
        await tx.supportTicket.update({
          where: { id: d.id },
          data: { status: d.status },
        });
        await audit(tx, u, "UPDATE", "supportTicket", d.id);
      } else if (body.action === "announcement") {
        const d = z
          .object({
            name: z.string().min(1).max(100),
            body: z.string().min(1).max(2000),
          })
          .parse(body);
        const tenants = await tx.tenant.findMany({
          where: { active: true },
          select: { id: true, email: true },
        });
        await tx.notification.createMany({
          data: tenants.map((t) => ({
            ...d,
            tenantId: t.id,
            recipient: t.email,
            channel: "IN_APP",
            status: "SENT",
          })),
        });
        await audit(tx, u, "ANNOUNCEMENT", "platform", "all");
      } else throw new AppError("Unknown action", 404);
    });
    return json({ ok: true });
  } catch (e) {
    return failure(e);
  }
}
