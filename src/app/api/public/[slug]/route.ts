import { z } from "zod";
import { db } from "@/lib/db";
import { AppError, originGuard, rateLimit } from "@/lib/auth";
import { json, failure } from "@/lib/http";
export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    originGuard(req);
    const { slug } = await params;
    await rateLimit("public:" + slug, 20);
    const body = z
      .object({
        name: z.string().trim().min(2).max(100),
        email: z.string().email(),
        phone: z.string().min(7).max(30),
        notes: z.string().min(10).max(2000),
        website: z.string().max(0).optional(),
      })
      .parse(await req.json());
    const tenant = await db.tenant.findFirst({
      where: {
        slug,
        active: true,
        subscription: {
          status: { in: ["ACTIVE", "TRIAL"] },
          expiresAt: { gt: new Date() },
        },
      },
    });
    if (!tenant)
      throw new AppError("This studio is not accepting enquiries", 404);
    await db.lead.create({
      data: {
        tenantId: tenant.id,
        name: body.name,
        email: body.email,
        phone: body.phone,
        notes: body.notes,
        source: "Public booking page",
      },
    });
    return json({ ok: true }, 201);
  } catch (e) {
    return failure(e);
  }
}
