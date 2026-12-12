import { requireUser, originGuard } from "@/lib/auth";
import { mutate } from "@/lib/service";
import { failure, json } from "@/lib/http";
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ module: string; id: string }> },
) {
  try {
    originGuard(req);
    const actor = await requireUser();
    const { module, id } = await params;
    return json(await mutate(actor, module, await req.json(), id));
  } catch (e) {
    return failure(e);
  }
}
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ module: string; id: string }> },
) {
  try {
    originGuard(req);
    const actor = await requireUser();
    const { module, id } = await params;
    return json(await mutate(actor, module, {}, id, true));
  } catch (e) {
    return failure(e);
  }
}
