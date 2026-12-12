import { randomUUID } from "node:crypto";

import { z } from "zod";

import { requireUser, originGuard, AppError } from "@/lib/auth";

import { db } from "@/lib/db";

import { authorize, scope, lockTenant, audit } from "@/lib/service";

import { uploadUrl, downloadUrl, headObject } from "@/lib/storage";

import { publishUpload } from "@/lib/media-processing";

import { staffRoles } from "@/lib/policy";

import { json, failure } from "@/lib/http";

export async function POST(req: Request) {
  try {
    originGuard(req);
    const actor = await requireUser();
    const body = await req.json();
    if (body.action === "download") {
      await authorize(actor, "media");
      const asset = await db.mediaAsset.findFirst({
        where: {
          ...(await scope(actor, "media")),
          id: z.string().uuid().parse(body.id),
          status: "READY",
        },
        include: { gallery: true },
      });
      if (
        !asset ||
        asset.gallery.expiresAt < new Date() ||
        (actor.role === "CLIENT" && !asset.gallery.allowDownloads)
      )
        throw new AppError("Download unavailable", 403);
      await audit(db, actor, "DOWNLOAD", "media", asset.id);
      return json({
        url: await downloadUrl(asset.objectKey, asset.name, true),
      });
    }

    await authorize(
      actor,
      staffRoles.includes(actor.role) ? "projects" : "galleries",
      true,
    );

    if (body.action === "complete") {
      const id = z.string().uuid().parse(body.id);
      const asset = await db.mediaAsset.findFirst({
        where: { ...(await scope(actor, "media")), id, status: "PENDING" },
      });
      if (!asset) throw new AppError("Upload not found", 404);
      const head = await headObject(asset.objectKey);
      if (
        BigInt(head.ContentLength || 0) !== asset.size ||
        head.ContentType !== asset.mimeType
      )
        throw new AppError(
          "Uploaded file does not match the declared type or size",
          422,
        );
      const published = await publishUpload(
        asset.objectKey,
        asset.mimeType,
        asset.size,
      );
      await db.mediaAsset.update({
        where: { id },
        data: { status: "READY", ...published },
      });
      return json({ ok: true });
    }

    const data = z
      .object({
        galleryId: z.string().uuid(),
        name: z.string().min(1).max(200),
        mimeType: z.enum([
          "image/jpeg",
          "image/png",
          "image/webp",
          "video/mp4",
          "video/quicktime",
        ]),
        size: z
          .number()
          .int()
          .positive()
          .max(500 * 1024 * 1024),
      })
      .parse(body);

    if (data.mimeType.startsWith("image/") && data.size > 30 * 1024 * 1024)
      throw new AppError("Images must be 30 MB or smaller", 422);

    const gallery = await db.gallery.findFirst({
      where: { ...(await scope(actor, "galleries")), id: data.galleryId },
    });
    if (!gallery || gallery.expiresAt < new Date())
      throw new AppError("Gallery unavailable", 404);

    const key = `${actor.tenantId}/${data.galleryId}/${randomUUID()}`;
    const url = await uploadUrl(key, data.mimeType, data.size);

    const asset = await db.$transaction(async (tx) => {
      await lockTenant(tx, actor.tenantId!);
      const used = await tx.mediaAsset.aggregate({
        where: { tenantId: actor.tenantId!, deletedAt: null },
        _sum: { size: true },
      });
      if (
        (used._sum.size || BigInt(0)) + BigInt(data.size) >
        actor.tenant!.subscription!.plan.storageBytes
      )
        throw new AppError("Storage limit reached", 403);
      const a = await tx.mediaAsset.create({
        data: {
          ...data,
          size: BigInt(data.size),
          tenantId: actor.tenantId!,
          objectKey: key,
        },
      });
      await audit(tx, actor, "UPLOAD_REQUEST", "media", a.id);
      return a;
    });

    return json({ id: asset.id, url });
  } catch (e) {
    return failure(e);
  }
}
