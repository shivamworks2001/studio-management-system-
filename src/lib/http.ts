import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";
import { AppError } from "./auth";
export function json(value: unknown, status = 200) {
  return new NextResponse(
    JSON.stringify(value, (_, v) => (typeof v === "bigint" ? v.toString() : v)),
    {
      status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    },
  );
}
export function failure(error: unknown) {
  if (error instanceof AppError)
    return json({ error: error.message }, error.status);
  if (error instanceof ZodError)
    return json(
      {
        error: error.issues
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; "),
      },
      422,
    );
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002")
      return json({ error: "This record already exists." }, 409);
    if (["P2003", "P2025"].includes(error.code))
      return json(
        { error: "Related record was not found or is still in use." },
        409,
      );
    if (["P2034", "P2010", "P2004"].includes(error.code))
      return json(
        { error: "A conflicting change was detected. Refresh and try again." },
        409,
      );
  }
  console.error(error instanceof Error ? error.message : "Unexpected failure");
  return json(
    { error: "Unable to complete the request. Please try again." },
    500,
  );
}
