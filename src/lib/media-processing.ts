import sharp from "sharp";
import {
  GetObjectCommand,
  PutObjectCommand,
  CopyObjectCommand,
} from "@aws-sdk/client-s3";
import { storage } from "./storage";
import { AppError } from "./auth";
// Freeze uploads into a separate final key: a still-valid PUT URL cannot overwrite published media.
export async function publishUpload(
  key: string,
  mimeType: string,
  size: bigint,
) {
  const client = storage(),
    Bucket = process.env.S3_BUCKET!,
    objectKey = key + "/original";
  if (mimeType.startsWith("image/")) {
    if (size > BigInt(30 * 1024 * 1024))
      throw new AppError("Images must be 30 MB or smaller", 422);
    const object = await client.send(
      new GetObjectCommand({ Bucket, Key: key }),
    );
    const input = Buffer.from(await object.Body!.transformToByteArray());
    let preview: Buffer;
    try {
      const decoded = sharp(input, {
        limitInputPixels: 80000000,
        failOn: "error",
      });
      const meta = await decoded.metadata();
      const types: Record<string, string> = {
        jpeg: "image/jpeg",
        png: "image/png",
        webp: "image/webp",
      };
      if (types[meta.format || ""] !== mimeType) throw new Error("type");
      const resized = await decoded
        .rotate()
        .resize(1400, 1400, { fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 80 })
        .toBuffer({ resolveWithObject: true });
      const w = resized.info.width,
        h = resized.info.height;
      const overlay = Buffer.from(
        `<svg width="${w}" height="${h}"><defs><pattern id="mark" width="300" height="160" patternUnits="userSpaceOnUse" patternTransform="rotate(-25)"><text x="10" y="80" fill="white" fill-opacity="0.48" font-family="sans-serif" font-size="22">STUDIOFLOW · PREVIEW</text></pattern></defs><rect width="100%" height="100%" fill="url(#mark)"/></svg>`,
      );
      preview = await sharp(resized.data)
        .composite([{ input: overlay }])
        .jpeg({ quality: 82 })
        .toBuffer();
    } catch {
      throw new AppError("The file is not a supported, valid image", 422);
    }
    const previewKey = key + "/preview.jpg";
    await client.send(
      new PutObjectCommand({
        Bucket,
        Key: previewKey,
        Body: preview,
        ContentType: "image/jpeg",
      }),
    );
    await client.send(
      new CopyObjectCommand({
        Bucket,
        Key: objectKey,
        CopySource:
          Bucket + "/" + key.split("/").map(encodeURIComponent).join("/"),
      }),
    );
    return { objectKey, previewKey };
  }
  const object = await client.send(
    new GetObjectCommand({ Bucket, Key: key, Range: "bytes=0-31" }),
  );
  const header = Buffer.from(await object.Body!.transformToByteArray());
  if (header.length < 12 || header.toString("ascii", 4, 8) !== "ftyp")
    throw new AppError("Invalid MP4/QuickTime video container", 422);
  await client.send(
    new CopyObjectCommand({
      Bucket,
      Key: objectKey,
      CopySource:
        Bucket + "/" + key.split("/").map(encodeURIComponent).join("/"),
    }),
  );
  return { objectKey, previewKey: null };
}
