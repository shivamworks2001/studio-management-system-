import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { AppError } from "@/lib/auth";
import { invoiceTotals, lockTenant } from "@/lib/service";
import { Prisma } from "@prisma/client";
import { json, failure } from "@/lib/http";
// Provider-neutral adapter contract; map the provider payload in a dedicated adapter before use.
export async function POST(req: Request) {
  try {
    const secret = process.env.PAYMENT_WEBHOOK_SECRET;
    if (!secret)
      throw new AppError("Payment integration is not configured", 503);
    const raw = await req.text();
    if (raw.length > 65536) throw new AppError("Payload too large", 413);
    const supplied = req.headers.get("x-studioflow-signature") || "";
    const expected = createHmac("sha256", secret).update(raw).digest("hex");
    if (
      !/^[a-f0-9]{64}$/.test(supplied) ||
      !timingSafeEqual(Buffer.from(expected), Buffer.from(supplied))
    )
      throw new AppError("Invalid signature", 401);
    const p = z
      .object({
        eventId: z.string().min(8).max(200),
        invoiceId: z.string().uuid(),
        amount: z.string().regex(/^\d+\.\d{2}$/),
        currency: z.literal("INR"),
        timestamp: z.number(),
      })
      .parse(JSON.parse(raw));
    if (Math.abs(Date.now() - p.timestamp) > 300000)
      throw new AppError("Expired webhook", 401);
    await db.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({
        where: { id: p.invoiceId },
      });
      if (!invoice || invoice.deletedAt || invoice.status !== "ISSUED")
        throw new AppError("Invoice unavailable", 404);
      await lockTenant(tx, invoice.tenantId);
      if (await tx.webhookEvent.findUnique({ where: { id: p.eventId } }))
        return;
      const t = await invoiceTotals(tx, invoice.tenantId, invoice.id);
      const amount = new Prisma.Decimal(p.amount);
      if (amount.lte(0) || amount.gt(t.balance))
        throw new AppError("Invalid payment amount", 422);
      await tx.webhookEvent.create({ data: { id: p.eventId } });
      await tx.payment.create({
        data: {
          tenantId: invoice.tenantId,
          name: "Gateway payment",
          invoiceId: invoice.id,
          amount,
          date: new Date(),
          method: "CARD",
          reference: p.eventId,
        },
      });
      await tx.auditLog.create({
        data: {
          tenantId: invoice.tenantId,
          actorId: invoice.id,
          action: "PAYMENT_WEBHOOK",
          entity: "payments",
          entityId: p.eventId,
        },
      });
    });
    return json({ ok: true });
  } catch (e) {
    return failure(e);
  }
}
