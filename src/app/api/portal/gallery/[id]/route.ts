import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser, originGuard, AppError, rateLimit } from "@/lib/auth";
import { authorize, scope } from "@/lib/service";
import { galleryAction } from "@/lib/gallery";
import { failure } from "@/lib/http";
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    originGuard(req);
    const actor = await requireUser();
    await authorize(actor, "galleries");
    await rateLimit("portal-gallery:" + actor.id, 100);
    const id = z
      .string()
      .uuid()
      .parse((await params).id);
    const body = await req.json();
    if (actor.role !== "CLIENT" && !["view", "download"].includes(body.action))
      throw new AppError(
        "Only the client can submit selections or feedback",
        403,
      );
    const gallery = await db.gallery.findFirst({
      where: {
        ...(await scope(actor, "galleries")),
        id,
        expiresAt: { gt: new Date() },
      },
      include: {
        project: { include: { booking: true } },
        tenant: { select: { name: true } },
      },
    });
    if (!gallery) throw new AppError("Gallery unavailable", 404);
    return await galleryAction(gallery, body);
  } catch (e) {
    return failure(e);
  }
}
