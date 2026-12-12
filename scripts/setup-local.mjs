import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
const file = ".env";
let env = readFileSync(existsSync(file) ? file : ".env.example", "utf8");
for (const [key, value] of Object.entries({
  S3_ACCESS_KEY_ID: "sf-local-" + randomBytes(8).toString("hex"),
  S3_SECRET_ACCESS_KEY: randomBytes(32).toString("base64url"),
}))
  env = env.replace(new RegExp("^" + key + "=$", "m"), key + "=" + value);
writeFileSync(file, env);
console.log("Local configuration prepared; existing values preserved.");
