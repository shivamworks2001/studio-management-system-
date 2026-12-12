import { requireUser, originGuard } from "@/lib/auth";
import { list, mutate } from "@/lib/service";
import { failure, json } from "@/lib/http";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ module: string }> },
) {
  try {
    const actor = await requireUser();
    const { module } = await params;
    const u = new URL(req.url);
    return json(
      await list(
        actor,
        module,
        u.searchParams.get("q") || "",
        Number(u.searchParams.get("page")) || 1,
      ),
    );
  } catch (e) {
    return failure(e);
  }
}
export async function POST(
  req: Request,
  { params }: { params: Promise<{ module: string }> },
) {
  try {
    originGuard(req);
    const actor = await requireUser();
    return json(
      await mutate(actor, (await params).module, await req.json()),
      201,
    );
  } catch (e) {
    return failure(e);
  }
}
