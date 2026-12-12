import { z } from "zod";
import { catalog } from "./catalog";
export function schemaFor(module: string) {
  const config = catalog[module];
  if (!config) throw new Error("Unknown module");
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const f of config.fields) {
    let s: z.ZodTypeAny;
    if (f.options) s = z.enum(f.options as [string, ...string[]]);
    else if (f.type === "relation") s = z.string().uuid();
    else if (f.type === "date") s = z.coerce.date();
    else if (f.type === "boolean") s = z.boolean();
    else if (f.type === "number") {
      let n = z.coerce.number().finite().min(0).max(999999999);
      if (
        [
          "quantity",
          "duration",
          "photographers",
          "videographers",
          "editedPhotos",
          "revision",
          "rating",
        ].includes(f.key)
      )
        n = n.int();
      if (["taxRate", "commission"].includes(f.key)) n = n.max(100);
      if (f.key === "quantity") n = n.min(1);
      if (f.key === "rating") n = n.min(1).max(5);
      s = n;
    } else {
      let t = z
        .string()
        .trim()
        .max(f.type === "textarea" ? 10000 : 500);
      if (f.required) t = t.min(1);
      if (f.key === "email") t = t.email();
      s = t;
    }
    if (f.default !== undefined) s = s.default(f.default);
    else if (!f.required)
      s = z.preprocess((v) => (v === "" ? null : v), s.nullable().optional());
    shape[f.key] = s;
  }
  return z
    .object(shape)
    .strict()
    .superRefine((data, ctx) => {
      if (data.startsAt && data.endsAt && data.endsAt <= data.startsAt)
        ctx.addIssue({
          code: "custom",
          path: ["endsAt"],
          message: "End must be after start",
        });
    });
}

export function progressSchema(module: string) {
  const options = catalog[module]?.fields.find(
    (f) => f.key === "status",
  )?.options;
  if (!options) throw new Error("Progress updates are unavailable");
  return z
    .object({
      status: z.enum(options as [string, ...string[]]),
      notes: z.string().trim().max(10000).default(""),
    })
    .strict();
}
export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  studio: z.string().trim().min(2).max(100),
  email: z.string().email().toLowerCase(),
  password: z.string().min(12).max(72),
});
export const loginSchema = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(1).max(72),
});
