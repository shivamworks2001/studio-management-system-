import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "./db";
import { AppError } from "./auth";
import { downloadUrl } from "./storage";
import { json } from "./http";
type GalleryView = Prisma.GalleryGetPayload<{
  include: {
    project: { include: { booking: true } };
    tenant: { select: { name: true } };
  };
}>;
export async function galleryAction(gallery: GalleryView, body: any) {
  const clientId = gallery.project.booking.clientId,
    tenantId = gallery.tenantId;

  if (
    !["view", "select", "comment", "download", "revision", "confirm"].includes(
      body.action,
    )
  )
    throw new AppError("Unknown gallery action", 422);
  if (body.action === "confirm") {
    const result = await db.delivery.updateMany({
      where: {
        tenantId,
        galleryId: gallery.id,
        status: { in: ["READY", "DELIVERED"] },
        deletedAt: null,
      },
      data: { status: "DELIVERED", confirmedAt: new Date() },
    });
    if (!result.count)
      throw new AppError("This delivery is not ready for confirmation", 409);
    await db.auditLog.create({
      data: {
        tenantId,
        actorId: clientId,
        action: "DELIVERY_CONFIRMED",
        entity: "galleries",
        entityId: gallery.id,
      },
    });
    return json({ ok: true });
  }
  if (body.action === "revision") {
    const text = z.string().trim().min(5).max(2000).parse(body.body);
    await db.$transaction(async (tx) => {
      await tx.comment.create({
        data: {
          tenantId,
          clientId,
          galleryId: gallery.id,
          name: "Revision request",
          body: text,
        },
      });
      await tx.projectTask.updateMany({
        where: {
          tenantId,
          projectId: gallery.project.id,
          deletedAt: null,
          status: { in: ["REVIEW", "COMPLETED"] },
        },
        data: { status: "REVISION", revision: { increment: 1 } },
      });
      await tx.notification.create({
        data: {
          tenantId,
          name: "Client revision requested",
          recipient: gallery.tenant.name,
          body: text,
          status: "SENT",
        },
      });
    });
    return json({ ok: true });
  }
  if (body.action === "select") {
    const id = z.string().uuid().parse(body.id);
    const asset = await db.mediaAsset.findFirst({
      where: {
        id,
        tenantId,
        galleryId: gallery.id,
        status: "READY",
        deletedAt: null,
      },
    });
    if (!asset) throw new AppError("Photo unavailable", 404);
    await db.photoSelection.upsert({
      where: {
        tenantId_mediaAssetId_clientId: {
          tenantId,
          mediaAssetId: id,
          clientId,
        },
      },
      create: {
        tenantId,
        mediaAssetId: id,
        clientId,
        name: asset.name,
        approved: z.boolean().parse(body.selected),
      },
      update: { approved: z.boolean().parse(body.selected), deletedAt: null },
    });
    return json({ ok: true });
  }

  if (body.action === "comment") {
    const text = z.string().trim().min(1).max(2000).parse(body.body);
    await db.comment.create({
      data: {
        tenantId,
        clientId,
        galleryId: gallery.id,
        name: "Client feedback",
        body: text,
      },
    });
    return json({ ok: true });
  }

  if (body.action === "download") {
    if (!gallery.allowDownloads)
      throw new AppError("Downloads are disabled for this gallery", 403);
    const asset = await db.mediaAsset.findFirst({
      where: {
        id: z.string().uuid().parse(body.id),
        tenantId,
        galleryId: gallery.id,
        status: "READY",
        deletedAt: null,
      },
    });
    if (!asset) throw new AppError("Photo unavailable", 404);
    await db.auditLog.create({
      data: {
        tenantId,
        actorId: clientId,
        action: "GALLERY_DOWNLOAD",
        entity: "media",
        entityId: asset.id,
      },
    });
    return json({
      url: await downloadUrl(
        asset.objectKey,
        asset.name,
        true,
        Math.min(
          120,
          Math.max(
            1,
            Math.floor((gallery.expiresAt.getTime() - Date.now()) / 1000),
          ),
        ),
      ),
    });
  }

  const page = z
    .number()
    .int()
    .min(1)
    .max(100000)
    .parse(body.page ?? 1);
  const assets = await db.mediaAsset.findMany({
    where: {
      tenantId,
      galleryId: gallery.id,
      status: "READY",
      deletedAt: null,
    },
    orderBy: { createdAt: "asc" },
    skip: (page - 1) * 50,
    take: 50,
  });
  const selections = await db.photoSelection.findMany({
    where: {
      tenantId,
      clientId,
      approved: true,
      deletedAt: null,
      mediaAsset: { galleryId: gallery.id },
    },
  });

  return json({
    page,
    hasMore: assets.length === 50,
    name: gallery.name,
    studio: gallery.tenant.name,
    allowDownloads: gallery.allowDownloads,
    assets: await Promise.all(
      assets.map(async (a) => ({
        id: a.id,
        name: a.name,
        mimeType: a.mimeType,
        url:
          !a.previewKey && !gallery.allowDownloads
            ? null
            : await downloadUrl(
                a.previewKey || a.objectKey,
                a.name,
                false,
                Math.min(
                  120,
                  Math.max(
                    1,
                    Math.floor(
                      (gallery.expiresAt.getTime() - Date.now()) / 1000,
                    ),
                  ),
                ),
              ),
        selected: selections.some((s) => s.mediaAssetId === a.id),
      })),
    ),
  });
}
