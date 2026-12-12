import { z } from "zod";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { requireUser, originGuard, AppError } from "@/lib/auth";
import { audit, lockTenant } from "@/lib/service";
import { catalog } from "@/lib/catalog";
import { failure, json } from "@/lib/http";
export async function GET() {
  try {
    const actor = await requireUser();
    if (actor.role !== "STUDIO_OWNER")
      throw new AppError("Owner access required", 403);
    return json({
      tenant: actor.tenant,
      users: await db.user.findMany({
        where: { tenantId: actor.tenantId },
        select: { id: true, name: true, email: true, role: true, active: true },
      }),
      permissions: await db.permission.findMany({
        where: { tenantId: actor.tenantId! },
      }),
    });
  } catch (e) {
    return failure(e);
  }
}
export async function POST(req: Request) {
  try {
    originGuard(req);
    const actor = await requireUser();
    if (actor.role !== "STUDIO_OWNER")
      throw new AppError("Owner access required", 403);
    const body = await req.json();
    if (body.action === "profile") {
      const data = z
        .object({
          name: z.string().min(2).max(100),
          email: z.string().email(),
          phone: z.string().max(30),
          address: z.string().max(1000),
          gstin: z.string().max(20),
        })
        .parse(body);
      await db.$transaction(async (tx) => {
        await tx.tenant.update({ where: { id: actor.tenantId! }, data });
        await audit(tx, actor, "UPDATE", "tenant", actor.tenantId!);
      });
      return json({ ok: true });
    }
    if (
      !actor.tenant!.subscription ||
      actor.tenant!.subscription.expiresAt < new Date()
    )
      throw new AppError("Subscription expired", 403);
    if (body.action === "user") {
      const data = z
        .object({
          name: z.string().min(2),
          email: z.string().email().toLowerCase(),
          password: z.string().min(12).max(72),
          role: z.enum([
            "STUDIO_ADMIN",
            "PHOTOGRAPHER",
            "VIDEOGRAPHER",
            "EDITOR",
            "ACCOUNTANT",
            "CLIENT",
          ]),
          clientId: z.string().uuid().optional(),
          employeeId: z.string().uuid().optional(),
        })
        .parse(body);
      const passwordHash = await bcrypt.hash(data.password, 12);
      await db.$transaction(async (tx) => {
        await lockTenant(tx, actor.tenantId!);
        if (
          (await tx.user.count({
            where: { tenantId: actor.tenantId!, active: true },
          })) >= actor.tenant!.subscription!.plan.maxUsers
        )
          throw new AppError("User limit reached", 403);
        if (
          data.role === "CLIENT" &&
          (!data.clientId ||
            !(await tx.client.findFirst({
              where: {
                id: data.clientId,
                tenantId: actor.tenantId!,
                deletedAt: null,
              },
            })))
        )
          throw new AppError("Choose a valid studio client", 422);
        if (
          ["PHOTOGRAPHER", "VIDEOGRAPHER", "EDITOR"].includes(data.role) &&
          (!data.employeeId ||
            !(await tx.employee.findFirst({
              where: {
                id: data.employeeId,
                tenantId: actor.tenantId!,
                deletedAt: null,
                userId: null,
              },
            })))
        )
          throw new AppError("Choose an employee without a login", 422);
        const user = await tx.user.create({
          data: {
            tenantId: actor.tenantId!,
            name: data.name,
            email: data.email,
            passwordHash,
            role: data.role,
            clientId: data.role === "CLIENT" ? data.clientId : null,
          },
        });
        if (data.employeeId)
          await tx.employee.updateMany({
            where: { id: data.employeeId, tenantId: actor.tenantId! },
            data: { userId: user.id },
          });
        await audit(tx, actor, "CREATE", "user", user.id);
      });
      return json({ ok: true });
    }
    if (body.action === "disable-user") {
      const id = z.string().uuid().parse(body.id);
      if (id === actor.id)
        throw new AppError("Cannot disable your own login", 422);
      await db.$transaction(async (tx) => {
        await tx.user.updateMany({
          where: {
            id,
            tenantId: actor.tenantId!,
            role: { not: "STUDIO_OWNER" },
          },
          data: { active: false },
        });
        await tx.session.deleteMany({
          where: { user: { id, tenantId: actor.tenantId! } },
        });
        await audit(tx, actor, "DISABLE", "user", id);
      });
      return json({ ok: true });
    }
    if (body.action === "permission") {
      const data = z
        .object({
          role: z.enum(["STUDIO_ADMIN", "ACCOUNTANT"]),
          module: z.string().refine((v) => !!catalog[v]),
          canRead: z.boolean(),
          canWrite: z.boolean(),
        })
        .parse(body);
      await db.$transaction(async (tx) => {
        await tx.permission.upsert({
          where: {
            tenantId_role_module: {
              tenantId: actor.tenantId!,
              role: data.role,
              module: data.module,
            },
          },
          create: { tenantId: actor.tenantId!, ...data },
          update: data,
        });
        await audit(tx, actor, "UPDATE", "permissions", data.module);
      });
      return json({ ok: true });
    }
    if (body.action === "gallery-password") {
      const data = z
        .object({ id: z.string().uuid(), password: z.string().min(8).max(72) })
        .parse(body);
      await db.gallery.updateMany({
        where: { id: data.id, tenantId: actor.tenantId!, deletedAt: null },
        data: { passwordHash: await bcrypt.hash(data.password, 12) },
      });
      return json({ ok: true });
    }
    throw new AppError("Unknown action", 404);
  } catch (e) {
    return failure(e);
  }
}
