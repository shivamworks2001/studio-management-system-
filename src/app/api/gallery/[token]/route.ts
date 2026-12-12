import { galleryAction } from "@/lib/gallery";
import bcrypt from "bcryptjs";

import { z } from "zod";

import { db } from "@/lib/db";

import { hash, AppError, rateLimit, originGuard } from "@/lib/auth";

import { downloadUrl } from "@/lib/storage";

import { json, failure } from "@/lib/http";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  try {
    originGuard(req);
    const { token } = await params;
    await rateLimit("gallery:" + token, 100);
    const body = await req.json();
    const gallery = await db.gallery.findFirst({
      where: {
        shareTokenHash: hash(token),
        deletedAt: null,
        expiresAt: { gt: new Date() },
        tenant: { active: true },
      },
      include: {
        project: { include: { booking: true } },
        tenant: { select: { name: true } },
      },
    });
    if (!gallery)
      throw new AppError(
        "This gallery link is unavailable or has expired",
        404,
      );
    if (
      gallery.passwordHash &&
      !(await bcrypt.compare(String(body.password || ""), gallery.passwordHash))
    )
      throw new AppError("A valid gallery password is required", 401);

    return await galleryAction(gallery, body);
  } catch (e) {
    return failure(e);
  }
}
