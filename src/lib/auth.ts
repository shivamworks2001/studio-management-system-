import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { db } from "./db";
export class AppError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export async function currentUser() {
  const token = (await cookies()).get("sf_session")?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: hash(token) },
    include: {
      user: {
        include: {
          tenant: { include: { subscription: { include: { plan: true } } } },
        },
      },
    },
  });
  if (
    !session ||
    session.expiresAt < new Date() ||
    !session.user.active ||
    (session.user.tenant && !session.user.tenant.active)
  )
    return null;
  return session.user;
}
export type Actor = NonNullable<Awaited<ReturnType<typeof currentUser>>>;
export async function requireUser() {
  const u = await currentUser();
  if (!u) throw new AppError("Please sign in", 401);
  return u;
}
export async function sessionFor(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + 7 * 86400000);
  await db.session.create({
    data: { userId, tokenHash: hash(token), expiresAt },
  });
  (await cookies()).set("sf_session", token, {
    httpOnly: true,
    secure: process.env.SESSION_SECURE === "true",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}
export function originGuard(req: Request) {
  const origin = req.headers.get("origin");
  if (
    !origin ||
    origin !== new URL(process.env.APP_URL || "http://localhost:3000").origin
  )
    throw new AppError("Invalid request origin", 403);
}
export async function rateLimit(key: string, limit = 20) {
  const bucket = hash(key + ":" + Math.floor(Date.now() / 600000));
  const result = await db.rateLimit.upsert({
    where: { key: bucket },
    create: { key: bucket, count: 1, expiresAt: new Date(Date.now() + 600000) },
    update: { count: { increment: 1 } },
  });
  if (result.count > limit)
    throw new AppError("Too many attempts. Try again in 10 minutes.", 429);
}
