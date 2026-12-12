import { randomBytes } from "node:crypto";
import { z } from "zod";
import { requireUser, originGuard, hash, AppError } from "@/lib/auth";
import { db } from "@/lib/db";
import { authorize, scope, lockTenant, audit } from "@/lib/service";
import { json, failure } from "@/lib/http";
export async function POST(req: Request) {
  try {
    originGuard(req);
    const actor = await requireUser();
    const { action, id } = z
      .object({
        action: z.enum([
          "project",
          "convert-lead",
          "convert-quotation",
          "share",
        ]),
        id: z.string().uuid(),
      })
      .parse(await req.json());
    const module =
      action === "project"
        ? "bookings"
        : action === "convert-lead"
          ? "leads"
          : action === "share"
            ? "galleries"
            : "quotations";
    await authorize(actor, module, true);
    return json(
      await db.$transaction(async (tx) => {
        await lockTenant(tx, actor.tenantId!);
        const tenantId = actor.tenantId!;
        if (action === "project") {
          await authorize(actor, "projects", true);
          const booking = await tx.booking.findFirst({
            where: { ...(await scope(actor, "bookings", tx)), id },
          });
          if (!booking || !["CONFIRMED", "SCHEDULED"].includes(booking.status))
            throw new AppError("Confirm this booking first", 422);
          const project = await tx.project.create({
            data: {
              tenantId,
              bookingId: id,
              name: booking.name,
              dueAt: new Date(booking.endsAt.getTime() + 30 * 86400000),
            },
          });
          await audit(tx, actor, "CONVERT", "projects", project.id);
          return {
            message: "Project created. Assign your team in Team assignments.",
          };
        }
        if (action === "convert-lead") {
          const lead = await tx.lead.findFirst({
            where: { id, tenantId, deletedAt: null },
          });
          if (!lead || lead.clientId)
            throw new AppError("Lead unavailable or already converted", 409);
          const client = await tx.client.create({
            data: {
              tenantId,
              name: lead.name,
              email: lead.email,
              phone: lead.phone,
              leadSource: lead.source,
              notes: lead.notes,
            },
          });
          await tx.lead.update({
            where: { id },
            data: { clientId: client.id, status: "CONVERTED" },
          });
          await audit(tx, actor, "CONVERT", "leads", id);
          return { message: "Client created from lead" };
        }
        if (action === "convert-quotation") {
          await authorize(actor, "bookings", true);
          const quotation = await tx.quotation.findFirst({
            where: { id, tenantId, deletedAt: null },
            include: { package: true },
          });
          if (
            !quotation ||
            quotation.status !== "ACCEPTED" ||
            quotation.validUntil < new Date()
          )
            throw new AppError(
              "Only accepted, unexpired quotations can become bookings",
              422,
            );
          if (
            (await tx.booking.count({
              where: { tenantId, deletedAt: null },
            })) >= actor.tenant!.subscription!.plan.maxBookings
          )
            throw new AppError("Booking limit reached", 403);
          const booking = await tx.booking.create({
            data: {
              tenantId,
              name: quotation.name,
              clientId: quotation.clientId,
              packageId: quotation.packageId,
              startsAt: new Date(),
              endsAt: new Date(Date.now() + 3600000),
              location: "To be confirmed",
              amount: (quotation.quotedPrice ?? quotation.package.price).sub(
                quotation.discount,
              ),
              status: "QUOTATION",
              notes:
                "Created from quotation. Set the shoot date and location before confirmation.",
            },
          });
          await tx.quotation.update({
            where: { id },
            data: { status: "CONVERTED" },
          });
          await audit(tx, actor, "CONVERT", "quotations", id);
          return {
            message:
              "Draft booking created. Set its dates and location before confirming.",
            id: booking.id,
          };
        }
        const gallery = await tx.gallery.findFirst({
          where: { ...(await scope(actor, "galleries", tx)), id },
        });
        if (!gallery || gallery.expiresAt < new Date())
          throw new AppError("Gallery expired or unavailable", 404);
        const token = randomBytes(32).toString("base64url");
        await tx.gallery.update({
          where: { id },
          data: { shareTokenHash: hash(token) },
        });
        await audit(tx, actor, "SHARE", "galleries", id);
        return { url: `${process.env.APP_URL}/gallery/${token}` };
      }),
    );
  } catch (e) {
    return failure(e);
  }
}
