// Local development only. Production uses private S3/MinIO with dedicated IAM credentials.
const S3rver = require("s3rver");
const fs = require("node:fs");
const path = require("node:path");
const directory = path.resolve("../../work/local-object-storage");
fs.mkdirSync(directory, { recursive: true });
const server = new S3rver({
  address: "127.0.0.1",
  port: 9000,
  directory,
  silent: true,
  configureBuckets: [
    {
      name: "studioflow-private",
      configs: [
        `<CORSConfiguration><CORSRule><AllowedOrigin>http://localhost:3000</AllowedOrigin><AllowedMethod>GET</AllowedMethod><AllowedMethod>PUT</AllowedMethod><AllowedMethod>HEAD</AllowedMethod><AllowedHeader>*</AllowedHeader></CORSRule></CORSConfiguration>`,
      ],
    },
  ],
});
server
  .run()
  .then(() =>
    console.log("Development S3 storage listening on http://127.0.0.1:9000"),
  )
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
process.on("SIGINT", () => server.close().finally(() => process.exit()));
