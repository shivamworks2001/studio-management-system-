import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { AppError, hash, originGuard, rateLimit, sessionFor } from "@/lib/auth";
import { loginSchema, registerSchema } from "@/lib/validation";
import { failure, json } from "@/lib/http";
export async function POST(
  req: Request,
  { params }: { params: Promise<{ action: string }> },
) {
  try {
    originGuard(req);
    const { action } = await params;
    if (action === "logout") {
      const token = (await cookies()).get("sf_session")?.value;
      if (token)
        await db.session.deleteMany({ where: { tokenHash: hash(token) } });
      (await cookies()).delete("sf_session");
      return json({ ok: true });
    }
    const body = await req.json();
    await rateLimit("auth:" + String(body.email || "").toLowerCase(), 10);
    await rateLimit("auth:global", 500);
    if (action === "login" || action === "admin-login") {
      const data = loginSchema.parse(body);
      const user = await db.user.findUnique({
        where: { email: data.email },
        include: { tenant: true },
      });
      const valid = await bcrypt.compare(
        data.password,
        user?.passwordHash ||
          "$2b$12$JQWoYFqZP1Mr1uRPIyl8Z.tWMpVamE6PpazQSYy2liWzjAxLf0tnO",
      );
      if (
        !user ||
        !valid ||
        !user.active ||
        (action === "admin-login" && user.role !== "SUPER_ADMIN") ||
        (user.tenant && !user.tenant.active)
      )
        throw new AppError("Invalid email or password", 401);
      await sessionFor(user.id);
      return json({
        redirect: user.role === "SUPER_ADMIN" ? "/platform" : "/dashboard",
      });
    }
    if (action === "register") {
      const data = registerSchema.parse(body);
      const passwordHash = await bcrypt.hash(data.password, 12);
      const plan = await db.plan.findUnique({ where: { name: "Free Trial" } });
      if (!plan)
        throw new AppError(
          "Registration is not configured. Run database seed.",
          503,
        );
      const user = await db.$transaction(async (tx) => {
        const tenant = await tx.tenant.create({
          data: {
            name: data.studio,
            slug:
              data.studio.toLowerCase().replace(/[^a-z0-9]+/g, "-") +
              "-" +
              randomBytes(3).toString("hex"),
            email: data.email,
            subscription: {
              create: {
                planId: plan.id,
                status: "TRIAL",
                expiresAt: new Date(Date.now() + 14 * 86400000),
              },
            },
          },
        });
        return tx.user.create({
          data: {
            tenantId: tenant.id,
            name: data.name,
            email: data.email,
            passwordHash,
            role: "STUDIO_OWNER",
          },
        });
      });
      await sessionFor(user.id);
      return json({ redirect: "/dashboard" }, 201);
    }
    throw new AppError("Unknown action", 404);
  } catch (e) {
    return failure(e);
  }
}
