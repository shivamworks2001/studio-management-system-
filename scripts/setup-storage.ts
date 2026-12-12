import {
  CreateBucketCommand,
  HeadBucketCommand,
  PutBucketCorsCommand,
} from "@aws-sdk/client-s3";
import { storage } from "../src/lib/storage";
async function main() {
  const client = storage(),
    Bucket = process.env.S3_BUCKET!;
  try {
    await client.send(new HeadBucketCommand({ Bucket }));
  } catch (e: any) {
    if (e.$metadata?.httpStatusCode !== 404) throw e;
    await client.send(new CreateBucketCommand({ Bucket }));
  }
  try {
    await client.send(
      new PutBucketCorsCommand({
        Bucket,
        CORSConfiguration: {
          CORSRules: [
            {
              AllowedOrigins: [process.env.APP_URL!],
              AllowedMethods: ["GET", "PUT", "HEAD"],
              AllowedHeaders: ["*"],
              ExposeHeaders: ["ETag"],
              MaxAgeSeconds: 300,
            },
          ],
        },
      }),
    );
  } catch (e: any) {
    if (e.Code !== "NotImplemented") throw e;
  }
  console.log(
    "Private storage bucket is ready. No public bucket policy was added.",
  );
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
